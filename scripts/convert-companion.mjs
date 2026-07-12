// Convert the companion's source FBX (Quaternius Animated Robot, CC0) into
// public/models/companion.glb — geometry, skin and clips verbatim; materials
// get re-fired at runtime in the component, not here.
//   node scripts/convert-companion.mjs <input.fbx> [--inspect]
// Zero new deps: three's FBXLoader + GLTFExporter running under Node.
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
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

const [, , input, flag] = process.argv;
if (!input) {
  console.error("usage: node scripts/convert-companion.mjs <input.fbx> [--inspect]");
  process.exit(1);
}

const buf = fs.readFileSync(input);
const loader = new FBXLoader();
const group = loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "");

// ── inspect ──────────────────────────────────────────────────────
const box = new THREE.Box3().setFromObject(group);
const size = new THREE.Vector3();
box.getSize(size);
console.log("bounds:", size.toArray().map((v) => v.toFixed(2)).join(" × "));
console.log("clips:");
for (const c of group.animations ?? []) console.log(`  - ${c.name}  (${c.duration.toFixed(2)}s)`);
const mats = new Map();
const bones = [];
group.traverse((o) => {
  if (o.isMesh) {
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) {
      if (!mats.has(m.name)) mats.set(m.name, m.color ? `#${m.color.getHexString()}` : "?");
    }
  }
  if (o.isBone) bones.push(o.name);
});
console.log("materials:");
for (const [n, c] of mats) console.log(`  - ${n}: ${c}`);
console.log("bones:", bones.join(", "));

if (flag === "--inspect") process.exit(0);

// ── export ───────────────────────────────────────────────────────
const exporter = new GLTFExporter();
exporter.parse(
  group,
  (result) => {
    const out = path.join(process.cwd(), "public/models/companion.glb");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(result));
    console.log(`wrote ${out} (${(fs.statSync(out).size / 1024 / 1024).toFixed(2)} MB)`);
  },
  (err) => {
    console.error("export failed:", err);
    process.exit(1);
  },
  { binary: true, animations: group.animations ?? [] },
);
