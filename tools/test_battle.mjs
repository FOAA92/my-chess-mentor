// node tools/test_battle.mjs : rules and duel checks for Battle mode, plus a balance table.
import { CLASSES, trackMove, setupDuel, lostAttack, moverLeftInCheck, isLight } from '../js/battle_rules.js';
import { autoDuel } from '../js/battle_sim.js';
import * as AR from '../js/battle_arcade.js';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.Chess = undefined; const src = (await import('node:fs')).readFileSync(new URL('../vendor/chess.js', import.meta.url), 'utf8');
const Chess = new Function(src + '; return Chess;')();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
ok(isLight('a1') === false && isLight('h1') === true && isLight('e4') === true && isLight('d4') === false, 'square colours');
// tracking
let hp = { e2: 0.5 }; hp = trackMove(hp, { from: 'e2', to: 'e4', flags: 'b' }); ok(hp.e4 === 0.5 && hp.e2 === undefined, 'track move');
hp = trackMove({ h1: 0.4 }, { from: 'e1', to: 'g1', flags: 'k' }); ok(hp.f1 === 0.4, 'track castle');
// lost attack
const g = new Chess('rnbqkbnr/pppp1ppp/8/4p3/3P4/8/PPP1PPPP/RNBQKBNR w KQkq e6 0 2');
const mv = new Chess(g.fen()).move('dxe5', { sloppy: true });
const L = lostAttack(g.fen(), mv, {}, 0.3);
ok(L.fen.startsWith('rnbqkbnr/pppp1ppp/8/4p3/8/8/PPP1PPPP/RNBQKBNR b'), 'lost attack fen ' + L.fen); ok(L.hp.e5 === 0.3, 'defender wounded');
ok(new Chess().load(L.fen), 'fen loads');
// king left in check after a failed capture of the checker
const c2 = new Chess('4k3/8/8/8/8/8/3q4/4K3 w - - 0 1'); const m2 = new Chess(c2.fen()).move('Kxd2');
const L2 = lostAttack(c2.fen(), m2, {}, 0.5); ok(L2.kingFell, 'king attack lost = king fell');
const c3 = new Chess('4k3/8/8/8/1b6/8/8/R3K3 w Q - 0 1'); // bishop b4 checks; white rook a1 cannot take; test generic
ok(moverLeftInCheck(Chess, '4k3/8/8/8/1b6/8/8/4K3 b - - 0 1') === true, 'mover in check detected');
// duel setup
const s = setupDuel({ from: 'e4', to: 'd5', piece: 'p', color: 'w', captured: 'p', flags: 'c' }, {});
ok(Math.abs(s.att.max - 60 * 1.2) < 1e-9 && Math.abs(s.def.max - 60) < 1e-9, 'bonuses: d5 is light, white attacker gets both');
// balance: same piece types, attacker vs defender, equal skill, 200 seeds
const T = ['p', 'n', 'b', 'r', 'q', 'k']; const rows = [];
for (const a of T) { const row = [CLASSES[a].name]; for (const d of T) { let w = 0, tt = 0; const N = 120; for (let i = 0; i < N; i++) { const r = autoDuel({ side: 'att', type: a, color: 'w', hp: CLASSES[a].hp * 1.1, max: CLASSES[a].hp * 1.1 }, { side: 'def', type: d, color: 'b', hp: CLASSES[d].hp, max: CLASSES[d].hp }, 0.6, 0.6, 1000 + i); if (r.winner === 'att') w++; tt += r.t; } row.push(`${(100 * w / N).toFixed(2)}% ${(tt / N).toFixed(2)}s`); } rows.push(row); }
console.log('attacker win % and average duel length (attacker row vs defender column: ' + T.map((t) => CLASSES[t].name).join(', ') + ')'); rows.forEach((r) => console.log(r.join(' | ')));

