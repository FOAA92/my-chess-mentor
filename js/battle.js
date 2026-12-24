// Battle chess for Play: every capture is settled by a fight. Game types: Battle chess (fights only) and Arcade
// battle (fights plus the extras in battle_arcade.js). How fights are settled: you fight, the computer fights for
// you while you watch, or an instant result. Settings kept on this device in mcm.battle.v1.
import { setupDuel, trackMove, lostAttack, moverLeftInCheck, CLASSES } from './battle_rules.js';
import { autoDuel } from './battle_sim.js';
import { isPhone } from './boardview.js';
import { GAMES } from './party_games.js';
import { newArcade, allowed, track, tick, springTrap, arcadeDuel, checkers, editFen, removeSquare, EXTRAS } from './battle_arcade.js';

const KEY = 'mcm.battle.v1';
export const battle = Object.assign({ mode: 'off', contest: 'fight', resolve: 'fight', gfx: 'auto', team: 'champ-heroic', foe: 'match', ask: true, extras: { spells: true, traps: true, power: true, shifters: true, laststand: true } },
  (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
// Champions HD became the default team (Remy 2026-12-21). Players still on the old default move over once;
// anyone who picks a team after this keeps their pick (teamPicked).
if (!battle.teamPicked) { if (battle.team === 'heroes') battle.team = 'champ-heroic'; battle.teamPicked = true; }
if (battle.mode === 'fight' || battle.mode === 'quick') { battle.resolve = battle.mode; battle.mode = 'battle'; }   // older setting
export const saveBattle = () => { try { localStorage.setItem(KEY, JSON.stringify(battle)); } catch (e) { /* ignore */ } };
export const gfxLevel = () => (battle.gfx === 'auto' ? (isPhone() ? 'phone' : 'full') : battle.gfx);
export const MODES = [['off', 'Normal chess'], ['battle', 'Battle chess: every capture is a fight'], ['arcade', 'Arcade battle: fights plus spells, traps and more']];
export const RESOLVE = [['fight', 'I play them myself'], ['watch', 'The computer plays for me, I watch'], ['quick', 'Instant result, nothing on screen']];
export const CONTESTS = [['fight', 'A fight'], ['party', 'A minigame (30 s, Mario Party style)'], ['mix', 'Mix: fight or minigame at random']];
export const FOES = [['match', 'Matches his chess strength'], ['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
export const TEAMS = [['heroes', 'Heroes (knights, mages, rangers)'], ['undead', 'Undead (skeleton army)'], ['mine', 'My fighters (made in Arena > My fighters)'], ['champ-heroic', 'Champions HD: you lead the Heroic army (download on first fight)'], ['champ-undead', 'Champions HD: you lead the Undead army (download on first fight)']];
import * as Fighters from './fighter_kit.js';
// Your own fighters stand in for your pieces when the team is 'mine' (pieces without one stay Heroes).
// Which fighters you and the other side field, for fights away from the board (Arena).
export function packFor(t = battle.team) { const mine = t === 'undead' ? 'b' : t === 'champ-heroic' ? 'cw' : t === 'champ-undead' ? 'cb' : 'w'; return { mine, his: { w: 'b', b: 'w', cw: 'cb', cb: 'cw' }[mine] }; }
export function dress(f, me) { if (battle.team !== 'mine' || f.color !== me) return; const x = Fighters.forPiece(f.type); if (x) { f.pack = x.base; f.look = x; f.label = x.name; } }
export { EXTRAS };

// A new game's battle state. me: your colour.
export function newBattleState(me) {
  const on = battle.mode !== 'off';
  const t = battle.team, mine = t === 'undead' ? 'b' : t === 'champ-heroic' ? 'cw' : t === 'champ-undead' ? 'cb' : 'w';
  const theirs = { w: 'b', b: 'w', cw: 'cb', cb: 'cw' }[mine];
  const pack = { [me]: mine, [me === 'w' ? 'b' : 'w']: theirs };
  return { on, mode: battle.mode, hp: {}, log: [], pack, arc: on && battle.mode === 'arcade' ? newArcade(battle.extras) : null };
}
const pct = (x) => (x * 100).toFixed(2) + '%';

async function fight(duel, youSide, skill, resolve = battle.resolve) {
  if (battle.contest === 'party' || (battle.contest === 'mix' && Math.random() < 0.5)) {
    const pskill = [youSide === 'att' ? 0.6 : skill, youSide === 'att' ? skill : 0.6];
    if (resolve !== 'quick') {
      try { const { runParty } = await import('./party.js'); return await runParty({ you: resolve === 'fight' ? youSide : null, skill, att: duel.att, def: duel.def, square: duel.square, lowGfx: gfxLevel() === 'phone' }); }
      catch (e) { /* fall back to the instant result */ }
    }
    const { simulate, GAMES } = await import('./party_games.js'), ids = Object.keys(GAMES), game = ids[(Math.random() * ids.length) | 0];
    const r = simulate(game, pskill[0], pskill[1], (Math.random() * 1e9) | 0, [duel.att.frac, duel.def.frac]);
    return { winner: r.winner, left: (r.winner === 'att' ? duel.att.frac : duel.def.frac) ?? 1, scores: r.scores, game };
  }
  if (resolve !== 'quick') {
    try { const { runDuel } = await import('./battle_view.js'); return await runDuel({ duel, you: resolve === 'fight' ? youSide : null, skill, gfx: gfxLevel() }); }
    catch (e) { /* no 3D: fall back to the instant result */ }
  }
  return autoDuel(duel.att, duel.def, youSide === 'att' ? 0.6 : skill, youSide === 'att' ? skill : 0.6, (Math.random() * 1e9) | 0);
}

// Is this move allowed by the arcade extras (shields, chains)?
export function moveAllowed(ChessCtor, B, fen, from, to) {
  if (!B || !B.arc) return true;
  const g = new ChessCtor(fen), all = g.moves({ verbose: true }), mv = all.find((m) => m.from === from && m.to === to);
  return !mv || allowed(B.arc, mv, all);
}
export function allowedMoves(ChessCtor, B, fen) { const all = new ChessCtor(fen).moves({ verbose: true }); return B && B.arc ? all.filter((m) => allowed(B.arc, m, all)) : all; }

// One move in a battle game. B: battle state (changed in place). Returns { kind: 'normal' | 'won' | 'lost' | 'kingfell',
// move, fen (when the position was rebuilt), notes }.
export async function battleMove(ChessCtor, g, from, to, promotion, me, skill, B, resolve) {
  const fenB = g.fen(), probe = new ChessCtor(fenB), mv = probe.move({ from, to, promotion });
  if (!mv) return null;
  const notes = [];
  let kind = 'normal';
  if (mv.captured) {
    let duel = setupDuel(mv, B.hp);
    if (B.arc) duel = arcadeDuel(B.arc, fenB, mv, duel, CLASSES);
    duel.att.pack = B.pack[duel.att.color]; duel.def.pack = B.pack[duel.def.color]; dress(duel.att, me); dress(duel.def, me);
    const res = await fight(duel, mv.color === me ? 'att' : 'def', skill, resolve);
    const A = CLASSES[mv.piece].name, D = CLASSES[mv.captured].name, how = res.game ? `${GAMES[res.game].name} (${Math.max(...res.scores)} to ${Math.min(...res.scores)}${res.scores[0] === res.scores[1] ? ', tie goes to the attacker' : ''})` : 'the fight';
    if (res.winner !== 'att') {
      const L = lostAttack(fenB, mv, B.hp, res.left);
      const fell = L.kingFell || moverLeftInCheck(ChessCtor, L.fen);
      B.hp = L.hp; if (B.arc) { B.arc = tick(removeSquare(B.arc, mv.from)); B.arc.lost[mv.color].push(mv.piece); }
      notes.push(`${mv.san} failed: the ${D} on ${mv.to} won ${how} (${pct(res.left)} health left) and the ${A} is gone.` + (fell ? ' The king is left in check and falls.' : ''));
      return { kind: fell ? 'kingfell' : 'lost', move: mv, fen: L.fen, notes };
    }
    kind = 'won';
    notes.push(`${mv.san}: the ${A} won ${how} on ${mv.to} with ${pct(res.left)} health left.`);
    g.move({ from, to, promotion });
    B.hp = trackMove(B.hp, mv); if (res.left < 1) B.hp[mv.to] = Math.max(0.01, res.left); else delete B.hp[mv.to];
  } else { g.move({ from, to, promotion }); B.hp = trackMove(B.hp, mv); }
  if (B.arc) {
    B.arc = track(B.arc, mv);
    const T = springTrap(ChessCtor, B.arc, g.fen(), mv);
    if (T) { B.arc = T.st; delete B.hp[mv.to]; notes.push(T.note); return { kind: 'trap', move: mv, fen: T.fen, notes }; }
  }
  return { kind, move: mv, notes };
}

// King's last stand: called when the side to move is checkmated in an arcade game with the extra on.
// Fights continue until the king falls or the mate is broken. Returns { fen, kingFell, notes }.
export async function lastStand(ChessCtor, fen, me, skill, B) {
  const notes = []; let f = fen;
  for (let round = 0; round < 3; round++) {
    const g = new ChessCtor(f); if (!g.in_checkmate()) return { fen: f, kingFell: false, notes };
    const side = g.turn(), att = side === 'w' ? 'b' : 'w', ks = checkers(ChessCtor, f);
    const order = { q: 5, r: 4, b: 3, n: 3, p: 1, k: 0 };
    const sq = ks.sort((a, b) => order[g.get(b).type] - order[g.get(a).type])[0];
    const kingSq = (() => { const b = g.board(); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const p = b[r][c]; if (p && p.type === 'k' && p.color === side) return 'abcdefgh'[c] + (8 - r); } return null; })();
    const pc = g.get(sq);
    const mv = { from: sq, to: kingSq, piece: pc.type, color: att, captured: 'k', flags: 'c', san: '' };
    let duel = setupDuel(mv, B.hp); if (B.arc) duel = arcadeDuel(B.arc, f, mv, duel, CLASSES);
    duel.att.pack = B.pack[att]; duel.def.pack = B.pack[side]; dress(duel.att, me); dress(duel.def, me);
    const res = await fight(duel, att === me ? 'att' : 'def', skill);
    if (res.winner === 'att') { notes.push(`Last stand: the ${CLASSES[pc.type].name} on ${sq} beat the king.`); return { fen: f, kingFell: true, notes }; }
    notes.push(`Last stand: the king won the fight against the ${CLASSES[pc.type].name} on ${sq} (${pct(res.left)} health left). The mate is broken for now.`);
    f = editFen(f, [[sq, '']], false); delete B.hp[sq]; B.hp[kingSq] = Math.max(0.01, Math.min(1, res.left));
    if (B.arc) { B.arc = removeSquare(B.arc, sq); B.arc.lost[att].push(pc.type); }
  }
  return { fen: f, kingFell: false, notes };
}

export function skillFor(opp, level, persona) {
  if (battle.foe && battle.foe !== 'match') return { easy: 0.2, normal: 0.5, hard: 0.85 }[battle.foe];
  const elo = opp.kind === 'engine' ? 600 + (level - 1) * 105 : opp.kind === 'great' ? +opp.gelo : persona ? persona.elo : opp.elo;
  return Math.max(0.15, Math.min(0.9, 0.15 + (elo - 600) / 2000 * 0.75));
}
