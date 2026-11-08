/**
 * Asset optimization pipeline — run before deploy (npm run optimize).
 *
 * 1. glTF  — EXT_meshopt_compression on public/models/*.glb (drei's useGLTF
 *    wires MeshoptDecoder automatically; no runtime change needed).
 * 2. KTX2  — Basis Universal GPU textures for public/textures/*.jpg|png.
 *    ETC1S everywhere: UASTC ran 2-5x LARGER than the source JPEGs on these
 *    1K sets — a network regression for a GPU-only win. q170 colour / q200
 *    normals (these sets are worn enough to hide channel decorrelation) /
 *    q140 single-channel data. Sources stay beside the .ktx2 as fallback.
 *
 * Runtime picks .ktx2 when workers + the transcoder cooperate, else falls
 * back to the sources (src/components/world/assetPipeline.tsx).
 */
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import { encodeToKTX2 } from "ktx2-encoder";
import sharp from "sharp";

const PUB = new URL("../public/", import.meta.url).pathname;

const imageDecoder = async (buffer) => {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};

// kind: "color" (sRGB albedo) | "normal" (tangent normals) | "data" (linear single channel)
const TEXTURES = [
  ["textures/beige_wall_001_diff_1k.jpg", "color"],
  ["textures/beige_wall_001_nor_gl_1k.jpg", "normal"],
  ["textures/beige_wall_001_rough_1k.jpg", "data"],
  ["textures/beige_wall_001_ao_1k.jpg", "data"],
  ["textures/concrete_floor_worn_02_diff_1k.jpg", "color"],
  ["textures/concrete_floor_worn_02_nor_gl_1k.jpg", "normal"],
  ["textures/concrete_floor_worn_02_rough_1k.jpg", "data"],
  ["textures/concrete_floor_worn_02_ao_1k.jpg", "data"],
  ["textures/brown_planks_09_diff_1k.jpg", "color"],
  ["textures/brown_planks_09_nor_gl_1k.jpg", "normal"],
  ["textures/brown_planks_09_rough_1k.jpg", "data"],
  ["textures/brown_planks_09_ao_1k.jpg", "data"],
  ["textures/metal009_color_1k.jpg", "color"],
  ["textures/metal009_nor_gl_1k.jpg", "normal"],
  ["textures/metal009_rough_1k.jpg", "data"],
  ["textures/metal009_metal_1k.jpg", "data"],
  ["textures/earth_day.jpg", "color"],
  ["textures/earth_clouds.jpg", "color"],
  ["textures/earth_lights.png", "color"],
];

const OPTIONS = {
  // ETC1S q170 for albedo: ~3-4x smaller than the source JPEGs and the
  // photographic noise in these sets hides ETC1S blocking. (UASTC here ran
  // 2-5x LARGER than the JPEGs — network regression for a GPU-only win.)
  color: {
    isUASTC: false,
    qualityLevel: 170,
    compressionLevel: 4,
    isPerceptual: true,
    isSetKTX2SRGBTransferFunc: true,
    generateMipmap: true,
  },
  // normals at q200 ETC1S: these sets are worn/noisy, so the channel
  // decorrelation that makes ETC1S risky for normals stays invisible;
  // UASTC ran 2-4x LARGER than the JPEGs — network regression, not worth it
  normal: {
    isUASTC: false,
    qualityLevel: 200,
    compressionLevel: 4,
    isNormalMap: true,
    isPerceptual: false,
    generateMipmap: true,
  },
  // single-channel linear maps compress beautifully as ETC1S
  data: {
    isUASTC: false,
    qualityLevel: 140,
    compressionLevel: 3,
    isPerceptual: false,
    generateMipmap: true,
  },
};

const MODELS = ["models/brain.glb", "models/companion.glb", "models/meditator.glb"];

const fmt = (n) => (n > 1 << 20 ? `${(n / (1 << 20)).toFixed(2)}MB` : `${Math.round(n / 1024)}K`);

let srcTotal = 0;
let outTotal = 0;

for (const [rel, kind] of TEXTURES) {
  const src = await readFile(join(PUB, rel));
  const ktx2 = await encodeToKTX2(new Uint8Array(src), {
    ...OPTIONS[kind],
    imageDecoder,
  });
  const out = join(PUB, rel.replace(/\.(jpg|png)$/, ".ktx2"));
  await writeFile(out, ktx2);
  srcTotal += src.length;
  outTotal += ktx2.length;
  console.log(`${rel}  ${fmt(src.length)} -> ${fmt(ktx2.length)}`);
}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.encoder": MeshoptEncoder,
  "meshopt.decoder": MeshoptDecoder,
});
for (const rel of MODELS) {
  const before = (await readFile(join(PUB, rel))).length;
  const doc = await io.read(join(PUB, rel));
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(join(PUB, rel), doc);
  const after = (await readFile(join(PUB, rel))).length;
  srcTotal += before;
  outTotal += after;
  console.log(`${rel}  ${fmt(before)} -> ${fmt(after)}`);
}

console.log(`\ntotal  ${fmt(srcTotal)} -> ${fmt(outTotal)} (${Math.round((outTotal / srcTotal) * 100)}%)`);
