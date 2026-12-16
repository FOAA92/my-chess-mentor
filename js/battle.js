// Battle mode for Play: every capture is settled by a duel (battle_view.js) or by the numbers (quick resolve).
// Settings kept on this device in mcm.battle.v1.
import { setupDuel, trackMove, lostAttack, moverLeftInCheck, CLASSES } from './battle_rules.js';
import { autoDuel } from './battle_sim.js';
import { isPhone } from './boardview.js';

const KEY = 'mcm.battle.v1';
export const battle = Object.assign({ mode: 'off', gfx: 'auto' }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
export const saveBattle = () => { try { localStorage.setItem(KEY, JSON.stringify(battle)); } catch (e) { /* ignore */ } };
export const gfxLevel = () => (battle.gfx === 'auto' ? (isPhone() ? 'phone' : 'full') : battle.gfx);
export const MODES = [['off', 'Off: normal chess'], ['fight', 'Fight every capture (you control your fighter)'], ['quick', 'Quick resolve (the numbers decide, no fight)']];

// One move in a battle game. g: chess.js game; me: your colour; skill: computer fighter 0 to 1; hp: health map.
// Returns { kind: 'normal' | 'won' | 'lost' | 'kingfell', move, fen, hp, note }.
export async function battleMove(ChessCtor, g, from, to, promotion, me, skill, hp) {
  const probe = new ChessCtor(g.fen()), mv = probe.move({ from, to, promotion });
  if (!mv) return null;
  if (!mv.captured) { g.move({ from, to, promotion }); return { kind: 'normal', move: mv, hp: trackMove(hp, mv) }; }
  const duel = setupDuel(mv, hp), youAtt = mv.color === me;
  let res;
  if (battle.mode === 'fight') {
    try { const { runDuel } = await import('./battle_view.js'); res = await runDuel({ duel, you: youAtt ? 'att' : 'def', skill, gfx: gfxLevel() }); }
    catch (e) { res = null; }
  }
  if (!res) res = autoDuel(duel.att, duel.def, youAtt ? 0.6 : skill, youAtt ? skill : 0.6, (Math.random() * 1e9) | 0);
  const A = CLASSES[mv.piece].name, D = CLASSES[mv.captured].name, pct = (x) => (x * 100).toFixed(2) + '%';
  if (res.winner === 'att') {
    g.move({ from, to, promotion });
    const h = trackMove(hp, mv); if (res.left < 1) h[mv.to] = Math.max(0.01, res.left); else delete h[mv.to];
    return { kind: 'won', move: mv, hp: h, note: `${mv.san}: the ${A} won the fight on ${mv.to} with ${pct(res.left)} health left.` };
  }
  const L = lostAttack(g.fen(), mv, hp, res.left);
  const fell = L.kingFell || moverLeftInCheck(ChessCtor, L.fen);
  return { kind: fell ? 'kingfell' : 'lost', move: mv, fen: L.fen, hp: L.hp, note: `${mv.san} failed: the ${D} on ${mv.to} won the fight (${pct(res.left)} health left) and the ${A} is gone.` + (fell ? ' The king is left in check and falls.' : '') };
}
export function skillFor(opp, level, persona) {
  const elo = opp.kind === 'engine' ? 600 + (level - 1) * 105 : opp.kind === 'great' ? +opp.gelo : persona ? persona.elo : opp.elo;
  return Math.max(0.15, Math.min(0.9, 0.15 + (elo - 600) / 2000 * 0.75));
}
