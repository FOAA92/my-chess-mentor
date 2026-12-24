// My Chess Mentor: the ladder of computer opponents from about 400 to 2400, and other positions to start from (a head
// start, small games for beginners, shuffled pieces). Results in localStorage mcm.climb.v1.
// Below 600 the human-like model has no level of its own, so the first two also play a random move now and then; how
// often was measured with games between them (tools/measure_climb.mjs).
const KEY = 'mcm.climb.v1';
export const CLIMB = [
  { id: 'c400', elo: 400, piece: 'p', name: 'Just learned the rules', slip: 0.05, randomness: 0.8, attack: 0, note: 'Moves the pieces correctly and forgets most of the rest. A good first win.' },
  { id: 'c500', elo: 500, piece: 'p', name: 'Takes everything', slip: 0.02, randomness: 0.65, attack: 0.8, note: 'If something can be taken, it gets taken. Offer it a poisoned pawn.' },
  { id: 'c600', elo: 600, piece: 'p', name: 'Beginner', randomness: 0.6, attack: 0, note: 'Knows the openings by name and leaves pieces hanging.' },
  { id: 'c800', elo: 800, piece: 'n', name: 'Early queen', randomness: 0.5, attack: 1.2, note: 'Hunts for a quick mate. Defend calmly and you win the queen.' },
  { id: 'c1000', elo: 1000, piece: 'n', name: 'Careful player', randomness: 0.3, attack: -1, note: 'Avoids trouble. You have to make the plan.' },
  { id: 'c1200', elo: 1200, piece: 'b', name: 'Club beginner', randomness: 0.2, attack: 0, note: 'Sees one-move threats, misses two-move ones.' },
  { id: 'c1400', elo: 1400, piece: 'b', name: 'Gambler', randomness: 0.6, attack: 1.4, note: 'Gives up pawns for an attack.' },
  { id: 'c1600', elo: 1600, piece: 'r', name: 'Solid club player', randomness: 0.1, attack: -0.8, note: 'Few gifts. Expect a long game and an ending.' },
  { id: 'c1800', elo: 1800, piece: 'r', name: 'Tournament player', randomness: 0.1, attack: 0, note: 'Punishes loose pieces and knows the standard plans.' },
  { id: 'c2000', elo: 2000, piece: 'q', name: 'Sharp attacker', randomness: 0.2, attack: 1, note: 'Every open line towards your king will be used.' },
  { id: 'c2200', elo: 2200, piece: 'q', name: 'Expert', randomness: 0, attack: 0, guard: 260, note: 'Plays the move most experts would play, and checks it for mistakes.' },
  { id: 'c2400', elo: 2400, piece: 'k', name: 'Master', randomness: 0, attack: 0, guard: 100, note: 'Very few mistakes. The top of the ladder.' },
].map((c) => ({ ...c, kind: 'climb', model: Math.max(600, c.elo) }));
export const climbOf = (id) => CLIMB.find((c) => c.id === id) || CLIMB[0];
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }; const R = read();
export const record = (id) => R[id] || { w: 0, d: 0, l: 0, clean: 0 };
export const beaten = () => CLIMB.filter((c) => record(c.id).w).length;
export const nextUp = () => CLIMB.find((c) => !record(c.id).w) || CLIMB[CLIMB.length - 1];
// score 1, 0.5 or 0; clean: no move was taken back. Returns true for the first win.
export function finished(id, score, clean) { const r = { ...record(id) }, first = score === 1 && !r.w; if (score === 1) { r.w++; if (clean) r.clean++; } else if (score === 0) r.l++; else r.d++; R[id] = r; try { localStorage.setItem(KEY, JSON.stringify(R)); } catch (e) { /* kept for this visit */ } return first; }
// A random legal move now and then (only below 600). Returns a uci or null.
export function slip(c, g, rnd = Math.random) { if (!c.slip || rnd() >= c.slip) return null; const L = g.moves({ verbose: true }); const m = L[Math.floor(rnd() * L.length)]; return m ? m.from + m.to + (m.promotion || '') : null; }

// The top two think like a person but check the move first: the most typical move that loses at most `guard` hundredths of a
// pawn. lines: engine lines in White's view, best first. Returns a uci (the model's own choice when no line fits).
export function guarded(c, pred, lines, turn) {
  const v = (l) => (turn === 'w' ? 1 : -1) * (l.kind === 'mate' ? (l.value > 0 ? 1 : -1) * (10000 - Math.abs(l.value)) : l.value); if (!lines.length) return pred.moves[0].uci;
  const top = v(lines[0]), ok = new Map(lines.filter((l) => top - v(l) <= c.guard).map((l) => [l.pv[0], 1])), m = pred.moves.find((x) => ok.has(x.uci)); return m && m.p > 0.02 ? m.uci : lines[0].pv[0];
}

