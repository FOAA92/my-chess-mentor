// The other nine party minigames, as hooks into the shared core in party_games.js (movement, dash, power-ups, AI).
// Hook fields (all optional except setup and step): setup(S), step(S, dt, inputs), plan(S, i, B) for the computer's
// target, ai(S, i, B) to replace its input, avoid(S, i, B) extra push away from danger, dashHit(S, a, d, nx, ny),
// touch(S), clamp(S, p), speed(S, i), winner(S), action (the button is not a dash), still (players do not move).
// Helpers are read at call time, so the circular import with party_games.js is safe.
import { hurt, freeSpot, hyp, clamp, W, H } from './party_games.js';
import { HOOKS_A } from './party_extra_a.js';
import { HOOKS_B } from './party_extra_b.js';

const ang = (x, y) => Math.atan2(y, x);
const near = (S, i, x, y, r) => hyp(S.P[i].x - x, S.P[i].y - y) < r;
const seek = (B, x, y, dash) => { B.tx = x; B.ty = y; B.dash = !!dash; };
const ev = (S, k, o) => S.ev.push(Object.assign({ k }, o));

export const HOOKS = {
  // ---------- Lance Duel: strike from the side or back ----------
  lance: {
    setup(S) { S.P[0].fx = 1; S.P[1].fx = -1; },
    step() {},
    dashHit(S, a, d, nx, ny) {
      const A = S.P[a], D = S.P[d];
      const facing = D.fx * -nx + D.fy * -ny;   // the defender looks at the attacker
      if (facing > 0.45) {   // lance to lance
        A.vx = -nx * 6; A.vy = -ny * 6; D.vx = nx * 6; D.vy = ny * 6; A.stun = D.stun = 0.25; A.inv = D.inv = 0.3;
        ev(S, 'block', { i: d, x: (A.x + D.x) / 2, y: (A.y + D.y) / 2 }); return true;
      }
      if (hurt(S, d, 0.8, 'hit')) { A.score++; D.vx = nx * 7; D.vy = ny * 7; ev(S, 'gem', { i: a, v: 1, x: D.x, y: D.y }); }
      return true;
    },
    plan(S, i, B) {
      const p = S.P[i], o = S.P[1 - i], sk = B.skill;
      const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 2.5);
      if (it) return seek(B, it.x, it.y);
      // circle to the rival's side: aim at a point beside him, away from where he faces
      const side = (S.t * 0.7 + i) % 2 < 1 ? 1 : -1, bx = o.x - o.fx * 1.4 - o.fy * side * 1.2, by = o.y - o.fy * 1.4 + o.fx * side * 1.2;
      const toMe = (p.x - o.x) * o.fx + (p.y - o.y) * o.fy, dist = hyp(p.x - o.x, p.y - o.y);
      if (toMe < 0.3 * dist && dist < 3) return seek(B, o.x, o.y, true);   // he is not facing me: strike
      seek(B, clamp(bx, 1, W - 1), clamp(by, 1, H - 1), false);
      if (sk < 0.4 && dist < 2.2 && S.R() < 0.5) B.dash = true;   // weak players strike head on
    },
  },

  // ---------- Tug of War: pull on the beat ----------
  tug: {
    still: true, action: true,
    setup(S) { S.rope = 0; S.beat = 0.6; S.nextBeat = 1.2; S.marks = []; S.P[0].x = 3.6; S.P[1].x = 8.4; S.P[0].y = S.P[1].y = 6; S.P.forEach((p) => { p.got = -1; p.perfect = 0; }); },
    step(S, dt, inputs) {
      if (S.t >= S.nextBeat + 0.25) { S.nextBeat += S.beat; if (S.t > S.T * 0.66) S.beat = 0.5; }
      const k = Math.round((S.t - 1.2) / S.beat * 1e6) / 1e6, gold = (n) => n > 0 && n % 12 === 0;
      S.P.forEach((p, i) => {
        if (!(inputs[i] && inputs[i].dash) || p.stun > 0) return;
        const n = Math.round((S.t - 1.2) / S.beat), bt = 1.2 + n * S.beat, e = Math.abs(S.t - bt);
        if (n < 0 || p.got === n) return;
        p.got = n;
        let pull = 0, label = 'Miss';
        if (e < 0.07) { pull = 0.055; label = 'Perfect'; p.perfect++; } else if (e < 0.15) { pull = 0.032; label = 'Good'; }
        if (!pull) { p.stun = 0.45; ev(S, 'hit', { i, x: p.x, y: p.y }); }
        else { if (gold(n)) pull *= 2; p.score += gold(n) ? 2 : 1; S.rope += i === 0 ? -pull : pull; ev(S, 'pull', { i, label, x: p.x, y: p.y }); }
        S.marks.push({ i, label, t: S.t });
      });
      void k;
      S.P[0].x = 3.6 + S.rope * 2.2; S.P[1].x = 8.4 + S.rope * 2.2;
      if (Math.abs(S.rope) >= 1) S.end = true;
    },
    ai(S, i, B) {
      const n = Math.round((S.t - 1.2) / S.beat), bt = 1.2 + n * S.beat, p = S.P[i];
      if (B.nb !== n) { B.nb = n; B.at = bt + (S.R() + S.R() + S.R() - 1.5) * (0.02 + (1 - B.skill) * 0.11); B.go = S.R() < 0.8 + 0.2 * B.skill; }
      const press = B.go && p.got !== n && S.t >= B.at; if (press) B.go = false;
      return { mx: 0, my: 0, dash: press };
    },
    winner(S) { return S.rope === 0 ? { att: true, tie: true } : { att: S.rope < 0 }; },
  },

  // ---------- Hot Bomb ----------
  bomb: {
    setup(S) { S.bomb = { holder: S.R() < 0.5 ? 0 : 1, fuse: 4 + S.R() * 2, cd: 0, max: 6 }; S.bomb.max = S.bomb.fuse; },
    speed(S, i) { return S.bomb && S.bomb.holder === i ? 1.18 : 1; },
    touch(S) {
      const b = S.bomb; if (b.cd > 0 || b.holder < 0) return;
      const o = 1 - b.holder;
      if (S.P[o].pow.shield) { S.P[o].pow.shield = false; ev(S, 'block', { i: o, x: S.P[o].x, y: S.P[o].y }); b.cd = 0.8; return; }
      b.holder = o; b.cd = 0.6; ev(S, 'pass', { i: o, x: S.P[o].x, y: S.P[o].y });
    },
    step(S, dt) {
      const b = S.bomb; b.cd = Math.max(0, b.cd - dt);
      if (b.holder < 0) { b.wait -= dt; if (b.wait <= 0) { b.holder = S.R() < 0.5 ? 0 : 1; b.fuse = b.max = 4 + S.R() * 2; b.cd = 0.6; } return; }
      b.fuse -= dt;
      if (b.fuse <= 0) {
        const h = S.P[b.holder]; S.P[1 - b.holder].score++;
        h.stun = 1.2; h.inv = 1.4; ev(S, 'boom', { x: h.x, y: h.y }); ev(S, 'hit', { i: b.holder, x: h.x, y: h.y });
        b.holder = -1; b.wait = 0.8;
      }
    },
    plan(S, i, B) {
      const p = S.P[i], o = S.P[1 - i], b = S.bomb;
      if (b.holder === i) return seek(B, o.x + o.vx * 0.3, o.y + o.vy * 0.3, hyp(o.x - p.x, o.y - p.y) < 2.4);
      if (b.holder < 0) { const it = S.items[0]; return it ? seek(B, it.x, it.y) : seek(B, 6, 6); }
      let best = null, bv = -1;   // run to the open spot furthest from the bomb, away from corners
      for (let k = 0, n = 3 + Math.round(15 * B.skill); k < n; k++) { const x = 1 + S.R() * 10, y = 1 + S.R() * 10, v = hyp(x - o.x, y - o.y) - 0.6 * Math.max(0, 2 - Math.min(x, y, 12 - x, 12 - y)) * B.skill; if (v > bv) { bv = v; best = { x, y }; } }
      seek(B, best.x, best.y, hyp(o.x - p.x, o.y - p.y) < 1.6 && S.R() < B.skill);
    },
  },

  // ---------- Lava Floor ----------
  lava: {
    setup(S) {
      S.tiles = Array.from({ length: 64 }, () => ({ st: 'solid', t: 0 })); S.nextWave = 3; S.coins = [];
      S.spotOk = (x, y) => { const t = S.tiles[tileAt(x, y)]; return t && t.st === 'solid'; };
      for (let k = 0; k < 5; k++) spawnCoin(S);
    },
    step(S, dt) {
      if (S.t >= S.nextWave) {
        const share = 0.22 + 0.25 * (S.t / S.T), pat = Math.floor(S.R() * 4), r0 = Math.floor(S.R() * 8);
        S.tiles.forEach((t, k) => {
          if (t.st !== 'solid') return;
          const c = k % 8, r = (k / 8) | 0;
          const hit = pat === 0 ? S.R() < share : pat === 1 ? (r === r0 || c === r0 || S.R() < share * 0.4) : pat === 2 ? ((c + r) % 2 === S.t % 2 >> 0 && S.R() < share * 1.6) : (Math.abs(c - 3.5) + Math.abs(r - 3.5) > 5 - share * 6);
          if (hit) { t.st = 'warn'; t.t = 1.2; }
        });
        S.nextWave = S.t + 2.6;
      }
      S.tiles.forEach((t) => { t.t -= dt; if (t.t > 0) return; if (t.st === 'warn') { t.st = 'sunk'; t.t = 2.6; } else if (t.st === 'sunk') { t.st = 'rise'; t.t = 0.6; } else if (t.st === 'rise') t.st = 'solid'; });
      S.P.forEach((p, i) => {
        const t = S.tiles[tileAt(p.x, p.y)];
        if (p.inv > 0 || !t || t.st !== 'sunk') return;
        const lost = Math.min(3, p.score); p.score -= lost; p.stun = 1.0; p.inv = 1.6; ev(S, 'fall', { i, x: p.x, y: p.y, lost });
        const k = nearestSolid(S, p.x, p.y, true); p.x = (k % 8) * 1.5 + 0.75; p.y = ((k / 8) | 0) * 1.5 + 0.75; p.vx = p.vy = 0;
      });
      S.coins = S.coins.filter((c) => {
        const i = S.P.findIndex((p) => p.stun <= 0 && hyp(p.x - c.x, p.y - c.y) < p.r + 0.4 + (p.pow.magnet > 0 ? 1.2 : 0));
        if (i >= 0) { S.P[i].score++; ev(S, 'gem', { i, v: 1, x: c.x, y: c.y }); return false; }
        const t = S.tiles[tileAt(c.x, c.y)]; return t.st !== 'sunk';
      });
      while (S.coins.length < 5) spawnCoin(S);
    },
    plan(S, i, B) {
      const p = S.P[i], here = S.tiles[tileAt(p.x, p.y)], see = 0.15 + 0.85 * B.skill;
      const bad = (x, y) => { const t = S.tiles[tileAt(x, y)]; return !t || t.st === 'sunk' || (t.st === 'warn' && t.t < 1.2 * see + 0.2); };
      if (bad(p.x, p.y) && here) { const k = nearestSolid(S, p.x, p.y, true); return seek(B, (k % 8) * 1.5 + 0.75, ((k / 8) | 0) * 1.5 + 0.75, hyp((k % 8) * 1.5 + 0.75 - p.x, ((k / 8) | 0) * 1.5 + 0.75 - p.y) > 1.2); }
      let best = null, bv = -1;
      for (const c of S.coins) { if (bad(c.x, c.y)) continue; const v = 1 / (hyp(c.x - p.x, c.y - p.y) + 0.6); if (v > bv) { bv = v; best = c; } }
      const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 2.5 && !bad(t.x, t.y));
      if (it) best = it;
      if (best) seek(B, best.x, best.y);
    },
    avoid(S, i, B) {   // steer round lava and tiles about to sink
      const p = S.P[i], see = 0.15 + 0.85 * B.skill; let x = 0, y = 0;
      S.tiles.forEach((t, k) => {
        if (!(t.st === 'sunk' || (t.st === 'warn' && t.t < 1.2 * see + 0.1))) return;
        const cx = (k % 8) * 1.5 + 0.75, cy = ((k / 8) | 0) * 1.5 + 0.75, dx = p.x - cx, dy = p.y - cy, d = hyp(dx, dy);
        if (d < 1.6 && S.R() < 0.5 + 0.5 * B.skill) { x += dx / (d || 1) * (1.7 - d) * 2.5; y += dy / (d || 1) * (1.7 - d) * 2.5; }
      });
      return [x, y];
    },
  },

  // ---------- Treasure Dig ----------
  dig: {
    action: true,
    setup(S) { S.spots = []; for (let k = 0; k < 3; k++) addSpot(S); S.P.forEach((p) => { p.dig = 0; }); },
    step(S, dt, inputs) {
      S.P.forEach((p, i) => {
        p.heat = Math.max(0, 1 - Math.min(...S.spots.map((s) => hyp(s.x - p.x, s.y - p.y))) / 6);
        if (p.dig > 0) {
          p.dig -= dt;
          if (p.dig <= 0) {
            const k = S.spots.findIndex((s) => hyp(s.x - p.x, s.y - p.y) < 0.95);
            if (k >= 0) { const s = S.spots[k]; p.score += s.v; ev(S, 'gem', { i, v: s.v, x: s.x, y: s.y }); S.spots.splice(k, 1); addSpot(S); }
            else ev(S, 'dud', { i, x: p.x, y: p.y });
          }
          return;
        }
        if (inputs[i] && inputs[i].dash && p.stun <= 0) { p.dig = 0.75; p.busy = 0.75; p.vx = p.vy = 0; ev(S, 'dig', { i, x: p.x, y: p.y }); }
      });
    },
    dashHit() { return false; },
    ai(S, i, B) {
      const p = S.P[i], o = S.P[1 - i];
      if (p.dig > 0) return { mx: 0, my: 0 };
      B.plan -= 1 / 60;
      if (B.plan <= 0 || !B.guess) {
        B.plan = 0.5 - 0.3 * B.skill;
        let s = S.spots.reduce((a, b) => (hyp(a.x - p.x, a.y - p.y) < hyp(b.x - p.x, b.y - p.y) ? a : b));
        const err = (1 - B.skill) * 3.6 * Math.min(1, hyp(s.x - p.x, s.y - p.y) / 4) + 0.1;
        B.guess = { x: s.x + (S.R() - 0.5) * err, y: s.y + (S.R() - 0.5) * err, real: s };
      }
      const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 2);
      const tx = it ? it.x : B.guess.x, ty = it ? it.y : B.guess.y, d = hyp(tx - p.x, ty - p.y);
      if (!it && d < 0.45) { B.guess = null; return { mx: 0, my: 0, dash: true }; }
      return { mx: (tx - p.x) / (d || 1), my: (ty - p.y) / (d || 1), dash: false };
    },
  },

  // ---------- Dash Race ----------
  race: {
    setup(S) {
      S.track = { x: 6, y: 6, rin: 2.3, rout: 5.6, laps: 3 };
      const inner = S.R() < 0.5 ? 0 : 1; S.P.forEach((p, i) => { const r = i === inner ? 3.5 : 4.4, a0 = -Math.PI / 2; p.x = 6 + r * Math.cos(a0); p.y = 6 + r * Math.sin(a0); p.prog = 0; p.lastA = ang(p.x - 6, p.y - 6); p.fx = 1; p.fy = 0; });
      S.pads = [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((a, k) => ({ a: a + 0.6, r: k % 2 ? 3.2 : 4.6 })).map((q) => ({ x: 6 + q.r * Math.cos(q.a), y: 6 + q.r * Math.sin(q.a) }));
      S.oil = []; S.nextOil = 6;
      S.spotOk = (x, y) => { const d = hyp(x - 6, y - 6); return d > 2.8 && d < 5.1; };
    },
    clamp(S, p) {
      const T = S.track, dx = p.x - T.x, dy = p.y - T.y, d = hyp(dx, dy) || 1;
      if (d < T.rin + p.r) { const k = (T.rin + p.r) / d; p.x = T.x + dx * k; p.y = T.y + dy * k; }
      if (d > T.rout - p.r) { const k = (T.rout - p.r) / d; p.x = T.x + dx * k; p.y = T.y + dy * k; p.vx *= 0.7; p.vy *= 0.7; }
    },
    step(S, dt) {
      const T = S.track;
      S.P.forEach((p, i) => {
        const a = ang(p.x - T.x, p.y - T.y); let da = a - p.lastA; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        p.prog += -da; p.lastA = a;   // anticlockwise on screen (y down) is a negative angle
        const lap = Math.floor(Math.max(0, p.prog) / (2 * Math.PI));
        if (lap > p.score) { p.score = lap; ev(S, 'lap', { i, x: p.x, y: p.y }); if (lap >= T.laps) S.end = true; }
        for (const q of S.pads) if (hyp(q.x - p.x, q.y - p.y) < 0.75 && !(p.boost > 0)) { p.boost = 1.4; ev(S, 'power', { i, kind: 'speed', x: p.x, y: p.y }); }
        for (const o of S.oil) if (o.live && hyp(o.x - p.x, o.y - p.y) < 0.8 && p.inv <= 0) { p.slip = 0.9; p.inv = 1; ev(S, 'slip', { i, x: p.x, y: p.y }); }
      });
      if (S.t >= S.nextOil) { const a = S.R() * Math.PI * 2, r = 3 + S.R() * 2; S.oil.push({ x: 6 + r * Math.cos(a), y: 6 + r * Math.sin(a), live: true, t: 9 }); S.nextOil = S.t + 4.5; }
      S.oil = S.oil.filter((o) => (o.t -= dt) > 0);
    },
    plan(S, i, B) {
      const p = S.P[i], a = ang(p.x - 6, p.y - 6) - 0.75, r = 3.3 + (1 - B.skill) * 1.2;
      let tx = 6 + r * Math.cos(a), ty = 6 + r * Math.sin(a);
      const pad = B.skill > 0.45 && S.pads.find((q) => hyp(q.x - tx, q.y - ty) < 1.3);
      if (pad) { tx = pad.x; ty = pad.y; }
      seek(B, tx, ty, true);
    },
    avoid(S, i, B) {
      const p = S.P[i]; let x = 0, y = 0;
      for (const o of S.oil) { const d = hyp(p.x - o.x, p.y - o.y); if (d < 1.6 && S.R() < B.skill) { x += (p.x - o.x) / d * 1.5; y += (p.y - o.y) / d * 1.5; } }
      return [x, y];
    },
    winner(S) { const [a, b] = S.P; return a.prog === b.prog ? { att: true, tie: true } : { att: a.prog > b.prog }; },
  },

  // ---------- Shield Wall ----------
  shield: {
    setup(S) { S.arrows = []; S.nextArrow = 1.5; },
    step(S, dt) {
      if (S.t >= S.nextArrow) {
        const tgt = S.P[S.R() < 0.5 ? 0 : 1], side = Math.floor(S.R() * 4), u = 0.5 + S.R() * 11;
        const [x, y] = side === 0 ? [u, -0.3] : side === 1 ? [12.3, u] : side === 2 ? [u, 12.3] : [-0.3, u];
        const dx = tgt.x - x, dy = tgt.y - y, d = hyp(dx, dy);
        S.arrows.push({ x, y, dx: dx / d, dy: dy / d, warn: 0.75, v: S.R() < 0.15 ? 2 : 1, sp: 7.5 });
        S.nextArrow = S.t + Math.max(0.42, 0.9 - 0.5 * (S.t / S.T));
      }
      S.arrows = S.arrows.filter((a) => {
        if (a.warn > 0) { a.warn -= dt; return true; }
        a.x += a.dx * a.sp * dt; a.y += a.dy * a.sp * dt;
        for (const [i, p] of S.P.entries()) {
          if (hyp(p.x - a.x, p.y - a.y) > p.r + 0.15 || p.inv > 0) continue;
          const face = p.fx * -a.dx + p.fy * -a.dy;
          if (face > 0.35 || p.pow.shield) { if (face <= 0.35) p.pow.shield = false; p.score += a.v; ev(S, 'block', { i, x: a.x, y: a.y }); ev(S, 'gem', { i, v: a.v, x: a.x, y: a.y }); }
          else if (hurt(S, i, 0.6, 'hit')) p.score = Math.max(0, p.score - 1);
          return false;
        }
        return a.x > -1 && a.x < 13 && a.y > -1 && a.y < 13;
      });
    },
    ai(S, i, B) {
      const p = S.P[i];
      const incoming = S.arrows.filter((a) => { const t = (p.x - a.x) * a.dx + (p.y - a.y) * a.dy, side = Math.abs((p.x - a.x) * a.dy - (p.y - a.y) * a.dx); return t > 0 && side < 0.7 && (a.warn > 0 ? a.warn < 0.75 * B.skill : true); })
        .sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y));
      const a = incoming[0];
      if (a && S.R() < 0.6 + 0.4 * B.skill) return { mx: -a.dx * 0.35, my: -a.dy * 0.35 };   // turn into it, barely moving
      const it = S.items[0];
      if (it) { const d = hyp(it.x - p.x, it.y - p.y); return { mx: (it.x - p.x) / d, my: (it.y - p.y) / d }; }
      const d = hyp(6 - p.x + (i ? 1.5 : -1.5), 6 - p.y); return d > 0.6 ? { mx: (6 + (i ? 1.5 : -1.5) - p.x) / d * 0.5, my: (6 - p.y) / d * 0.5 } : { mx: 0, my: 0 };
    },
  },

  // ---------- Memory March ----------
  memory: {
    setup(S) {
      S.pads = [[3, 3], [9, 3], [3, 9], [9, 9]].map(([x, y]) => ({ x, y }));
      S.mem = { len: 2, seq: [], show: 0, lit: -1 }; newRound(S);
    },
    step(S, dt) {
      const M = S.mem;
      if (M.show > 0) { M.show -= dt; const k = Math.floor((M.total - M.show) / 0.45); M.lit = k < M.seq.length && (M.total - M.show) % 0.45 < 0.34 ? M.seq[k] : -1; if (M.show <= 0) { M.lit = -1; ev(S, 'go', {}); } return; }
      if (M.pause > 0) { M.pause -= dt; if (M.pause <= 0) newRound(S); return; }
      S.P.forEach((p, i) => {
        const k = S.pads.findIndex((q) => hyp(q.x - p.x, q.y - p.y) < 1.1);
        if (k === p.on) return; p.on = k; if (k < 0) return;
        if (k === M.seq[p.step]) { p.step++; ev(S, 'pad', { i, k, x: p.x, y: p.y });
          if (p.step >= M.seq.length) { p.score++; ev(S, 'gem', { i, v: 1, x: p.x, y: p.y }); M.pause = 0.8; M.len = Math.min(9, M.len + 1); } }
        else { p.step = 0; p.stun = 0.5; ev(S, 'hit', { i, x: p.x, y: p.y }); }
      });
    },
    plan(S, i, B) {
      const p = S.P[i], M = S.mem;
      if (M.show > 0 || M.pause > 0) return seek(B, 6 + (i ? 1 : -1), 6);
      if (B.round !== M.round) { B.round = M.round; B.seq = M.seq.map((k) => (S.R() < (1 - B.skill) * 0.12 ? (k + 1 + Math.floor(S.R() * 3)) % 4 : k)); }
      const q = S.pads[B.seq[p.step] ?? 0];
      if (p.on >= 0 && p.on === B.seq[p.step - 1] && B.seq[p.step] === p.on) return seek(B, 6, 6);   // same pad twice: step off first
      seek(B, q.x, q.y, hyp(q.x - p.x, q.y - p.y) > 3.5);
    },
  },

  // ---------- King of the Hill ----------
  hill: {
    setup(S) { S.zone = { x: 6, y: 6, r: 1.8 }; S.nextZone = pickZone(S); S.moveAt = 8; S.tick = 0; },
    step(S, dt) {
      if (S.t >= S.moveAt) { S.zone.x = S.nextZone.x; S.zone.y = S.nextZone.y; S.nextZone = pickZone(S); S.moveAt = S.t + 6; ev(S, 'zone', {}); }
      S.tick += dt;
      if (S.tick >= 0.5) {
        S.tick -= 0.5;
        const inZ = S.P.map((p) => p.alive && hyp(p.x - S.zone.x, p.y - S.zone.y) < S.zone.r);
        if (inZ[0] !== inZ[1]) { const i = inZ[0] ? 0 : 1; S.P[i].score++; ev(S, 'tick', { i, x: S.zone.x, y: S.zone.y }); }
      }
    },
    plan(S, i, B) {
      const p = S.P[i], o = S.P[1 - i], z = S.moveAt - S.t < 1.5 * B.skill ? S.nextZone : S.zone;
      const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 1.8);
      if (it) return seek(B, it.x, it.y);
      const oIn = hyp(o.x - z.x, o.y - z.y) < z.r, pIn = hyp(p.x - z.x, p.y - z.y) < z.r;
      if (oIn && pIn && hyp(o.x - p.x, o.y - p.y) < 2) { const dx = o.x - z.x, dy = o.y - z.y, d = hyp(dx, dy) || 1; return seek(B, o.x + dx / d, o.y + dy / d, true); }
      seek(B, z.x, z.y, !pIn && hyp(z.x - p.x, z.y - p.y) > 3);
    },
  },
};

