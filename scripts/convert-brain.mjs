// Convert the Mind room's source brain STL into public/models/brain.glb —
// welded, decimated, smooth-shaded, centred, normalised to a unit longest axis
// so the scene owns the world size. No UVs, no texture, no material: MindScene
// paints it with its own fresnel membrane + tissue material.
//   node --max-old-space-size=6144 scripts/convert-brain.mjs <input.stl> [--tris 40000] [--inspect]
// Zero new deps: three's STLLoader + GLTFExporter and meshoptimizer (already in
// node_modules via drei) running under Node.
//
// Why meshopt and not three's SimplifyModifier: the source is ~3M triangles and
// SimplifyModifier does a linear min-cost scan per collapse — hours. meshopt is a
// quadric simplifier in wasm and does it in seconds. Its generatePositionRemap
// also welds the 9.17M loose STL vertices, which is where a hand-rolled JS hash dies.
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";

// GLTFExporter's binary path expects the browser's FileReader; Node has Blob
// but not FileReader, so give it the two methods it actually calls.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
};
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";

const argv = process.argv.slice(2);
const input = argv.find((a) => !a.startsWith("--"));
const inspect = argv.includes("--inspect");
const targetTris = Number(argv[argv.indexOf("--tris") + 1]) || 40000;
if (!input) {
  console.error("usage: node scripts/convert-brain.mjs <input.stl> [--tris 40000] [--inspect]");
  process.exit(1);
}

const NONE = 0xffffffff;
const fmt = (n) => n.toLocaleString("en-US");

// ── load ─────────────────────────────────────────────────────────
const buf = fs.readFileSync(input);
const src = new STLLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
// STL carries flat face normals; we recompute smooth ones after decimating.
src.deleteAttribute("normal");
let positions = src.getAttribute("position").array;
const srcVerts = positions.length / 3;
console.log(`source: ${fmt(srcVerts / 3)} triangles, ${fmt(srcVerts)} loose vertices`);

await MeshoptSimplifier.ready;

// ── weld ─────────────────────────────────────────────────────────
// remap[i] = first vertex sharing i's position; compactMesh then renumbers the
// survivors densely and rewrites the index buffer in place.
const posRemap = MeshoptSimplifier.generatePositionRemap(positions, 3);
let indices = new Uint32Array(srcVerts);
for (let i = 0; i < srcVerts; i++) indices[i] = posRemap[i];
{
  const [remap, unique] = MeshoptSimplifier.compactMesh(indices);
  const welded = new Float32Array(unique * 3);
  for (let i = 0; i < srcVerts; i++) {
    const to = remap[i];
    if (to === NONE) continue;
    welded[to * 3] = positions[i * 3];
    welded[to * 3 + 1] = positions[i * 3 + 1];
    welded[to * 3 + 2] = positions[i * 3 + 2];
  }
  positions = welded;
  console.log(`welded: ${fmt(unique)} vertices`);
}

// ── decimate ─────────────────────────────────────────────────────
// A generous target_error (relative to mesh extents) lets the triangle target be
// the thing that actually stops it — we pick the budget, not the error.
{
  const [simplified, error] = MeshoptSimplifier.simplify(
    indices,
    positions,
    3,
    targetTris * 3,
    0.1,
    ["Prune"],
  );
  indices = simplified;
  console.log(`decimated: ${fmt(indices.length / 3)} triangles (error ${error.toFixed(5)} of extents)`);

  const [remap, unique] = MeshoptSimplifier.compactMesh(indices);
  const kept = new Float32Array(unique * 3);
  for (let i = 0; i < positions.length / 3; i++) {
    const to = remap[i];
    if (to === NONE) continue;
    kept[to * 3] = positions[i * 3];
    kept[to * 3 + 1] = positions[i * 3 + 1];
    kept[to * 3 + 2] = positions[i * 3 + 2];
  }
  positions = kept;
  console.log(`kept: ${fmt(unique)} vertices`);
}

// ── orient, centre, normalise ────────────────────────────────────
const geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
geo.setIndex(new THREE.BufferAttribute(indices, 1));
geo.computeBoundingBox();
const size = new THREE.Vector3();
geo.boundingBox.getSize(size);
console.log(`raw bounds: ${size.toArray().map((v) => v.toFixed(3)).join(" × ")}`);

// A brain is longest front-to-back, shortest ear-to-ear. Sort the axes by extent
// and permute so long→Z, middle→Y (superior), short→X — the exporter's up-axis
// convention stops mattering. Sign (upside-down / back-to-front) is a look
// decision and stays in the scene's BRAIN_ROT.
{
  const order = [0, 1, 2].sort((a, b) => size.getComponent(a) - size.getComponent(b)); // short, mid, long
  const p = geo.getAttribute("position").array;
  const swapped = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    swapped[i] = p[i + order[0]];
    swapped[i + 1] = p[i + order[1]];
    swapped[i + 2] = p[i + order[2]];
  }
  geo.setAttribute("position", new THREE.BufferAttribute(swapped, 3));
  console.log(`axis permutation: source XYZ → [${order.map((o) => "XYZ"[o]).join(",")}] as [X,Y,Z]`);
}

geo.computeBoundingBox();
const center = new THREE.Vector3();
geo.boundingBox.getCenter(center);
geo.translate(-center.x, -center.y, -center.z);
geo.computeBoundingBox();
geo.boundingBox.getSize(size);
geo.scale(1 / Math.max(size.x, size.y, size.z), 1 / Math.max(size.x, size.y, size.z), 1 / Math.max(size.x, size.y, size.z));
geo.computeVertexNormals();
geo.computeBoundingBox();
geo.boundingBox.getSize(size);
console.log(`normalised bounds: ${size.toArray().map((v) => v.toFixed(3)).join(" × ")}  (longest axis = 1)`);

// uint16 indices halve the biggest buffer whenever the mesh fits
if (positions.length / 3 < 65536) {
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  console.log("indices: uint16");
}

if (inspect) process.exit(0);

// ── export ───────────────────────────────────────────────────────
const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: "brain" }));
mesh.name = "brain";
new GLTFExporter().parse(
  mesh,
  (result) => {
    const out = path.join(process.cwd(), "public/models/brain.glb");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(result));
    console.log(`wrote ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
  },
  (err) => {
    console.error("export failed:", err);
    process.exit(1);
  },
  { binary: true },
);
