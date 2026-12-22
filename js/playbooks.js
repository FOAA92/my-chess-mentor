// My Chess Mentor: playbooks. A playbook is your own opening book: chapters of lines, a plan and traps for each.
// Anyone can make several (a tournament one, a fun one). Lines live as opening sets (js/openings.js), so Drill in
// Train works on them too. Everything stays on this device (localStorage mcm.playbooks.v1); export and import as a file.
import * as O from './openings.js';

const KEY = 'mcm.playbooks.v1', USER = 'mcm.openings.user.v1';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') || d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'x';

export const all = () => read(KEY, []);
const save = (list) => write(KEY, list);
export const get = (id) => all().find((p) => p.id === id) || null;
function put(pb) { const list = all(), i = list.findIndex((p) => p.id === pb.id); if (i >= 0) list[i] = pb; else list.unshift(pb); save(list); return pb; }

// ----- the lines of a chapter are an opening set in the Train store -----
const userSets = () => read(USER, []);
export const setOf = (ch) => userSets().find((s) => s.id === ch.setId) || null;
function writeSet(set) { const L = userSets(), i = L.findIndex((s) => s.id === set.id); if (i >= 0) L[i] = set; else L.unshift(set); write(USER, L); }
const dropSet = (id) => O.removeSet(id);

export function create(name, note = '') { return put({ id: 'pb-' + uid(), name: name || 'My playbook', note, created: Date.now(), chapters: [] }); }
export function rename(id, name, note) { const pb = get(id); if (!pb) return; pb.name = name || pb.name; if (note !== undefined) pb.note = note; put(pb); }
export function remove(id) { const pb = get(id); if (!pb) return; pb.chapters.forEach((c) => dropSet(c.setId)); save(all().filter((p) => p.id !== id)); }
export function duplicate(id) {
  const pb = get(id); if (!pb) return null;
  const copy = { ...pb, id: 'pb-' + uid(), name: pb.name + ' (copy)', created: Date.now(), chapters: [] };
  put(copy); pb.chapters.forEach((c) => { const s = setOf(c); addChapter(copy.id, { name: c.name, color: c.color, plan: c.plan, traps: c.traps, lines: s ? s.lines : [] }); });
  return get(copy.id);
}
// A chapter: name, colour, plan, traps, lines [{name, moves[], note}].
export function addChapter(pbId, ch) {
  const pb = get(pbId); if (!pb) return null;
  const id = 'ch-' + uid(), setId = `my-${pbId}-${slug(ch.name)}-${id.slice(-4)}`;
  writeSet({ id: setId, name: `${ch.name} (${pb.name})`, color: ch.color || 'w', source: 'import', playbook: pbId, lines: (ch.lines || []).filter((l) => valid(l.moves)).map((l) => ({ name: l.name || l.moves.slice(0, 8).join(' '), moves: l.moves, note: l.note || '' })) });
  pb.chapters.push({ id, name: ch.name, color: ch.color || 'w', plan: ch.plan || '', traps: ch.traps || '', setId }); put(pb); return id;
}
export function editChapter(pbId, chId, ch) {
  const pb = get(pbId); if (!pb) return; const c = pb.chapters.find((x) => x.id === chId); if (!c) return;
  Object.assign(c, { name: ch.name ?? c.name, plan: ch.plan ?? c.plan, traps: ch.traps ?? c.traps, color: ch.color ?? c.color }); put(pb);
  const s = setOf(c); if (s) { s.name = `${c.name} (${pb.name})`; s.color = c.color; writeSet(s); }
}
export function removeChapter(pbId, chId) { const pb = get(pbId); if (!pb) return; const c = pb.chapters.find((x) => x.id === chId); if (c) dropSet(c.setId); pb.chapters = pb.chapters.filter((x) => x.id !== chId); put(pb); }
export function moveChapter(pbId, chId, d) { const pb = get(pbId); if (!pb) return; const i = pb.chapters.findIndex((x) => x.id === chId), j = i + d; if (i < 0 || j < 0 || j >= pb.chapters.length) return; [pb.chapters[i], pb.chapters[j]] = [pb.chapters[j], pb.chapters[i]]; put(pb); }
export function addLine(pbId, chId, line) {
  const pb = get(pbId), c = pb && pb.chapters.find((x) => x.id === chId), s = c && setOf(c); if (!s || !valid(line.moves)) return false;
  const key = line.moves.join(' '); if (s.lines.some((l) => l.moves.join(' ') === key)) return false;
  s.lines.push({ name: line.name || line.moves.slice(0, 8).join(' '), moves: line.moves, note: line.note || '' }); writeSet(s); return true;
}
export function removeLine(pbId, chId, idx) { const pb = get(pbId), c = pb && pb.chapters.find((x) => x.id === chId), s = c && setOf(c); if (!s) return; O.dropLineProgress(s.id, idx, s.lines.length); s.lines.splice(idx, 1); writeSet(s); }

