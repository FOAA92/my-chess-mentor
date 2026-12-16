// Battle mode duel simulation (pure, no DOM). Side view: two fighters on a line from -ARENA to +ARENA.
// Fixed step of 1/60 s. The view (battle_view.js) reads the state to animate; the computer fighter is an AI here.
import { CLASSES } from './battle_rules.js';

export const DT = 1 / 60, ARENA = 5.5, TIME = 30;
const DODGE = 0.42, DODGE_SAFE = 0.28, BLOCKSTUN = 0.18, SPECIAL_T = { lunge: 0.5, bash: 0.45, bolt: 0.5, spin: 0.7, shot: 0.42, rally: 0.8 };

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// a, d: { type, color, hp, max } from setupDuel. Returns the state object.
export function createDuel(a, d, seed = 1) {
  const mk = (f, x, dir, id) => ({ id, side: f.side, type: f.type, color: f.color, C: CLASSES[f.type], x, dir, vx: 0, hp: f.hp, max: f.max, act: 'idle', t: 0, hitDone: false, cool: 0.6, stunT: 0, blocking: false, flash: 0, combo: 0 });
  return { t: 0, over: false, winner: null, f: [mk(a, -2.4, 1, 0), mk(d, 2.4, -1, 1)], shots: [], events: [], rnd: rng(seed), freeze: 0, buf: [{}, {}] };
}

const busy = (F) => ['attack', 'special', 'hit', 'dodge', 'dead', 'stun', 'blockhit'].includes(F.act);
function start(F, act) { F.act = act; F.t = 0; F.hitDone = false; }