// ---------- helpers ----------
const tileAt = (x, y) => { const c = Math.floor(x / 1.5), r = Math.floor(y / 1.5); return c < 0 || c > 7 || r < 0 || r > 7 ? -1 : r * 8 + c; };
function nearestSolid(S, x, y, strict) {
  let best = 0, bd = 1e9;
  S.tiles.forEach((t, k) => { if (t.st !== 'solid' && !(t.st === 'rise' && !strict)) return; const d = hyp((k % 8) * 1.5 + 0.75 - x, ((k / 8) | 0) * 1.5 + 0.75 - y); if (d < bd) { bd = d; best = k; } });
  return best;
}
function spawnCoin(S) { const p = freeSpot(S, 0.8); S.coins.push({ x: p.x, y: p.y }); }
function addSpot(S) {
  for (let k = 0; k < 40; k++) { const x = 1 + S.R() * 10, y = 1 + S.R() * 10; if (S.spots.every((s) => hyp(s.x - x, s.y - y) > 3) && S.P.every((p) => hyp(p.x - x, p.y - y) > 2.5)) { S.spots.push({ x, y, v: S.R() < 0.2 ? 3 : S.R() < 0.5 ? 2 : 1 }); return; } }
  S.spots.push({ x: 1 + S.R() * 10, y: 1 + S.R() * 10, v: 1 });
}
function newRound(S) {
  const M = S.mem; M.round = (M.round || 0) + 1; M.seq = [];
  for (let k = 0; k < M.len; k++) { let v; do { v = Math.floor(S.R() * 4); } while (k && v === M.seq[k - 1]); M.seq.push(v); }
  M.total = M.show = M.seq.length * 0.45 + 0.3; M.pause = 0; S.P.forEach((p) => { p.step = 0; p.on = -1; });
}
function pickZone(S) { for (let k = 0; k < 30; k++) { const x = 2.2 + S.R() * 7.6, y = 2.2 + S.R() * 7.6; if (hyp(x - S.zone.x, y - S.zone.y) > 3.5) return { x, y }; } return { x: 6, y: 6 }; }

// Pack two (24 more games): party_extra_a.js and party_extra_b.js. Their step also counts down p.dig (the action pose).
for (const [k, h] of Object.entries({ ...HOOKS_A, ...HOOKS_B })) { const st = h.step; h.step = (S, dt, inp) => { for (const p of S.P) p.dig = Math.max(0, (p.dig || 0) - dt); st(S, dt, inp); }; HOOKS[k] = h; }