function valid(moves) { if (!moves || !moves.length) return false; const c = new Chess(); return moves.every((m) => !!c.move(m, { sloppy: true })); }

// ----- templates: written for the app from public opening theory and the masters' most played moves -----
let TPL = null;
export async function templates() { if (!TPL) { try { TPL = await (await fetch('data/playbook_templates.json')).json(); } catch (e) { TPL = []; } } return TPL; }
export async function fromTemplate(tid, name) {
  const t = (await templates()).find((x) => x.id === tid); if (!t) return null;
  const sets = await O.sets(), pb = create(name || t.name, t.note);
  for (const ch of t.chapters) { const s = ch.set ? sets.find((x) => x.id === ch.set) : null; addChapter(pb.id, { ...ch, lines: ch.lines || (s ? s.lines.map((l) => ({ name: l.name, moves: l.moves, note: l.note })) : []) }); }
  return get(pb.id);
}

// ----- file: export one playbook, import a playbook file or a PGN (one chapter per opening name) -----
export function exportOne(id) {
  const pb = get(id); if (!pb) return null;
  return { app: 'My Chess Mentor', kind: 'playbook', version: 1, name: pb.name, note: pb.note, chapters: pb.chapters.map((c) => { const s = setOf(c); return { name: c.name, color: c.color, plan: c.plan, traps: c.traps, lines: s ? s.lines : [] }; }) };
}
export function importFile(text, fallbackName = 'Imported playbook') {
  const t = text.trim();
  if (t.startsWith('{')) {
    const d = JSON.parse(t); if (d.kind !== 'playbook' || !Array.isArray(d.chapters)) throw new Error('That file is not a playbook.');
    const pb = create(d.name || fallbackName, d.note || ''); d.chapters.forEach((c) => addChapter(pb.id, c)); return get(pb.id);
  }
  const added = O.parseText(text);   // PGN or Chess-Trainer.html: one chapter per set it finds
  const pb = create(fallbackName.replace(/\.(pgn|html?|txt)$/i, ''), '');
  added.forEach((s) => { addChapter(pb.id, { name: s.name.replace(/, mine$/, ''), color: s.color, lines: s.lines }); });
  return get(pb.id);
}

