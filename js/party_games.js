// Party minigames: the rules only (no drawing, no DOM), so tools/test_party.mjs can run them in node.
// Each minigame is 30 seconds (Remy 2026-12-17: 45 was too long), two players, top-down arena 12 by 12 units. Player 0 is the attacker, player 1 the
// defender; a tie goes to the attacker (the same edge the attacker gets in fights).
// Shared pieces: move with a stick, one action button (dash), power-ups that favour whoever is behind
// (rubber banding, as in kart racing games), traps with a warning before they go live.
export const DT = 1 / 60, TIME = 30, W = 12, H = 12;
const H_ = H;

export const GAMES = {
  gems: { name: 'Gem Rush', goal: 'Collect the most gems.', how: 'Gold gems are worth 3. Spikes flash before they come up: touch live spikes and you drop gems. Dash into your rival to knock a gem loose.' },
  meteors: { name: 'Meteor Storm', goal: 'Collect the most stars.', how: 'Meteors fall where the red rings are. A hit costs you 2 stars. The storm gets faster near the end.' },
  sumo: { name: 'Ring Out', goal: 'Push your rival out of the ring.', how: 'Each ring out is a point. Dash into your rival to shove hard. The ring shrinks, and ice patches make you slide.' },
  lance: { name: 'Lance Duel', goal: 'Strike your rival from the side or back.', how: 'Dash into your rival to strike. Lance to lance is a clash and nobody scores, so circle round. Each clean strike is a point.' },
  tug: { name: 'Tug of War', goal: 'Pull your rival over the line.', how: 'Press Pull on the beat, when the ring closes on the rope. Perfect timing pulls hardest; a miss makes you stumble. Gold beats pull double.' },
  bomb: { name: 'Hot Bomb', goal: 'Do not be holding the bomb when it blows.', how: 'Touch your rival to pass the bomb. It flashes faster as the fuse burns. Whoever holds it at the blast gives the other a point.' },
  lava: { name: 'Lava Floor', goal: 'Collect the most coins and stay on solid ground.', how: 'Tiles glow red, then sink into lava. Fall in and you drop 3 coins. The floor sinks in bigger waves near the end.' },
  dig: { name: 'Treasure Dig', goal: 'Dig up the most treasure.', how: 'The glow under you gets warmer the closer you are to buried treasure. Press Dig to dig; digging takes a moment, and a dash into a digger stops them.' },
  race: { name: 'Dash Race', goal: 'Finish 3 laps first.', how: 'Run anticlockwise round the track. Boost pads speed you up, oil makes you slip, and dashing on the straights saves time. Furthest round wins if time runs out.' },
  shield: { name: 'Shield Wall', goal: 'Block the most arrows.', how: 'Arrows come from the walls along a red line. Face them to block (+1, gold +2). Hit from the side or back and you lose a point. You face the way you move.' },
  memory: { name: 'Memory March', goal: 'Step on the pads in the order they light up.', how: 'Watch the pads light, then run them in order. First to finish wins the round. A wrong pad sends you back to the start. Sequences grow each round.' },
  hill: { name: 'King of the Hill', goal: 'Hold the glowing zone alone.', how: 'A point every half second you stand in the zone alone. Two inside and nobody scores. The zone moves; its next spot shows as a ghost ring.' },
};
import { HOOKS } from './party_more.js';
import { META_A } from './party_extra_a.js';
import { META_B } from './party_extra_b.js';
Object.assign(GAMES, META_A, META_B);
export const POWERS = {
  speed: { name: 'Speed boots', note: 'faster for 5 s' },
  shield: { name: 'Shield', note: 'blocks one hit' },
  freeze: { name: 'Freeze', note: 'freezes your rival for 1.5 s' },
  magnet: { name: 'Magnet', note: 'pulls gems to you for 6 s' },
  heavy: { name: 'Heavy', note: 'hard to push for 7 s' },
};
const KINDS = { gems: ['speed', 'shield', 'freeze', 'magnet'], meteors: ['speed', 'shield', 'freeze'], sumo: ['speed', 'shield', 'heavy'],
  lance: ['speed', 'shield', 'freeze'], tug: [], bomb: ['speed', 'shield', 'freeze'], lava: ['speed', 'shield', 'magnet'], dig: ['speed', 'freeze'],
  race: ['speed', 'freeze', 'shield'], shield: ['shield', 'speed'], memory: ['speed', 'freeze'], hill: ['speed', 'shield', 'heavy'] };
