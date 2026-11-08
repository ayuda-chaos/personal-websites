// Build public/models/meditator.glb — the Mind room's seated meditator (v35).
// OWN WORK, no third-party asset: a hand-placed signed-distance figure in
// lotus posture (capsules + ellipsoids joined by smooth-min), meshed with
// three's MarchingCubes, welded + decimated with meshoptimizer, smooth
// normals, base at y = 0, seated height normalised to 1. MindScene paints it
// with its own light/glass shaders, so no UVs or material ship.
//   node scripts/build-meditator.mjs [--res 112] [--tris 30000] [--inspect]
// Zero new deps (three + meshoptimizer are already in node_modules).
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";

// GLTFExporter's binary path wants the browser's FileReader (convert-brain's shim)
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
};
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";

const argv = process.argv.slice(2);
const arg = (name, d) => (argv.includes(name) ? Number(argv[argv.indexOf(name) + 1]) : d);
const RES = arg("--res", 112);
const TRIS = arg("--tris", 30000);
const inspect = argv.includes("--inspect");
const NONE = 0xffffffff;
const fmt = (n) => n.toLocaleString("en-US");

// ── the figure (units ≈ seated height 1; y up, facing +z) ─────────────
const v3 = (x, y, z) => [x, y, z];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function capsule(p, a, b, ra, rb = ra) {
  const pa = sub(p, a);
  const ba = sub(b, a);
  const h = clamp(dot(pa, ba) / dot(ba, ba), 0, 1);
  return len([pa[0] - ba[0] * h, pa[1] - ba[1] * h, pa[2] - ba[2] * h]) - (ra + (rb - ra) * h);
}
function ellipsoid(p, c, r) {
  const q = sub(p, c);
  const k0 = len([q[0] / r[0], q[1] / r[1], q[2] / r[2]]);
  const k1 = len([q[0] / (r[0] * r[0]), q[1] / (r[1] * r[1]), q[2] / (r[2] * r[2])]);
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r);
}
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

// lotus (padmasana) with hands in dhyana mudra — proportions by eye from a
// seated human, ~8 head-heights tall standing
const HEAD = { c: v3(0, 0.866, 0.004), r: v3(0.082, 0.104, 0.093) };
function sdf(p) {
  // core — head, neck, chest, waist, pelvis join soft
  let d = ellipsoid(p, HEAD.c, HEAD.r);
  d = smin(d, capsule(p, v3(0, 0.71, -0.008), v3(0, 0.8, 0.0), 0.041), 0.04);
  let torso = ellipsoid(p, v3(0, 0.6, 0.0), v3(0.165, 0.13, 0.094));
  torso = smin(torso, capsule(p, v3(-0.135, 0.675, -0.012), v3(0.135, 0.675, -0.012), 0.05), 0.06);
  torso = smin(torso, ellipsoid(p, v3(0, 0.465, 0.006), v3(0.133, 0.12, 0.088)), 0.07);
  torso = smin(torso, ellipsoid(p, v3(0, 0.335, 0.012), v3(0.168, 0.088, 0.122)), 0.07);
  d = smin(d, torso, 0.05);
  // arms: shoulder → elbow (out, a little forward) → wrist (into the lap)
  for (const s of [-1, 1]) {
    const sh = v3(0.172 * s, 0.66, -0.006);
    const el = v3(0.206 * s, 0.476, 0.05);
    const wr = v3(0.074 * s, 0.33, 0.166);
    d = smin(d, capsule(p, sh, el, 0.043, 0.036), 0.035);
    d = smin(d, capsule(p, el, wr, 0.034, 0.028), 0.03);
  }
  // the hands, one resting in the other, thumbs touching
  d = smin(d, ellipsoid(p, v3(0, 0.316, 0.176), v3(0.086, 0.028, 0.052)), 0.03);
  // legs: thighs out to the knees, shins crossing in front (left over right)
  for (const s of [-1, 1]) {
    d = smin(d, capsule(p, v3(0.075 * s, 0.29, 0.03), v3(0.33 * s, 0.164, 0.17), 0.074, 0.058), 0.05);
  }
  d = smin(d, capsule(p, v3(-0.33, 0.166, 0.17), v3(0.105, 0.152, 0.272), 0.053, 0.04), 0.035);
  d = smin(d, capsule(p, v3(0.33, 0.162, 0.162), v3(-0.105, 0.194, 0.24), 0.051, 0.038), 0.035);
  d = smin(d, ellipsoid(p, v3(0.135, 0.157, 0.272), v3(0.04, 0.026, 0.066)), 0.025);
  d = smin(d, ellipsoid(p, v3(-0.135, 0.198, 0.24), v3(0.04, 0.026, 0.064)), 0.025);
  return d;
}

