// node tools/test_battle.mjs : rules and duel checks for Battle mode, plus a balance table.
import { CLASSES, trackMove, setupDuel, lostAttack, moverLeftInCheck, isLight } from '../js/battle_rules.js';
import { autoDuel } from '../js/battle_sim.js';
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
console.log(fails ? `${fails} FAILED` : 'all checks passed'); process.exit(fails ? 1 : 0);