// ----- arcade extras -----
{
  const cfg = { spells: true, traps: true, power: true, shifters: true, laststand: true };
  let st = AR.newArcade(cfg, () => 0.37);
  ok(st.traps.w.length === 2 && st.traps.b.length === 2 && st.traps.w.every((q) => /[a-h][34]/.test(q)) && st.traps.b.every((q) => /[a-h][56]/.test(q)), 'traps on own half');
  // trap: black piece stops on a white trap
  st.traps.w = ['e4', 'c3'];
  const f0 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const g0 = new Chess(f0); const mvb = g0.move({ from: 'g8', to: 'f6' }); ok(!AR.springTrap(Chess, st, g0.fen(), mvb), 'no trap on f6');
  const g1 = new Chess('rnbqkbnr/pppppppp/8/8/5n2/8/PPPP1PPP/RNBQKB1R b KQkq - 0 1'); const mt = g1.move({ from: 'f4', to: 'e2' }) || null;
  const g2 = new Chess('rnbqkbnr/ppp1pppp/8/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'); const md = g2.move({ from: 'd8', to: 'd5' }); const g3 = new Chess(g2.fen());
  const g4 = new Chess('rnbqkbnr/pppp1ppp/8/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'); const mq = g4.move({ from: 'd8', to: 'g5' });
  st.traps.w = ['g5', 'c3']; const T = AR.springTrap(Chess, st, g4.fen(), mq);
  ok(T && !AR.pieceAt(T.fen, 'g5') && T.st.traps.w.length === 1 && new Chess().load(T.fen), 'trap destroys the queen on g5');
  // trap does not fire if it would expose the mover's king
  const g5 = new Chess('4k3/4r3/8/8/8/8/8/4Q2K b - - 0 1'); const mr = g5.move({ from: 'e7', to: 'e6' }); st.traps.w = ['e6'];
  ok(!AR.springTrap(Chess, st, g5.fen(), mr), 'trap held back when the king would be exposed');
  // allowed: shield and chains
  st.shield = { e5: 3 }; const gA = new Chess('4k3/8/8/4p3/3P4/8/8/4K3 w - - 0 1'); const all = gA.moves({ verbose: true });
  ok(!AR.allowed(st, all.find((m) => m.san === 'dxe5'), all), 'shielded piece cannot be captured');
  st.shield = {}; st.chains = { d4: 3 }; ok(!AR.allowed(st, all.find((m) => m.from === 'd4'), all), 'chained piece cannot move');
  const gK = new Chess('4k3/8/8/8/8/8/3P4/8 w - - 0 1'); // only pawn moves... plus no king: invalid; use king boxed
  // tracking
  let st2 = AR.track({ ...AR.newArcade({}), shield: { e2: 3 }, chains: {} }, { from: 'e2', to: 'e4', color: 'w', flags: 'b' });
  ok(st2.shield.e4 === 2 && !st2.shield.e2, 'shield follows its piece and counts down');
  // spells
  let s3 = AR.newArcade({ spells: true }); const fs = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1';
  const sm = AR.cast(Chess, s3, fs, 'w', 'smite', 'g8', {}); ok(sm.ok && !AR.pieceAt(sm.fen, 'g8') && sm.fen.split(' ')[1] === 'b' && new Chess().load(sm.fen), 'smite removes a knight and passes the turn');
  ok(!AR.cast(Chess, sm.st, sm.fen, 'w', 'smite', 'b8', {}).ok, 'spell used once');
  const hl = AR.cast(Chess, s3, fs, 'w', 'heal', 'e4', { e4: 0.3 }); ok(hl.ok && hl.hp.e4 === undefined, 'heal');
  s3.lost.w.push('n'); const rv = AR.cast(Chess, s3, 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/R1BQKBNR w KQkq - 0 1', 'w', 'revive', null, {}); ok(rv.ok && AR.pieceAt(rv.fen, 'b1').type === 'n', 'revive a knight on b1');
  ok(!AR.cast(Chess, s3, '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'w', 'heal', 'e1', { e1: 0.2 }).ok, 'no bishop, no spells');
  // power and shifters
  const fp = 'rnbqkbnr/ppp2ppp/8/3pp3/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3', mvp = new Chess(fp).move('exd5');
  const dz = AR.arcadeDuel({ cfg: { power: true } }, fp, mvp, setupDuel(mvp, {}), CLASSES);
  ok(dz.att.bonuses.some((b) => b.startsWith('power')) && dz.def.bonuses.some((b) => b.startsWith('power')), 'power squares count for both');
  const fn = '4k3/8/8/3r4/8/4N3/8/4K3 w - - 0 1', mvn = new Chess(fn).move('Nxd5');
  const dn = AR.arcadeDuel({ cfg: { shifters: true } }, fn, mvn, setupDuel(mvn, {}), CLASSES); ok(dn.att.type === 'r' && dn.att.shiftFrom === 'n', 'knight shifts into a rook');
  // last stand helper: checkers
  ok(AR.checkers(Chess, '4k3/4Q3/4K3/8/8/8/8/8 b - - 0 1').join() === 'e7', 'checker found');
}
console.log(fails ? `${fails} FAILED` : 'all checks passed'); process.exit(fails ? 1 : 0);