const STRONG = { gems: ['freeze', 'magnet'], meteors: ['freeze', 'shield'], sumo: ['heavy', 'shield'], lance: ['freeze', 'shield'], tug: [], bomb: ['freeze', 'speed'],
  lava: ['magnet', 'shield'], dig: ['freeze', 'speed'], race: ['freeze', 'speed'], shield: ['shield'], memory: ['freeze'], hill: ['heavy', 'freeze'] };

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function player(x, y, frac) {
  return { x, y, vx: 0, vy: 0, r: 0.45, fx: 1, fy: 0, dashT: 0, dashCd: 0, stun: 0, frozen: 0, inv: 0, score: 0,
    pow: { speed: 0, shield: false, magnet: 0, heavy: 0 }, alive: true, respawn: 0, spd: 0.85 + 0.15 * clamp(frac ?? 1, 0, 1) };
}

// opts: { game, seed, frac: [att, def] health fractions (wounded pieces move a little slower) }
export function newGame(opts) {
  const g = opts.game, R = rng(opts.seed ?? 1), fr = opts.frac || [1, 1];
  const S = { game: g, t: 0, T: TIME, R, ev: [], items: [], traps: [], gems: [], stars: [], meteors: [], nextItem: 3, nextTrap: 4, nextMet: 1.2,
    P: [player(3.5, 6, fr[0]), player(8.5, 6, fr[1])], done: false };
  S.P[1].fx = -1;
  if (g === 'sumo') { S.ring = { x: 6, y: 6, r: 4.8 }; S.P[0].x = 4.2; S.P[1].x = 7.8; }
  if (g === 'gems') for (let i = 0; i < 6; i++) spawnGem(S);
  if (g === 'meteors') for (let i = 0; i < 4; i++) spawnStar(S);
  if (HOOKS[g]) HOOKS[g].setup(S);
  return S;
}

export function freeSpot(S, margin = 1) {
  for (let k = 0; k < 30; k++) {
    let x, y;
    if (S.ring) { const a = S.R() * Math.PI * 2, d = Math.sqrt(S.R()) * (S.ring.r - 1); x = S.ring.x + Math.cos(a) * d; y = S.ring.y + Math.sin(a) * d; }
    else { x = margin + S.R() * (W - 2 * margin); y = margin + S.R() * (H - 2 * margin); }
    if (S.P.every((p) => hyp(p.x - x, p.y - y) > 2) && (!S.spotOk || S.spotOk(x, y))) return { x, y };
  }
  return { x: W / 2, y: H / 2 };
}
function spawnGem(S, at) { const p = at || freeSpot(S); S.gems.push({ x: p.x, y: p.y, v: !at && S.R() < 0.12 ? 3 : 1, vx: 0, vy: 0, age: 0 }); }
function spawnStar(S) { const p = freeSpot(S); S.stars.push({ x: p.x, y: p.y, age: 0 }); }

// Who is behind: index of the trailing player, or -1 when level.
export const trailing = (S) => (S.P[0].score === S.P[1].score ? -1 : S.P[0].score < S.P[1].score ? 0 : 1);

export const hasPowers = (g) => ((KINDS[g] || (HOOKS[g] && HOOKS[g].powers) || []).length > 0);

export function spawnItem(S) {
  const lag = trailing(S), gap = Math.abs(S.P[0].score - S.P[1].score);
  const own = HOOKS[S.game] && HOOKS[S.game].powers, pool = gap >= 2 && (STRONG[S.game] || []).length ? STRONG[S.game] : (KINDS[S.game] || own || []);
  if (!pool.length) { S.nextItem = S.t + 99; return; }
  const kind = pool[Math.floor(S.R() * pool.length)];
  let spot = freeSpot(S);
  if (lag >= 0) {   // closer to the player who is behind
    const p = S.P[lag], a = S.R() * Math.PI * 2, d = 1.8 + S.R() * 1.5;
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (S.ring ? hyp(x - S.ring.x, y - S.ring.y) < S.ring.r - 1 : x > 1 && x < W - 1 && y > 1 && y < H - 1) spot = { x, y };
    if (S.spotOk && !S.spotOk(spot.x, spot.y)) spot = freeSpot(S);
  }
  S.items.push({ kind, x: spot.x, y: spot.y, age: 0, life: 9 });
}

