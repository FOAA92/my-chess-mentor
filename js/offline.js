// My Chess Mentor: install as an app, and use without internet. sw.js keeps the copies; this file starts it, fills the copy
// with the parts the person wants, and keeps those parts up to date. File list with sizes and fingerprints: offline.json
// (made by tools/build_offline_list.mjs).
const CACHE = 'mcm-app-v1', STATE = 'offline-state', ROOT = new URL('../', import.meta.url).href;
export const PARTS = { start: ['The app and the engine', 'Play, review and analyse. Always kept.'], learn: ['Lessons, puzzles and openings', '119 lessons, 9,177 puzzles, all opening courses.'], looks: ['All boards and rooms, standard fighters', 'Every look, Battle chess and the minigames.'], human: ['Human-like opponent', 'The opponent that plays like a person of a chosen rating.'], champions: ['Champions HD fighters', 'The realistic teams.'] };
const champs = () => import('./champions.js'), on = globalThis.addEventListener ? addEventListener : () => {};
let list = null, inst = null, busy = null, ready = false; const has = {};
export const supported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof caches !== 'undefined' && globalThis.isSecureContext;
const url = (f) => ROOT + (f === 'index.html' ? '' : f);
const tell = () => dispatchEvent(new CustomEvent('mcm:offline'));
on('beforeinstallprompt', (e) => { e.preventDefault(); inst = e; tell(); }); on('appinstalled', () => { inst = null; tell(); });
export const canInstall = () => !!inst; export async function install() { if (!inst) return; const e = inst; inst = null; e.prompt(); await e.userChoice; tell(); }
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
async function state(c, put) { if (put) return c.put(ROOT + STATE, new Response(JSON.stringify(put))); const r = await c.match(ROOT + STATE); return r ? r.json() : { want: ['start'], got: {} }; }
async function lists() { if (!list) list = await (await fetch(ROOT + 'offline.json', { cache: 'no-cache' })).json(); return list; }