// ── mesh it ───────────────────────────────────────────────────────
const C = v3(0, 0.53, 0.06); // grid centre
const E = 0.52; // grid half-extent (covers x ±0.45, y 0.01–1.05, z −0.46–0.58)
const mc = new MarchingCubes(RES, new THREE.MeshBasicMaterial(), false, false, 600000);
mc.isolation = 0;
const half = mc.halfsize;
for (let z = 0; z < RES; z++)
  for (let y = 0; y < RES; y++)
    for (let x = 0; x < RES; x++) {
      const p = v3(C[0] + ((x - half) / half) * E, C[1] + ((y - half) / half) * E, C[2] + ((z - half) / half) * E);
      mc.field[mc.size2 * z + mc.size * y + x] = -sdf(p); // inside > isolation
    }
mc.update();
const vcount = mc.count;
const src = mc.geometry.getAttribute("position").array;
let positions = new Float32Array(vcount * 3);
for (let i = 0; i < vcount; i++) {
  positions[i * 3] = C[0] + src[i * 3] * E;
  positions[i * 3 + 1] = C[1] + src[i * 3 + 1] * E;
  positions[i * 3 + 2] = C[2] + src[i * 3 + 2] * E;
}
console.log(`marched: ${fmt(vcount / 3)} triangles at res ${RES}`);

await MeshoptSimplifier.ready;
// weld the loose marching-cubes vertices
const posRemap = MeshoptSimplifier.generatePositionRemap(positions, 3);
let indices = new Uint32Array(vcount);
for (let i = 0; i < vcount; i++) indices[i] = posRemap[i];
const compact = () => {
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
  return unique;
};
console.log(`welded: ${fmt(compact())} vertices`);
{
  const [simplified, error] = MeshoptSimplifier.simplify(indices, positions, 3, TRIS * 3, 0.02, []);
  indices = simplified;
  console.log(`decimated: ${fmt(indices.length / 3)} triangles (error ${error.toFixed(5)})`);
  console.log(`kept: ${fmt(compact())} vertices`);
}

const geo = new THREE.BufferGeometry();
geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
geo.setIndex(new THREE.BufferAttribute(positions.length / 3 < 65536 ? new Uint16Array(indices) : indices, 1));
// base at y = 0, centred in x/z, seated height = 1
geo.computeBoundingBox();
const bb = geo.boundingBox;
geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
const h = bb.max.y - bb.min.y;
geo.scale(1 / h, 1 / h, 1 / h);
geo.computeVertexNormals();
geo.computeBoundingBox();
const size = new THREE.Vector3();
geo.boundingBox.getSize(size);
console.log(`bounds: ${size.toArray().map((v) => v.toFixed(3)).join(" × ")} (height 1)`);
if (inspect) process.exit(0);

const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: "meditator" }));
mesh.name = "meditator";
new GLTFExporter().parse(
  mesh,
  (result) => {
    const out = path.join(process.cwd(), "public/models/meditator.glb");
    fs.writeFileSync(out, Buffer.from(result));
    console.log(`wrote ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
  },
  (err) => {
    console.error("export failed:", err);
    process.exit(1);
  },
  { binary: true },
);