export function hurt(S, i, dur, kind) {
  const p = S.P[i];
  if (p.inv > 0 || !p.alive) return false;
  if (p.pow.shield) { p.pow.shield = false; p.inv = 0.5; S.ev.push({ k: 'block', i, x: p.x, y: p.y }); return false; }
  p.stun = Math.max(p.stun, dur); p.inv = dur + 0.6; S.ev.push({ k: kind || 'hit', i, x: p.x, y: p.y });
  return true;
}

function usePower(S, i, kind) {
  const p = S.P[i], o = S.P[1 - i];
  if (kind === 'speed') p.pow.speed = 5;
  else if (kind === 'shield') p.pow.shield = true;
  else if (kind === 'magnet') p.pow.magnet = 6;
  else if (kind === 'heavy') p.pow.heavy = 7;
  else if (kind === 'freeze') { if (o.pow.shield) { o.pow.shield = false; S.ev.push({ k: 'block', i: 1 - i, x: o.x, y: o.y }); } else { o.frozen = 1.5; o.stun = Math.max(o.stun, 1.5); } }
  S.ev.push({ k: 'power', i, kind, x: p.x, y: p.y });
}

const onIce = (S, p) => S.traps.some((t) => t.kind === 'ice' && t.warn <= 0 && hyp(p.x - t.x, p.y - t.y) < t.r);

// One step. inputs: [{ mx, my, dash }, { mx, my, dash }], mx and my from -1 to 1, dash true on the press.
export function step(S, inputs) {
  if (S.done) return S;
  const dt = DT; S.t += dt;
  // ----- players -----
  S.P.forEach((p, i) => {
    for (const k of ['speed', 'magnet', 'heavy']) p.pow[k] = Math.max(0, p.pow[k] - dt);
    p.stun = Math.max(0, p.stun - dt); p.frozen = Math.max(0, p.frozen - dt); p.inv = Math.max(0, p.inv - dt);
    p.dashCd = Math.max(0, p.dashCd - dt); p.dashT = Math.max(0, p.dashT - dt);
    p.boost = Math.max(0, (p.boost || 0) - dt); p.slip = Math.max(0, (p.slip || 0) - dt); p.busy = Math.max(0, (p.busy || 0) - dt);
    if (!p.alive) { p.respawn -= dt; if (p.respawn <= 0) respawn(S, i); return; }
    const H = HOOKS[S.game];
    if (H && H.still) return;
    const inp = inputs[i] || {};
    let mx = inp.mx || 0, my = inp.my || 0; const m = hyp(mx, my); if (m > 1) { mx /= m; my /= m; }
    if (m > 0.2) { p.fx = mx / Math.max(m, 1e-6); p.fy = my / Math.max(m, 1e-6); }
    const ice = S.ring && onIce(S, p);
    if (p.stun <= 0) {
      if (inp.dash && p.dashCd <= 0 && !(H && H.action)) {
        const sp = S.game === 'sumo' ? 10.5 : 11;
        p.vx = p.fx * sp; p.vy = p.fy * sp; p.dashT = 0.2; p.dashCd = 1.1; S.ev.push({ k: 'dash', i, x: p.x, y: p.y });
      }
      if (p.dashT <= 0) {
        const top = 4.2 * p.spd * (p.pow.speed > 0 ? 1.4 : 1) * (p.boost > 0 ? 1.5 : 1) * (H && H.speed ? H.speed(S, i) : 1) * (p.busy > 0 ? 0 : 1), resp = ice || p.slip > 0 ? 1.6 : 11;
        p.vx += (mx * top - p.vx) * Math.min(1, dt * resp); p.vy += (my * top - p.vy) * Math.min(1, dt * resp);
      }
    } else { const f = ice ? 0.6 : S.ring ? 3 : 6; p.vx -= p.vx * Math.min(1, dt * f); p.vy -= p.vy * Math.min(1, dt * f); }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (H && H.clamp) H.clamp(S, p); else if (!S.ring) { p.x = clamp(p.x, p.r, W - p.r); p.y = clamp(p.y, p.r, H_ - p.r); }
  });
  collide(S);
  // ----- items -----
  if (S.t >= S.nextItem && S.items.length === 0) { spawnItem(S); S.nextItem = S.t + 5; }
  S.items = S.items.filter((it) => {
    it.age += dt; if (it.age > it.life) { S.nextItem = Math.min(S.nextItem, S.t + 2); return false; }
    const i = S.P.findIndex((p) => p.alive && hyp(p.x - it.x, p.y - it.y) < p.r + 0.45);
    if (i >= 0) { usePower(S, i, it.kind); S.nextItem = S.t + 5; return false; }
    return true;
  });
  if (HOOKS[S.game]) HOOKS[S.game].step(S, dt, inputs);
  else if (S.game === 'gems') stepGems(S, dt);
  else if (S.game === 'meteors') stepMeteors(S, dt);
  else stepSumo(S, dt);
  if (S.t >= S.T || S.end) finish(S);
  return S;
}

