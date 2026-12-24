// Writes offline.json: which files each part of the app needs without internet, with size and fingerprint.
// Run after any change to a shipped file (tools/ship or by hand): node tools/build_offline_list.mjs
// With --check it only says whether the list is up to date.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('..', import.meta.url)), walk = (d) => fs.readdirSync(path.join(R, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name])).filter((f) => !/(LICENSE|Copying|\.txt|\.md)/.test(f));
const parts = {
  start: ['index.html', 'manifest.webmanifest', ...['css', 'js', 'fonts', 'img', 'vendor/three', 'vendor/stockfish', 'assets/env', 'assets/textures', 'assets/sounds'].flatMap(walk), 'vendor/chess.js', 'assets/models/chess_set_1k.glb', 'assets/models/sets.json', 'data/eco.json', ...['night_back.jpg', 'night_soft.jpg', 'night_light.hdr'].map((f) => 'assets/photo/' + f)],
  learn: walk('data').filter((f) => f !== 'data/eco.json'),
  human: ['vendor/onnxruntime/ort-wasm-simd-threaded.wasm', 'vendor/maia3/maia3_5m_fp16.onnx'],
};
parts.looks = [...['assets/models', 'assets/photo', 'assets/scenes', 'assets/party', 'assets/battle', 'assets/thumbs'].flatMap(walk)].filter((f) => !parts.start.includes(f));
parts.start.push(...walk('vendor/onnxruntime').filter((f) => f.endsWith('.mjs')));
const row = (f) => { const b = fs.readFileSync(path.join(R, f)); return [f, b.length, crypto.createHash('sha256').update(b).digest('hex').slice(0, 10)]; };
const out = '{"parts":{' + Object.entries(parts).map(([k, F]) => `"${k}":[\n${[...new Set(F)].sort().map((f) => JSON.stringify(row(f))).join(',\n')}\n]`).join(',\n') + '}}\n', to = path.join(R, 'offline.json');
if (process.argv.includes('--check')) { const same = fs.existsSync(to) && fs.readFileSync(to, 'utf8') === out; console.log(same ? 'offline list is up to date' : 'offline.json is old: run node tools/build_offline_list.mjs'); process.exit(same ? 0 : 1); }
fs.writeFileSync(to, out); for (const [k, F] of Object.entries(JSON.parse(out).parts)) console.log(k, F.length, 'files', (F.reduce((s, x) => s + x[1], 0) / 1048576).toFixed(2), 'MB');
