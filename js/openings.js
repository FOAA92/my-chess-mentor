// My Chess Mentor: opening repertoire. Built-in sets (public master moves) plus sets you import (stay on this
// device). Each line has a spaced-repetition box; a line counts as mastered after two clean runs in a row.
const PROG = 'mcm.openings.v1', USER = 'mcm.openings.user.v1', DAY = 86400000, GAPS = [1, 3, 7, 14, 30, 60];
let builtin = null;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') || d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };

export async function sets() {
  if (!builtin) { try { builtin = (await (await fetch('data/openings_builtin.json')).json()).sets; } catch (e) { builtin = []; } }
  const mine = read(USER, []);
  return [...mine, ...builtin].map((s) => ({ ...s, lines: s.lines.map((l, i) => ({ ...l, id: `${s.id}:${i}`, avoid: /\bAVOID\b/i.test(l.name) })) }));
}
export function progress() { return read(PROG, {}); }
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
export function lineState(id, P = progress()) { return P[id] || null; }
export const isDue = (st, now = Date.now()) => !!st && st.due <= now;
export const isMastered = (st) => !!st && st.streak >= 2;
export function stats(set, P = progress()) {
  const ls = set.lines.filter((l) => !l.avoid), now = Date.now();
  return { total: ls.length, learned: ls.filter((l) => P[l.id]).length, mastered: ls.filter((l) => isMastered(P[l.id])).length, due: ls.filter((l) => isDue(P[l.id], now)).length };
}
// After Learn: due tomorrow. After a drill run: a clean run moves the line up a box; a miss sends it back to box 0.
export function grade(id, clean) {
  const P = progress(), st = P[id] || { box: -1, streak: 0, runs: 0 };
  st.runs++; if (clean) { st.box = Math.min(GAPS.length - 1, st.box + 1); st.streak++; } else { st.box = 0; st.streak = 0; }
  st.due = today() + GAPS[Math.max(0, st.box)] * DAY; st.last = Date.now(); P[id] = st; write(PROG, P); return st;
}
export function learned(id) { const P = progress(); if (!P[id]) { P[id] = { box: -1, streak: 0, runs: 0, due: today() + DAY, last: Date.now() }; write(PROG, P); } }
export function gapText(st) { if (!st) return 'not learned'; const d = Math.round((st.due - today()) / DAY); return d <= 0 ? 'due now' : d === 1 ? 'tomorrow' : `in ${d} days`; }
// The next line to drill: due lines first (oldest first), then learned lines never drilled. Never "avoid" lines.
export function nextDue(set, P = progress()) {
  const now = Date.now(), ls = set.lines.filter((l) => !l.avoid && P[l.id]);
  return ls.filter((l) => isDue(P[l.id], now)).sort((a, b) => P[a.id].due - P[b.id].due)[0] || null;
}
export function dueAll(all, P = progress()) { return all.reduce((n, s) => n + stats(s, P).due, 0); }