function collide(S) {
  const [a, b] = S.P;
  if (!a.alive || !b.alive) return;
  const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), min = a.r + b.r;
  if (d >= min || d < 1e-6) return;
  const nx = dx / d, ny = dy / d, ma = a.pow.heavy > 0 ? 2.5 : 1, mb = b.pow.heavy > 0 ? 2.5 : 1, over = min - d;
  a.x -= nx * over * mb / (ma + mb); a.y -= ny * over * mb / (ma + mb); b.x += nx * over * ma / (ma + mb); b.y += ny * over * ma / (ma + mb);
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel > 0) { const j = (2 * rel) / (ma + mb); a.vx -= j * mb * nx * 0.8; a.vy -= j * mb * ny * 0.8; b.vx += j * ma * nx * 0.8; b.vy += j * ma * ny * 0.8; }
  const Hk = HOOKS[S.game];
  if (Hk && Hk.touch) Hk.touch(S);
  // A dash into the rival is a shove
  for (const [p, q, s, qi] of [[a, b, 1, 1], [b, a, -1, 0]]) {
    if (p.dashT <= 0 || q.inv > 0) continue;
    if (Hk && Hk.dashHit && Hk.dashHit(S, 1 - qi, qi, nx * s, ny * s)) { p.dashT = 0; continue; }
    const push = (S.game === 'sumo' ? 11 : 6) * ((p.pow.heavy > 0 ? 2.5 : 1) / (q.pow.heavy > 0 ? 2.5 : 1));
    if (q.pow.shield) { q.pow.shield = false; q.inv = 0.5; S.ev.push({ k: 'block', i: qi, x: q.x, y: q.y }); p.dashT = 0; continue; }
    q.vx = nx * s * push; q.vy = ny * s * push; q.stun = Math.max(q.stun, S.game === 'sumo' ? 0.45 : 0.25); q.inv = 0.4; p.dashT = 0;
    S.ev.push({ k: 'bump', i: qi, x: q.x, y: q.y });
    if (S.game === 'gems' && q.score > 0) { q.score--; dropGems(S, q, 1); }
  }
}

export function dropGems(S, p, n) {
  for (let k = 0; k < n; k++) {
    const a = S.R() * Math.PI * 2;
    S.gems.push({ x: p.x, y: p.y, v: 1, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, age: -0.6 });
  }
}

function stepGems(S, dt) {
  // spikes: warn 1 s, live 2.6 s; two at a time after 25 s
  if (S.t >= S.nextTrap) {
    const n = S.t > S.T * 0.55 ? 2 : 1;
    for (let k = 0; k < n; k++) { const p = freeSpot(S, 1.5); S.traps.push({ kind: 'spike', x: p.x, y: p.y, r: 1.1, warn: 1.0, live: 2.6 }); }
    S.nextTrap = S.t + 5.5;
  }
  S.traps = S.traps.filter((t) => { if (t.warn > 0) { t.warn -= dt; return true; } t.live -= dt; return t.live > 0; });
  for (const t of S.traps) if (t.warn <= 0) S.P.forEach((p, i) => {
    if (hyp(p.x - t.x, p.y - t.y) < t.r + p.r * 0.5 && hurt(S, i, 1.0, 'spike')) { const n = Math.min(2, p.score); p.score -= n; dropGems(S, p, n); }
  });
  S.gems = S.gems.filter((gm) => {
    gm.age += dt;
    if (gm.vx || gm.vy) { gm.x = clamp(gm.x + gm.vx * dt, 0.4, W - 0.4); gm.y = clamp(gm.y + gm.vy * dt, 0.4, H - 0.4); gm.vx *= 0.9; gm.vy *= 0.9; if (hyp(gm.vx, gm.vy) < 0.05) gm.vx = gm.vy = 0; }
    for (const [i, p] of S.P.entries()) {
      if (p.pow.magnet > 0) { const d = hyp(p.x - gm.x, p.y - gm.y); if (d < 3.2 && d > 0.01) { gm.x += (p.x - gm.x) / d * 6 * dt; gm.y += (p.y - gm.y) / d * 6 * dt; } }
      if (gm.age > 0 && p.stun <= 0 && hyp(p.x - gm.x, p.y - gm.y) < p.r + 0.35) { p.score += gm.v; S.ev.push({ k: 'gem', i, v: gm.v, x: gm.x, y: gm.y }); return false; }
    }
    return true;
  });
  while (S.gems.length < 6) spawnGem(S);
}

