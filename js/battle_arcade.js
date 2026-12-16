// Arcade battle rules (pure, no DOM; tested by tools/test_battle.mjs). Optional extras on top of Battle chess,
// each switched on or off before the game: spells, hidden traps, power squares, shifting knights, and the
// king's last stand (checkmate leads to a final fight). Ideas from the chess fights of 2000s console games and Archon (1983);
// our own names, numbers and rules. All positions stay legal chess positions, so chess.js and the engine still work.

export const EXTRAS = [
  ['spells', 'Spells', 'While you still have a bishop, it can cast each spell once per game instead of moving.'],
  ['traps', 'Hidden traps', 'Each side gets 2 hidden traps on its own half. An enemy piece (not the king) that stops on one is destroyed.'],
  ['power', 'Power squares', 'd4 and e5. Each one you hold gives all your fighters +15% health; a defender standing on one fights at full health.'],
  ['shifters', 'Shifting knights', 'In a fight a knight takes the form and strength of its opponent. Knight against knight: both at full health.'],
  ['laststand', "King's last stand", 'Checkmate is not the end: the checking piece must beat the king in a fight. If the king wins, the checker is gone.'],
];
export const SPELLS = {
  heal: { name: 'Heal', target: 'own', tip: 'One of your wounded pieces back to full health.' },
  protect: { name: 'Shield', target: 'own', tip: 'One of your pieces cannot be captured for 3 turns.' },
  imprison: { name: 'Chains', target: 'enemy', tip: 'One enemy piece (not the king) cannot move for 3 turns.' },
  smite: { name: 'Smite', target: 'enemy', tip: 'Destroy one enemy pawn or knight.' },
  revive: { name: 'Revive', target: 'none', tip: 'Bring back your most valuable lost piece (not the queen) on a free home square.' },
};
export const POWER = ['d4', 'e5'];
export const POWER_BONUS = 0.15;
const TURNS3 = 6;   // 3 turns each = 6 half-moves
const HOME = { w: { r: ['a1', 'h1'], n: ['b1', 'g1'], b: ['c1', 'f1'], p: ['a2', 'b2', 'c2', 'd2', 'e2', 'f2', 'g2', 'h2'] }, b: { r: ['a8', 'h8'], n: ['b8', 'g8'], b: ['c8', 'f8'], p: ['a7', 'b7', 'c7', 'd7', 'e7', 'f7', 'g7', 'h7'] } };
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const rows = (fen) => fen.split(' ')[0].split('/').map((r) => r.replace(/\d/g, (d) => '.'.repeat(+d)).split(''));
const at = (sq) => [8 - +sq[1], sq.charCodeAt(0) - 97];
const pack = (R) => R.map((r) => r.join('').replace(/\.+/g, (m) => m.length)).join('/');
export function pieceAt(fen, sq) { const [r, c] = at(sq), ch = rows(fen)[r][c]; return ch === '.' ? null : { type: ch.toLowerCase(), color: ch === ch.toUpperCase() ? 'w' : 'b' }; }
// Replace the board part and pass the turn (a spell or a trap ends the turn).
export function editFen(fen, edits, passTurn = true) {
  const R = rows(fen); for (const [sq, ch] of edits) { const [r, c] = at(sq); R[r][c] = ch || '.'; }
  const p = fen.split(' '); p[0] = pack(R);
  let cs = p[2]; const has = (sq, ch) => { const [r, c] = at(sq); return R[r][c] === ch; };
  if (!has('e1', 'K')) cs = cs.replace(/[KQ]/g, ''); if (!has('e8', 'k')) cs = cs.replace(/[kq]/g, '');
  if (!has('h1', 'R')) cs = cs.replace('K', ''); if (!has('a1', 'R')) cs = cs.replace('Q', ''); if (!has('h8', 'r')) cs = cs.replace('k', ''); if (!has('a8', 'r')) cs = cs.replace('q', '');
  p[2] = cs || '-';
  if (passTurn) { if (p[1] === 'b') p[5] = String(+p[5] + 1); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; p[4] = '0'; }
  return p.join(' ');
}
// Is `color`'s king attacked in this position?
export function kingAttacked(ChessCtor, fen, color) {
  const p = fen.split(' '); p[1] = color === 'w' ? 'b' : 'w'; p[3] = '-';
  const g = new ChessCtor(); if (!g.load(p.join(' '))) return false;
  const ksq = kingSquare(fen, color); return g.moves({ legal: false, verbose: true }).some((m) => m.to === ksq);
}
export function kingSquare(fen, color) { const R = rows(fen), k = color === 'w' ? 'K' : 'k'; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (R[r][c] === k) return 'abcdefgh'[c] + (8 - r); return null; }
export function checkers(ChessCtor, fen) {
  const side = fen.split(' ')[1], p = fen.split(' '); p[1] = side === 'w' ? 'b' : 'w'; p[3] = '-';
  const g = new ChessCtor(); if (!g.load(p.join(' '))) return [];
  const ksq = kingSquare(fen, side); return [...new Set(g.moves({ legal: false, verbose: true }).filter((m) => m.to === ksq).map((m) => m.from))];
}

