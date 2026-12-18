// Party minigames, pack two (Remy 2026-12-17: "triple the minigames, make it varied"). Twelve games here, twelve in
// party_extra_b.js. Same hook contract as party_more.js, plus:
//   view(S)  -> list of things to draw: { id, k (kind), x, y, z, r, h, c ('p0', 'p1' or a hex colour), op, ang, len, s }
//   walls    -> S.walls [[x0, y0, x1, y1]] drawn once; S.grid { n, cell, own[] } drawn as coloured floor tiles
//   S.msg    -> a line shown under the timer (round state, "Wait...", results)
//   powers   -> power-ups that can appear (none when omitted); noStick: the game uses only the button
//   p.z      -> how high a player is (jumps)
import { hurt, freeSpot, hyp, clamp, W, H } from './party_games.js';

export const ev = (S, k, o) => S.ev.push(Object.assign({ k }, o));
export const seek = (B, x, y, dash) => { B.tx = x; B.ty = y; B.dash = !!dash; };
export const nid = (S) => (S.nid = (S.nid || 0) + 1);
export const press = (inp) => !!(inp && inp.dash);
export const gauss = (R) => { let s = 0; for (let k = 0; k < 6; k++) s += R(); return (s - 3) / Math.sqrt(0.5); };
const cellOf = (x, y) => { const c = Math.floor(x / 1.5), r = Math.floor(y / 1.5); return c < 0 || c > 7 || r < 0 || r > 7 ? -1 : r * 8 + c; };
const cx = (k) => (k % 8) * 1.5 + 0.75, cy = (k) => ((k / 8) | 0) * 1.5 + 0.75;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const pname = (i) => (i ? 'Blue' : 'Purple');
const DT1 = 1 / 60;

export const META_A = {
  snowball: { name: 'Snowball Fight', goal: 'Hit your rival with snowballs.', how: 'Press Throw to throw the way you face (you hold up to 5). Snow piles give 3 more. Each hit is a point; keep moving so his throws miss.', button: 'Throw' },
  paint: { name: 'Paint the Floor', goal: 'Own the most floor tiles at the end.', how: 'Every tile you walk on turns your colour, even his. Splash paints the 9 tiles around you (every 3.5 s). The score is how many tiles are yours right now.', button: 'Splash' },
  golf: { name: 'Mini Golf', goal: 'Sink your ball in the hole first.', how: 'Steer to turn your aim. The power bar swings: press Putt when it is where you want. A fast ball skips over the hole. First in scores, then a new hole appears.', button: 'Putt', keys: 'aim' },
  soccer: { name: 'Goal Rush', goal: 'Score in your rival\'s goal.', how: 'Run into the ball to push it, Dash to kick it hard. You attack the goal on the far side from where you start. Every goal is a point, then kick off again.' },
  quickdraw: { name: 'Quick Draw', goal: 'Press first when the light turns green.', how: 'Wait while the light is red. When it turns green, press Draw. First press wins the round. Press too early and the round goes to your rival.', button: 'Draw', noStick: true },
  stopclock: { name: 'Stop the Clock', goal: 'Stop the clock closest to 5.00 seconds.', how: 'The clock counts up, then hides after 2 seconds. Count in your head and press Stop at 5.00. Closest wins the round.', button: 'Stop', noStick: true },
  balloon: { name: 'Balloon Pump', goal: 'Pop the most balloons.', how: 'Press Pump to pump. Steady beats frantic: two presses closer than 0.11 s slip and waste a beat. A full balloon pops and scores.', button: 'Pump', noStick: true },
  maze: { name: 'Maze Run', goal: 'Reach the flag first.', how: 'Find the way through the maze to the flag. The flag is always as far from both of you. Each flag is a point, then a new one appears. Dash bumps your rival.' },
  herd: { name: 'Sheep Herding', goal: 'Drive the most sheep into your pen.', how: 'Sheep run away from you. Get behind a sheep and walk it into your pen (your colour, on your side). Dash scares them further.' },
  laser: { name: 'Laser Jump', goal: 'Collect coins and jump the lasers.', how: 'Two lasers sweep round the centre, faster and faster. Press Jump as one reaches you. A laser hit costs a point. Coins are a point each.', button: 'Jump' },
  trail: { name: 'Light Trail', goal: 'Make your rival crash.', how: 'You always move and leave a wall of light behind you. Steer; Boost gives a short burst of speed. Touch any wall of light or the edge and your rival scores. Rounds start fresh.', button: 'Boost' },
  parade: { name: 'Pawn Parade', goal: 'Have the longest line of pawns at the end.', how: 'Touch a loose pawn and it joins the line behind you. Dash into your rival\'s line to cut it: the cut pawns fall loose. The score is your line\'s length.' },
};