const FULL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const drop = { queen: ['d', 'q'], rook: ['a', 'r'], knight: ['b', 'n'], two: ['', ''] };
function without(what, side) {   // the starting position without a piece of that side
  let [a, b, ...r] = FULL.split('/'), z = r.pop(); const cut = (row) => (what === 'two' ? row.replace(/r(.*)r/i, '1$11') : row.replace(drop[what][1], '1').replace(drop[what][1].toUpperCase(), '1'));
  if (side === 'b') a = cut(a); else z = cut(z); const c = ['', '']; const full = (row, K, Q) => (row.toLowerCase().endsWith('r') ? K : '') + (row.toLowerCase().startsWith('r') ? Q : '');
  return `${[a, b, ...r, z].join('/')} w ${full(z, 'K', 'Q') + full(a, 'k', 'q') || '-'} - 0 1`;
}
export function shuffled(rnd = Math.random) {   // bishops on both colours, king between the rooks; no castling
  const s = Array(8).fill(''), free = () => s.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0), put = (c, i) => { s[i] = c; }, pick = (L) => L[Math.floor(rnd() * L.length)];
  put('b', pick([0, 2, 4, 6])); put('b', pick([1, 3, 5, 7])); put('q', pick(free())); put('n', pick(free())); put('n', pick(free())); const f = free(); put('r', f[0]); put('k', f[1]); put('r', f[2]);
  const row = s.join(''); return `${row}/pppppppp/8/8/8/8/PPPPPPPP/${row.toUpperCase()} w - - 0 1`;
}
// Groups for the "Start from" list. fen(me): me is your colour.
export const STARTS = [
  ['Head start for you', [
    ['noqueen', 'He plays without his queen', (me) => without('queen', me === 'w' ? 'b' : 'w'), 'You start a queen ahead. Trade pieces, then win with what is left.'],
    ['norook', 'He plays without a rook', (me) => without('rook', me === 'w' ? 'b' : 'w'), 'You start a rook ahead.'], ['noknight', 'He plays without a knight', (me) => without('knight', me === 'w' ? 'b' : 'w'), 'You start a knight ahead.']]],
  ['Head start for him', [['myknight', 'You play without a knight', (me) => without('knight', me), 'He starts a knight ahead.'], ['myrook', 'You play without a rook', (me) => without('rook', me), 'He starts a rook ahead.'], ['myqueen', 'You play without your queen', (me) => without('queen', me), 'He starts a queen ahead.']]],
  ['Small games to learn with', [
    ['pawns', 'Pawns and kings', () => '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1', 'Get a pawn to the other side, then give checkmate with the new queen.'],
    ['three', 'Three pawns each', () => '4k3/ppp5/8/8/8/8/5PPP/4K3 w - - 0 1', 'Who queens first? Count the steps.'],
    ['knights', 'Pawns and knights', () => '1n2k1n1/pppppppp/8/8/8/8/PPPPPPPP/1N2K1N1 w - - 0 1', 'Look for forks.'], ['bishops', 'Pawns and bishops', () => '2b1kb2/pppppppp/8/8/8/8/PPPPPPPP/2B1KB2 w - - 0 1', 'Open diagonals for your bishops.'],
    ['rooks', 'Pawns and rooks', () => 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', 'Rooks want open files.'], ['queens', 'Pawns and queens', () => '3qk3/pppppppp/8/8/8/8/PPPPPPPP/3QK3 w - - 0 1', 'Checks and loose pawns decide.'],
    ['queenpawns', 'One queen against eight pawns', (me) => (me === 'w' ? '4k3/pppppppp/8/8/8/8/8/3QK3 w - - 0 1' : '3qk3/8/8/8/8/8/PPPPPPPP/4K3 w - - 0 1'), 'You have the queen. Stop the pawns before one gets through.']]],
  ['Something different', [['shuffle', 'Shuffled pieces', () => shuffled(), 'The back row is mixed, the same for both, like Chess960 but without castling. No opening book helps here.']]],
];
export const startOf = (id) => STARTS.flatMap((g) => g[1]).find((s) => s[0] === id);