function stepMeteors(S, dt) {
  if (S.t >= S.nextMet) {
    const rate = 0.95 - 0.55 * (S.t / S.T), aim = S.R() < 0.3;
    let x, y;
    if (aim) { const p = S.P[S.R() < 0.5 ? 0 : 1]; x = clamp(p.x + p.vx * 0.6 + (S.R() - 0.5), 1, W - 1); y = clamp(p.y + p.vy * 0.6 + (S.R() - 0.5), 1, H - 1); }
    else { x = 0.8 + S.R() * (W - 1.6); y = 0.8 + S.R() * (H - 1.6); }
    S.meteors.push({ x, y, r: 0.95, warn: 1.0 });
    S.nextMet = S.t + rate;
  }
  S.meteors = S.meteors.filter((m) => {
    m.warn -= dt; if (m.warn > 0) return true;
    S.ev.push({ k: 'boom', x: m.x, y: m.y });
    S.P.forEach((p, i) => { if (hyp(p.x - m.x, p.y - m.y) < m.r + p.r * 0.6 && hurt(S, i, 0.8, 'hit')) p.score = Math.max(0, p.score - 2); });
    return false;
  });
  S.stars = S.stars.filter((s) => {
    s.age += dt;
    const i = S.P.findIndex((p) => p.stun <= 0 && hyp(p.x - s.x, p.y - s.y) < p.r + 0.4);
    if (i >= 0) { S.P[i].score++; S.ev.push({ k: 'gem', i, v: 1, x: s.x, y: s.y }); return false; }
    return true;
  });
  while (S.stars.length < 4) spawnStar(S);
}

export function respawn(S, i) {
  const p = S.P[i], o = S.P[1 - i], c = S.ring, dx = c.x - o.x, dy = c.y - o.y, d = hyp(dx, dy) || 1;
  const off = Math.min(1.5, c.r * 0.4);
  Object.assign(p, { alive: true, x: c.x + dx / d * off, y: c.y + dy / d * off, vx: 0, vy: 0, inv: 1.0, stun: 0, frozen: 0, dashT: 0 });
}

function stepSumo(S, dt) {
  const c = S.ring; c.r = 4.8 - 1.8 * Math.min(1, S.t / S.T);
  if (S.t >= S.nextTrap) {
    const p = freeSpot(S); S.traps.push({ kind: 'ice', x: p.x, y: p.y, r: 1.4, warn: 0.8, live: 6 });
    S.nextTrap = S.t + 8;
  }
  S.traps = S.traps.filter((t) => { if (t.warn > 0) { t.warn -= dt; return true; } t.live -= dt; return t.live > 0; });
  S.P.forEach((p, i) => {
    if (!p.alive) return;
    if (hyp(p.x - c.x, p.y - c.y) > c.r + 0.15) {
      p.alive = false; p.respawn = 1.3; S.P[1 - i].score++; S.ev.push({ k: 'fall', i, x: p.x, y: p.y });
    }
  });
}

function finish(S) {
  S.done = true;
  const [a, b] = S.P, Hk = HOOKS[S.game];
  if (Hk && Hk.winner) { const w = Hk.winner(S); S.result = { winner: w.att ? 'att' : 'def', scores: [a.score, b.score], tie: !!w.tie }; return; }
  S.result = { winner: a.score >= b.score ? 'att' : 'def', scores: [a.score, b.score], tie: a.score === b.score };
}

// ----- Computer player -----
// skill 0 to 1: how often it re-plans, how far ahead it sees danger, how clean its aim is, how well it uses dash.
export function newBrain(skill) { return { skill, plan: 0, tx: 6, ty: 6, dash: false, wob: 0 }; }