// inputs: [in0, in1], each { move: -1|0|1 (screen direction), attack, special, dodge (pressed this step), block (held) }
export function step(S, inputs) {
  if (S.over) return S;
  S.events = [];
  // input buffer: a press made while busy stays valid for 0.15 s (9 steps), so mashing never gets lost
  for (let i = 0; i < 2; i++) { const I = inputs[i] || {}, B = S.buf[i];
    for (const k of ['attack', 'special', 'dodge']) { if (I[k]) B[k] = 9; else if (B[k]) B[k] -= 1; }
    inputs[i] = Object.assign({}, I, { attack: B.attack > 0, special: B.special > 0, dodge: B.dodge > 0 }); }
  // hit stop: the whole fight freezes for a few steps when a blow lands (weight, as in most fighting games)
  if (S.freeze > 0) { S.freeze -= 1; return S; }
  S.t += DT;
  const [A, B] = S.f;
  for (let i = 0; i < 2; i++) {
    const F = S.f[i], O = S.f[1 - i], I = inputs[i] || {}, C = F.C;
    F.t += DT; F.cool = Math.max(0, F.cool - DT); F.flash = Math.max(0, F.flash - DT);
    if (F.act === 'dead') continue;
    if (!busy(F)) F.dir = O.x > F.x ? 1 : -1;
    // finished actions
    if (F.act === 'attack' && F.t >= C.wind + C.act + C.rec) start(F, 'idle');
    if (F.act === 'special' && F.t >= SPECIAL_T[C.special.kind]) start(F, 'idle');
    if ((F.act === 'hit' || F.act === 'blockhit') && F.t >= F.stunT) start(F, 'idle');
    if (F.act === 'stun' && F.t >= F.stunT) start(F, 'idle');
    if (F.act === 'dodge' && F.t >= DODGE) start(F, 'idle');
    // new orders
    if (!busy(F)) {
      F.blocking = !!I.block;
      const B = S.buf[i];
      if (I.dodge) { B.dodge = 0; start(F, 'dodge'); F.vx = -F.dir * 6.2; S.events.push({ k: 'dodge', id: i }); }
      else if (I.special && F.cool <= 0) { B.special = 0; start(F, 'special'); F.cool = C.special.cool; S.events.push({ k: 'special', id: i, kind: C.special.kind }); if (C.special.kind === 'lunge') F.vx = F.dir * C.special.dist / 0.25; }
      else if (I.attack) { B.attack = 0; start(F, 'attack'); F.combo = (F.combo + 1) % 3; S.events.push({ k: 'swing', id: i }); }
      else if (F.blocking) { F.act = 'block'; F.vx = 0; }
      else { const mv = I.move || 0; F.vx = mv * C.speed * (mv === F.dir ? 1 : 0.7); F.act = mv ? (mv === F.dir ? 'walk' : 'back') : 'idle'; }
    }
    if (F.act === 'block' && !I.block) F.act = 'idle';
    // movement
    if (F.act === 'dodge') F.vx *= 0.9;
    else if (F.act === 'special' && C.special.kind === 'lunge') { if (F.t > 0.25) F.vx = 0; }
    else if (busy(F)) F.vx *= 0.8;
    F.x = Math.max(-ARENA, Math.min(ARENA, F.x + F.vx * DT));
  }
  // keep a small gap between bodies
  const gap = 1.15; if (Math.abs(A.x - B.x) < gap) { const m = (A.x + B.x) / 2, s = A.x <= B.x ? -1 : 1; A.x = m + s * gap / 2; B.x = m - s * gap / 2; }
  // hits
  for (let i = 0; i < 2; i++) {
    const F = S.f[i], O = S.f[1 - i], C = F.C;
    if (F.act === 'attack' && !F.hitDone && F.t >= C.wind && F.t <= C.wind + C.act) {
      if (Math.abs(O.x - F.x) <= C.reach && Math.sign(O.x - F.x) === F.dir) { F.hitDone = true; land(S, F, O, C.dmg * (F.combo === 0 ? 1.25 : 1), C.stun); }
    }
    if (F.act === 'special' && !F.hitDone) {
      const k = C.special.kind, sp = C.special;
      if (k === 'lunge' && F.t > 0.12 && Math.abs(O.x - F.x) <= C.reach + 0.2 && Math.sign(O.x - F.x) === F.dir) { F.hitDone = true; land(S, F, O, sp.dmg, C.stun + 0.1); }
      if (k === 'bash' && F.t > 0.18) { F.hitDone = true; if (Math.abs(O.x - F.x) <= C.reach && Math.sign(O.x - F.x) === F.dir) land(S, F, O, sp.dmg, sp.stunFor, true); }
      if (k === 'spin' && F.t > 0.3) { F.hitDone = true; if (Math.abs(O.x - F.x) <= sp.reach) land(S, F, O, sp.dmg, C.stun + 0.2); }
      if ((k === 'bolt' || k === 'shot') && F.t > 0.22) { F.hitDone = true; S.shots.push({ x: F.x + F.dir * 0.8, dir: F.dir, vel: sp.vel, dmg: sp.dmg, from: i, kind: k, life: 2 }); S.events.push({ k: 'shoot', id: i, kind: k }); }
      if (k === 'rally' && F.t > 0.5) { F.hitDone = true; F.hp = Math.min(F.max, F.hp + sp.heal * F.C.hp); S.events.push({ k: 'heal', id: i }); }
    }
  }
  for (const s of S.shots) {
    s.x += s.dir * s.vel * DT; s.life -= DT; const O = S.f[1 - s.from];
    if (s.life > 0 && O.act !== 'dead' && Math.abs(O.x - s.x) < 0.6) { s.life = 0; land(S, S.f[s.from], O, s.dmg, 0.3); }
    if (Math.abs(s.x) > ARENA + 1) s.life = 0;
  }
  S.shots = S.shots.filter((s) => s.life > 0);
  // end
  const dead = S.f.find((F) => F.hp <= 0);
  if (dead) { dead.hp = 0; start(dead, 'dead'); S.over = true; S.winner = dead.id === 0 ? 'def' : 'att'; S.events.push({ k: 'ko', id: dead.id }); }
  else if (S.t >= TIME) { S.over = true; const ra = A.hp / A.max, rb = B.hp / B.max; S.winner = ra > rb + 1e-9 ? 'att' : 'def'; S.events.push({ k: 'time' }); }
  return S;
}

