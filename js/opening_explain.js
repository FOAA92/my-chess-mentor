// My Chess Mentor: why an opening move is played (Remy 2026-12-17: "why and how and what, advantages, disadvantages").
// Three layers, all shown together:
// 1. Written notes (data/opening_notes_*.json): the opening's idea, plans for each side, strengths, weaknesses and
//    traps, plus notes on key moves. Written for the app from standard opening theory.
// 2. Facts worked out in code from the position for EVERY move (no guessing): development, centre, lines opened,
//    castling, threats and pins, gambits, and the costs (tempo, early queen, blocked pieces, king safety, structure).
// 3. Numbers from the Lichess databases (masters' choices and results) and the Lichess cloud engine, when online.
import { boardMap, attacksFrom, attackers, NAME, VAL, loose, opp } from './chessutil.js';

let notes = null, eco = null;
export async function load() {
  if (!notes) {
    const parts = await Promise.all(['data/opening_notes_e4.json', 'data/opening_notes_d4.json'].map((f) => fetch(f).then((r) => r.json()).catch(() => ({}))));
    notes = Object.assign({}, ...parts); delete notes._about;
  }
  if (!eco) eco = await fetch('data/eco.json').then((r) => r.json()).catch(() => ({}));
  return notes;
}
const key3 = (fen) => fen.split(' ').slice(0, 3).join(' ');
// The deepest named opening along a move list: [eco, name] or null.
export function nameOf(moves) {
  if (!eco) return null; const g = new Chess(); let best = null;
  for (const m of moves) { if (!g.move(m, { sloppy: true })) break; const n = eco[key3(g.fen())]; if (n) best = n; }
  return best;
}
// The written note for a name: the longest note key that the name starts with.
export function noteFor(name) {
  if (!notes || !name) return null; let best = null;
  for (const k of Object.keys(notes)) if ((name === k || name.startsWith(k + ':') || name.startsWith(k + ',') || name.startsWith(k + ' ') || name.endsWith(': ' + k) || name.includes(': ' + k + ',')) && (!best || k.length > best.length)) best = k;
  return best ? { key: best, ...notes[best] } : null;
}
// A written note on this exact move, from any opening's key moves.
export function keyNote(moves) {
  if (!notes) return null; const k = moves.join(' ');
  for (const n of Object.values(notes)) if (n.keys && n.keys[k]) return n.keys[k];
  return null;
}

const CENTRE = ['d4', 'e4', 'd5', 'e5'];
const control = (m, c) => CENTRE.filter((s) => attackers(m, s, c).length).length;
const homeRank = (c) => (c === 'w' ? '1' : '8');
const rel = (sq, c) => (c === 'w' ? +sq[1] : 9 - +sq[1]);
function mobility(m, s) { return attacksFrom(m, s).length; }
const minorsOut = (m, c) => Object.entries(m).filter(([s, p]) => p.c === c && 'nb'.includes(p.t) && s[1] !== homeRank(c)).length;
function pawnFiles(m, c) { const f = {}; Object.entries(m).forEach(([s, p]) => { if (p.c === c && p.t === 'p') f[s[0]] = (f[s[0]] || 0) + 1; }); return f; }
const FILES = 'abcdefgh';
function structure(m, c) {
  const f = pawnFiles(m, c), dbl = Object.keys(f).filter((x) => f[x] > 1), iso = Object.keys(f).filter((x) => { const i = FILES.indexOf(x); return !f[FILES[i - 1]] && !f[FILES[i + 1]]; });
  return { dbl, iso };
}
const matOf = (m, c) => Object.values(m).filter((p) => p.c === c).reduce((a, p) => a + VAL[p.t], 0);
// squares a line piece looks through to a target, for pins
function pinFrom(m, from, me) {
  const p = m[from]; if (!p || !'brq'.includes(p.t)) return null;
  const dirs = [];
  if ('bq'.includes(p.t)) dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
  if ('rq'.includes(p.t)) dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
  for (const [dx, dy] of dirs) {
    let x = FILES.indexOf(from[0]) + dx, y = +from[1] + dy, first = null;
    while (x >= 0 && x < 8 && y >= 1 && y <= 8) {
      const s = FILES[x] + y, q = m[s];
      if (q) {
        if (!first) { if (q.c === me) break; first = s; }
        else { if (q.c !== me && VAL[m[first].t] < (q.t === 'k' ? 99 : VAL[q.t]) && (q.t === 'k' || q.t === 'q' || q.t === 'r')) return { pinned: first, behind: s }; break; }
      }
      x += dx; y += dy;
    }
  }
  return null;
}