// cfg: { spells, traps, power, shifters, laststand }. rnd: () => 0..1
export function newArcade(cfg, rnd = Math.random) {
  const st = { cfg: Object.assign({}, cfg), traps: { w: [], b: [] }, spells: { w: {}, b: {} }, shield: {}, chains: {}, lost: { w: [], b: [] } };
  if (cfg.traps) for (const c of ['w', 'b']) {
    const ranks = c === 'w' ? [3, 4] : [5, 6], pool = [];
    for (const r of ranks) for (const f of 'abcdefgh') if (!POWER.includes(f + r)) pool.push(f + r);
    while (st.traps[c].length < 2) st.traps[c].push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  }
  if (cfg.spells) for (const c of ['w', 'b']) for (const k of Object.keys(SPELLS)) st.spells[c][k] = 1;
  return st;
}
const clone = (st) => JSON.parse(JSON.stringify(st));

// Moves the arcade rules forbid: capturing a shielded piece, moving a chained one. If every legal move is
// forbidden, the chains are ignored (no stalemate by spell).
export function allowed(st, mv, all) {
  if (!st) return true;
  if (mv.captured && st.shield[mv.to]) return false;
  if (st.chains[mv.from]) { const free = (all || []).some((m) => !st.chains[m.from] && !(m.captured && st.shield[m.to])); if (free) return false; }
  return true;
}
// Keep shields and chains with their pieces, count them down, note lost pieces. mv: the move that was played.
export function track(st, mv) {
  const s = clone(st);
  for (const k of ['shield', 'chains']) {
    const o = s[k]; const val = o[mv.from]; delete o[mv.from];
    if (mv.captured) delete o[mv.flags && mv.flags.includes('e') ? mv.to[0] + mv.from[1] : mv.to];
    if (val) o[mv.to] = val;
    for (const q of Object.keys(o)) { o[q] -= 1; if (o[q] <= 0) delete o[q]; }
  }
  if (mv.captured) s.lost[mv.color === 'w' ? 'b' : 'w'].push(mv.captured);
  return s;
}
export function tick(st) { const s = clone(st); for (const k of ['shield', 'chains']) for (const q of Object.keys(s[k])) { s[k][q] -= 1; if (s[k][q] <= 0) delete s[k][q]; } return s; }
export function removeSquare(st, sq) { const s = clone(st); delete s.shield[sq]; delete s.chains[sq]; return s; }

// After a move to mv.to by mv.color: does an enemy trap take the piece? Returns { fen, st, note } or null.
// fenAfter: the position after the move (other side to move). The trap does not fire if it would leave the
// mover's own king in check.
export function springTrap(ChessCtor, st, fenAfter, mv) {
  if (!st || !st.cfg.traps) return null;
  const enemy = mv.color === 'w' ? 'b' : 'w', i = st.traps[enemy].indexOf(mv.to);
  if (i < 0 || mv.piece === 'k') return null;
  const nf = editFen(fenAfter, [[mv.to, '']], false);
  if (kingAttacked(ChessCtor, nf, mv.color)) return null;
  const s = removeSquare(st, mv.to); s.traps[enemy].splice(i, 1); s.lost[mv.color].push(mv.promotion || mv.piece);
  return { fen: nf, st: s, note: `A hidden trap on ${mv.to} destroyed the piece that stopped there.` };
}

// Change the duel numbers for power squares and shifting knights. duel from setupDuel; fen before the move.
export function arcadeDuel(st, fen, mv, duel, CLASSES) {
  if (!st) return duel;
  const d = JSON.parse(JSON.stringify(duel));
  if (st.cfg.power) {
    for (const f of [d.att, d.def]) {
      const held = POWER.filter((sq) => { const p = pieceAt(fen, sq); return p && p.color === f.color && !(f.side === 'att' && sq === mv.from); }).length;
      if (held) { const m = 1 + POWER_BONUS * held; f.max *= m; f.hp *= m; f.bonuses.push(`power squares +${(POWER_BONUS * 100 * held).toFixed(0)}%`); }
    }
    if (POWER.includes(d.square)) { d.def.hp = d.def.max; d.def.bonuses.push('full health on a power square'); }
  }
  if (st.cfg.shifters) {
    const A = d.att, D = d.def;
    if (A.type === 'n' && D.type === 'n') { A.hp = A.max; D.hp = D.max; A.bonuses.push('knight duel: full health'); D.bonuses.push('knight duel: full health'); }
    else for (const [F, O] of [[A, D], [D, A]]) if (F.type === 'n' && !F.shiftFrom) {
      const r = CLASSES[O.type].hp / CLASSES.n.hp; F.shiftFrom = 'n'; F.max *= r; F.hp *= r; F.bonuses.push(`shifts into a ${CLASSES[O.type].name}`); F.shiftTo = O.type;
    }
  }
  for (const F of [d.att, d.def]) if (F.shiftTo) { F.type = F.shiftTo; delete F.shiftTo; }
  return d;
}

