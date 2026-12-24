// My Chess Mentor: every game you play or open here, kept for good in this browser's database (mcm-archive), with search,
// a star, a note and a PGN download. The last 60 also stay in localStorage with their engine review (app.js store.games).
const DB = 'mcm-archive'; let dbp = null, cache = null, cacheFor = '';
const db = () => (dbp ||= new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('games'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }).catch((e) => { dbp = null; throw e; }));
async function run(mode, f) { const d = await db(), t = d.transaction('games', mode), out = f(t.objectStore('games')); await new Promise((res, rej) => { t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error); }); return out && 'result' in out ? out.result : out; }
const span = (p) => IDBKeyRange.bound(p + ':', p + ':\uffff');
const head = (pgn, k) => { const m = pgn.match(new RegExp(`\\[${k} "([^"]*)"\\]`)); return m ? m[1] : ''; };
export function entry(id, pgn, source, title, now = Date.now(), first = '', me = '') {   // first: the opening name, if known; me: your colour or your username
  const w = head(pgn, 'White'), b = head(pgn, 'Black'), r = head(pgn, 'Result'), d = head(pgn, 'Date').replace(/\./g, '-'), same = d === new Date(now).toLocaleDateString('en-CA'), t = same || !/^\d{4}-\d\d-\d\d$/.test(d) ? now : new Date(d + 'T12:00').getTime();   // the day it was played
  const u = me.toLowerCase(), my = me === 'w' || me === 'b' ? me : w === 'Me' || (u && w.toLowerCase() === u) ? 'w' : b === 'Me' || (u && b.toLowerCase() === u) ? 'b' : null, res = !my || !/^(1-0|0-1|1\/2-1\/2)$/.test(r) ? '' : r === '1/2-1/2' ? 'D' : (r === '1-0') === (my === 'w') ? 'W' : 'L';
  return { id, pgn, source, title, t, my, res, opp: my === 'w' ? b : my === 'b' ? w : '', open: first, note: '', star: 0 };
}
export async function all(profile) { if (!cache || cacheFor !== profile) { cache = await run('readonly', (s) => s.getAll(span(profile))); cacheFor = profile; } return cache.sort((a, b) => b.t - a.t); }
export async function add(profile, e) { const L = await all(profile); if (L.some((x) => x.id === e.id)) return false; await run('readwrite', (s) => s.put(e, `${profile}:${e.id}`)); L.push(e); return true; }
export async function change(profile, id, ch) { const e = (await all(profile)).find((x) => x.id === id); if (!e) return; Object.assign(e, ch); await run('readwrite', (s) => s.put(e, `${profile}:${id}`)); }
export async function remove(profile, id) { const L = await all(profile), i = L.findIndex((x) => x.id === id); if (i < 0) return null; const [e] = L.splice(i, 1); await run('readwrite', (s) => s.delete(`${profile}:${id}`)); return e; }
export async function clear(profile) { cache = null; await run('readwrite', (s) => s.delete(span(profile))); }
export async function dump(profile) { try { return await all(profile); } catch (e) { return []; } }
export async function restore(profile, L) { await clear(profile); await run('readwrite', (s) => { (L || []).forEach((e) => { if (e && e.id && typeof e.pgn === 'string') s.put(e, `${profile}:${e.id}`); }); }); cache = null; }
export async function wipe() { try { if (dbp) (await dbp).close(); } catch (e) { /* not open */ } cache = dbp = null; return new Promise((res) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => res(); }); }
export function search(L, q, f) { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return L.filter((e) => (f === 'all' || (f === 'star' ? e.star : f === 'note' ? e.note : f === 'mine' ? e.source === 'play' : e.res === f)) && w.every((x) => `${e.title} ${e.open} ${e.note} ${e.opp}`.toLowerCase().includes(x))); }
export const pgnFile = (L) => L.map((e) => { const p = e.pgn.trim(); return e.note ? p.replace(/(\]\s*\n\s*\n|^)(?=[^[]*$)/, (m) => `${m}{${e.note.replace(/[{}]/g, ' ')}} `) : p; }).join('\n\n\n') + '\n';

// ---------- your year ----------
// games: [{ t (seconds), col, res, op (his rating or null), opn, open, plies }], days: { 'YYYY-MM-DD': points }
export function year(y, games, days, goal = 20, frozen = []) {
  const G = games.filter((g) => new Date(g.t * 1000).getFullYear() === y && g.res).sort((a, b) => a.t - b.t), n = G.length, W = G.filter((g) => g.res === 'W').length, D = G.filter((g) => g.res === 'D').length;
  const months = Array(12).fill(0); G.forEach((g) => { months[new Date(g.t * 1000).getMonth()]++; }); let run = 0, best = 0; G.forEach((g) => { run = g.res === 'W' ? run + 1 : 0; best = Math.max(best, run); });
  const top = (L, k) => { const m = {}; L.forEach((g) => { if (g[k]) (m[g[k]] ||= []).push(g); }); const e = Object.entries(m).sort((a, b) => b[1].length - a[1].length)[0]; return e ? { name: e[0], n: e[1].length, score: e[1].reduce((s, g) => s + (g.res === 'W' ? 1 : g.res === 'D' ? 0.5 : 0), 0) / e[1].length } : null; };
  const K = Object.keys(days).filter((k) => k.startsWith(y + '-')).sort(), met = [...new Set([...K.filter((k) => days[k] >= goal), ...frozen.filter((k) => k.startsWith(y + '-'))])].sort(); let ds = 0, db = 0, prev = 0; met.forEach((k) => { const t = Date.parse(k + 'T12:00Z'); ds = t - prev === 864e5 ? ds + 1 : 1; prev = t; db = Math.max(db, ds); });
  return { y, n, W, D, L: n - W - D, score: n ? (W + D / 2) / n : 0, months, winRun: best, bestWin: G.filter((g) => g.res === 'W' && g.op).sort((a, b) => b.op - a.op)[0] || null, longest: G.slice().sort((a, b) => b.plies - a.plies)[0] || null, white: top(G.filter((g) => g.col === 'w'), 'open'), black: top(G.filter((g) => g.col === 'b'), 'open'), rival: top(G, 'opn'), points: K.reduce((s, k) => s + days[k], 0), days: K.filter((k) => days[k] > 0).length, streak: db };
}
