// My Chess Mentor: optional graphics packs (Remy 2026-12-16: better graphics are optional downloads, never mandatory;
// show what they look like first, then let people pick). The app ships Standard; HD and Ultra are bigger copies of the
// same rooms (tools/build_graphics_packs.py) kept in Cache Storage after a download, so they load offline and fast.
// State in localStorage mcm.packs.v1: { got: ['hd'], use: 'hd', seen: true }.
const KEY = 'mcm.packs.v1', ROOT = new URL('../assets/', import.meta.url).href;
export const LEVELS = {
  std: { name: 'Standard', note: 'Built in. Rooms at 2048 by 1024, light at 512 by 256. Light on memory: right for phones.' },
  hd: { name: 'HD', note: 'Rooms at 4096 by 2048, light at 1024 by 512: sharp walls, fabric and wood behind the board, cleaner reflections on the pieces. Good on any computer and most recent phones.' },
  ultra: { name: 'Ultra', note: 'Rooms at 8192 by 4096, light at 2048 by 1024: the full photographs. For a laptop or desktop with a graphics card; phones may run out of memory.' },
};
let info = null;
const read = () => { try { return Object.assign({ got: [], use: 'std', seen: false }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { got: [], use: 'std', seen: false }; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage full: packs still work this session */ } };
export const state = read;
export async function catalog() { if (!info) info = await (await fetch(ROOT + 'packs/packs.json')).json(); return info; }
export const level = () => { const s = read(); return s.got.includes(s.use) ? s.use : 'std'; };
export function markSeen() { const s = read(); s.seen = true; write(s); }
export function use(lvl) { const s = read(); s.use = lvl === 'std' || s.got.includes(lvl) ? lvl : s.use; write(s); return s.use; }

// Download every file of a pack into Cache Storage, one file at a time. onProgress(bytesDone, bytesTotal, fileName).
export async function install(lvl, onProgress, stop) {
  const cat = await catalog(), p = cat[lvl]; if (!p) throw new Error('Unknown pack.');
  const cache = await caches.open('mcm-pack-' + lvl); let done = 0;
  for (const f of p.files) {
    if (stop && stop()) return false;
    const url = ROOT + `packs/${lvl}/${f}`;
    if (!(await cache.match(url))) {
      const r = await fetch(url); if (!r.ok) throw new Error(`Could not download ${f} (${r.status}).`);
      const blob = await r.blob(); await cache.put(url, new Response(blob, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }));
      done += blob.size;
    } else done += (await (await cache.match(url)).blob()).size;
    if (onProgress) onProgress(done, p.bytes, f);
  }
  const s = read(); if (!s.got.includes(lvl)) s.got.push(lvl); s.use = lvl; write(s);
  return true;
}
export async function remove(lvl) {
  await caches.delete('mcm-pack-' + lvl);
  const s = read(); s.got = s.got.filter((x) => x !== lvl); if (s.use === lvl) s.use = 'std'; write(s);
}

// The address of a room file at the chosen level: a local copy from Cache Storage when the pack is installed,
// otherwise the built-in file. kind = 'light' (.hdr) or 'back' (.jpg).
const urls = new Map();
export async function sceneUrl(name, kind) {
  const lvl = level(), file = `${name}_${kind}.${kind === 'light' ? 'hdr' : 'jpg'}`, std = ROOT + 'scenes/' + file;
  if (lvl === 'std' || typeof caches === 'undefined') return std;
  const url = ROOT + `packs/${lvl}/${file}`, key = lvl + '/' + file;
  if (urls.has(key)) return urls.get(key);
  try {
    const hit = await (await caches.open('mcm-pack-' + lvl)).match(url);
    if (!hit) return std;
    const u = URL.createObjectURL(await hit.blob()); urls.set(key, u); return u;
  } catch (e) { return std; }
}
// Room background blur (Remy 2026-12-17: blurred or sharp), one setting for the board, Battle chess and minigames.
export const BLUR = { sharp: 0, soft: 0.12, blurred: 0.4 };
export function blurAmount() { let v = 'soft'; try { v = JSON.parse(localStorage.getItem('mcm.board.v1') || '{}').backBlur || 'soft'; } catch (e) { /* default */ } return BLUR[v] ?? BLUR.soft; }
export const fmtMB = (b) => (b / 1048576).toFixed(2) + ' MB';