function land(S, F, O, dmg, stun, unblockable) {
  if (O.act === 'dead') return;
  if (O.act === 'dodge' && O.t < DODGE_SAFE) { S.events.push({ k: 'miss', id: O.id }); return; }
  const facing = Math.sign(F.x - O.x) === O.dir;
  if (!unblockable && (O.act === 'block' || O.act === 'blockhit') && facing) {
    O.hp -= dmg * (1 - O.C.blockCut); O.act = 'blockhit'; O.t = 0; O.stunT = BLOCKSTUN; O.vx = -O.dir * 2; S.events.push({ k: 'block', id: O.id }); return;
  }
  O.hp -= dmg; O.flash = 0.18; S.events.push({ k: 'hit', id: O.id, dmg, heavy: dmg >= 15 });
  S.freeze = dmg >= 15 ? 6 : 3;
  if (O.act === 'attack' && O.C.stun < 0.15 && stun < 0.6) return;   // heavy fighters keep swinging (armour)
  O.act = stun >= 0.6 ? 'stun' : 'hit'; O.t = 0; O.stunT = stun; O.vx = F.dir * 2.5; O.hitDone = true;
}

// Computer fighter. skill 0 (weak) to 1 (strong). Returns an input for fighter i.
export function aiInput(S, i, brain) {
  const F = S.f[i], O = S.f[1 - i], C = F.C, r = S.rnd;
  brain.wait = (brain.wait || 0) - DT;
  const I = { move: 0, block: brain.holdBlock > 0 };
  brain.holdBlock = Math.max(0, (brain.holdBlock || 0) - DT);
  if (F.act === 'dead' || brain.wait > 0) { I.move = brain.lastMove || 0; return I; }
  const sk = brain.skill, react = 0.42 - 0.3 * sk;
  brain.wait = react * (0.6 + 0.8 * r());
  const dist = Math.abs(O.x - F.x), toward = O.x > F.x ? 1 : -1;
  const ranged = C.special.kind === 'bolt' || C.special.kind === 'shot';
  const threat = (O.act === 'attack' && O.t < O.C.wind + 0.05 && dist < O.C.reach + 0.4) || (O.act === 'special' && O.t < 0.25) || S.shots.some((s) => s.from !== i && Math.sign(F.x - s.x) === s.dir && Math.abs(F.x - s.x) < 3.2);
  if (threat && r() < 0.25 + 0.6 * sk) { if (r() < 0.55) { I.block = true; brain.holdBlock = 0.35; } else I.dodge = true; brain.lastMove = 0; return I; }
  if (F.C.special.kind === 'rally' && F.cool <= 0 && F.hp / F.max < 0.45 && dist > 2) { I.special = true; return I; }
  if (ranged && F.cool <= 0 && dist > 2.2 && r() < 0.5 + 0.4 * sk) { I.special = true; return I; }
  if (!ranged && F.cool <= 0 && dist < (C.special.kind === 'lunge' ? 3 : C.reach + 0.3) && r() < 0.25 + 0.4 * sk) { I.special = true; return I; }
  if (dist <= C.reach * 0.95 && r() < 0.45 + 0.45 * sk) { I.attack = true; brain.lastMove = 0; return I; }
  if (ranged && dist < 2 && r() < 0.5 * sk) { I.move = -toward; brain.lastMove = I.move; return I; }
  I.move = dist > C.reach * 0.8 ? toward : (r() < 0.3 ? -toward : 0); brain.lastMove = I.move;
  return I;
}

// Settle a duel with no player input: both fighters on the computer at the given skills. Returns { winner, left, t }.
export function autoDuel(a, d, skillA = 0.6, skillD = 0.6, seed = 7) {
  const S = createDuel(a, d, seed), bA = { skill: skillA }, bD = { skill: skillD };
  while (!S.over) step(S, [aiInput(S, 0, bA), aiInput(S, 1, bD)]);
  const W = S.f[S.winner === 'att' ? 0 : 1];
  return { winner: S.winner, left: Math.min(1, W.hp / W.C.hp), t: S.t };
}