// Explain one move. fen: position before the move; san: the move. Returns { san, side, pros[], cons[], facts }.
export function explain(fen, san) {
  const g = new Chess(fen), mv = g.move(san, { sloppy: true }); if (!mv) return null;
  const me = mv.color, them = opp(me), B = boardMap(fen), A = boardMap(g.fen()), pros = [], cons = [];
  const moveNo = +fen.split(' ')[5] || 1, early = moveNo <= 12, piece = NAME[mv.piece];
  const rights = fen.split(' ')[2], mine = (side) => rights.includes(me === 'w' ? side : side.toLowerCase());   // your own castling rights
  // ---- what it does ----
  if (mv.flags.includes('k') || mv.flags.includes('q')) pros.push(`Castles ${mv.flags.includes('k') ? 'kingside' : 'queenside'}: the king goes to safety and the rook comes towards the centre files.`);
  if (mv.captured) {
    const back = attackers(B, mv.to, them).length && Object.keys(B).length !== Object.keys(A).length;
    pros.push(`Takes the ${NAME[mv.captured]} on ${mv.to}${mv.flags.includes('e') ? ' (en passant)' : ''}${back ? '' : ''}.`);
  }
  if (mv.san.includes('+')) pros.push('Gives check: the opponent must answer it and loses time for his own plans.');
  if ('nb'.includes(mv.piece) && mv.from[1] === homeRank(me)) pros.push(`Develops the ${piece} from ${mv.from} to ${mv.to}. ${me === 'w' ? 'White' : 'Black'} now has ${minorsOut(A, me)} of 4 minor pieces out; ${them === 'w' ? 'White' : 'Black'} has ${minorsOut(A, them)}.`);
  const cB = control(B, me), cA = control(A, me);
  if (mv.piece === 'p' && CENTRE.includes(mv.to)) pros.push(`Puts a pawn on ${mv.to}, in the centre: it takes squares from the opponent's pieces.`);
  if (cA > cB) pros.push(`Controls more of the centre: ${cA} of the 4 centre squares (d4, e4, d5, e5) ${cA === 1 ? 'is' : 'are'} now covered, ${cB} before.`);
  // lines opened for the other pieces
  const opened = [];
  Object.entries(A).forEach(([s, p]) => { if (p.c === me && 'bqr'.includes(p.t) && s !== mv.to && B[s] && B[s].t === p.t) { const d = mobility(A, s) - mobility(B, s); if (d >= 2) opened.push(`the ${NAME[p.t]} on ${s} (${d} more squares)`); } });
  if (opened.length) pros.push(`Opens lines for ${opened.join(' and ')}.`);
  // castling preparation
  const kRight = me === 'w' ? rights.includes('K') : rights.includes('k'), r1 = homeRank(me);
  if (kRight && !mv.flags.includes('k') && ['f', 'g'].every((f) => !A[f + r1]) && ['f', 'g'].some((f) => B[f + r1])) pros.push('Clears the way to castle kingside next.');
  // supports a central pawn advance (the Ponziani and Alapin idea: c3 prepares d4)
  for (const sq of CENTRE) {
    // a pawn one square behind, or two squares behind on its starting rank (a double step)
    const one = me === 'w' ? sq[0] + (+sq[1] - 1) : sq[0] + (+sq[1] + 1), two = me === 'w' ? sq[0] + (+sq[1] - 2) : sq[0] + (+sq[1] + 2);
    const ownPawn = [one, two].find((s) => A[s] && A[s].t === 'p' && A[s].c === me && (s === one || (s[1] === (me === 'w' ? '2' : '7') && !A[one])));
    if (ownPawn && !A[sq] && attacksFrom(A, mv.to).includes(sq) && !(mv.piece !== 'p' && attacksFrom(B, mv.from).includes(sq))) {
      pros.push(mv.piece === 'p' ? `Supports ${sq} with a pawn: prepares ${ownPawn}-${sq}, so if the opponent takes on ${sq}, a pawn recaptures and keeps a pawn in the centre.` : `Covers ${sq}, which supports the pawn advance ${ownPawn}-${sq}.`); break;
    }
  }
  // threats
  const hits = attacksFrom(A, mv.to).filter((s) => A[s] && A[s].c === them && !(mv.captured && s === mv.to) && !attacksFrom(B, mv.from).includes(s) && (VAL[A[s].t] >= 3 || !attackers(A, s, them).length));
  hits.slice(0, 2).forEach((s) => pros.push(`Attacks the ${NAME[A[s].t]} on ${s}${attackers(A, s, them).length ? '' : ', which has no defender'}.`));
  const pin = pinFrom(A, mv.to, me);
  if (pin && A[pin.pinned].t !== 'p') pros.push(`Pins the ${NAME[A[pin.pinned].t]} on ${pin.pinned} to the ${NAME[A[pin.behind].t]} on ${pin.behind}: ${A[pin.behind].t === 'k' ? (A[pin.pinned].t === 'n' ? 'it cannot move at all' : 'it can only move along that line') : 'if it moves, the piece behind it falls'}.`);
  // space and fianchetto
  if (mv.piece === 'p' && rel(mv.to, me) >= 5 && !mv.captured) pros.push(`Gains space: the pawn on ${mv.to} takes squares in the opponent's half and cramps his pieces.`);
  if (mv.piece === 'p' && !mv.captured && ['g3', 'b3'].includes(mv.to) && me === 'w' && A[mv.to[0] === 'g' ? 'f1' : 'c1']?.t === 'b') pros.push(`Prepares a fianchetto: the bishop goes to ${mv.to[0] === 'g' ? 'g2' : 'b2'} and controls the long diagonal.`);
  if (mv.piece === 'p' && !mv.captured && ['g6', 'b6'].includes(mv.to) && me === 'b' && A[mv.to[0] === 'g' ? 'f8' : 'c8']?.t === 'b') pros.push(`Prepares a fianchetto: the bishop goes to ${mv.to[0] === 'g' ? 'g7' : 'b7'} and controls the long diagonal.`);
  // rescues a loose piece
  const lzB = loose(B, me), lzA = loose(A, me);
  if (lzB.includes(mv.from) && !lzA.includes(mv.to) && !mv.captured) pros.push(`Moves the attacked ${piece} to safety.`);
  else { const saved = lzB.filter((s) => s !== mv.from && !lzA.includes(s)); if (saved.length) pros.push(`Defends the ${NAME[B[saved[0]].t]} on ${saved[0]}.`); }
  // pressure on enemy pawns: one more attacker than before
  Object.entries(A).forEach(([s, p]) => {
    if (p.c !== them || p.t !== 'p' || !attacksFrom(A, mv.to).includes(s) || attacksFrom(B, mv.from).includes(s) || (mv.captured && s === mv.to)) return;
    const at = attackers(A, s, me).length, df = attackers(A, s, them).length;
    if (at >= 1 && pros.length < 7 && (CENTRE.includes(s) || at >= df)) pros.push(`Adds pressure on the pawn on ${s}: ${at} attacker${at === 1 ? '' : 's'}, ${df} defender${df === 1 ? '' : 's'}.`);
  });
  // a pawn that now protects another of its own pawns
  if (mv.piece === 'p') attacksFrom(A, mv.to).forEach((s) => { if (A[s] && A[s].c === me && A[s].t === 'p' && attackers(B, s, me).length === 0 && !pros.some((t) => t.includes(`on ${s}`) && t.startsWith('Defends'))) pros.push(`Protects the pawn on ${s}${attackers(A, s, them).length ? ', which was under attack' : ''}.`); });
  // gambit offer
  const offered = (mv.piece === 'p' || mv.piece === 'n' || mv.piece === 'b') && !mv.captured && attackers(A, mv.to, them).length > attackers(A, mv.to, me).length;
  if (offered && mv.piece === 'p') pros.push(`Offers the pawn on ${mv.to} (a gambit): if it is taken, the idea is faster development and open lines in return.`);

  // ---- what it costs ----
  if (early && !'kp'.includes(mv.piece) && mv.from[1] !== homeRank(me) && !mv.captured && !mv.san.includes('+') && minorsOut(B, me) < 4) cons.push(`Moves the ${piece} a second time while other pieces are still at home: it costs a tempo (a move of development).`);
  if (early && mv.piece === 'q' && minorsOut(B, me) < 2 && !mv.captured) cons.push('Brings the queen out early: the opponent can attack it with developing moves and win time.');
  const knightSq = { c3: 'b1', f3: 'g1', c6: 'b8', f6: 'g8' };
  if (mv.piece === 'p' && knightSq[mv.to] && B[knightSq[mv.to]] && B[knightSq[mv.to]].t === 'n' && B[knightSq[mv.to]].c === me) cons.push(`Takes ${mv.to} from the knight on ${knightSq[mv.to]}: that knight needs another square (often ${mv.to[0] === 'c' ? 'd' : 'e'}${me === 'w' ? '2' : '7'}).`);
  if (mv.piece === 'n' && ['c3', 'c6'].includes(mv.to)) { const cp = mv.to[0] + (me === 'w' ? '2' : '7'); if (A[cp] && A[cp].t === 'p') cons.push(`Stands in front of the c-pawn, so the ${me === 'w' ? 'c2-c4' : '...c7-c5'} push is not possible for now.`); }
  const shut = [];
  Object.entries(A).forEach(([s, p]) => { if (p.c === me && p.t === 'b' && s !== mv.to && B[s] && B[s].t === 'b') { const d = mobility(B, s) - mobility(A, s); if (d >= 2 && mv.piece === 'p') shut.push(s); } });
  // a bishop still at home is "shut in"; one already outside only loses a way back
  if (shut.length) cons.push(shut[0][1] === homeRank(me) ? `Shuts in the bishop on ${shut[0]} behind the pawn on ${mv.to}: it will need another way out.` : `Takes away the bishop on ${shut[0]}'s way back through ${mv.to}.`);
  const kSq = Object.keys(A).find((s) => A[s].t === 'k' && A[s].c === me);
  const castled = kSq && ['g', 'c', 'b', 'h'].includes(kSq[0]) && kSq[1] === homeRank(me);
  if (mv.piece === 'p' && mv.from[0] === 'f' && !castled) cons.push(`Opens the diagonal towards your king (${me === 'w' ? 'e1-h4' : 'e8-h5'}): checks like ${me === 'w' ? '...Qh4+' : 'Qh5+'} become possible while the king is in the centre.`);
  if (mv.piece === 'p' && ['g', 'h'].includes(mv.from[0]) && early && !['g3', 'g6'].includes(mv.to)) cons.push('Loosens the pawns in front of the kingside, where the king usually castles.');
  if (mv.piece === 'k' && !mv.flags.includes('k') && !mv.flags.includes('q') && (mine('K') || mine('Q'))) cons.push('Moves the king without castling: castling is no longer possible.');
  if (mv.piece === 'r' && mv.from[1] === String(homeRank(me)) && ((mv.from[0] === 'h' && mine('K')) || (mv.from[0] === 'a' && mine('Q')))) cons.push(`Moves the rook from ${mv.from}: castling on that side is no longer possible.`);
  if (mv.piece === 'p' && ['a', 'h'].includes(mv.from[0]) && early && !mv.captured && !pros.length) cons.push('A quiet edge move: no new piece joins the game.');
  const lzNew = lzA.filter((s) => !lzB.includes(s) && s !== mv.to);
  if (lzNew.length) cons.push(`Leaves the ${NAME[A[lzNew[0]].t]} on ${lzNew[0]} without a defender while it is attacked.`);
  if (lzA.includes(mv.to) && !mv.captured && !offered) cons.push(`The ${piece} on ${mv.to} can be taken: it is attacked more than it is defended.`);
  const sB = structure(B, me), sA = structure(A, me);
  const newDbl = sA.dbl.filter((f) => !sB.dbl.includes(f)), newIso = sA.iso.filter((f) => !sB.iso.includes(f));
  if (newDbl.length) cons.push(`Leaves doubled pawns on the ${newDbl[0]}-file: they can be harder to defend in an endgame, though they often open a file.`);
  if (newIso.length) cons.push(`Leaves an isolated pawn on the ${newIso[0]}-file: no pawn on the files next to it can protect it.`);
  const bal = matOf(A, me) - matOf(A, them);
  if (bal < 0) cons.push(`After this move ${me === 'w' ? 'White' : 'Black'} is ${-bal} point${-bal === 1 ? '' : 's'} of material behind (pawn 1, knight and bishop 3, rook 5, queen 9): the lead in development or attack has to make up for it.`);
  return { san: mv.san, side: me, from: mv.from, to: mv.to, pros, cons };
}

// Online numbers. The Lichess cloud engine has most opening positions; masters' moves come from js/openings.js masters().
const evCache = {};
export async function cloudEval(fen) {
  if (fen in evCache) return evCache[fen];
  try {
    const r = await fetch('https://lichess.org/api/cloud-eval?fen=' + encodeURIComponent(fen));
    if (!r.ok) return (evCache[fen] = null);
    const d = await r.json(), pv = d.pvs && d.pvs[0]; if (!pv) return (evCache[fen] = null);
    return (evCache[fen] = { cp: pv.cp ?? null, mate: pv.mate ?? null, depth: d.depth });
  } catch (e) { return (evCache[fen] = null); }
}
// An engine number in pawns from White's side, as text with two decimals.
export const evText = (e) => (!e ? null : e.mate != null ? `mate in ${Math.abs(e.mate)} for ${e.mate > 0 ? 'White' : 'Black'}` : `${e.cp >= 0 ? '+' : ''}${(e.cp / 100).toFixed(2)}`);