export const HOOKS_A = {
  // ---------- Snowball Fight ----------
  snowball: {
    action: true, powers: ['speed', 'shield'],
    setup(S) { S.balls = []; S.piles = []; S.P.forEach((p) => { p.ammo = 3; p.cd = 0; }); for (let k = 0; k < 4; k++) addPile(S); },
    step(S, dt, inp) {
      S.P.forEach((p, i) => {
        p.cd = Math.max(0, p.cd - dt);
        if (press(inp[i]) && p.cd <= 0 && p.ammo > 0 && p.stun <= 0) { p.ammo--; p.cd = 0.45; p.dig = 0.25; S.balls.push({ id: nid(S), x: p.x + p.fx * 0.5, y: p.y + p.fy * 0.5, vx: p.fx * 9, vy: p.fy * 9, o: i, life: 0.95 }); ev(S, 'dash', { i, x: p.x, y: p.y }); }
        const k = S.piles.findIndex((q) => hyp(q.x - p.x, q.y - p.y) < 0.85);
        if (k >= 0 && p.ammo < 5) { p.ammo = Math.min(5, p.ammo + 3); S.piles.splice(k, 1); ev(S, 'pad', { i, x: p.x, y: p.y }); }
      });
      if (S.piles.length < 3 && S.R() < dt * 1.5) addPile(S);
      S.balls = S.balls.filter((b) => {
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; const q = S.P[1 - b.o];
        if (hyp(q.x - b.x, q.y - b.y) < q.r + 0.2) { if (hurt(S, 1 - b.o, 0.5, 'hit')) { S.P[b.o].score++; ev(S, 'gem', { i: b.o, v: 1, x: q.x, y: q.y }); } return false; }
        return b.life > 0 && b.x > 0 && b.x < W && b.y > 0 && b.y < H;
      });
      S.msg = `Snowballs: ${pname(0)} ${S.P[0].ammo} · ${pname(1)} ${S.P[1].ammo}`;
    },
    ai(S, i, B) {
      const p = S.P[i], o = S.P[1 - i], sk = B.skill, d = hyp(o.x - p.x, o.y - p.y);
      if (p.ammo <= 0 || p.cd > 0 || d < 1.5 || d > 7.5 || S.R() > 0.04 + 0.12 * sk) return null;
      const t = d / 9 * sk, ax = o.x + o.vx * t - p.x, ay = o.y + o.vy * t - p.y, a = Math.atan2(ay, ax) + gauss(S.R) * (0.04 + (1 - sk) * 0.3);
      return { mx: Math.cos(a), my: Math.sin(a), dash: true };
    },
    plan(S, i, B) {
      const p = S.P[i], o = S.P[1 - i], it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 2.5);
      if (it) return seek(B, it.x, it.y);
      if (p.ammo <= 1 && S.piles.length) { const q = S.piles.reduce((a, b) => (hyp(a.x - p.x, a.y - p.y) < hyp(b.x - p.x, b.y - p.y) ? a : b)); return seek(B, q.x, q.y); }
      const dx = p.x - o.x, dy = p.y - o.y, d = hyp(dx, dy) || 1, side = (S.t * 0.6 + i) % 2 < 1 ? 1 : -1;
      seek(B, clamp(o.x + dx / d * 4.5 - dy / d * side * 1.5, 1, W - 1), clamp(o.y + dy / d * 4.5 + dx / d * side * 1.5, 1, H - 1));
    },
    view(S) { return [...S.piles.map((q) => ({ id: 'pl' + q.id, k: 'mound', x: q.x, y: q.y, r: 0.45, c: 0xf2f6ff })), ...S.balls.map((b) => ({ id: 'b' + b.id, k: 'ball', x: b.x, y: b.y, z: 0.9, r: 0.16, c: 0xffffff }))]; },
  },

  // ---------- Paint the Floor ----------
  paint: {
    action: true, powers: ['speed', 'freeze'],
    setup(S) { S.grid = { n: 8, cell: 1.5, own: new Array(64).fill(-1) }; S.P.forEach((p) => { p.cd = 1; }); },
    step(S, dt, inp) {
      const own = S.grid.own;
      S.P.forEach((p, i) => {
        p.cd = Math.max(0, p.cd - dt); const c = cellOf(p.x, p.y);
        if (c >= 0 && p.stun <= 0) own[c] = i;
        if (press(inp[i]) && p.cd <= 0 && p.stun <= 0 && c >= 0) {
          p.cd = 3.5; p.dig = 0.3; ev(S, 'pad', { i, x: p.x, y: p.y });
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const cc = (c % 8) + dx, rr = ((c / 8) | 0) + dy; if (cc >= 0 && cc < 8 && rr >= 0 && rr < 8) own[rr * 8 + cc] = i; }
        }
      });
      S.P[0].score = own.filter((v) => v === 0).length; S.P[1].score = own.filter((v) => v === 1).length;
    },
    ai(S, i, B) {
      const p = S.P[i], c = cellOf(p.x, p.y); if (p.cd > 0 || c < 0) return null;
      let n = 0; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const cc = (c % 8) + dx, rr = ((c / 8) | 0) + dy; if (cc >= 0 && cc < 8 && rr >= 0 && rr < 8 && S.grid.own[rr * 8 + cc] !== i) n += S.grid.own[rr * 8 + cc] === 1 - i ? 1.5 : 1; }
      return n >= 5.5 - 2 * B.skill && S.R() < 0.05 + 0.3 * B.skill ? { mx: 0, my: 0, dash: true } : null;
    },
    plan(S, i, B) {
      const p = S.P[i], own = S.grid.own; let best = -1, bv = -1;
      for (let k = 0; k < 64; k++) { if (own[k] === i) continue; let v = (own[k] === 1 - i ? 1.4 : 1) / (hyp(cx(k) - p.x, cy(k) - p.y) + 0.6); for (const d of [-1, 1, -8, 8]) if (own[k + d] !== undefined && own[k + d] !== i) v *= 1 + 0.12 * B.skill; if (v > bv) { bv = v; best = k; } }
      if (best >= 0) seek(B, cx(best), cy(best));
    },
    view() { return []; },
  },

  // ---------- Mini Golf ----------
  golf: {
    still: true, action: true,
    setup(S) {
      S.bump = []; for (let k = 0; k < 4; k++) { const q = freeSpot(S, 2); S.bump.push({ x: q.x, y: q.y }); }
      S.P.forEach((p, i) => { p.ball = { x: i ? 9.5 : 2.5, y: i ? 9.5 : 2.5, vx: 0, vy: 0 }; p.aim = 0; p.ph = i * 1.3; p.shots = 0; });
      newHole(S);
    },
    step(S, dt, inp) {
      S.P.forEach((p, i) => {
        const b = p.ball, moving = hyp(b.vx, b.vy) > 0.05, m = inp[i] ? hyp(inp[i].mx || 0, inp[i].my || 0) : 0;
        if (!moving) {
          if (m > 0.3) { const want = Math.atan2(inp[i].my, inp[i].mx), d = angDiff(want, p.aim); p.aim += clamp(d, -2.4 * dt, 2.4 * dt); }
          p.ph += dt * 3.1; p.power = 0.5 - 0.5 * Math.cos(p.ph);
          if (press(inp[i]) && p.stun <= 0) { const v = 1.2 + p.power * 11; b.vx = Math.cos(p.aim) * v; b.vy = Math.sin(p.aim) * v; p.shots++; p.dig = 0.3; ev(S, 'dash', { i, x: b.x, y: b.y }); }
        }
        // roll
        const sp = hyp(b.vx, b.vy);
        if (sp > 0) { const ns = Math.max(0, sp - 4 * dt); b.vx *= ns / sp; b.vy *= ns / sp; b.x += b.vx * dt; b.y += b.vy * dt; }
        if (b.x < 0.3 || b.x > W - 0.3) { b.vx *= -0.7; b.x = clamp(b.x, 0.3, W - 0.3); }
        if (b.y < 0.3 || b.y > H - 0.3) { b.vy *= -0.7; b.y = clamp(b.y, 0.3, H - 0.3); }
        for (const q of S.bump) { const dx = b.x - q.x, dy = b.y - q.y, d = hyp(dx, dy); if (d < 0.65 && d > 1e-6) { const nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny; if (dot < 0) { b.vx -= 1.7 * dot * nx; b.vy -= 1.7 * dot * ny; } b.x = q.x + nx * 0.65; b.y = q.y + ny * 0.65; } }
        if (hyp(b.x - S.hole.x, b.y - S.hole.y) < 0.33 && hyp(b.vx, b.vy) < 7) { p.score++; ev(S, 'gem', { i, v: 1, x: b.x, y: b.y }); b.vx = b.vy = 0; newHole(S); }
        // the player stands behind the ball
        p.x = b.x - Math.cos(p.aim) * 0.6; p.y = b.y - Math.sin(p.aim) * 0.6; p.fx = Math.cos(p.aim); p.fy = Math.sin(p.aim); p.vx = p.vy = 0;
      });
    },
    ai(S, i, B) {
      const p = S.P[i], b = p.ball; if (hyp(b.vx, b.vy) > 0.05) return { mx: 0, my: 0 };
      if (B.hole !== S.holeN) { B.hole = S.holeN; B.err = gauss(S.R) * (0.03 + (1 - B.skill) * 0.2); B.perr = gauss(S.R) * (0.02 + (1 - B.skill) * 0.12); }
      const want = Math.atan2(S.hole.y - b.y, S.hole.x - b.x) + B.err, d = hyp(S.hole.x - b.x, S.hole.y - b.y);
      const target = clamp((Math.sqrt(1.6 * 1.6 + 8 * d) - 1.2) / 11 + B.perr, 0.02, 1);
      const aimed = Math.abs(angDiff(want, p.aim)) < 0.03;
      return { mx: Math.cos(want), my: Math.sin(want), dash: aimed && Math.abs(p.power - target) < 0.02 + (1 - B.skill) * 0.05 };
    },
    view(S) {
      const out = [{ id: 'hole', k: 'hole', x: S.hole.x, y: S.hole.y, r: 0.33 }, { id: 'flag', k: 'flag', x: S.hole.x, y: S.hole.y, h: 1.6, c: 0xff4d6d }];
      S.bump.forEach((q, k) => out.push({ id: 'bu' + k, k: 'pillar', x: q.x, y: q.y, r: 0.42, h: 0.6, c: 0x5a5262 }));
      S.P.forEach((p, i) => {
        out.push({ id: 'gb' + i, k: 'ball', x: p.ball.x, y: p.ball.y, z: 0.13, r: 0.13, c: i ? 0xd8f4ff : 0xf2e6ff, glow: 'p' + i });
        if (hyp(p.ball.vx, p.ball.vy) < 0.05) out.push({ id: 'aim' + i, k: 'beam', x: p.ball.x, y: p.ball.y, z: 0.05, ang: p.aim, len: 0.6 + p.power * 3.4, c: 'p' + i, op: 0.8 });
      });
      return out;
    },
  },

  // ---------- Goal Rush ----------
  soccer: {
    powers: ['speed', 'heavy'],
    setup(S) { S.ball = { x: 6, y: 6, vx: 0, vy: 0 }; S.wait = 0; },
    clamp(S, p) { p.x = clamp(p.x, p.r + 0.3, W - p.r - 0.3); p.y = clamp(p.y, p.r, H - p.r); },
    step(S, dt) {
      const b = S.ball;
      if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) kickOff(S); return; }
      const f = Math.max(0, 1 - 0.5 * dt); b.vx *= f; b.vy *= f;
      S.P.forEach((p) => {
        const dx = b.x - p.x, dy = b.y - p.y, d = hyp(dx, dy); if (d > p.r + 0.32 || d < 1e-6) return;
        const nx = dx / d, ny = dy / d, along = b.vx * nx + b.vy * ny, push = p.dashT > 0 ? 12.5 : hyp(p.vx, p.vy) * 1.5 + 2;
        if (along < push) { b.vx += (push - along) * nx; b.vy += (push - along) * ny; }
        b.x = p.x + nx * (p.r + 0.32); b.y = p.y + ny * (p.r + 0.32);
        if (p.dashT > 0) { p.dashT = 0; ev(S, 'pass', { i: S.P.indexOf(p), x: b.x, y: b.y }); }
      });
      b.x += b.vx * dt; b.y += b.vy * dt;
      const mouth = b.y > 3 && b.y < 9;
      if (b.x < 0.3 && mouth) return goal(S, 1);
      if (b.x > W - 0.3 && mouth) return goal(S, 0);
      if (b.x < 0.3 || b.x > W - 0.3) { b.vx *= -0.75; b.x = clamp(b.x, 0.3, W - 0.3); }
      if (b.y < 0.3 || b.y > H - 0.3) { b.vy *= -0.75; b.y = clamp(b.y, 0.3, H - 0.3); }
    },
    plan(S, i, B) {
      const p = S.P[i], o = S.P[1 - i], b = S.ball, gx = i ? -0.5 : W + 0.5, gy = 6, own = i ? W : 0, sk = B.skill;
      const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 1.5); if (it) return seek(B, it.x, it.y);
      const dx = gx - b.x, dy = gy - b.y, d = hyp(dx, dy) || 1, bx = b.x - dx / d * 0.9, by = b.y - dy / d * 0.9;
      const behind = (i ? b.x < p.x : b.x > p.x);
      if (!behind && Math.abs(b.x - own) < Math.abs(p.x - own) + 1) return seek(B, (b.x + own) / 2, (b.y + 6) / 2);   // get back between ball and goal
      if (hyp(bx - p.x, by - p.y) < 0.7 + 0.3 * sk) return seek(B, b.x + dx / d, b.y + dy / d, hyp(b.x - p.x, b.y - p.y) < 1.6 && S.R() < sk);
      seek(B, bx, by); void o;
    },
    view(S) {
      const out = [{ id: 'sb', k: 'ball', x: S.ball.x, y: S.ball.y, z: 0.3, r: 0.3, c: 0xf4f4f4, spin: 1 }];
      for (const [i, x] of [[1, 0], [0, W]]) { out.push({ id: 'gp' + i + 'a', k: 'pillar', x, y: 3, r: 0.1, h: 1.2, c: 'p' + i }, { id: 'gp' + i + 'b', k: 'pillar', x, y: 9, r: 0.1, h: 1.2, c: 'p' + i }, { id: 'gn' + i, k: 'pad', x: x + (x ? 0.4 : -0.4), y: 6, r: 3, c: 'p' + i, op: 0.35 }); }
      return out;
    },
  },

  // ---------- Quick Draw ----------
  quickdraw: {
    still: true, action: true,
    setup(S) { S.q = { ph: 'pause', t: 1.2, n: 0 }; S.P[0].x = 4; S.P[1].x = 8; S.P[0].fx = 1; S.P[1].fx = -1; },
    step(S, dt, inp) {
      const Q = S.q; Q.t -= dt;
      if (Q.ph === 'pause') { S.msg = Q.res || 'Get ready'; if (Q.t <= 0) { Q.ph = 'wait'; Q.t = 1.5 + S.R() * 2.8; Q.n++; Q.res = ''; } return; }
      S.P.forEach((p, i) => {
        if (!press(inp[i]) || Q.ph === 'pause') return;
        p.dig = 0.3;
        if (Q.ph === 'wait') { S.P[1 - i].score++; Q.res = `${pname(i)} fired too early: point to ${pname(1 - i)}`; ev(S, 'hit', { i, x: p.x, y: p.y }); }
        else { p.score++; Q.res = `${pname(i)} was first (${(Q.since * 1000).toFixed(0)} ms)`; ev(S, 'gem', { i, v: 1, x: p.x, y: p.y }); }
        Q.ph = 'pause'; Q.t = 1.3;
      });
      if (Q.ph === 'wait') { S.msg = 'Wait...'; if (Q.t <= 0) { Q.ph = 'now'; Q.since = 0; ev(S, 'zone', {}); } }
      else if (Q.ph === 'now') { S.msg = 'NOW!'; Q.since += dt; if (Q.since > 1.5) { Q.ph = 'pause'; Q.t = 1; Q.res = 'Nobody fired'; } }
    },
    ai(S, i, B) {
      const Q = S.q;
      if (B.n !== Q.n) { B.n = Q.n; B.rt = 0.17 + (1 - B.skill) * 0.2 + S.R() * 0.09; B.early = S.R() < (1 - B.skill) * 0.12 ? S.R() * 1.5 : -1; }
      if (Q.ph === 'wait' && B.early >= 0 && Q.t < B.early) { B.early = -1; return { mx: 0, my: 0, dash: true }; }
      return { mx: 0, my: 0, dash: Q.ph === 'now' && Q.since >= B.rt };
    },
    view(S) { const c = S.q.ph === 'now' ? 0x3dff8a : S.q.ph === 'wait' ? 0xff3355 : 0x555060; return [{ id: 'lamp', k: 'lamp', x: 6, y: 4.2, h: 2.2, r: 0.45, c }]; },
  },

  // ---------- Stop the Clock ----------
  stopclock: {
    still: true, action: true,
    setup(S) { S.c = { ph: 'pause', t: 1.2, n: 0 }; S.P[0].x = 4; S.P[1].x = 8; },
    step(S, dt, inp) {
      const C = S.c;
      if (C.ph === 'pause') { C.t -= dt; S.msg = C.res || 'Get ready: stop at 5.00 s'; if (C.t <= 0) { C.ph = 'run'; C.run = 0; C.n++; C.stop = [null, null]; } return; }
      C.run += dt;
      S.P.forEach((p, i) => { if (press(inp[i]) && C.stop[i] == null) { C.stop[i] = C.run; p.dig = 0.3; ev(S, 'pad', { i, x: p.x, y: p.y }); } });
      S.msg = C.run < 2 ? `${C.run.toFixed(2)} s` : `? s  (stopped: ${C.stop.map((s, i) => (s == null ? '' : pname(i))).filter(Boolean).join(', ') || 'nobody yet'})`;
      if ((C.stop[0] != null && C.stop[1] != null) || C.run > 9) {
        const e = C.stop.map((s) => (s == null ? 99 : Math.abs(s - 5)));
        const show = C.stop.map((s, i) => `${pname(i)} ${s == null ? 'no stop' : s.toFixed(2) + ' s'}`).join(' · ');
        if (e[0] !== e[1]) { const w = e[0] < e[1] ? 0 : 1; S.P[w].score++; ev(S, 'gem', { i: w, v: 1, x: S.P[w].x, y: S.P[w].y }); C.res = `${show}: point to ${pname(w)}`; } else C.res = `${show}: no point`;
        C.ph = 'pause'; C.t = 1.6;
      }
    },
    ai(S, i, B) {
      const C = S.c; if (C.ph !== 'run') return { mx: 0, my: 0 };
      if (B.n !== C.n) { B.n = C.n; B.at = 5 + gauss(S.R) * (0.05 + (1 - B.skill) * 0.55); }
      return { mx: 0, my: 0, dash: C.stop[i] == null && C.run >= B.at };
    },
    view(S) { const C = S.c, vis = C.ph === 'run' && C.run < 2; return [{ id: 'clk', k: 'lamp', x: 6, y: 4.2, h: 2.2, r: 0.45, c: vis ? 0xffd84a : C.ph === 'run' ? 0x8a6cff : 0x555060, pulse: vis ? C.run : 0 }]; },
  },

  // ---------- Balloon Pump ----------
  balloon: {
    still: true, action: true,
    setup(S) { S.P.forEach((p, i) => { p.air = 0; p.last = -1; p.lock = 0; p.x = i ? 8.4 : 3.6; }); },
    step(S, dt, inp) {
      S.P.forEach((p, i) => {
        p.lock = Math.max(0, p.lock - dt);
        if (!press(inp[i]) || p.lock > 0) return;
        if (S.t - p.last < 0.11) { p.lock = 0.25; ev(S, 'slip', { i, x: p.x, y: p.y }); p.last = S.t; return; }
        p.last = S.t; p.air++; p.dig = 0.15;
        if (p.air >= 14) { p.air = 0; p.score++; ev(S, 'boom', { i, x: p.x + (i ? 1 : -1) * 0.2, y: p.y - 1.4 }); ev(S, 'gem', { i, v: 1, x: p.x, y: p.y - 1.4 }); }
      });
    },
    winner(S) { const [a, b] = S.P, ka = a.score * 100 + a.air, kb = b.score * 100 + b.air; return { att: ka >= kb, tie: ka === kb }; },
    ai(S, i, B) { const p = S.P[i]; if (B.next == null) B.next = 0; if (S.t < B.next || p.lock > 0) return { mx: 0, my: 0 }; B.next = S.t + 0.112 + (1 - B.skill) * 0.12 + S.R() * 0.05 - (S.R() < (1 - B.skill) * 0.1 ? 0.06 : 0); return { mx: 0, my: 0, dash: true }; },
    view(S) { return S.P.flatMap((p, i) => [{ id: 'bl' + i, k: 'balloon', x: p.x + (i ? 0.2 : -0.2), y: p.y - 1.4, z: 0.4, r: 0.25 + p.air * 0.055, c: 'p' + i }, { id: 'pump' + i, k: 'pillar', x: p.x, y: p.y - 0.8, r: 0.12, h: 0.7, c: 0x8a8296 }]); },
  },

  // ---------- Maze Run ----------
  maze: {
    powers: ['speed'],
    setup(S) { makeMaze(S); S.P[0].x = 0.75; S.P[0].y = 0.75; S.P[1].x = W - 0.75; S.P[1].y = H - 0.75; S.P.forEach((p) => { p.r = 0.38; }); newFlag(S); },
    clamp(S, p) {
      p.x = clamp(p.x, p.r, W - p.r); p.y = clamp(p.y, p.r, H - p.r);
      for (const w of S.walls) {
        const x0 = Math.min(w[0], w[2]) - 0.08, x1 = Math.max(w[0], w[2]) + 0.08, y0 = Math.min(w[1], w[3]) - 0.08, y1 = Math.max(w[1], w[3]) + 0.08;
        const qx = clamp(p.x, x0, x1), qy = clamp(p.y, y0, y1), dx = p.x - qx, dy = p.y - qy, d = hyp(dx, dy);
        if (d < p.r) { if (d > 1e-6) { p.x = qx + dx / d * p.r; p.y = qy + dy / d * p.r; } else { p.y += p.r; } }
      }
    },
    step(S) { S.P.forEach((p, i) => { if (hyp(p.x - S.flag.x, p.y - S.flag.y) < 0.6) { p.score++; ev(S, 'gem', { i, v: 1, x: p.x, y: p.y }); newFlag(S); } }); },
    plan(S, i, B) {
      const p = S.P[i], from = cellOf(p.x, p.y), to = cellOf(S.flag.x, S.flag.y), path = bfsPath(S, from, to);
      let next = path.length > 1 ? path[1] : to;
      if (S.R() < (1 - B.skill) * 0.3) { const nb = S.open[from]; next = nb[Math.floor(S.R() * nb.length)]; }
      seek(B, cx(next), cy(next));
    },
    view(S) { return [{ id: 'flag', k: 'flag', x: S.flag.x, y: S.flag.y, h: 1.5, c: 0xffd84a }, { id: 'fpad', k: 'pad', x: S.flag.x, y: S.flag.y, r: 0.6, c: 0xffd84a, op: 0.5 }]; },
  },

  // ---------- Sheep Herding ----------
  herd: {
    powers: ['speed'],
    setup(S) { S.sheep = []; for (let k = 0; k < 8; k++) addSheep(S); },
    step(S, dt) {
      for (const s of S.sheep) {
        if (s.wait > 0) { s.wait -= dt; continue; }
        let fx = 0, fy = 0;
        S.P.forEach((p) => { const dx = s.x - p.x, dy = s.y - p.y, d = hyp(dx, dy), rr = p.dashT > 0 ? 3.8 : 2.4; if (d < rr && d > 1e-6) { const k = (rr - d) / rr; fx += dx / d * k * 5; fy += dy / d * k * 5; } });
        s.wa += (S.R() - 0.5) * dt * 4; fx += Math.cos(s.wa) * 0.5; fy += Math.sin(s.wa) * 0.5;
        fy += (6 - s.y) * 0.05;
        s.vx += (fx - s.vx) * Math.min(1, dt * 4); s.vy += (fy - s.vy) * Math.min(1, dt * 4);
        const sp = hyp(s.vx, s.vy); if (sp > 3.4) { s.vx *= 3.4 / sp; s.vy *= 3.4 / sp; }
        s.x += s.vx * dt; s.y += s.vy * dt;
        const mouth = s.y > 4.3 && s.y < 7.7;
        if (s.x < 0.5 && mouth) { score(S, 0, s); continue; }   // each pen is on its owner's side
        if (s.x > W - 0.5 && mouth) { score(S, 1, s); continue; }
        if (s.x < 0.3 || s.x > W - 0.3) { s.vx *= -0.5; s.x = clamp(s.x, 0.3, W - 0.3); }
        if (s.y < 0.3 || s.y > H - 0.3) { s.vy *= -0.5; s.y = clamp(s.y, 0.3, H - 0.3); }
      }
    },
    plan(S, i, B) {
      const p = S.P[i], penX = i ? W + 1 : -1;
      const live = S.sheep.filter((s) => s.wait <= 0); if (!live.length) return seek(B, 6, 6);
      if (!B.sheep || B.sheep.wait > 0 || S.R() < 0.1) B.sheep = live.reduce((a, s) => { const v = 1 / (hyp(s.x - p.x, s.y - p.y) + 1) + (i ? s.x : W - s.x) * 0.03 * B.skill; return !a || v > a.v ? { s, v } : a; }, null).s;
      const s = B.sheep;
      if (S.R() < (1 - B.skill) * 0.9) return seek(B, s.x, s.y, S.R() < 0.3);   // a careless herder runs straight at the sheep
      const dx = penX - s.x, dy = 6 - s.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d, rx = p.x - s.x, ry = p.y - s.y;
      const along = rx * ux + ry * uy, lat = -rx * uy + ry * ux;
      if (along > -0.8) {   // on the wrong side: walk round the sheep, wide, so it is not pushed away from the pen
        const sg = lat >= 0 ? 1 : -1; return seek(B, clamp(s.x - uy * sg * 2.9 - ux * 1.2, 0.5, W - 0.5), clamp(s.y + ux * sg * 2.9 - uy * 1.2, 0.5, H - 0.5));
      }
      if (Math.abs(lat) > 0.6) return seek(B, s.x - ux * 1.6, s.y - uy * 1.6);
      seek(B, s.x + ux * 0.5, s.y + uy * 0.5);
    },
    view(S) {
      const out = S.sheep.filter((s) => s.wait <= 0).map((s) => ({ id: 'sh' + s.id, k: 'sheep', x: s.x, y: s.y, ang: Math.atan2(s.vy, s.vx) }));
      for (const [i, x] of [[0, -0.2], [1, W + 0.2]]) out.push({ id: 'pen' + i, k: 'pad', x, y: 6, r: 1.6, c: 'p' + i, op: 0.45 }, { id: 'pa' + i, k: 'pillar', x, y: 4.3, r: 0.12, h: 0.9, c: 'p' + i }, { id: 'pb' + i, k: 'pillar', x, y: 7.7, r: 0.12, h: 0.9, c: 'p' + i });
      return out;
    },
  },

  // ---------- Laser Jump ----------
  laser: {
    action: true, powers: ['shield', 'speed'],
    setup(S) { S.spotOk = (x, y) => hyp(x - 6, y - 6) > 1.3; S.beam = { a: 0, w: 0.9 }; S.coins2 = []; for (let k = 0; k < 3; k++) addCoin(S); S.P.forEach((p) => { p.jump = 0; p.cd = 0; }); },
    step(S, dt, inp) {
      const Bm = S.beam; Bm.w = 0.9 + 1.1 * Math.min(1, S.t / S.T); Bm.a += Bm.w * dt;
      S.P.forEach((p, i) => {
        p.cd = Math.max(0, p.cd - dt);
        if (p.jump > 0) { p.jump -= dt; p.z = Math.sin(Math.PI * Math.max(0, p.jump) / 0.55) * 0.95; if (p.jump <= 0) { p.z = 0; p.cd = 0.25; } }
        else if (press(inp[i]) && p.cd <= 0 && p.stun <= 0) { p.jump = 0.55; ev(S, 'dash', { i, x: p.x, y: p.y }); }
        const d = hyp(p.x - 6, p.y - 6);
        if (d < 1.0) { const k = 1.0 / (d || 1); p.x = 6 + (p.x - 6) * k; p.y = 6 + (p.y - 6) * k; }
        for (const a of [Bm.a, Bm.a + Math.PI]) {
          const ux = Math.cos(a), uy = Math.sin(a), along = (p.x - 6) * ux + (p.y - 6) * uy, perp = Math.abs(-(p.x - 6) * uy + (p.y - 6) * ux);
          if (along > 0 && along < 6.6 && perp < 0.32 && (p.z || 0) < 0.3 && hurt(S, i, 0.6, 'spike')) { if (p.score > 0) p.score--; }
        }
        const c = S.coins2.findIndex((q) => hyp(q.x - p.x, q.y - p.y) < 0.65);
        if (c >= 0) { S.coins2.splice(c, 1); p.score++; ev(S, 'gem', { i, v: 1, x: p.x, y: p.y }); addCoin(S); }
      });
    },
    ai(S, i, B) {
      const p = S.P[i]; if (p.jump > 0 || p.cd > 0) return null;
      const my = Math.atan2(p.y - 6, p.x - 6), Bm = S.beam;
      let tmin = 9; for (const a of [Bm.a, Bm.a + Math.PI]) { let d = angDiff(my, a); if (d < 0) d += 2 * Math.PI; tmin = Math.min(tmin, d / Bm.w); }
      if (B.jt == null || B.jtSet !== Math.round(S.t * 2)) { B.jtSet = Math.round(S.t * 2); B.jt = 0.17 + gauss(S.R) * (0.015 + (1 - B.skill) * 0.09); }
      return tmin < B.jt ? { mx: 0, my: 0, dash: true } : null;
    },
    plan(S, i, B) { const p = S.P[i]; const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 2); const c = it || S.coins2.reduce((a, q) => (!a || hyp(q.x - p.x, q.y - p.y) < hyp(a.x - p.x, a.y - p.y) ? q : a), null); if (c) seek(B, c.x, c.y); },
    view(S) {
      const out = [{ id: 'core', k: 'pillar', x: 6, y: 6, r: 0.6, h: 0.8, c: 0x3a2e4f }];
      [S.beam.a, S.beam.a + Math.PI].forEach((a, k) => out.push({ id: 'lz' + k, k: 'laser', x: 6 + Math.cos(a) * 0.6, y: 6 + Math.sin(a) * 0.6, z: 0.3, ang: a, len: 6.1, c: 0xff3355 }));
      S.coins2.forEach((q) => out.push({ id: 'co' + q.id, k: 'coin', x: q.x, y: q.y }));
      return out;
    },
  },

  // ---------- Light Trail ----------
  trail: {
    still: true, action: true,
    setup(S) { S.tr = [[], []]; S.wait = 1; resetTrail(S); },
    step(S, dt, inp) {
      if (S.wait > 0) { S.wait -= dt; S.msg = 'Next round'; if (S.wait <= 0) resetTrail(S); return; }
      S.msg = '';
      const crash = [false, false];
      S.P.forEach((p, i) => {
        p.boost = Math.max(0, (p.boost || 0) - dt); p.cd = Math.max(0, (p.cd || 0) - dt);
        const m = inp[i] ? hyp(inp[i].mx || 0, inp[i].my || 0) : 0;
        if (m > 0.3) { const want = Math.atan2(inp[i].my, inp[i].mx); p.h += clamp(angDiff(want, p.h), -3.6 * dt, 3.6 * dt); }
        if (press(inp[i]) && p.cd <= 0) { p.boost = 0.6; p.cd = 2.5; ev(S, 'dash', { i, x: p.x, y: p.y }); }
        const sp = 3.8 * p.spd * (p.boost > 0 ? 1.6 : 1) * (p.pow.speed > 0 ? 1.3 : 1);
        p.vx = Math.cos(p.h) * sp; p.vy = Math.sin(p.h) * sp; p.fx = Math.cos(p.h); p.fy = Math.sin(p.h);
        p.x += p.vx * dt; p.y += p.vy * dt; p.run += sp * dt;
        if (p.run >= 0.22) { p.run = 0; S.tr[i].push({ x: p.x, y: p.y, id: nid(S) }); mark(S, i, S.tr[i].length - 1, p.x, p.y); }
        if (p.x < 0.25 || p.x > W - 0.25 || p.y < 0.25 || p.y > H - 0.25) crash[i] = true;
        for (let j = 0; j < 2 && !crash[i]; j++) { const T = S.tr[j], n = T.length - (j === i ? 4 : 0); for (let k = 0; k < n; k++) if (hyp(T[k].x - p.x, T[k].y - p.y) < 0.27) { crash[i] = true; break; } }
      });
      if (crash[0] || crash[1]) {
        if (crash[0] !== crash[1]) { const w = crash[0] ? 1 : 0; S.P[w].score++; ev(S, 'gem', { i: w, v: 1, x: S.P[1 - w].x, y: S.P[1 - w].y }); }
        crash.forEach((c, i) => { if (c) ev(S, 'fall', { i, x: S.P[i].x, y: S.P[i].y }); });
        S.wait = 1.1; S.P.forEach((p) => { p.vx = p.vy = 0; });
      }
    },
    ai(S, i, B) {
      const p = S.P[i]; if (S.wait > 0) return { mx: 0, my: 0 };
      B.re = (B.re || 0) - DT1; if (B.re > 0 && B.h != null) return { mx: Math.cos(B.h), my: Math.sin(B.h) };
      B.re = 0.03 + (1 - B.skill) * 0.16 + S.R() * 0.03;
      const L = 1.2 + 3.6 * B.skill; let best = p.h, bv = -9;
      for (const da of [0, -0.35, 0.35, -0.75, 0.75, -1.2, 1.2, -1.6, 1.6, -2.1, 2.1]) {
        const a = p.h + da; let free = 0, ex = p.x, ey = p.y;
        for (let s = 0.3; s <= L; s += 0.2) { const x = p.x + Math.cos(a) * s, y = p.y + Math.sin(a) * s; if (x < 0.3 || x > W - 0.3 || y < 0.3 || y > H - 0.3 || blocked(S, i, x, y)) break; free = s; ex = x; ey = y; }
        const wall = Math.min(ex, ey, W - ex, H - ey);
        const v = free - Math.abs(da) * 0.12 - Math.max(0, 1.2 - wall) * 0.8 * B.skill + gauss(S.R) * (1 - B.skill) * 0.4;
        if (v > bv) { bv = v; best = a; }
      }
      B.h = best;
      return { mx: Math.cos(best), my: Math.sin(best), dash: bv > 3 && S.R() < 0.01 * B.skill };
    },
    view(S) { const out = []; S.tr.forEach((T, i) => T.forEach((q) => out.push({ id: 't' + q.id, k: 'wallbit', x: q.x, y: q.y, c: 'p' + i }))); return out; },
  },

  // ---------- Pawn Parade ----------
  parade: {
    powers: ['speed', 'shield'],
    setup(S) { S.loose = []; for (let k = 0; k < 6; k++) addLoose(S); S.P.forEach((p) => { p.hist = []; p.tail = 0; }); },
    step(S) {
      S.P.forEach((p, i) => {
        p.hist.push({ x: p.x, y: p.y }); if (p.hist.length > 900) p.hist.shift();
        const k = S.loose.findIndex((q) => hyp(q.x - p.x, q.y - p.y) < 0.6);
        if (k >= 0) { S.loose.splice(k, 1); p.tail++; ev(S, 'gem', { i, v: 1, x: p.x, y: p.y }); }
        p.score = p.tail;
      });
      // a dash into the rival's line cuts it
      S.P.forEach((p, i) => {
        if (p.dashT <= 0) return; const o = S.P[1 - i];
        for (let k = 0; k < o.tail; k++) { const f = follower(o, k); if (f && hyp(f.x - p.x, f.y - p.y) < 0.55) { if (o.pow.shield) { o.pow.shield = false; ev(S, 'block', { i: 1 - i, x: f.x, y: f.y }); break; } for (let j = k; j < o.tail; j++) { const q = follower(o, j); if (q) S.loose.push({ id: nid(S), x: clamp(q.x + (S.R() - 0.5), 0.5, W - 0.5), y: clamp(q.y + (S.R() - 0.5), 0.5, H - 0.5) }); } ev(S, 'bump', { i: 1 - i, x: f.x, y: f.y }); o.tail = k; p.dashT = 0; break; } }
      });
      while (S.loose.length < 4) addLoose(S);
    },
    plan(S, i, B) {
      const p = S.P[i], o = S.P[1 - i], sk = B.skill;
      if (o.tail >= 3 && S.R() < sk) { const f = follower(o, Math.floor(o.tail / 3)); if (f && hyp(f.x - p.x, f.y - p.y) < 3.5) return seek(B, f.x, f.y, hyp(f.x - p.x, f.y - p.y) < 2.2); }
      const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 2.2); if (it) return seek(B, it.x, it.y);
      const q = S.loose.reduce((a, b) => (!a || hyp(b.x - p.x, b.y - p.y) - sk * 0.4 * hyp(b.x - o.x, b.y - o.y) < hyp(a.x - p.x, a.y - p.y) - sk * 0.4 * hyp(a.x - o.x, a.y - o.y) ? b : a), null);
      if (q) seek(B, q.x, q.y);
    },
    view(S) {
      const out = S.loose.map((q) => ({ id: 'lo' + q.id, k: 'pawn', x: q.x, y: q.y, c: 0xe9e2d0 }));
      S.P.forEach((p, i) => { for (let k = 0; k < p.tail; k++) { const f = follower(p, k); if (f) out.push({ id: `f${i}_${k}`, k: 'pawn', x: f.x, y: f.y, c: 'p' + i }); } });
      return out;
    },
  },
};

