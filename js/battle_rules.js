// Battle mode rules (pure, no DOM; tested in node by tools/test_battle.mjs).
// Normal chess on the board; every capture becomes a duel. Inspired by Archon (1983) and the chess fights of
// 2000s console games, with our own pieces and numbers. See FLOW Intel/Battle-Chess/Dossier.md.

// Fighter classes per chess piece. hp = full health; dmg = basic hit; reach and speed in arena units.
// special: what the class does on its special button (cool = seconds between uses).
export const CLASSES = {
  p: { name: 'Pawn', hp: 60, speed: 3.3, reach: 1.65, dmg: 9, wind: 0.16, act: 0.12, rec: 0.24, special: { kind: 'lunge', dmg: 15, dist: 2.6, cool: 4 }, blockCut: 0.75, stun: 0.32,
    w: 'Squire with two knives', b: 'Bone minion with a blade', tip: 'Fast and light. Special: a lunging stab.' },
  n: { name: 'Knight', hp: 95, speed: 3.0, reach: 1.90, dmg: 12, wind: 0.2, act: 0.12, rec: 0.28, special: { kind: 'bash', dmg: 8, stunFor: 0.9, cool: 5 }, blockCut: 0.88, stun: 0.3,
    w: 'Knight with sword and shield', b: 'Skeleton warrior with shield', tip: 'Best at blocking. Special: a shield bash that stuns.' },
  b: { name: 'Bishop', hp: 100, speed: 2.9, reach: 1.75, dmg: 11, wind: 0.18, act: 0.1, rec: 0.26, special: { kind: 'bolt', dmg: 20, vel: 10, cool: 1.7 }, blockCut: 0.8, stun: 0.3,
    w: 'Mage with wand and spellbook', b: 'Skeleton mage with staff', tip: 'Keep your distance. Special: a magic bolt.' },
  r: { name: 'Rook', hp: 135, speed: 2.25, reach: 2.25, dmg: 21, wind: 0.34, act: 0.16, rec: 0.42, special: { kind: 'spin', dmg: 17, reach: 2.60, cool: 5 }, blockCut: 0.75, stun: 0.12,
    w: 'Barbarian with a great axe', b: 'Giant skeleton with an axe', tip: 'Slow and very strong; hard to stagger. Special: a spinning sweep.' },
  q: { name: 'Queen', hp: 130, speed: 3.4, reach: 1.80, dmg: 11, wind: 0.15, act: 0.1, rec: 0.22, special: { kind: 'shot', dmg: 14, vel: 15, cool: 1.8 }, blockCut: 0.8, stun: 0.26,
    w: 'Hooded ranger with crossbow and knife', b: 'Skeleton rogue with crossbow', tip: 'Fastest fighter. Special: a crossbow shot.' },
  k: { name: 'King', hp: 145, speed: 2.7, reach: 2.15, dmg: 17, wind: 0.22, act: 0.14, rec: 0.3, special: { kind: 'rally', heal: 0.18, cool: 9 }, blockCut: 0.88, stun: 0.16,
    w: 'Knight lord with a great sword', b: 'Skeleton lord with a tower shield', tip: 'Strong all round. Special: rally, heals 18% of full health.' },
};
export const ATTACK_BONUS = 0.10;   // the attacker starts with 10% more health
export const SQUARE_BONUS = 0.10;   // fighting on a square of your own colour: 10% more health (as in Archon)

export const isLight = (sq) => ((sq.charCodeAt(0) - 97) + (+sq[1] - 1)) % 2 === 1;
export const squareFavours = (sq) => (isLight(sq) ? 'w' : 'b');

// Health tracking: map square -> fraction of full health left (1 = unhurt). Missing square = 1.
export function trackMove(hp, m) {
  const out = Object.assign({}, hp);
  const mine = out[m.from] ?? 1; delete out[m.from];
  if (m.flags && m.flags.includes('e')) delete out[m.to[0] + m.from[1]];
  delete out[m.to];
  if (mine < 1) out[m.to] = mine;
  if (m.flags && (m.flags.includes('k') || m.flags.includes('q'))) {
    const r = m.from[1], [rf, rt] = m.flags.includes('k') ? ['h' + r, 'f' + r] : ['a' + r, 'd' + r];
    if (out[rf] !== undefined) { out[rt] = out[rf]; delete out[rf]; }
  }
  return out;
}

// Starting numbers for one duel. move: chess.js verbose move (a capture). Returns both fighters.
export function setupDuel(move, hp) {
  const sq = move.to, defSq = move.flags && move.flags.includes('e') ? move.to[0] + move.from[1] : move.to;
  const att = { side: 'att', color: move.color, type: move.piece, frac: hp[move.from] ?? 1 };
  const def = { side: 'def', color: move.color === 'w' ? 'b' : 'w', type: move.captured, frac: hp[defSq] ?? 1 };
  for (const f of [att, def]) {
    const C = CLASSES[f.type]; let mult = 1;
    f.bonuses = [];
    if (f.side === 'att') { mult += ATTACK_BONUS; f.bonuses.push(`attacker +${(ATTACK_BONUS * 100).toFixed(0)}%`); }
    if (squareFavours(sq) === f.color) { mult += SQUARE_BONUS; f.bonuses.push(`${isLight(sq) ? 'light' : 'dark'} square +${(SQUARE_BONUS * 100).toFixed(0)}%`); }
    f.max = C.hp * mult; f.hp = f.max * f.frac;
  }
  return { square: sq, att, def };
}

// After the duel. winner: 'att' or 'def'; left: winner's health left as a fraction of its full (unboosted) health.
// Returns { fen, hp, kingFell } for a lost attack; a won attack is played by the caller as a normal chess move.
export function lostAttack(fen, move, hp, left) {
  const [b, turn, castle, , , full] = fen.split(' ');
  const rows = b.split('/').map((r) => r.replace(/\d/g, (d) => '.'.repeat(+d)).split(''));
  const at = (sq) => [8 - +sq[1], sq.charCodeAt(0) - 97];
  const [r0, c0] = at(move.from); rows[r0][c0] = '.';
  const nb = rows.map((r) => r.join('').replace(/\.+/g, (m) => m.length)).join('/');
  let cs = castle;
  const drop = (ch) => { cs = cs.replace(ch, ''); };
  if (move.piece === 'r') { if (move.from === 'a1') drop('Q'); if (move.from === 'h1') drop('K'); if (move.from === 'a8') drop('q'); if (move.from === 'h8') drop('k'); }
  if (move.piece === 'k') { if (move.color === 'w') { drop('K'); drop('Q'); } else { drop('k'); drop('q'); } }
  const next = turn === 'w' ? 'b' : 'w';
  const nfen = `${nb} ${next} ${cs || '-'} - 0 ${turn === 'b' ? +full + 1 : full}`;
  const h = Object.assign({}, hp); delete h[move.from];
  const defSq = move.flags && move.flags.includes('e') ? move.to[0] + move.from[1] : move.to;
  if (left < 1) h[defSq] = Math.max(0.01, left); else delete h[defSq];
  return { fen: nfen, hp: h, kingFell: move.piece === 'k' };
}

// Is the side that just lost an attack still in check (so its king falls)? fenAfter has the other side to move.
export function moverLeftInCheck(ChessCtor, fenAfter) {
  const parts = fenAfter.split(' '); parts[1] = parts[1] === 'w' ? 'b' : 'w'; parts[3] = '-';
  const g = new ChessCtor(); if (!g.load(parts.join(' '))) return false;
  return g.in_check();
}
