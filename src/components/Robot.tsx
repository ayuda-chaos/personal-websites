"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useGLTF, useAnimations, OrbitControls, ContactShadows, Bounds } from "@react-three/drei";
import * as THREE from "three";
import { motion } from "framer-motion";
import { ROBOT } from "@/lib/content";
import { EASE } from "@/lib/motion";

const CLIP: Record<string, string> = Object.fromEntries(ROBOT.commands.map((c) => [c.label, c.clip]));

function Bot({
  clip,
  playId,
  loop,
  onFinished,
}: {
  clip: string;
  playId: number;
  loop: boolean;
  onFinished: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF("/models/RobotExpressive.glb");
  const { actions, mixer } = useAnimations(animations, group);
  const finishedRef = useRef(onFinished);
  useEffect(() => {
    finishedRef.current = onFinished;
  }, [onFinished]);

  // Center the model and stand it on y=0 so the whole body (head included) frames.
  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const c = box.getCenter(new THREE.Vector3());
    if (group.current) group.current.position.set(-c.x, -box.min.y, -c.z);
  }, [scene]);

  useEffect(() => {
    const a = actions[clip] ?? actions["Idle"];
    if (!a) return;
    Object.values(actions).forEach((x) => x && x !== a && x.fadeOut(0.25));
    a.reset().fadeIn(0.25).play();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    a.clampWhenFinished = !loop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playId]);

  useEffect(() => {
    const f = () => finishedRef.current();
    mixer.addEventListener("finished", f);
    return () => mixer.removeEventListener("finished", f);
  }, [mixer]);

  return (
    <group ref={group}>
      <primitive object={scene} />
    </group>
  );
}

/**
 * A small AI you teach a routine. Tap moves to build a sequence, Run it, Forget it.
 * It starts empty and does only what you hand it — the thesis, made a mechanic.
 */
export function Robot() {
  const [taught, setTaught] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [clip, setClip] = useState("Idle");
  const [loop, setLoop] = useState(true);
  const [playId, setPlayId] = useState(0);

  const taughtRef = useRef<string[]>([]);
  const runningRef = useRef(false);
  const idx = useRef(0);
  useEffect(() => {
    taughtRef.current = taught;
    runningRef.current = running;
  }, [taught, running]);

  function play(c: string, lp: boolean) {
    setClip(c);
    setLoop(lp);
    setPlayId((p) => p + 1);
  }

  function teach(label: string) {
    if (running) return;
    setTaught((t) => [...t, label]);
    play(CLIP[label] ?? "Idle", false); // quick preview
  }
  function run() {
    if (running || taught.length === 0) return;
    idx.current = 0;
    setRunning(true);
    play(CLIP[taught[0]] ?? "Idle", false);
  }
  function forget() {
    setTaught([]);
    setRunning(false);
    play("Idle", true);
  }
  function onFinished() {
    if (!runningRef.current) {
      play("Idle", true);
      return;
    }
    const next = idx.current + 1;
    if (next < taughtRef.current.length) {
      idx.current = next;
      play(CLIP[taughtRef.current[next]] ?? "Idle", false);
    } else {
      setRunning(false);
      play("Idle", true);
    }
  }

  return (
    <div className="flex flex-col items-center">
      <div className="h-[46vh] min-h-[320px] w-full max-w-lg">
        <Canvas
          camera={{ position: [0, 1.15, 8.2], fov: 30 }}
          dpr={[1, 1.5]}
          gl={{ antialias: false, powerPreference: "high-performance" }}
        >
          <ambientLight intensity={0.6} />
          <directionalLight position={[3, 6, 4]} intensity={1.9} color="#ffe9cc" />
          <directionalLight position={[-4, 2, -2]} intensity={0.5} color="#c9b48f" />
          <Suspense fallback={null}>
            <Bounds fit observe margin={1.25}>
              <Bot clip={clip} playId={playId} loop={loop} onFinished={onFinished} />
            </Bounds>
            <ContactShadows position={[0, 0.01, 0]} opacity={0.4} scale={7} blur={2.6} far={4} color="#000000" />
          </Suspense>
          <OrbitControls makeDefault enableZoom={false} enablePan={false} rotateSpeed={0.5} />
        </Canvas>
      </div>

      {/* the tape — the routine it has been handed, step by step */}
      <div className="mt-4 flex min-h-[44px] w-full max-w-lg flex-wrap items-center justify-center gap-2 rounded-md border border-border/60 bg-ink/[0.03] px-4 py-2">
        {taught.length === 0 ? (
          <span className="t-label">{ROBOT.empty}</span>
        ) : (
          taught.map((label, i) => (
            <span key={i} className="flex items-center gap-2 text-[14px]">
              <span className="rounded-sm bg-ink/[0.07] px-2.5 py-0.5 text-accent">
                {label}
              </span>
              {i < taught.length - 1 && <span className="text-ink-faint">→</span>}
            </span>
          ))
        )}
      </div>

      {/* teach palette — keycaps on the bench */}
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        {ROBOT.commands.map((cmd) => (
          <button
            key={cmd.label}
            onClick={() => teach(cmd.label)}
            disabled={running}
            className="rounded-md border border-border bg-ink/[0.05] px-4 py-2 text-[14px] text-ink-soft shadow-[0_2px_0_rgba(0,0,0,0.5)] transition-all hover:border-ink-faint hover:text-ink active:translate-y-0.5 active:shadow-none disabled:opacity-40"
          >
            {cmd.label}
          </button>
        ))}
      </div>

      <p className="mt-4 t-label">{ROBOT.hintTeach}</p>

      {/* run / forget */}
      <div className="mt-5 flex items-center gap-4">
        <button
          onClick={run}
          disabled={running || taught.length === 0}
          className="rounded-full border border-accent px-6 py-2 text-[14px] text-accent transition-colors hover:bg-accent-soft disabled:opacity-30"
        >
          {running ? ROBOT.running : ROBOT.runLabel}
        </button>
        <button
          onClick={forget}
          disabled={taught.length === 0}
          className="t-label transition-colors hover:text-ink-soft disabled:opacity-30"
        >
          {ROBOT.forgetLabel}
        </button>
      </div>

      <motion.p
        initial={{ opacity: 0, y: 8 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7, ease: EASE }}
        className="mt-12 max-w-md text-center t-body italic text-ink"
      >
        {ROBOT.punchline}
      </motion.p>
    </div>
  );
}

useGLTF.preload("/models/RobotExpressive.glb");