// ---------- helpers ----------
function addPile(S) { const q = freeSpot(S, 1); S.piles.push({ id: nid(S), x: q.x, y: q.y }); }
function addCoin(S) { const q = freeSpot(S, 0.8); S.coins2.push({ id: nid(S), x: q.x, y: q.y }); }
function addLoose(S) { const q = freeSpot(S, 0.8); S.loose.push({ id: nid(S), x: q.x, y: q.y }); }
function addSheep(S) { S.sheep.push({ id: nid(S), x: 4.5 + S.R() * 3, y: 3 + S.R() * 6, vx: 0, vy: 0, wa: S.R() * 6.283, wait: 0 }); }
function score(S, i, s) { S.P[i].score++; ev(S, 'gem', { i, v: 1, x: s.x, y: s.y }); Object.assign(s, { x: 5 + S.R() * 2, y: 4 + S.R() * 4, vx: 0, vy: 0, wait: 1.2, id: nid(S) }); }
function follower(p, k) { const j = p.hist.length - 1 - (k + 1) * 9; return j >= 0 ? p.hist[j] : null; }
function newHole(S) {
  S.holeN = (S.holeN || 0) + 1;
  for (let k = 0; k < 40; k++) { const x = 1 + S.R() * 10, y = 1 + S.R() * 10; if (S.P.every((p) => hyp(p.ball.x - x, p.ball.y - y) > 4) && S.bump.every((q) => hyp(q.x - x, q.y - y) > 1.2)) { const d0 = hyp(S.P[0].ball.x - x, S.P[0].ball.y - y), d1 = hyp(S.P[1].ball.x - x, S.P[1].ball.y - y); if (Math.abs(d0 - d1) < 1.5) { S.hole = { x, y }; return; } } }
  S.hole = { x: (S.P[0].ball.x + S.P[1].ball.x) / 2, y: (S.P[0].ball.y + S.P[1].ball.y) / 2 };
}
function kickOff(S) { S.ball = { x: 6, y: 6, vx: 0, vy: 0 }; S.P[0].x = 3.5; S.P[1].x = 8.5; S.P.forEach((p) => { p.y = 6; p.vx = p.vy = 0; }); }
function goal(S, i) { S.P[i].score++; ev(S, 'gem', { i, v: 1, x: S.ball.x, y: S.ball.y }); ev(S, 'boom', { x: S.ball.x, y: S.ball.y }); S.ball.vx = S.ball.vy = 0; S.wait = 1; }
function resetTrail(S) { S.tr = [[], []]; S.occ = new Int32Array(60 * 60); S.P.forEach((p, i) => { p.x = i ? 10 : 2; p.y = 6; p.h = i ? Math.PI : 0; p.run = 0; p.boost = 0; p.cd = 0.5; }); }
// light trail occupancy: 0.2 wide cells, each trail point marks its cell and the 8 around it (owner and index)
function mark(S, i, k, x, y) { const c = Math.floor(x / 0.2), r = Math.floor(y / 0.2); for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { const cc = c + dc, rr = r + dr; if (cc >= 0 && cc < 60 && rr >= 0 && rr < 60) S.occ[rr * 60 + cc] = i * 1e6 + k + 1; } }
function blocked(S, i, x, y) { const c = Math.floor(x / 0.2), r = Math.floor(y / 0.2); if (c < 0 || c >= 60 || r < 0 || r >= 60) return true; const v = S.occ[r * 60 + c]; if (!v) return false; const o = Math.floor(v / 1e6), k = (v % 1e6) - 1; return !(o === i && k >= S.tr[i].length - 5); }
// a braided maze on the 8 by 8 board: cells 1.5 wide; S.open[cell] lists the open neighbours; S.walls the wall segments
function makeMaze(S) {
  const open = Array.from({ length: 64 }, () => []), seen = new Array(64).fill(false), stack = [0]; seen[0] = true;
  const nb = (k) => [k % 8 ? k - 1 : -1, k % 8 < 7 ? k + 1 : -1, k >= 8 ? k - 8 : -1, k < 56 ? k + 8 : -1].filter((v) => v >= 0);
  while (stack.length) { const k = stack[stack.length - 1], n = nb(k).filter((v) => !seen[v]); if (!n.length) { stack.pop(); continue; } const v = n[Math.floor(S.R() * n.length)]; open[k].push(v); open[v].push(k); seen[v] = true; stack.push(v); }
  for (let t = 0; t < 14; t++) { const k = Math.floor(S.R() * 64), n = nb(k).filter((v) => !open[k].includes(v)); if (n.length) { const v = n[Math.floor(S.R() * n.length)]; open[k].push(v); open[v].push(k); } }
  S.open = open; S.walls = [];
  for (let k = 0; k < 64; k++) { const c = k % 8, r = (k / 8) | 0; if (c < 7 && !open[k].includes(k + 1)) S.walls.push([(c + 1) * 1.5, r * 1.5, (c + 1) * 1.5, (r + 1) * 1.5]); if (r < 7 && !open[k].includes(k + 8)) S.walls.push([c * 1.5, (r + 1) * 1.5, (c + 1) * 1.5, (r + 1) * 1.5]); }
}
function bfs(S, from) { const d = new Array(64).fill(-1), prev = new Array(64).fill(-1), q = [from]; d[from] = 0; while (q.length) { const k = q.shift(); for (const v of S.open[k]) if (d[v] < 0) { d[v] = d[k] + 1; prev[v] = k; q.push(v); } } return { d, prev }; }
function bfsPath(S, from, to) { if (from < 0 || to < 0) return []; const { prev } = bfs(S, from), path = [to]; let k = to; while (k !== from && prev[k] >= 0) { k = prev[k]; path.unshift(k); } return path; }
function newFlag(S) {
  const a = bfs(S, Math.max(0, cellOf(S.P[0].x, S.P[0].y))).d, b = bfs(S, Math.max(0, cellOf(S.P[1].x, S.P[1].y))).d;
  let best = 27, bv = 1e9;
  for (let k = 0; k < 64; k++) { const m = Math.min(a[k], b[k]); if (m < 3) continue; const v = Math.abs(a[k] - b[k]) * 10 + Math.abs(m - 6) + S.R(); if (v < bv) { bv = v; best = k; } }
  S.flag = { x: cx(best), y: cy(best) };
}
