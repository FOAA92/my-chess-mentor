// My Chess Mentor: a tree of moves with side lines, notes and signs, and its PGN form. No page code in here (tested in node).
// Node: { san, uci, fen, kids: [], up, note, nag }. The first child is the main line.
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const NAGS = { 1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!' };
export function makeTree(ChessCtor, fen) {
  const f = fen || START; const root = { san: null, uci: null, fen: f, kids: [], up: null, note: '', nag: 0 };
  return { root, start: f, head: {} };
}
export function play(ChessCtor, node, move) {   // move: SAN, or { from, to, promotion }. Returns the child (old or new), or null.
  const g = new ChessCtor(node.fen), m = g.move(move, { sloppy: true }); if (!m) return null; const uci = m.from + m.to + (m.promotion || '');
  let k = node.kids.find((x) => x.uci === uci); if (!k) { k = { san: m.san, uci, fen: g.fen(), kids: [], up: node, note: '', nag: 0 }; node.kids.push(k); } return k;
}
export const pathOf = (n) => { const o = []; for (; n && n.up; n = n.up) o.unshift(n); return o; };
export const ply = (n) => { const p = n.fen.split(' '); return (+p[5] - 1) * 2 + (p[1] === 'b' ? 1 : 0); };   // half-moves played when the position arose
export const label = (n, first) => { const p = n.up.fen.split(' '); return p[1] === 'w' ? `${p[5]}.` : first ? `${p[5]}...` : ''; };
export function promote(n) { for (; n && n.up; n = n.up) { const K = n.up.kids; K.splice(K.indexOf(n), 1); K.unshift(n); } }
export function remove(n) { if (!n.up) return n; const K = n.up.kids; K.splice(K.indexOf(n), 1); return n.up; }
export function count(n) { return n.kids.reduce((s, k) => s + 1 + count(k), 0); }

export function toPgn(T, head = {}) {
  const H = { Event: 'Analysis', ...T.head, ...head }; if (T.start !== START) { H.SetUp = '1'; H.FEN = T.start; } H.Result = H.Result || '*';
  const esc = (t) => t.replace(/[{}]/g, ' ').trim();
  const one = (k, first) => `${label(k, first)}${label(k, first) ? ' ' : ''}${k.san}${k.nag ? ` $${k.nag}` : ''}${k.note ? ` {${esc(k.note)}}` : ''}`;
  const walk = (n, first) => { const out = []; let f = first;
    for (;;) { const [a, ...rest] = n.kids; if (!a) break; out.push(one(a, f)); f = !!a.note; rest.forEach((r) => { out.push(`(${[one(r, true), walk(r, !!r.note)].filter(Boolean).join(' ')})`); f = true; }); n = a; } return out.join(' '); };
  return Object.entries(H).map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + '\n\n' + (T.root.note ? `{${esc(T.root.note)}} ` : '') + (walk(T.root, true) ? walk(T.root, true) + ' ' : '') + H.Result;
}
export function fromPgn(ChessCtor, text) {   // returns the tree; throws with a readable reason
  const head = {}; let body = String(text).replace(/\r/g, '').replace(/^\s*\[(\w+)\s+"([^"]*)"\]\s*$/gm, (_, k, v) => { head[k] = v; return ''; });
  const fen = head.FEN; if (fen && !new ChessCtor().validate_fen(fen).valid) throw new Error('The starting position in this game is not valid.');
  const T = makeTree(ChessCtor, fen); T.head = head; delete T.head.FEN; delete T.head.SetUp;
  const tok = body.match(/\{[^}]*\}|;[^\n]*|\(|\)|\$\d+|[^\s(){}]+/g) || []; let n = T.root, stack = [], bad = null;
  for (const t of tok) {
    if (t[0] === '{' || t[0] === ';') { const c = t.replace(/^[{;]|\}$/g, '').replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(); if (c) n.note = n.note ? n.note + ' ' + c : c; continue; }
    if (t === '(') { stack.push(n); n = n.up || n; continue; } if (t === ')') { n = stack.pop() || n; continue; }
    if (t[0] === '$') { n.nag = +t.slice(1) <= 6 ? +t.slice(1) : n.nag; continue; }
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) { if (!stack.length) T.head.Result = t; continue; }
    let s = t.replace(/^\d+\.+/, ''); if (!s || /^\d+$/.test(s) || /^\.+$/.test(s)) continue; const sign = /[!?]+$/.exec(s); if (sign) s = s.slice(0, -sign[0].length); s = s.replace(/0-0-0/, 'O-O-O').replace(/0-0/, 'O-O');
    const k = play(ChessCtor, n, s); if (!k) { bad = t; break; } if (sign) k.nag = +Object.keys(NAGS).find((x) => NAGS[x] === sign[0]) || 0; n = k;
  }
  if (bad && !T.root.kids.length) throw new Error(`This text has no moves I can read (stopped at "${bad.slice(0, 20)}").`); T.stopped = bad; return T;
}
// Saved form: the PGN keeps everything, so one text is enough.
// Is a set-up position playable? Returns a reason, or null when it is fine.
export function problem(ChessCtor, fen) {
  const pl = fen.split(' ')[0], n = (c) => pl.split(c).length - 1; if (n('K') !== 1 || n('k') !== 1) return 'Each side needs exactly one king.';
  const rows = pl.split('/'); if (/p/i.test(rows[0]) || /p/i.test(rows[7])) return 'Pawns cannot stand on the first or the last row.';
  if (n('P') > 8 || n('p') > 8) return 'A side cannot have more than 8 pawns.';
  const v = new ChessCtor().validate_fen(fen); if (!v.valid) return 'The position is not valid: ' + v.error; const p = fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; const g = new ChessCtor(p.join(' ')); if (g.in_check()) return `${p[1] === 'w' ? 'White' : 'Black'} is in check, but it is not their move. Change who moves, or move a piece.`;
  return null;
}
