// Fetches the two small models the camera uses, from Google's MediaPipe (Apache 2.0), into vision/. Each is checked by its SHA-256.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const from = 'https://storage.googleapis.com/mediapipe-models/', files = {
  'face.tflite': ['face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite', 'b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f'],
  'hand.task': ['hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'],
};
const sum = (d) => createHash('sha256').update(d).digest('hex');
mkdirSync('vision', { recursive: true });
for (const [name, [path, want]] of Object.entries(files)) {
  if (existsSync(`vision/${name}`) && sum(readFileSync(`vision/${name}`)) === want) continue;
  const r = await fetch(from + path); if (!r.ok) throw new Error(`${name} could not be downloaded: HTTP ${r.status}`);
  const data = Buffer.from(await r.arrayBuffer()); if (sum(data) !== want) throw new Error(`${name} does not match its checksum.`);
  writeFileSync(`vision/${name}`, data); console.log(`${name} is in vision/`);
}
for (const f of ['wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm', 'LICENSE']) cpSync(`node_modules/@mediapipe/tasks-vision/${f}`, `vision/${f.split('/').at(-1)}`);