// ---------- import (stays on this device) ----------
function pgnGames(text) {
  return text.replace(/\r/g, '').split(/\n(?=\[Event )/).map((g) => g.trim()).filter((g) => g.startsWith('['));
}
function parseGame(g) {
  const tag = (k) => (new RegExp(`\\[${k} "([^"]*)"\\]`).exec(g) || [])[1] || '';
  let body = g.replace(/^\[.*\]\s*$/gm, '').trim();
  const note = ((/\{([^}]*)\}/.exec(body) || [])[1] || '').trim();
  body = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  while (/\([^()]*\)/.test(body)) body = body.replace(/\([^()]*\)/g, ' ');
  const moves = body.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter((t) => t && !/^(\*|1-0|0-1|1\/2-1\/2)$/.test(t)).map((t) => t.replace(/[!?]+$/, ''));
  const side = /repertoire|^me$/i.test(tag('Black')) && !/repertoire/i.test(tag('White')) ? 'b' : 'w';
  return { name: tag('Event') || moves.slice(0, 6).join(' '), moves, note, side };
}
function valid(moves) { const c = new Chess(); for (const m of moves) if (!c.move(m, { sloppy: true })) return false; return moves.length > 0; }
// Reads a PGN, a JSON list of sets or the old trainer page. Returns the sets without saving them.
export function parseText(text) {
  const added = [];
  const json = /<script[^>]*id="data"[^>]*>([\s\S]*?)<\/script>/.exec(text);
  if (json || /^\s*\[\s*\{/.test(text)) {
    const arr = JSON.parse(json ? json[1] : text);
    arr.forEach((s) => added.push({ id: 'my-' + s.id, name: s.name, color: s.color || 'w', source: 'import', lines: s.lines.filter((l) => valid(l.moves)).map((l) => ({ name: l.name, moves: l.moves, note: l.note || '', eval: l.eval || '' })) }));
  } else {
    const games = pgnGames(text).map(parseGame).filter((g) => valid(g.moves));
    if (!games.length) throw new Error('No games found in that file.');
    const groups = {};
    games.forEach((g) => { const key = (g.name.split(/\s+/)[0] || 'Lines') + ' (' + (g.side === 'w' ? 'White' : 'Black') + ')'; (groups[key] = groups[key] || { side: g.side, lines: [] }).lines.push(g); });
    Object.entries(groups).forEach(([name, G]) => added.push({ id: 'my-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name: name + ', mine', color: G.side, source: 'import',
      lines: G.lines.map((g) => ({ name: g.name.replace(/^\S+\s+\d+\s+/, ''), moves: g.moves, note: g.note })) }));
  }
  if (!added.length) throw new Error('Nothing to import in that file.');
  return added;
}
export function importText(text) {
  const mine = read(USER, []), added = parseText(text);
  added.forEach((s) => { const i = mine.findIndex((m) => m.id === s.id); moveProgress(s.id, i >= 0 ? mine[i].lines : [], s.lines); if (i >= 0) mine[i] = s; else mine.unshift(s); });
  write(USER, mine); return added;
}
// Line ids are set:index. When a set is replaced, progress follows the moves: a line that is still there keeps its boxes
// wherever it now stands, a new or changed line starts fresh.
function moveProgress(setId, before, after) {
  const P = progress(), old = {}; before.forEach((l, i) => { const st = P[`${setId}:${i}`]; if (st) old[l.moves.join(' ')] = st; });
  clearProgress(P, setId); after.forEach((l, i) => { const st = old[l.moves.join(' ')]; if (st) P[`${setId}:${i}`] = st; }); write(PROG, P);
}
function clearProgress(P, setId) { Object.keys(P).forEach((k) => { if (k.slice(0, k.lastIndexOf(':')) === setId) delete P[k]; }); }
// When one line is deleted, the progress of the lines after it moves up with them.
export function dropLineProgress(setId, idx, count) {
  const P = progress(); for (let i = idx; i < count; i++) { const nx = P[`${setId}:${i + 1}`]; if (i + 1 < count && nx) P[`${setId}:${i}`] = nx; else delete P[`${setId}:${i}`]; } write(PROG, P);
}
export function removeSet(id) { write(USER, read(USER, []).filter((s) => s.id !== id)); const P = progress(); clearProgress(P, id); write(PROG, P); }

// Masters' moves at a position (Lichess explorer). Returns [{san, share, score}] or null when offline.
const exCache = {};
export async function masters(fen) {
  if (exCache[fen]) return exCache[fen];
  try {
    const d = await (await fetch('https://explorer.lichess.ovh/masters?moves=4&topGames=0&fen=' + encodeURIComponent(fen))).json();
    const tot = d.white + d.draws + d.black;
    return (exCache[fen] = { total: tot, moves: d.moves.map((m) => { const n = m.white + m.draws + m.black; return { san: m.san, games: n, share: n / tot * 100, white: m.white / n * 100, draws: m.draws / n * 100, black: m.black / n * 100 }; }) });
  } catch (e) { return null; }
}