// Can `color` cast now? Needs spells on, a bishop on the board, and the king not in check.
export function canCast(ChessCtor, st, fen, color) {
  if (!st || !st.cfg.spells) return false;
  if (!rows(fen).some((r) => r.includes(color === 'w' ? 'B' : 'b'))) return false;
  if (fen.split(' ')[1] !== color) return false;
  return !kingAttacked(ChessCtor, fen, color) && Object.values(st.spells[color]).some(Boolean);
}
// Cast a spell. sq: the target square (not needed for revive). hp: health map (heal changes it).
// Returns { ok, fen, st, hp, note } or { ok: false, why }.
export function cast(ChessCtor, st, fen, color, spell, sq, hp) {
  if (!canCast(ChessCtor, st, fen, color) || !st.spells[color][spell]) return { ok: false, why: 'That spell is not available now.' };
  const S = SPELLS[spell], p = sq ? pieceAt(fen, sq) : null, enemy = color === 'w' ? 'b' : 'w';
  let s = clone(st), h = Object.assign({}, hp), nf = null, note = '';
  if (S.target === 'own' && (!p || p.color !== color)) return { ok: false, why: 'Pick one of your own pieces.' };
  if (S.target === 'enemy' && (!p || p.color !== enemy)) return { ok: false, why: 'Pick one of his pieces.' };
  if (spell === 'heal') { if ((h[sq] ?? 1) >= 1) return { ok: false, why: 'That piece is not wounded.' }; delete h[sq]; note = `Heal: the piece on ${sq} is back to full health.`; }
  if (spell === 'protect') { s.shield[sq] = TURNS3 + 1; note = `Shield: the piece on ${sq} cannot be captured for 3 turns.`; }
  if (spell === 'imprison') { if (p.type === 'k') return { ok: false, why: 'Chains do not hold a king.' }; s.chains[sq] = TURNS3 + 1; note = `Chains: the piece on ${sq} cannot move for 3 turns.`; }
  if (spell === 'smite') {
    if (!['p', 'n'].includes(p.type)) return { ok: false, why: 'Smite only works on a pawn or a knight.' };
    nf = editFen(fen, [[sq, '']]); s = removeSquare(s, sq); delete h[sq]; s.lost[enemy].push(p.type); note = `Smite: the piece on ${sq} is destroyed.`;
  }
  if (spell === 'revive') {
    const lost = s.lost[color].filter((t) => t !== 'q' && t !== 'k').sort((a, b) => VAL[b] - VAL[a]);
    let done = false;
    for (const t of lost) {
      for (const home of HOME[color][t]) {
        if (pieceAt(fen, home)) continue;
        const f2 = editFen(fen, [[home, color === 'w' ? t.toUpperCase() : t]]);
        if (kingAttacked(ChessCtor, f2, color)) continue;
        nf = f2; s.lost[color].splice(s.lost[color].indexOf(t), 1); note = `Revive: a lost piece returns on ${home}.`; done = true; break;
      }
      if (done) break;
    }
    if (!done) return { ok: false, why: 'Nothing to revive, or no free home square.' };
  }
  s.spells[color][spell] = 0;
  if (!nf) nf = editFen(fen, []);
  s = tick(s);
  return { ok: true, fen: nf, st: s, hp: h, note };
}

// The computer's spell choice for `color`, or null. Simple and readable on purpose.
export function aiSpell(ChessCtor, st, fen, color, hp, rnd = Math.random) {
  if (!canCast(ChessCtor, st, fen, color) || rnd() > 0.22) return null;
  const R = rows(fen), mine = [], his = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const ch = R[r][c]; if (ch === '.') continue; const sq = 'abcdefgh'[c] + (8 - r), pc = { sq, type: ch.toLowerCase() }; ((ch === ch.toUpperCase()) === (color === 'w') ? mine : his).push(pc); }
  const sp = st.spells[color];
  const hurt = mine.filter((x) => (hp[x.sq] ?? 1) < 0.5 && VAL[x.type] >= 3).sort((a, b) => VAL[b.type] - VAL[a.type])[0];
  if (sp.heal && hurt) return ['heal', hurt.sq];
  if (sp.revive && st.lost[color].some((t) => VAL[t] >= 3 && t !== 'q')) return ['revive', null];
  const q = his.find((x) => x.type === 'q'); if (sp.imprison && q && rnd() < 0.5) return ['imprison', q.sq];
  const kn = his.find((x) => x.type === 'n'); if (sp.smite && kn && rnd() < 0.5) return ['smite', kn.sq];
  const myq = mine.find((x) => x.type === 'q'); if (sp.protect && myq && rnd() < 0.4) return ['protect', myq.sq];
  return null;
}
