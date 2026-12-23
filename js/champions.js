// Champions: the HD Battle chess fighters (Heroic white army and Undead black army), made on Remy's laptop with
// FLUX.2 klein 4B (design sheets), TRELLIS.2 (3D shapes), our own sheet painter and Make-It-Animatable (rigging).
// They are an optional download: nothing loads until a Champions team is chosen. Files come from
// assets/champions/ and are kept in Cache Storage mcm-champions after the first fight, so later fights load offline.
import * as THREE from 'three';
import { mend } from './champion_fixes.js';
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
// First download with a progress bar (Remy 2026-12-21): Champions are the default team, so a new player's first
// fight fetches the whole pack once. Files stream one at a time into the cache while a bar shows the megabytes.
let ready = null;
const mb = (n) => (n / 1048576).toFixed(2);
function bar() {
  const el = document.createElement('div'); el.className = 'champ-dl'; el.setAttribute('role', 'progressbar'); el.setAttribute('aria-label', 'Downloading Champions HD');
  el.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:9999;width:min(420px,calc(100vw - 32px));padding:12px 14px;'
    + 'border-radius:var(--ui-r-md,10px);background:var(--ui-bg,#050407);border:1px solid var(--ui-accent-line,#8f00ff);color:#eeedf2;font-size:13px;box-shadow:0 8px 30px rgba(0,0,0,.6)';
  el.innerHTML = '<div class="champ-dl-t" style="margin:0 0 8px">Downloading Champions HD fighters (once only)</div>'
    + '<div style="height:8px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden"><div class="champ-dl-f" style="height:100%;width:0;background:var(--ui-accent,#8f00ff);transition:width .15s"></div></div>'
    + '<div class="champ-dl-n" style="margin:6px 0 0;color:#a9a6b4;font-variant-numeric:tabular-nums"></div>';
  document.body.appendChild(el); return el;
}
export function ensure() {
  return ready ||= (async () => {
    if (typeof caches === 'undefined' || typeof document === 'undefined') return;
    const cat = await catalog(), c = await caches.open(CACHE), missing = [];
    for (const f of cat.files) if (!(await c.match(ROOT + f))) missing.push(f);
    if (!missing.length) return;
    const total = cat.bytes || 0; let have = 0;
    for (const f of cat.files) if (!missing.includes(f)) { const h = await c.match(ROOT + f); have += +(h.headers.get('content-length') || 0); }
    const el = bar(), fill = el.querySelector('.champ-dl-f'), txt = el.querySelector('.champ-dl-n');
    const show = () => { const p = total ? Math.min(1, have / total) : 0; fill.style.width = (p * 100).toFixed(2) + '%'; txt.textContent = mb(have) + ' MB of ' + mb(total) + ' MB'; };
    show();
    try {
      for (const f of missing) {
        const r = await fetch(ROOT + f); if (!r.ok) throw new Error(f + ' ' + r.status);
        const parts = [], rd = r.body ? r.body.getReader() : null;
        if (rd) for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); have += value.length; show(); }
        const blob = rd ? new Blob(parts, { type: r.headers.get('content-type') || 'application/octet-stream' }) : await r.blob();
        if (!rd) { have += blob.size; show(); }
        await c.put(ROOT + f, new Response(blob, { headers: { 'content-type': blob.type, 'content-length': String(blob.size) } }));
      }
      el.querySelector('.champ-dl-t').textContent = 'Champions HD ready'; have = total; show();
      await new Promise((res) => setTimeout(res, 600));
    } catch (e) {
      el.querySelector('.champ-dl-t').textContent = 'Download stopped: using the standard fighters for now';
      await new Promise((res) => setTimeout(res, 1500)); ready = null;
    } finally { el.remove(); }
  })();
}
export async function installed() {
  if (typeof caches === 'undefined') return 0; const cat = await catalog(), c = await caches.open(CACHE); let n = 0;
  for (const f of cat.files) if (await c.match(ROOT + f)) n++; return n / cat.files.length;
}
export async function install(onProgress) { const cat = await catalog(); let i = 0; for (const f of cat.files) { await blobUrl(f); if (onProgress) onProgress(++i, cat.files.length, f); } }
export async function remove() { await catalog(); if (typeof caches !== 'undefined') await caches.delete(CACHE); }
// A fresh copy of one fighter with its held weapons attached. pack 'cw' or 'cb', type p n b r q k.
const scenes = {};
let fixList = null;
const fixes = () => (fixList ||= (async () => {   // a small list, kept beside the pack so fights work offline
  const url = ROOT + 'fixes.json'; let c = null; try { await catalog(); c = typeof caches === 'undefined' ? null : await caches.open(CACHE); const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) { if (c) await c.put(url, r.clone()); return await r.json(); } } catch (e) { /* offline: use the kept copy */ }
  try { const h = c && await c.match(url); return h ? await h.json() : null; } catch (e) { return null; }
})());
export async function fighter(loader, pack, type, clone, raw = false) {
  await ensure(); const cat = await catalog(), d = cat.fighters[pack + '_' + type]; if (!d) throw new Error('No champion ' + pack + type);
  scenes[d.file] ||= loader.loadAsync(await blobUrl(d.file));
  const root = clone((await scenes[d.file]).scene);
  const bones = []; root.traverse((o) => { if (o.isBone) bones.push(o); });
  for (const [file, bone] of d.weapons || []) {
    scenes[file] ||= loader.loadAsync(await blobUrl(file));
    const w = (await scenes[file]).scene.clone(true), b = bones.find((x) => x.name.endsWith(bone));
    if (b) { w.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); b.add(w); }
  }
  root.traverse((o) => { if (o.isMesh && o.material && o.material.map) o.material.map.anisotropy = 4; });
  if (!raw) { const F = await fixes(); mend(root, pack + '_' + type, F && F[pack + '_' + type]); }   // small repairs, see champion_fixes.js
  return root;
}
export const PREVIEW = ROOT + 'preview.jpg';
export { THREE };