export function aiInput(S, i, B) {
  const p = S.P[i], o = S.P[1 - i], sk = B.skill, Hk = HOOKS[S.game];
  if (!p.alive) return { mx: 0, my: 0 };
  if (Hk && Hk.ai) { const r = Hk.ai(S, i, B); if (r) return r; }
  B.plan -= DT;
  if (B.plan <= 0) {
    B.plan = 0.5 - 0.32 * sk + S.R() * 0.12; B.wob = (S.R() - 0.5) * (1 - sk) * 1.1; B.dash = false;
    plan(S, i, B);
  }
  let dx = B.tx - p.x, dy = B.ty - p.y; const d = hyp(dx, dy);
  if (d < 0.15) return { mx: 0, my: 0 };
  const ca = Math.cos(B.wob), sa = Math.sin(B.wob); [dx, dy] = [dx * ca - dy * sa, dx * sa + dy * ca];
  // dodge danger
  const seeWarn = 0.35 + 0.65 * sk;
  for (const m of S.meteors) if (m.warn < seeWarn) { const ex = p.x - m.x, ey = p.y - m.y, e = hyp(ex, ey); if (e < m.r + 1.2) { dx += ex / (e || 1) * 3; dy += ey / (e || 1) * 3; } }
  for (const t of S.traps) if (t.kind === 'spike' && (t.warn <= 0 || t.warn < seeWarn)) { const ex = p.x - t.x, ey = p.y - t.y, e = hyp(ex, ey); if (e < t.r + 1.0) { dx += ex / (e || 1) * 3; dy += ey / (e || 1) * 3; } }
  if (Hk && Hk.avoid) { const v = Hk.avoid(S, i, B); dx += v[0]; dy += v[1]; }
  const m = hyp(dx, dy) || 1, dash = B.dash && (Hk && Hk.action ? p.busy <= 0 : p.dashCd <= 0) && S.R() < (Hk && Hk.action ? 1 : 0.08 + 0.25 * sk);
  if (dash) B.dash = false;
  return { mx: dx / m, my: dy / m, dash };
}

function plan(S, i, B) {
  if (HOOKS[S.game] && HOOKS[S.game].plan) return HOOKS[S.game].plan(S, i, B);
  const p = S.P[i], o = S.P[1 - i], sk = B.skill, d = (q) => hyp(q.x - p.x, q.y - p.y);
  const it = S.items.find((t) => d(t) < 3 + 3 * sk);
  if (S.game === 'sumo') {
    const c = S.ring, pr = hyp(p.x - c.x, p.y - c.y);
    if (pr > c.r - 1.1 * (0.6 + sk)) { B.tx = c.x; B.ty = c.y; return; }
    if (it && d(it) < 2.5) { B.tx = it.x; B.ty = it.y; return; }
    if (!o.alive) { B.tx = c.x; B.ty = c.y; return; }
    const ox = o.x - c.x, oy = o.y - c.y, od = hyp(ox, oy) || 1;
    const bx = o.x - ox / od * 1.3, by = o.y - oy / od * 1.3;   // behind the rival, on the centre side
    if (hyp(bx - p.x, by - p.y) < 0.9 || od > c.r - 1.5) { B.tx = o.x; B.ty = o.y; B.dash = d(o) < 2.6; }
    else { B.tx = bx; B.ty = by; }
    return;
  }
  const pool = S.game === 'gems' ? S.gems.filter((g) => g.age > -0.3) : S.stars;
  let best = null, bv = -1;
  for (const g of pool) {
    let v = (g.v || 1) / (d(g) + 0.8);
    v *= 1 - 0.5 * Math.max(0, 1 - hyp(g.x - o.x, g.y - o.y) / 2) * sk;   // skip what the rival will get first
    for (const t of S.traps) if (hyp(g.x - t.x, g.y - t.y) < t.r + 0.4 && t.warn < 0.8) v *= 0.15;
    if (v > bv) { bv = v; best = g; }
  }
  if (it && (!best || d(it) < d(best) + 1.5 * sk)) best = it;
  if (S.game === 'gems' && o.score > p.score + 1 && d(o) < 2.4 && S.R() < sk) { B.tx = o.x; B.ty = o.y; B.dash = true; return; }
  if (best) { B.tx = best.x; B.ty = best.y; B.dash = d(best) > 3.2; }
}

// Play a whole minigame with the computer on both sides (instant result, tests). Returns S.result.
export function simulate(game, skA, skB, seed, frac) {
  const S = newGame({ game, seed, frac }), A = newBrain(skA), B = newBrain(skB);
  while (!S.done) { step(S, [aiInput(S, 0, A), aiInput(S, 1, B)]); S.ev.length = 0; }
  return S.result;
}