// What is on the device: { part: { have, total, bytes, need } }
export async function status() {
  if (!supported) return null; const c = await caches.open(CACHE), S = await state(c); let L; try { L = await lists(); } catch (e) { return { want: S.want, parts: null, busy }; }
  const parts = {};
  for (const p of ['start', 'learn', 'looks']) { const F = L.parts[p]; let have = 0, need = 0; for (const [f, b, h] of F) if (S.got[f] === h) have++; else need += b; parts[p] = { have, total: F.length, bytes: F.reduce((s, x) => s + x[1], 0), need }; }
  const m = await caches.open('mcm-maia-v1').catch(() => null); let hv = 0, hb = 0, hn = 0; for (const [f, b] of L.parts.human) { hb += b; if (m && (await m.match(f))) { hv++; hn -= b; } hn += b; } parts.human = { have: hv, total: L.parts.human.length, bytes: hb, need: hn };
  try { const Champions = await champs(), k = await Champions.installed(), ct = await Champions.catalog(); parts.champions = { have: k * 100, total: 100, bytes: ct.bytes, need: k >= 1 ? 0 : ct.bytes * (1 - k) }; } catch (e) { /* leave it out */ }
  return { want: S.want, parts, busy };
}
// Bring one part up to date. Files that are already right are left alone; a stop or a lost connection keeps what arrived.
let line = Promise.resolve(); export const fill = (part, quiet) => { const p = line.then(() => fillNow(part, quiet)); line = p.catch(() => {}); if (!quiet) tell(); return p; };
async function fillNow(part, quiet) {
  busy = { part, done: 0, total: 1, quiet }; if (!quiet) tell();
  try {
    const L = await lists(), c = await caches.open(CACHE), S = await state(c);
    if (part === 'champions') { const Champions = await champs(); await Champions.ensure(); if ((await Champions.installed()) < 1) throw new Error('champions not complete'); return true; }
    if (part === 'human') { const m = await caches.open('mcm-maia-v1'); busy.total = L.parts.human.reduce((s, x) => s + x[1], 0); for (const [f, b] of L.parts.human) { if (!(await m.match(f))) { const r = await fetch(f); if (!r.ok) throw new Error(f); await m.put(f, r); } busy.done += b; if (!quiet) tell(); } return true; }
    if (!S.want.includes(part)) { S.want.push(part); await state(c, S); }
    const miss = L.parts[part].filter(([f, , h]) => S.got[f] !== h); busy.total = miss.reduce((s, x) => s + x[1], 0) || 1; let t = 0;
    const one = async ([f, b, h]) => { const r = await fetch(url(f), { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); const buf = await r.clone().arrayBuffer(); if (buf.byteLength === b) S.got[f] = h; await c.put(url(f), r); busy.done += b; if (!quiet && performance.now() - t > 150) { t = performance.now(); tell(); } };
    try { for (let i = 0; i < miss.length; i += 6) await Promise.all(miss.slice(i, i + 6).map(one)); } finally { await state(c, S); }
    return true;
  } finally { busy = null; if (!quiet) tell(); }
}
export async function start() {
  if (!supported) return; try { await navigator.serviceWorker.register(ROOT + 'sw.js', { updateViaCache: 'none' }); await navigator.serviceWorker.ready; ready = true; } catch (e) { return; }
  // Once the app has settled, quietly keep the chosen parts complete. Not on a data-saving connection.
  setTimeout(async () => { if ((navigator.connection || {}).saveData || !navigator.onLine) return; try { const S = await state(await caches.open(CACHE)); for (const p of S.want) await fill(p, true); tell(); } catch (e) { /* next visit */ } }, 9000);
}
const mb = (n) => (n / 1048576).toFixed(2) + ' MB';
export function card(st, icon) {
  if (!supported) return '<div class="card"><span class="p-micro">Use it without internet</span><p class="small">This browser cannot keep the app on the device.</p></div>';
  const P = st && st.parts, b = st && st.busy && !st.busy.quiet ? st.busy : null, all = P ? Object.values(P).reduce((s, x) => s + x.need, 0) : 0;
  const row = ([k, [n, d]]) => { const x = P && P[k]; if (!x) return ''; const ok = !x.need; return `<div class="grow"><span>${n}<br><span class="small">${d}</span></span>${b && b.part === k ? `<span class="s mono">${b.total > 1 ? (b.done / b.total * 100).toFixed(2) + '%' : 'loading'}</span>` : ok ? `<span class="s okt">Ready, ${mb(x.bytes)}</span>` : `<button class="p-btn" data-d="off" data-v="${k}" ${b ? 'disabled' : ''}>${icon('download')}${mb(x.need)}</button>`}</div>`; };
  return `<div class="card" data-win-title="Use it without internet"><span class="p-micro">Use it without internet</span><p class="small">${installed() ? 'Installed as an app on this device. ' : ''}Pick what to keep on this device. It is updated by itself whenever you are online.</p>
    ${P ? `<div class="glist" style="margin-top:8px">${Object.entries(PARTS).map(row).join('')}</div>` : '<p class="small">No internet right now: sizes cannot be shown. What you saved before keeps working.</p>'}
    <div class="acts">${canInstall() ? `<button class="p-btn primary" data-d="install">${icon('download')}Install as an app</button>` : ''}${P && all ? `<button class="p-btn accent-outline" data-d="offall" ${b ? 'disabled' : ''}>Keep everything, ${mb(all)}</button>` : ''}</div>
    ${!canInstall() && !installed() ? '<p class="small">To put it on your home screen: on Android and on a computer, the browser menu, then Install or Add to home screen. On an iPhone, Share, then Add to Home Screen.</p>' : ''}
    <p class="small">Still needs internet: loading your online games, masters' moves and the endgame tablebase.</p></div>`;
}
