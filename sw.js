// My Chess Mentor: works without internet. This worker keeps a copy of every file the app uses.
// Code, pages and data: always asked from the site first (so an update is never stuck), the copy only when there is no
// internet. Pictures, models, sounds and the engine: the copy at once, then checked for a newer one in the background.
// Files with their own store (Maia, Champions HD, graphics packs) pass straight through. Lists: offline.json, js/offline.js.
const CACHE = 'mcm-app-v1', OWN = /\/(vendor\/maia3\/|vendor\/onnxruntime\/.*\.wasm|assets\/champions\/.*\.(glb|jpg|webp|png)|assets\/packs\/.*\.(jpg|webp|hdr|png))/;
const SCOPE = new URL(self.registration.scope), CODE = /\.(html|js|mjs|css|json|webmanifest)$/, offline = new Set();   // pages opened from the copy stay on the copy, so files never mix
const keyOf = (u) => (u.pathname === SCOPE.pathname || u.pathname === SCOPE.pathname + 'index.html' ? SCOPE.href : u.origin + u.pathname);
self.addEventListener('install', (e) => e.waitUntil((async () => { 
  // the whole shell or nothing: a page without its code would be a blank page
  const c = await caches.open(CACHE), L = (await (await fetch(SCOPE.href + 'offline.json', { cache: 'no-cache' })).json()).parts.start.map((x) => x[0]).filter((f) => /\.(html|js|mjs|css|json|webmanifest|woff2|svg)$/.test(f));
  await Promise.all(L.map(async (f) => { const u = SCOPE.href + (f === 'index.html' ? '' : f), r = await fetch(u); if (!r.ok) throw new Error(f); await c.put(u, r); })); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('mcm-app-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
const tag = (r) => r.headers.get('etag') || r.headers.get('last-modified');
async function keep(key, r) { if (!r || !r.ok || r.type !== 'basic') return; try { await (await caches.open(CACHE)).put(key, r); } catch (e) { /* storage full: the app still works online */ } }
async function fresh(e, u, key) {   // site first
  const net = fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => { if (r.status >= 500) throw new Error('server ' + r.status); e.waitUntil(keep(key, r.clone())); return r; });
  const nav = e.request.mode === 'navigate', copy = () => caches.open(CACHE).then((c) => c.match(key));
  try {
    if (!nav) return await net;
    const hit = await copy(); if (!hit) return await net;
    return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 5000))]);
  } catch (err) { net.catch(() => {}); const hit = await copy(); if (hit) { if (nav && e.resultingClientId) offline.add(e.resultingClientId); return hit; } return nav ? new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:#050407;color:#eeedf2;font:18px system-ui;padding:40px">No internet, and this app has not been saved on this device yet. Open it once with internet.', { status: 503, headers: { 'content-type': 'text/html' } }) : Response.error(); }
}
async function copyFirst(e, u, key) {
  const c = await caches.open(CACHE), hit = await c.match(key), ask = () => fetch(u.href, { credentials: 'same-origin' });
  if (!hit) { const r = await ask(); e.waitUntil(keep(key, r.clone())); return r; }
  e.waitUntil(ask().then((r) => (r.ok && tag(r) !== tag(hit) ? keep(key, r) : null)).catch(() => {}));
  return hit;
}
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== SCOPE.origin || !u.pathname.startsWith(SCOPE.pathname) || q.headers.has('range') || u.pathname.endsWith('/offline.json')) return;
  const key = keyOf(u), code = q.mode === 'navigate' || CODE.test(u.pathname); if (!code && OWN.test(u.pathname)) return;
  const now = q.cache === 'no-cache' || q.cache === 'reload'; if (now && !code) return;   // js/offline.js fetches the new file itself
  if (code && (now || !offline.has(e.clientId))) e.respondWith(fresh(e, u, key)); else e.respondWith(copyFirst(e, u, key));
});