// ----- your games against a chapter: where did the game leave the book, and who left it? -----
// lines: [[san...]], recs: My patterns records (col, res, first = first 16 half-moves). Pure, testable in node.
export function checkGames(lines, color, recs) {
  const L = lines.map((m) => m.slice()).filter((m) => m.length);
  if (!L.length) return null;
  const root = rootLen(L);
  const rootKey = L[0].slice(0, root).join(' ');
  const games = recs.filter((r) => r.col === color && r.first && r.first.split(' ').slice(0, root).join(' ') === rootKey);
  const out = { root: L[0].slice(0, root), games: games.length, score: 0, followed: 0, mine: {}, theirs: {} };
  const sc = (r) => (r.res === 'W' ? 1 : r.res === 'D' ? 0.5 : 0);
  games.forEach((r) => {
    out.score += sc(r);
    const g = r.first.split(' ');
    for (let i = root; i < g.length; i++) {
      const pre = g.slice(0, i).join(' '), next = new Set(L.filter((m) => m.length > i && m.slice(0, i).join(' ') === pre).map((m) => m[i]));
      if (!next.size) { out.followed++; return; }                 // every line of the book ended here: game stayed in book
      if (next.has(g[i])) continue;
      const myTurn = (i % 2 === 0) === (color === 'w'), key = pre + '|' + g[i], bucket = myTurn ? out.mine : out.theirs;
      const b = bucket[key] || (bucket[key] = { at: i, before: g.slice(0, i), played: g[i], book: [...next], n: 0, pts: 0 });
      b.n++; b.pts += sc(r); return;
    }
    out.followed++;
  });
  const top = (o) => Object.values(o).sort((a, b) => b.n - a.n);
  out.mine = top(out.mine); out.theirs = top(out.theirs);
  return out;
}
export const rootOf = (lines) => { const L = lines.filter((m) => m.length); return L.length ? L[0].slice(0, rootLen(L)) : []; };
// Where a chapter starts: the moves all its lines share (none, when the lines start with different moves). A chapter with
// one line has nothing to compare with, so it starts after 5 half-moves, where most openings have their name.
function rootLen(L) {
  let n = L[0].length; L.forEach((m) => { let k = 0; while (k < n && k < m.length && m[k] === L[0][k]) k++; n = k; });
  if (L.every((m) => m.join(' ') === L[0].join(' '))) n = Math.max(0, Math.min(5, n - 2));
  return Math.min(n, 16);
}

// ----- holes: opponent replies that masters often play and the chapter has no answer to -----
// masters(fen): js/openings.js masters(). Walks every position of the chapter where the opponent moves, most likely first.
export async function findHoles(lines, color, masters, { minShare = 8, minGames = 25, maxPos = 40, onStep } = {}) {
  const L = lines.filter((m) => m.length), root = rootOf(L).length; if (!L.length) return null;
  const nodes = new Map();   // position (as moves) -> your book's next moves
  L.forEach((m) => { for (let i = root; i < m.length; i++) if ((i % 2 === 0) !== (color === 'w')) { const k = m.slice(0, i).join(' '); (nodes.get(k) || nodes.set(k, new Set()).get(k)).add(m[i]); } });
  const reach = new Map(), out = []; let looked = 0, offline = false;
  const queue = [...nodes.keys()].sort((a, b) => a.split(' ').length - b.split(' ').length);
  const plain = (s) => s.replace(/[+#!?]/g, '');
  for (const k of queue) {
    if (looked >= maxPos) break;
    const mv = k ? k.split(' ') : [], c = new Chess(); mv.forEach((m) => c.move(m, { sloppy: true }));
    let p = 100; for (const [pre, r] of reach) if ((k + ' ').startsWith(pre + ' ')) p = Math.min(p, r);   // how often a game gets here
    if (p < 2) continue;
    const d = await masters(c.fen()); if (!d) { offline = true; break; } looked++; if (onStep) onStep(looked, Math.min(queue.length, maxPos));
    if (d.total < minGames) continue; const book = new Set([...nodes.get(k)].map(plain));
    d.moves.forEach((x) => { const at = [...mv, x.san].join(' '); if (book.has(plain(x.san))) reach.set(at, p * x.share / 100); else if (x.share >= minShare) out.push({ before: mv, san: x.san, share: x.share, games: x.games, often: p * x.share / 100 }); });
    await new Promise((r) => setTimeout(r, 120));
  }
  out.sort((a, b) => b.often - a.often); return { holes: out, looked, total: queue.length, offline, root: L[0].slice(0, root) };
}
// A line that answers a hole: your side and his follow the masters' most played moves, and it ends on your move.
export async function fillHole(h, color, masters, plies = 7) {
  const c = new Chess(), moves = []; [...h.before, h.san].forEach((m) => { moves.push(c.move(m, { sloppy: true }).san); });
  for (let i = 0; i < plies; i++) { const d = await masters(c.fen()); if (!d || !d.moves.length || d.total < 5) break; moves.push(c.move(d.moves[0].san, { sloppy: true }).san); }
  while (moves.length > h.before.length + 1 && (moves.length % 2 === 1) !== (color === 'w')) moves.pop();
  return moves.length > h.before.length + 1 ? moves : null;
}
