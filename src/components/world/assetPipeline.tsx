"use client";

/**
 * Compressed-texture pipeline (scripts/optimize-assets.mjs): every source
 * texture under /public/textures ships a .ktx2 sibling (ETC1S Basis
 * Universal). The transcode output lands in whatever GPU format the device
 * supports — with an uncompressed RGBA fallback — so it runs everywhere
 * WebGL does while cutting the wire cost ~63% and skipping CPU JPEG decode.
 *
 * The one real failure mode is a broken worker/transcoder path (a proxy
 * stripping .wasm, an ancient embedded WebView, CSP blocking workers). Any
 * KTX2 load error flips the session back to the original JPG/PNG sources via
 * TextureFallback and the scenes remount on the URLs they always had.
 */
import {
  Component,
  createContext,
  Fragment,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

type TexMode = "ktx2" | "src";

// Workers are the only hard requirement — ETC1S decodes on every GPU.
let mode: TexMode = typeof Worker === "undefined" ? "src" : "ktx2";
const listeners = new Set<() => void>();
const getMode = () => mode;
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** One-way: once a compressed load fails, the session stays on the sources. */
function degradeTextures() {
  if (mode === "src") return;
  mode = "src";
  listeners.forEach((fn) => fn());
}

const useTexMode = () => useSyncExternalStore(subscribe, getMode, () => "src" as TexMode);

const ktx2Url = (url: string) => url.replace(/\.(jpe?g|png)$/i, ".ktx2");

const KTX2Context = createContext<KTX2Loader | null>(null);

/**
 * Mounts inside the Canvas so the renderer exists. One loader for the whole
 * world = one transcoder worker pool; detectSupport runs in useMemo (before
 * children render) because KTX2Loader.load throws without workerConfig.
 */
export function KTX2Support({ children }: { children: ReactNode }) {
  const gl = useThree((s) => s.gl);
  const [loader] = useState(() => {
    const l = new KTX2Loader();
    l.setTranscoderPath("/basis/");
    l.setWorkerLimit(2);
    return l;
  });
  useMemo(() => loader.detectSupport(gl), [gl, loader]);
  return <KTX2Context.Provider value={loader}>{children}</KTX2Context.Provider>;
}

/**
 * useTexture with format negotiation: .ktx2 while the session supports it,
 * the original JPG/PNG otherwise. Same record shape in, same record out, so
 * the material builders don't know the difference.
 */
export function useCompressedTexture<T extends Record<string, string>>(
  map: T,
  onLoad?: (textures: Record<keyof T, THREE.Texture>) => void,
): Record<keyof T, THREE.Texture> {
  const texMode = useTexMode();
  const ktx2 = useContext(KTX2Context);
  const keys = useMemo(() => Object.keys(map) as (keyof T)[], [map]);
  // Format and loader are decided together — a missing provider must never
  // pair .ktx2 URLs with the plain TextureLoader (it would suspend forever
  // on bytes it cannot decode, with no error for the boundary to catch).
  const useKTX2 = texMode === "ktx2" && !!ktx2;
  const urls = useMemo(
    () => keys.map((k) => (useKTX2 ? ktx2Url(map[k]) : map[k])),
    [keys, map, useKTX2],
  );
  const loader = useKTX2 && ktx2 ? ktx2 : THREE.TextureLoader;
  const loaded = useLoader(
    loader as unknown as typeof THREE.TextureLoader,
    urls,
  ) as THREE.Texture[];
  const textures = useMemo(
    () =>
      Object.fromEntries(keys.map((k, i) => [k, loaded[i]])) as Record<
        keyof T,
        THREE.Texture
      >,
    [keys, loaded],
  );
  useEffect(() => onLoad?.(textures), [onLoad, textures]);
  return textures;
}

type FallbackState = { mode: TexMode; dead: boolean };

/**
 * A KTX2 failure is a session signal, not a scene failure: flip the format
 * globally and remount the subtree — the retry lands on the plain sources.
 * If a plain source ALSO fails, the scene stays out and the world carries on
 * without it (the gate's own ceilings still arm Enter).
 *
 * The `dead` read happens before `degradeTextures()` flips the mode: an error
 * that arrives while the session is already on sources means the fallback
 * itself failed — retrying would loop forever.
 */
export class TextureFallback extends Component<{ children: ReactNode }, FallbackState> {
  override state: FallbackState = { mode: getMode(), dead: false };

  static getDerivedStateFromError(): FallbackState {
    const dead = getMode() === "src";
    degradeTextures();
    return { mode: getMode(), dead };
  }

  override componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV === "development" && !this.state.dead) {
      console.warn("[textures] compressed load failed — retrying on source files", error);
    }
  }

  override render() {
    if (this.state.dead) return null;
    // key on mode: the flip remounts the subtree so hooks retry with new URLs
    return <Fragment key={this.state.mode}>{this.props.children}</Fragment>;
  }
}
