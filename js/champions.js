// Champions: the HD Battle chess fighters (Heroic white army and Undead black army), made on Remy's laptop with
// FLUX.2 klein 4B (design sheets), TRELLIS.2 (3D shapes), our own sheet painter and Make-It-Animatable (rigging).
// They are an optional download: nothing loads until a Champions team is chosen. Files come from
// assets/champions/ and are kept in Cache Storage mcm-champions after the first fight, so later fights load offline.
import * as THREE from 'three';
const ROOT = new URL('../assets/champions/', import.meta.url).href;
// One cache per catalog version (mcm-champions-v2, ...): a new version drops the older copies.
let CACHE = 'mcm-champions';
let info = null;
export async function catalog() {
  if (!info) {
    info = await (await fetch(ROOT + 'champions.json', { cache: 'no-cache' })).json(); CACHE = 'mcm-champions-v' + (info.version || 1);
    if (typeof caches !== 'undefined') try { for (const k of await caches.keys()) if (k.startsWith('mcm-champions') && k !== CACHE) await caches.delete(k); } catch (e) { /* keep going */ }
  }
  return info;
}
async function blobUrl(file) {
  await catalog(); const url = ROOT + file;
  if (typeof caches === 'undefined') return url;
  try {
    const c = await caches.open(CACHE); let hit = await c.match(url);
    if (!hit) { const r = await fetch(url); if (!r.ok) throw new Error(file + ' ' + r.status); await c.put(url, r.clone()); hit = r; }
    return URL.createObjectURL(await hit.blob());
  } catch (e) { return url; }
}
export async function installed() {
  if (typeof caches === 'undefined') return 0; const cat = await catalog(), c = await caches.open(CACHE); let n = 0;
  for (const f of cat.files) if (await c.match(ROOT + f)) n++; return n / cat.files.length;
}
export async function install(onProgress) { const cat = await catalog(); let i = 0; for (const f of cat.files) { await blobUrl(f); if (onProgress) onProgress(++i, cat.files.length, f); } }
export async function remove() { await catalog(); if (typeof caches !== 'undefined') await caches.delete(CACHE); }
// A fresh copy of one fighter with its held weapons attached. pack 'cw' or 'cb', type p n b r q k.
const scenes = {};
export async function fighter(loader, pack, type, clone) {
  const cat = await catalog(), d = cat.fighters[pack + '_' + type]; if (!d) throw new Error('No champion ' + pack + type);
  scenes[d.file] ||= loader.loadAsync(await blobUrl(d.file));
  const root = clone((await scenes[d.file]).scene);
  const bones = []; root.traverse((o) => { if (o.isBone) bones.push(o); });
  for (const [file, bone] of d.weapons || []) {
    scenes[file] ||= loader.loadAsync(await blobUrl(file));
    const w = (await scenes[file]).scene.clone(true), b = bones.find((x) => x.name.endsWith(bone));
    if (b) { w.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); b.add(w); }
  }
  root.traverse((o) => { if (o.isMesh && o.material && o.material.map) o.material.map.anisotropy = 4; });
  return root;
}
export const PREVIEW = ROOT + 'preview.jpg';
export { THREE };
