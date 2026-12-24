// My Chess Mentor: My patterns, data. Downloads every public chess.com game of one player, one monthly archive at a
// time (chess.com does not limit serial requests; parallel ones can be refused), and keeps them in this browser's
// IndexedDB (localStorage is about 5 MB, too small). Finished months are downloaded once; later updates fetch only
// the last two months and any new ones. Nothing leaves the device.
const DB = 'mcm-patterns', VER = 1, STD = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const DRAWS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => { const d = r.result; ['games', 'pgn', 'months', 'scan'].forEach((s) => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function tx(store, mode, f) { const d = await db(), t = d.transaction(store, mode), out = f(t.objectStore(store)); await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); return out; }
const range = (user) => IDBKeyRange.bound(user + ':', user + ':￿');

export async function load(user) { return tx('games', 'readonly', (s) => req(s.getAll(range(user)))).then((p) => p); }
export async function pgnOf(user, id) { const d = await db(); return req(d.transaction('pgn').objectStore('pgn').get(user + ':' + id)); }
export async function months(user) { const d = await db(); return req(d.transaction('months').objectStore('months').getAll(range(user))); }
export async function scans(user) { const d = await db(); return req(d.transaction('scan').objectStore('scan').getAll(range(user))); }
export async function saveScan(user, rec) { return tx('scan', 'readwrite', (s) => s.put(rec, user + ':' + rec.id)); }
export async function clear(user) { for (const s of ['games', 'pgn', 'months', 'scan']) await tx(s, 'readwrite', (o) => o.delete(range(user))); }

// One compact record per game. Everything the statistics need, without the moves (those stay in the pgn store).
export function record(g, user) {
  if (g.rules !== 'chess' || !g.pgn) return null;
  if (g.initial_setup && g.initial_setup.split(' ')[0] !== STD) return null;
  const w = g.white.username.toLowerCase() === user, me = w ? g.white : g.black, op = w ? g.black : g.white;
  if (!w && g.black.username.toLowerCase() !== user) return null;
  const res = me.result === 'win' ? 'W' : DRAWS.has(me.result) ? 'D' : 'L';
  const how = res === 'W' ? op.result : me.result;
  const pgn = g.pgn, head = (k) => { const m = pgn.match(new RegExp(`\\[${k} "([^"]*)"\\]`)); return m ? m[1] : ''; };
  const body = pgn.replace(/^\[.*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ' ').replace(/\$\d+/g, ' ');
  const sans = body.split(/\s+/).filter((t) => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).map((t) => t.replace(/^\d+\.+/, ''));
  const [base, inc] = (g.time_control || '').includes('/') ? [0, 0] : (g.time_control || '0').split('+').map(Number);
  const clk = [...pgn.matchAll(/\[%clk (\d+):(\d+):([\d.]+)\]/g)].map((m) => +m[1] * 3600 + +m[2] * 60 + +m[3]);
  const mine = clk.filter((_, i) => (i % 2 === 0) === w);
  const slug = (g.eco || head('ECOUrl')).split('/openings/')[1] || '';
  return {
    id: g.uuid || g.url, url: g.url, t: g.end_time, tc: g.time_class, ctl: g.time_control, base: base || 0, inc: inc || 0, rated: !!g.rated,
    col: w ? 'w' : 'b', res, how, me: me.rating, op: op.rating, opn: op.username, eco: head('ECO'), slug,
    plies: sans.length, first: sans.slice(0, 16).join(' '),
    minClk: base && mine.length ? Math.min(...mine) / base : null, endClk: mine.length ? mine[mine.length - 1] : null,
    acc: g.accuracies ? g.accuracies[w ? 'white' : 'black'] : null, oacc: g.accuracies ? g.accuracies[w ? 'black' : 'white'] : null,
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  for (let k = 0; k < 2; k++) {
    const r = await fetch(url);
    if (r.status === 429) { await sleep(61000); continue; }
    if (r.status === 404 || r.status === 410) return null;
    if (!r.ok) throw new Error('chess.com answered ' + r.status);
    return r.json();
  }
  throw new Error('chess.com asked to slow down (429). Try again later.');
}

// ---------- Lichess: the same records from a Lichess account. Stored under "name@lichess" so both sites live side by side.
export const isLichess = (u) => /@lichess$/i.test(u || '');
export const fullUser = (name, site) => { name = (name || '').trim().toLowerCase().replace(/@lichess$/, ''); return name && site === 'lichess' ? name + '@lichess' : name; };
export const splitUser = (u) => (isLichess(u) ? { name: u.replace(/@lichess$/i, ''), site: 'lichess' } : { name: u || '', site: 'chesscom' });
export const siteName = (u) => (isLichess(u) ? 'Lichess' : 'chess.com');
// The site picker shown beside every username box.
export const siteSelect = (id, u) => `<select class="sel" id="${id}" aria-label="Site">${[['chesscom', 'chess.com'], ['lichess', 'Lichess']].map(([k, t]) => `<option value="${k}" ${splitUser(u).site === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const LI_SPEED = { ultraBullet: 'bullet', bullet: 'bullet', blitz: 'blitz', rapid: 'rapid', classical: 'rapid', correspondence: 'daily' };
const LI_LOSS = { mate: 'checkmated', resign: 'resigned', outoftime: 'timeout', timeout: 'abandoned' };
export function recordLichess(g, user) {
  const name = user.replace(/@lichess$/, '');
  if (g.variant !== 'standard' || !g.moves || ['aborted', 'noStart', 'created', 'started', 'unknownFinish'].includes(g.status)) return null;
  const W = g.players.white, B = g.players.black, wn = ((W.user || {}).name || '').toLowerCase(), bn = ((B.user || {}).name || '').toLowerCase();
  const w = wn === name; if (!w && bn !== name) return null;
  const me = w ? W : B, op = w ? B : W, col = w ? 'white' : 'black';
  if (!op.rating || !op.user) return null;   // games against the Lichess computer or anonymous players have no rating to compare
  const res = !g.winner ? 'D' : g.winner === col ? 'W' : 'L';
  const how = res === 'D' ? (g.status === 'stalemate' ? 'stalemate' : g.status === 'outoftime' ? 'timevsinsufficient' : g.status === 'insufficientMaterialClaim' ? 'insufficient' : 'agreed') : LI_LOSS[g.status] || 'lose';
  const sans = g.moves.split(' ').filter(Boolean), base = g.clock ? g.clock.initial : 0, inc = g.clock ? g.clock.increment : 0;
  const mine = (g.clocks || []).filter((_, i) => (i % 2 === 0) === w).map((c) => c / 100);
  const slug = g.opening && g.opening.name ? g.opening.name.replace(/[:,']/g, '').replace(/\s+/g, '-') : '';
  return {
    id: 'li-' + g.id, url: 'https://lichess.org/' + g.id + (w ? '' : '/black'), t: Math.round((g.lastMoveAt || g.createdAt) / 1000), tc: LI_SPEED[g.speed] || 'rapid',
    ctl: base ? base + '+' + inc : '-', base, inc, rated: !!g.rated, src: 'lichess',
    col: w ? 'w' : 'b', res, how, me: me.rating, op: op.rating, opn: op.user.name, eco: (g.opening || {}).eco || '', slug,
    plies: sans.length, first: sans.slice(0, 16).join(' '),
    minClk: base && mine.length ? Math.min(...mine) / base : null, endClk: mine.length ? mine[mine.length - 1] : null,
    acc: (me.analysis || {}).accuracy ?? null, oacc: (op.analysis || {}).accuracy ?? null,
  };
}
// Lichess streams every game in one answer (about 20 games a second without an account), newest first. Later updates
// ask only for games after the newest one stored.
async function syncLichess(user, onProgress, stop, opts = {}) {
  const name = user.replace(/@lichess$/, '');
  const prof = await fetch('https://lichess.org/api/user/' + encodeURIComponent(name));
  if (prof.status === 404) throw new Error('No Lichess player named ' + name + '.');
  if (prof.status === 429) throw new Error('Lichess asked to slow down. Try again in a minute.');
  const info = prof.ok ? await prof.json() : {};
  if (info.disabled || info.tosViolation) throw new Error('This Lichess account is closed.');
  const have = await load(user), newest = have.reduce((m, r) => Math.max(m, r.t), 0);
  const q = new URLSearchParams({ pgnInJson: 'true', clocks: 'true', opening: 'true', accuracy: 'true', moves: 'true', perfType: 'ultraBullet,bullet,blitz,rapid,classical,correspondence' });
  if (newest) q.set('since', String(newest * 1000 + 1000));
  else if (opts.sinceMonths) q.set('since', String(Date.now() - opts.sinceMonths * 30.44 * 86400000));
  const total = newest || opts.sinceMonths ? 0 : ((info.count || {}).all || 0);   // unknown for a date window or an update
  const r = await fetch('https://lichess.org/api/games/user/' + encodeURIComponent(name) + '?' + q, { headers: { Accept: 'application/x-ndjson' } });
  if (r.status === 429) throw new Error('Lichess asked to slow down. Try again in a minute.');
  if (!r.ok) throw new Error('Lichess answered ' + r.status);
  const rd = r.body.getReader(), dec = new TextDecoder();
  let buf = '', seen = 0, added = 0, batch = [], stopped = false; const monthsSeen = new Map();
  const flush = async () => {
    if (!batch.length) return;
    const recs = batch; batch = [];
    await tx('games', 'readwrite', (s) => recs.forEach(([, x]) => s.put(x, user + ':' + x.id)));
    await tx('pgn', 'readwrite', (s) => recs.forEach(([g, x]) => s.put(g.pgn, user + ':' + x.id)));
    added += recs.length;
    if (onProgress) onProgress(seen, total ? Math.max(total, seen) : 0, added);
  };
  for (;;) {
    if (stop && stop()) { stopped = true; rd.cancel(); break; }
    const { value, done } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
      let g; try { g = JSON.parse(line); } catch (e) { continue; }
      seen++; const x = recordLichess(g, user);
      if (x) { batch.push([g, x]); const d = new Date(x.t * 1000), ym = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); monthsSeen.set(ym, (monthsSeen.get(ym) || 0) + 1); }
    }
    if (batch.length >= 100) await flush();
  }
  await flush();
  // Months are kept for the "updated" line only; Lichess needs no per-month bookkeeping.
  await tx('months', 'readwrite', (s) => monthsSeen.forEach((n, ym) => s.put({ ym, n, done: true, at: Date.now() }, user + ':' + ym)));
  return { stopped, added, months: (await months(user)).length, lichess: true };
}

// Download what is missing. onProgress(done, total, games); stop() returns true to stop between months.
// opts.sinceMonths: only download that many most recent months (for opponents with very long histories).
export async function sync(user, onProgress, stop, opts = {}) {
  user = user.toLowerCase();
  if (isLichess(user)) return syncLichess(user, onProgress, stop, opts);
  const a = await getJson('https://api.chess.com/pub/player/' + encodeURIComponent(user) + '/games/archives');
  if (!a) throw new Error('No chess.com player named ' + user + '.');
  const have = new Map((await months(user)).map((m) => [m.ym, m]));
  const now = new Date(), cut = now.getUTCFullYear() * 12 + now.getUTCMonth() - 1;   // this month and last month stay open
  const list = (a.archives || []).map((u) => { const m = u.match(/(\d{4})\/(\d{2})$/); return { u, ym: m[1] + '-' + m[2], k: +m[1] * 12 + (+m[2] - 1) }; });
  const since = opts.sinceMonths ? now.getUTCFullYear() * 12 + now.getUTCMonth() - opts.sinceMonths + 1 : -Infinity;
  const todo = list.filter((m) => m.k >= since && (!(have.get(m.ym) || {}).done || m.k >= cut));
  let added = 0;
  for (let i = 0; i < todo.length; i++) {
    if (stop && stop()) return { stopped: true, added, months: list.length };
    const m = todo[i], d = await getJson(m.u), games = (d && d.games) || [];
    const recs = games.map((g) => [g, record(g, user)]).filter((x) => x[1]);
    await tx('games', 'readwrite', (s) => recs.forEach(([, r]) => s.put(r, user + ':' + r.id)));
    await tx('pgn', 'readwrite', (s) => recs.forEach(([g, r]) => s.put(g.pgn, user + ':' + r.id)));
    await tx('months', 'readwrite', (s) => s.put({ ym: m.ym, n: recs.length, done: m.k < cut, at: Date.now() }, user + ':' + m.ym));
    added += recs.length;
    if (onProgress) onProgress(i + 1, todo.length, added);
  }
  return { stopped: false, added, months: list.length };
}

// Backup and restore: every stored game (records and PGN) of one player, as plain arrays.
export async function exportPlayer(user) {
  const d = await db(), get = (s) => req(d.transaction(s).objectStore(s).getAll(range(user)));
  return { user, games: await get('games'), pgn: await get('pgn'), months: await get('months') };
}
export async function importPlayer(p) {
  const u = p.user;
  await tx('games', 'readwrite', (s) => p.games.forEach((r) => s.put(r, u + ':' + r.id)));
  await tx('pgn', 'readwrite', (s) => p.games.forEach((r, i) => { if (p.pgn[i] != null) s.put(p.pgn[i], u + ':' + r.id); }));
  await tx('months', 'readwrite', (s) => (p.months || []).forEach((m) => s.put(m, u + ':' + m.ym)));
}
export async function players() {
  const d = await db(), keys = await req(d.transaction('games').objectStore('games').getAllKeys()), n = {};
  keys.forEach((k) => { const u = String(k).split(':')[0]; n[u] = (n[u] || 0) + 1; });
  return n;
}
export async function deleteAll() { try { if (dbp) (await dbp).close(); } catch (e) { /* not open */ } dbp = null; return new Promise((res) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => res(); }); }
