// Party minigames, pack two, second half: twelve more games. Contract in party_extra_a.js.
import { hurt, freeSpot, hyp, clamp, W, H } from './party_games.js';
import { ev, seek, nid, press, gauss } from './party_extra_a.js';

const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const pname = (i) => (i ? 'Blue' : 'Purple');
const C8 = (k) => (k % 8) * 1.5 + 0.75, R8 = (k) => ((k / 8) | 0) * 1.5 + 0.75;
const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left
const dirOf = (mx, my) => (hyp(mx, my) < 0.5 ? -1 : Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 1 : 3) : (my > 0 ? 2 : 0));

export const META_B = {
  fishing: { name: 'Fishing Pond', goal: 'Catch the most fish.', how: 'Wait for the float to go right under, then press Reel at once. Small twitches are nibbles: reel on a nibble and you scare the fish away. Gold fish are worth 3.', button: 'Reel', noStick: true },
  knight: { name: 'Knight Hops', goal: 'Collect the most stars, moving only like a knight.', how: 'Steer to pick one of the 8 knight jumps (the marker shows where you land), press Jump. Stars are a point (gold 3). Land on your rival to capture him: 2 points.', button: 'Jump', keys: 'aim' },
  rook: { name: 'Rook Slide', goal: 'Collect the most coins.', how: 'Pick a direction and press Slide: you slide like a rook until a block, the edge or your rival stops you. Every coin you pass over is yours. Plan the stops.', button: 'Slide', keys: 'aim' },
  pong: { name: 'Paddle Duel', goal: 'Get the ball past your rival\'s paddle.', how: 'Move up and down to block. Where the ball hits your paddle sets its angle. Press Smash just before it reaches you for a faster return.', button: 'Smash', keys: 'updown' },
  mole: { name: 'Bonk the Moles', goal: 'Bonk the most moles.', how: 'Run to a hole with a mole up and press Bonk. Gold moles are worth 3. Red moles are bombs: bonk one and you lose 2.', button: 'Bonk' },
  cannon: { name: 'Cannon Duel', goal: 'Hit your rival\'s tower.', how: 'Up and down raise and lower the barrel. The power bar swings: press Fire when it is right. Watch the wind arrow. Each hit on the tower is a point.', button: 'Fire', keys: 'updown' },
  stack: { name: 'Tower Stack', goal: 'Build the tallest tower.', how: 'The block slides back and forth: press Drop to place it. The part that hangs over is cut off, so the tower gets narrower. Each block is a point; a perfect drop is 2 more and keeps the width. A full miss stuns you.', button: 'Drop', noStick: true },
  dance: { name: 'Arrow Dance', goal: 'Hit the most arrows on the beat.', how: 'Arrows fall towards the ring. When one is in the ring, press its direction (arrow keys or WASD, or the stick plus Step). Perfect is 2, good is 1. A wrong direction makes you stumble.', button: 'Step', keys: 'dirs' },
  bridge: { name: 'Glass Bridge', goal: 'Cross the bridge and find the strong panels first.', how: 'Each row has a strong panel and a weak one. Up or down picks the panel, Jump jumps to the next row. First onto a strong panel scores 1, crossing scores 3. Fall and you start again, and now everyone knows that row.', button: 'Jump', keys: 'updown' },
  shells: { name: 'Shell Game', goal: 'Find the gem under the cups.', how: 'Watch the gem go under a cup, then follow the cup while they shuffle. Run to a cup and press Lift. First right gets 2, second right gets 1. One lift per round.', button: 'Lift' },
  darts: { name: 'Target Throw', goal: 'Score the most points on the target.', how: 'Your sight drifts. Steer it to the centre and press Throw. Centre 5, rings 3, 2 and 1. The drift gets stronger over time.', button: 'Throw', keys: 'aim' },
  sorter: { name: 'Piece Sorter', goal: 'Carry the most pieces of your colour to your bin.', how: 'Touch a piece of your colour to pick it up (one at a time, you are a bit slower), then bring it to your bin on your side. Dash into a carrier to make him drop it.' },
};

export const HOOKS_B = {
  // ---------- Fishing Pond ----------
  fishing: {
    still: true, action: true,
    setup(S) { S.P.forEach((p, i) => { p.x = i ? 8.5 : 3.5; p.y = 5.5; p.fx = 0; p.fy = 1; p.f = { ph: 'wait', t: 1 + S.R() * 2, n: 0 }; newWait(S, p); }); },
    step(S, dt, inp) {
      S.P.forEach((p, i) => {
        const f = p.f; f.t -= dt;
        if (f.ph === 'wait') { f.nib = Math.max(0, (f.nib || 0) - dt); if (!f.nib && S.R() < dt * 0.9) { f.nib = 0.28; f.nn = (f.nn || 0) + 1; } if (f.t <= 0) { f.ph = 'bite'; f.t = 0.55; f.gold = S.R() < 0.15; f.n++; } }
        else if (f.ph === 'bite' && f.t <= 0) { ev(S, 'slip', { i, x: p.x, y: p.y + 2.5 }); newWait(S, p); }
        else if ((f.ph === 'reel' || f.ph === 'scared') && f.t <= 0) newWait(S, p);
        if (!press(inp[i])) return;
        p.dig = 0.3;
        if (f.ph === 'bite') { const v = f.gold ? 3 : 1; p.score += v; ev(S, 'gem', { i, v, x: p.x, y: p.y + 2.5 }); f.ph = 'reel'; f.t = 0.8; f.caught = v; }
        else if (f.ph === 'wait') { f.ph = 'scared'; f.t = 1.5; ev(S, 'hit', { i, x: p.x, y: p.y + 2.5 }); }
      });
    },
    ai(S, i, B) {
      const f = S.P[i].f;
      if (f.ph === 'bite') { if (B.n !== f.n) { B.n = f.n; B.rt = 0.19 + (1 - B.skill) * 0.28 + S.R() * 0.12; } return { mx: 0, my: 0, dash: 0.55 - f.t >= B.rt }; }
      if (f.ph === 'wait' && f.nib > 0 && B.nn !== f.nn) { B.nn = f.nn; if (S.R() < (1 - B.skill) * 0.3) return { mx: 0, my: 0, dash: true }; }
      return { mx: 0, my: 0 };
    },
    view(S, t) {
      const out = [{ id: 'pond', k: 'water', x: 6, y: 8.6, r: 5.6 }];
      S.P.forEach((p, i) => {
        const f = p.f, z = f.ph === 'bite' ? -0.12 : f.nib > 0 ? 0.02 + 0.05 * Math.sin(t * 40) : f.ph === 'reel' ? 0.6 : 0.05;
        out.push({ id: 'bob' + i, k: 'ball', x: p.x, y: p.y + 2.6, z: Math.max(-0.08, z), r: 0.14, c: 0xff4d6d });
        out.push({ id: 'rod' + i, k: 'line', x: p.x + 0.25, y: p.y + 0.3, z: 1.3, x2: p.x, y2: p.y + 2.6, z2: Math.max(-0.05, z) + 0.1, c: 0xdddddd });
        if (f.ph === 'reel') out.push({ id: 'fish' + i + '_' + f.n, k: 'fish', x: p.x, y: p.y + 2.6 - (0.8 - f.t) * 2.5, z: 0.4 + (0.8 - f.t) * 1.2, c: f.caught > 1 ? 0xffc93c : 0x7fd8ff });
      });
      return out;
    },
  },

  // ---------- Knight Hops ----------
  knight: {
    still: true, action: true,
    setup(S) { S.stars2 = []; S.P.forEach((p, i) => { p.cell = i ? 62 : 1; place(p); p.j = null; p.cd = 0; p.pick = 0; }); for (let k = 0; k < 3; k++) addStar(S); },
    step(S, dt, inp) {
      S.P.forEach((p, i) => {
        p.cd = Math.max(0, p.cd - dt);
        if (p.j) { p.j.t += dt; const u = Math.min(1, p.j.t / 0.32); p.x = C8(p.j.a) + (C8(p.j.b) - C8(p.j.a)) * u; p.y = R8(p.j.a) + (R8(p.j.b) - R8(p.j.a)) * u; p.z = Math.sin(Math.PI * u) * 1.1; p.vx = (C8(p.j.b) - C8(p.j.a)) * 3; p.vy = (R8(p.j.b) - R8(p.j.a)) * 3; if (u >= 1) { p.j = null; p.z = 0; p.vx = p.vy = 0; land(S, i); } return; }
        const m = inp[i] ? hyp(inp[i].mx || 0, inp[i].my || 0) : 0;
        const opts = KN.map((d, k) => ({ k, to: jump(p.cell, d) })).filter((o) => o.to >= 0);
        if (m > 0.3) { const a = Math.atan2(inp[i].my, inp[i].mx); let best = null, bv = -2; for (const o of opts) { const d = KN[o.k], c = Math.cos(Math.atan2(d[1], d[0]) - a); if (c > bv) { bv = c; best = o; } } if (best) p.pick = best.to; }
        if (!opts.some((o) => o.to === p.pick)) p.pick = opts[0].to;
        if (press(inp[i]) && p.cd <= 0 && p.stun <= 0) { p.j = { a: p.cell, b: p.pick, t: 0 }; p.cell = p.pick; p.cd = 0.08; ev(S, 'dash', { i, x: p.x, y: p.y }); }
      });
    },
    ai(S, i, B) {
      const p = S.P[i], o = S.P[1 - i]; if (p.j) return { mx: 0, my: 0 };
      B.wait = (B.wait ?? 0) - 1 / 60; if (B.wait > 0) return { mx: 0, my: 0 };
      const dist = kbfs(p.cell);
      let goal = -1, gv = -1;
      for (const s of S.stars2) { const v = s.v / (dist[s.cell] + 0.6) + (S.R() - 0.5) * (1 - B.skill) * 0.4; if (v > gv) { gv = v; goal = s.cell; } }
      if (!o.j && dist[o.cell] === 1 && S.R() < B.skill * 0.6) goal = o.cell;
      if (goal < 0) return { mx: 0, my: 0 };
      const back = kbfs(goal); let next = -1;
      for (const d of KN) { const to = jump(p.cell, d); if (to >= 0 && back[to] === dist[goal] - 1) { next = to; break; } }
      if (next < 0) return { mx: 0, my: 0 };
      const dx = C8(next) - p.x, dy = R8(next) - p.y, ready = p.pick === next;
      if (ready) B.wait = 0.1 + (1 - B.skill) * 0.45 + S.R() * 0.1;
      return { mx: dx, my: dy, dash: ready };
    },
    view(S) {
      const out = S.stars2.map((s) => ({ id: 'ks' + s.id, k: 'star', x: C8(s.cell), y: R8(s.cell), gold: s.v > 1 }));
      S.P.forEach((p, i) => { if (!p.j) out.push({ id: 'kp' + i, k: 'ring', x: C8(p.pick), y: R8(p.pick), r: 0.6, c: 'p' + i }); });
      return out;
    },
  },

  // ---------- Rook Slide ----------
  rook: {
    still: true, action: true,
    setup(S) {
      S.block = new Set(); while (S.block.size < 9) { const k = Math.floor(S.R() * 64); if (![0, 63, 1, 62, 8, 55].includes(k)) S.block.add(k); }
      S.coins3 = []; S.P.forEach((p, i) => { p.cell = i ? 63 : 0; place(p); p.sl = null; p.dir = i ? 3 : 1; }); for (let k = 0; k < 6; k++) addCoin3(S);
    },
    step(S, dt, inp) {
      S.P.forEach((p, i) => {
        if (p.sl) {
          p.sl.t += dt * 9; const n = Math.min(p.sl.path.length - 1, Math.floor(p.sl.t)), u = Math.min(1, p.sl.t / (p.sl.path.length - 1 || 1));
          const a = p.sl.path[0], b = p.sl.path[p.sl.path.length - 1]; p.x = C8(a) + (C8(b) - C8(a)) * u; p.y = R8(a) + (R8(b) - R8(a)) * u; p.vx = (C8(b) - C8(a)) * 2; p.vy = (R8(b) - R8(a)) * 2;
          for (let k = 0; k <= n; k++) { const c = S.coins3.findIndex((q) => q.cell === p.sl.path[k]); if (c >= 0) { S.coins3.splice(c, 1); p.score++; ev(S, 'gem', { i, v: 1, x: C8(p.sl.path[k]), y: R8(p.sl.path[k]) }); addCoin3(S); } }
          if (u >= 1) { p.cell = b; p.sl = null; p.vx = p.vy = 0; ev(S, 'slip', { i, x: p.x, y: p.y }); }
          return;
        }
        const d = inp[i] ? dirOf(inp[i].mx || 0, inp[i].my || 0) : -1; if (d >= 0) p.dir = d;
        if (press(inp[i]) && p.stun <= 0) { const path = slide(S, p.cell, p.dir, S.P[1 - i].cell); if (path.length > 1) { p.sl = { path, t: 0 }; p.fx = DIRS[p.dir][0]; p.fy = DIRS[p.dir][1]; } }
      });
    },
    ai(S, i, B) {
      const p = S.P[i]; if (p.sl) return { mx: 0, my: 0 };
      B.wait = (B.wait ?? 0) - 1 / 60; if (B.wait > 0) return { mx: 0, my: 0 };
      const want = new Set(S.coins3.map((q) => q.cell)), o = S.P[1 - i].cell;
      // breadth first over slides, up to 4 slides deep; the first slide of the shortest plan that collects a coin
      let frontier = [{ cell: p.cell, first: -1 }], seen = new Set([p.cell]), pick = -1;
      for (let depth = 0; depth < 4 && pick < 0; depth++) {
        const next = [];
        for (const f of frontier) for (let d = 0; d < 4; d++) { const path = slide(S, f.cell, d, o); if (path.length < 2) continue; const first = f.first < 0 ? d : f.first; if (path.some((c) => want.has(c))) { pick = first; break; } const end = path[path.length - 1]; if (!seen.has(end)) { seen.add(end); next.push({ cell: end, first }); } }
        frontier = next;
      }
      if (pick < 0 || S.R() < (1 - B.skill) * 0.25) pick = Math.floor(S.R() * 4);
      if (p.dir !== pick) return { mx: DIRS[pick][0], my: DIRS[pick][1] };
      B.wait = 0.15 + (1 - B.skill) * 0.5 + S.R() * 0.1;
      return { mx: DIRS[pick][0], my: DIRS[pick][1], dash: true };
    },
    view(S) {
      const out = [...S.block].map((k) => ({ id: 'rb' + k, k: 'box', x: C8(k), y: R8(k), r: 0.7, h: 0.9, c: 0x4a3f5c }));
      S.coins3.forEach((q) => out.push({ id: 'rc' + q.id, k: 'coin', x: C8(q.cell), y: R8(q.cell) }));
      S.P.forEach((p, i) => { if (!p.sl) { const path = slide(S, p.cell, p.dir, S.P[1 - i].cell), e = path[path.length - 1]; if (path.length > 1) out.push({ id: 'rd' + i, k: 'ring', x: C8(e), y: R8(e), r: 0.5, c: 'p' + i }); } });
      return out;
    },
  },

  // ---------- Paddle Duel ----------
  pong: {
    still: true, action: true,
    setup(S) { S.P.forEach((p, i) => { p.x = i ? 11.4 : 0.6; p.y = 6; p.py = 6; p.sm = 0; p.fx = i ? -1 : 1; p.fy = 0; }); serve(S, S.R() < 0.5 ? 0 : 1); },
    step(S, dt, inp) {
      const b = S.ball;
      S.P.forEach((p, i) => { const my = inp[i] ? inp[i].my || 0 : 0; p.py = clamp(p.py + my * 7 * p.spd * (p.pow.speed > 0 ? 1.3 : 1) * dt, 1.2, H - 1.2); p.y = p.py; p.vy = my * 4; p.vx = 0; p.sm = Math.max(0, p.sm - dt); if (press(inp[i])) { p.sm = 0.22; p.dig = 0.25; } });
      if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) { b.vx = b.sx; b.vy = b.sy; } return; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < 0.25 || b.y > H - 0.25) { b.vy *= -1; b.y = clamp(b.y, 0.25, H - 0.25); }
      for (const [i, px] of [[0, 1.2], [1, W - 1.2]]) {
        const p = S.P[i], toward = i ? b.vx > 0 : b.vx < 0;
        if (toward && Math.abs(b.x - px) < 0.25 && Math.abs(b.y - p.py) < 1.25) {
          const sp = Math.min(15, hyp(b.vx, b.vy) * 1.08) * (p.sm > 0 ? 1.3 : 1), off = (b.y - p.py) / 1.25, a = off * 0.9;
          b.vx = (i ? -1 : 1) * Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.x = px + (i ? -0.26 : 0.26);
          ev(S, p.sm > 0 ? 'pass' : 'pad', { i, x: b.x, y: b.y }); p.sm = 0;
        }
      }
      if (b.x < -0.3) point(S, 1); else if (b.x > W + 0.3) point(S, 0);
    },
    ai(S, i, B) {
      const p = S.P[i], b = S.ball, px = i ? W - 1.2 : 1.2, toward = i ? b.vx > 0 : b.vx < 0;
      let target = 6;
      if (toward && S.wait <= 0) {
        if (B.dir !== Math.sign(b.vx) || B.hit !== S.hits) { B.dir = Math.sign(b.vx); B.hit = S.hits; B.err = gauss(S.R) * (0.35 + (1 - B.skill) * 1.2); }
        let t = (px - b.x) / b.vx, y = b.y + b.vy * t; const span = H - 0.5; y -= 0.25; y = ((y % (2 * span)) + 2 * span) % (2 * span); if (y > span) y = 2 * span - y; target = y + 0.25 + B.err;
        void t;
      }
      const dy = target - p.py, smash = toward && Math.abs(b.x - px) / Math.abs(b.vx || 1) < 0.12 && S.R() < B.skill * 0.5;
      return { mx: 0, my: Math.abs(dy) < 0.12 ? 0 : clamp(dy * 2, -1, 1), dash: smash };
    },
    view(S) {
      const out = [{ id: 'pb', k: 'ball', x: S.ball.x, y: S.ball.y, z: 0.3, r: 0.22, c: 0xffd84a, glow: 0xffd84a }, { id: 'mid', k: 'beam', x: 6, y: 0, z: 0.02, ang: Math.PI / 2, len: 12, c: 0xffffff, op: 0.25 }];
      S.P.forEach((p, i) => out.push({ id: 'pd' + i, k: 'paddle', x: i ? W - 1.2 : 1.2, y: p.py, r: 0.15, len: 2.5, h: 0.5, c: 'p' + i }));
      return out;
    },
  },

  // ---------- Bonk the Moles ----------
  mole: {
    action: true, powers: ['speed', 'freeze'],
    setup(S) { S.holes = []; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) S.holes.push({ x: 3 + a * 3, y: 3 + b * 3, up: 0, v: 0, n: 0 }); S.P.forEach((p) => { p.cd = 0; }); S.P[0].y = S.P[1].y = 4.5; },
    step(S, dt, inp) {
      for (const h of S.holes) h.up = Math.max(0, h.up - dt);
      const ups = S.holes.filter((h) => h.up > 0).length;
      if (ups < 3 && S.R() < dt * (2.2 + S.t / S.T * 2)) { const free = S.holes.filter((h) => h.up <= 0); const h = free[Math.floor(S.R() * free.length)]; if (h) { h.up = 1.0 + S.R() * 0.6; const r = S.R(); h.v = r < 0.15 ? -2 : r < 0.25 ? 3 : 1; h.n++; } }
      S.P.forEach((p, i) => {
        p.cd = Math.max(0, p.cd - dt);
        if (!press(inp[i]) || p.cd > 0 || p.stun > 0) return;
        p.cd = 0.35; p.dig = 0.3;
        const h = S.holes.find((q) => q.up > 0 && hyp(q.x - p.x, q.y - p.y) < 0.95); if (!h) return;
        h.up = 0;
        if (h.v < 0) { p.score = Math.max(0, p.score + h.v); hurt(S, i, 0.6, 'boom'); ev(S, 'boom', { i, x: h.x, y: h.y }); }
        else { p.score += h.v; ev(S, 'gem', { i, v: h.v, x: h.x, y: h.y }); }
      });
    },
    ai(S, i, B) { const p = S.P[i]; if (p.cd > 0) return null; const h = S.holes.find((q) => q.up > 0 && hyp(q.x - p.x, q.y - p.y) < 0.8); if (!h) return null; if (h.v < 0 && S.R() < 0.4 + 0.6 * B.skill) return null; return { mx: 0, my: 0, dash: true }; },
    plan(S, i, B) {
      const p = S.P[i], o = S.P[1 - i], sp = 4.2 * p.spd; let best = null, bv = -1;
      for (const h of S.holes) { if (h.up <= 0) continue; const d = hyp(h.x - p.x, h.y - p.y), t = d / sp + 0.15; if (t > h.up + 0.2 * (1 - B.skill)) continue; let v = (h.v < 0 ? (S.R() < B.skill ? -1 : 0.6) : h.v) / (d + 0.6); if (hyp(h.x - o.x, h.y - o.y) < d - 0.5) v *= 1 - 0.6 * B.skill; if (v > bv) { bv = v; best = h; } }
      const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 2);
      if (best && bv > 0) seek(B, best.x, best.y); else if (it) seek(B, it.x, it.y); else seek(B, 6, 6);
    },
    view(S) { return S.holes.flatMap((h, k) => [{ id: 'mh' + k, k: 'hole', x: h.x, y: h.y, r: 0.55 }, ...(h.up > 0 ? [{ id: 'mm' + k + '_' + h.n, k: 'mole', x: h.x, y: h.y, z: Math.min(0.35, h.up * 2) - 0.1, c: h.v < 0 ? 0xff3355 : h.v > 1 ? 0xffc93c : 0x8a6a4a }] : [])]); },
  },

  // ---------- Cannon Duel ----------
  cannon: {
    still: true, action: true,
    setup(S) { S.shells = []; S.wind = 0; S.windAt = 0; S.P.forEach((p, i) => { p.x = i ? 10.6 : 1.4; p.y = 6.9; p.fx = i ? -1 : 1; p.fy = 0; p.el = 0.7; p.ph = i * 1.7; p.cd = 0.5; p.power = 0; }); },
    step(S, dt, inp) {
      if (S.t >= S.windAt) { S.wind = Math.round((S.R() * 2.4 - 1.2) * 100) / 100; S.windAt = S.t + 6; ev(S, 'zone', {}); }
      S.P.forEach((p, i) => {
        p.cd = Math.max(0, p.cd - dt); const my = inp[i] ? inp[i].my || 0 : 0;
        p.el = clamp(p.el - my * 0.8 * dt, 0.25, 1.3); p.ph += dt * 2.6; p.power = 0.5 - 0.5 * Math.cos(p.ph);
        if (press(inp[i]) && p.cd <= 0 && p.stun <= 0) { const v = 6 + p.power * 8, dir = i ? -1 : 1; S.shells.push({ id: nid(S), o: i, x: muzzle(p, i), z: 0.9, vx: Math.cos(p.el) * v * dir, vz: Math.sin(p.el) * v, y: i ? 5.6 : 6.4 }); p.cd = 1.4; p.dig = 0.3; ev(S, 'boom', { i, x: muzzle(p, i), y: 6 }); }
      });
      S.shells = S.shells.filter((s) => {
        s.vx += S.wind * dt; s.vz -= 9.8 * dt; s.x += s.vx * dt; s.z += s.vz * dt;
        if (s.z > 0) return true;
        const tx = s.o ? 0.6 : W - 0.6;
        if (Math.abs(s.x - tx) < 0.9) { S.P[s.o].score++; ev(S, 'gem', { i: s.o, v: 1, x: tx, y: 6 }); ev(S, 'boom', { x: tx, y: 6 }); }
        else ev(S, 'fall', { x: clamp(s.x, 0, W), y: s.y });
        return false;
      });
      S.msg = `Wind ${S.wind > 0 ? 'to the right' : S.wind < 0 ? 'to the left' : 'none'} ${Math.abs(S.wind).toFixed(2)}`;
    },
    ai(S, i, B) {
      const p = S.P[i], dir = i ? -1 : 1, tx = i ? 0.6 : W - 0.6;
      if (B.windSeen !== S.wind + ':' + S.t.toFixed(0)) { /* re-aim once a second */ }
      const elT = 0.75;
      if (Math.abs(p.el - elT) > 0.04) return { mx: 0, my: p.el > elT ? 1 : -1 };
      if (p.cd > 0) return { mx: 0, my: 0 };
      if (B.at !== S.windAt || B.shot !== p.cd) {
        B.at = S.windAt;
        let bestV = 10, be = 1e9;
        for (let v = 6; v <= 14; v += 0.05) { const T = flight(v, p.el, S.wind * dir); const x = muzzle(p, i) + dir * T.dx; if (Math.abs(x - tx) < be) { be = Math.abs(x - tx); bestV = v; } }
        B.target = clamp((bestV - 6) / 8 + gauss(S.R) * (0.008 + (1 - B.skill) * 0.05), 0, 1); B.shot = p.cd;
      }
      return { mx: 0, my: 0, dash: Math.abs(p.power - B.target) < 0.015 };
    },
    view(S) {
      const out = [];
      S.P.forEach((p, i) => {
        const tx = i ? W - 0.6 : 0.6;
        out.push({ id: 'tw' + i, k: 'tower', x: tx, y: 6, r: 0.55, h: 2.2, c: 'p' + i });
        out.push({ id: 'cn' + i, k: 'cannon', x: muzzle(p, i) - (i ? -0.5 : 0.5), y: 6 + (i ? -0.4 : 0.4), ang: i ? Math.PI : 0, pitch: p.el, c: 'p' + i });
        if (p.cd <= 0) out.push({ id: 'pw' + i, k: 'meter', x: p.x, y: p.y + 0.9, s: p.power, c: 'p' + i });
      });
      S.shells.forEach((s) => out.push({ id: 'sh' + s.id, k: 'ball', x: s.x, y: s.y, z: s.z, r: 0.17, c: 0x2a2a2a, glow: 0xff8a3c }));
      out.push({ id: 'wind', k: 'arrowmark', x: 6, y: 1.2, z: 0.05, ang: S.wind >= 0 ? 0 : Math.PI, s: 0.4 + Math.abs(S.wind) * 0.7, c: 0x7fd8ff });
      return out;
    },
  },

  // ---------- Tower Stack ----------
  stack: {
    still: true, action: true,
    setup(S) { S.P.forEach((p, i) => { p.x = i ? 8.5 : 3.5; p.y = 9.6; p.fx = 0; p.fy = -1; p.layers = [{ c: 0, w: 1.6 }]; p.ph = S.R() * 6.283; p.pos = 0; }); },
    step(S, dt, inp) {
      S.P.forEach((p, i) => {
        const top = p.layers[p.layers.length - 1], speed = 1.6 + Math.min(2.2, p.layers.length * 0.09);
        p.ph += dt * speed; p.pos = Math.sin(p.ph) * 1.9; p.cd = Math.max(0, (p.cd || 0) - dt);
        if (!press(inp[i]) || p.stun > 0 || p.cd > 0) return;
        p.cd = 0.3;
        p.dig = 0.25;
        const diff = p.pos - top.c, over = top.w - Math.abs(diff);
        if (over <= 0) { hurt(S, i, 0.8, 'hit'); return; }
        if (Math.abs(diff) < 0.06) { p.layers.push({ c: top.c, w: Math.min(1.6, top.w + 0.05) }); p.perfect = (p.perfect || 0) + 1; ev(S, 'gem', { i, v: 3, x: p.x, y: 6 }); }
        else { p.layers.push({ c: top.c + diff / 2, w: over }); ev(S, 'pad', { i, x: p.x, y: 6 }); }
        p.score = p.layers.length - 1 + 2 * (p.perfect || 0);
      });
    },
    ai(S, i, B) {
      const p = S.P[i]; if (p.stun > 0) return { mx: 0, my: 0 };
      const top = p.layers[p.layers.length - 1];
      if (B.n !== p.layers.length || B.miss !== p.stun > 0) { B.n = p.layers.length; B.miss = p.stun > 0; B.tol = 0.02 + (1 - B.skill) * 0.32 + S.R() * 0.04; }
      return { mx: 0, my: 0, dash: p.cd <= 0 && Math.abs(p.pos - top.c) < B.tol };
    },
    view(S) {
      const out = [];
      S.P.forEach((p, i) => {
        const n = p.layers.length, base = Math.max(0, n - 14), X = p.x;
        out.push({ id: 'stp' + i, k: 'slab', x: X, y: 7.6, z: -0.3, w: 4.6, d: 4.4, h: 0.3, c: 0x2a2433 });
        for (let k = base; k < n; k++) { const L = p.layers[k]; out.push({ id: `st${i}_${k}`, k: 'slab', x: X + L.c, y: 6, z: (k - base) * 0.24, w: L.w, d: 1.2, h: 0.24, c: k === 0 ? 0x3a2e4f : 'p' + i, tint: k % 2 }); }
        if (p.stun <= 0 && !(p.cd > 0)) out.push({ id: 'mv' + i + '_' + n, k: 'slab', x: X + p.pos, y: 6, z: (n - base) * 0.24 + 0.35, w: p.layers[n - 1].w, d: 1.2, h: 0.24, c: 'p' + i, op: 0.85 });
      });
      return out;
    },
  },

  // ---------- Arrow Dance ----------
  dance: {
    still: true, action: true,
    setup(S) { S.notes = []; let t = 2; while (t < S.T + 2) { S.notes.push({ id: nid(S), t, d: Math.floor(S.R() * 4), res: [null, null] }); t += t < 15 ? 0.6 : 0.45; } S.P.forEach((p, i) => { p.x = i ? 8.5 : 3.5; p.y = 10; p.fx = 0; p.fy = -1; p.prev = -1; p.combo = 0; }); },
    step(S, dt, inp) {
      S.P.forEach((p, i) => {
        const d = inp[i] ? dirOf(inp[i].mx || 0, inp[i].my || 0) : -1;
        let hitDir = -1;
        if (d >= 0 && d !== p.prev) hitDir = d; else if (press(inp[i]) && d >= 0) hitDir = d;
        p.prev = d;
        for (const n of S.notes) if (n.res[i] == null && S.t > n.t + 0.16) { n.res[i] = 'miss'; p.combo = 0; }
        if (hitDir < 0 || p.stun > 0) return;
        p.dig = 0.2;
        const n = S.notes.find((q) => q.res[i] == null && Math.abs(S.t - q.t) < 0.16); if (!n) return;
        if (n.d !== hitDir) { n.res[i] = 'miss'; p.combo = 0; hurt(S, i, 0.3, 'hit'); return; }
        const perfect = Math.abs(S.t - n.t) < 0.07; n.res[i] = perfect ? 'perfect' : 'good'; p.score += perfect ? 2 : 1; p.combo++;
        ev(S, 'pull', { i, label: perfect ? 'Perfect' : 'Good', x: p.x, y: 8 });
      });
    },
    ai(S, i, B) {
      const p = S.P[i];
      const n = S.notes.find((q) => q.res[i] == null && q.t > S.t - 0.16);
      if (!n) return { mx: 0, my: 0 };
      if (B.note !== n.id) { B.note = n.id; B.at = n.t + gauss(S.R) * (0.025 + (1 - B.skill) * 0.07); B.d = S.R() < (1 - B.skill) * 0.12 ? (n.d + 1 + Math.floor(S.R() * 3)) % 4 : n.d; }
      if (S.t >= B.at && p.prev < 0) return { mx: DIRS[B.d][0], my: DIRS[B.d][1] };
      return { mx: 0, my: 0 };
    },
    view(S) {
      const out = [];
      S.P.forEach((p, i) => {
        out.push({ id: 'hr' + i, k: 'ring', x: p.x, y: 8, r: 0.6, c: 'p' + i });
        for (const n of S.notes) { const dy = (n.t - S.t) * 5; if (dy < -0.6 || dy > 8.5 || n.res[i] === 'perfect' || n.res[i] === 'good') continue; out.push({ id: `dn${i}_${n.id}`, k: 'arrowmark', x: p.x, y: 8 - dy, z: 0.1, ang: [-Math.PI / 2, 0, Math.PI / 2, Math.PI][n.d], s: 0.8, c: n.res[i] === 'miss' ? 0x555060 : [0xff4d6d, 0x34d6ff, 0x5ef0a8, 0xffd84a][n.d] }); }
      });
      return out;
    },
  },

  // ---------- Glass Bridge ----------
  bridge: {
    still: true, action: true,
    setup(S) { newBridge(S); },
    step(S, dt, inp) {
      if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) newBridge(S); return; }
      S.P.forEach((p, i) => {
        const m = inp[i] ? inp[i].my || 0 : 0; if (Math.abs(m) > 0.4) p.side = m < 0 ? 0 : 1;
        if (p.fall > 0) { p.fall -= dt; p.z = -Math.min(3, (1.2 - p.fall) * 5); if (p.fall <= 0) { p.row = -1; p.z = 0; spot(p, i); } return; }
        if (p.j) { p.j.t += dt; const u = Math.min(1, p.j.t / 0.3); p.x = p.j.x0 + (p.j.x1 - p.j.x0) * u; p.y = p.j.y0 + (p.j.y1 - p.j.y0) * u; p.z = Math.sin(Math.PI * u) * 0.7; p.vx = 3; p.vy = 0;
          if (u >= 1) { p.j = null; p.z = 0; p.vx = 0;
            if (p.row >= 6) { p.score += 3; ev(S, 'gem', { i, v: 3, x: p.x, y: p.y }); S.wait = 1.2; S.msg = `${pname(i)} crossed`; return; }
            if (S.safe[p.row] !== p.side) { S.known[p.row] = S.safe[p.row]; S.broken.push(`${i}_${p.row}_${p.side}`); p.fall = 1.2; ev(S, 'fall', { i, x: p.x, y: p.y }); }
            else { if (S.known[p.row] < 0) { p.score++; ev(S, 'gem', { i, v: 1, x: p.x, y: p.y }); } else ev(S, 'pad', { i, x: p.x, y: p.y }); S.known[p.row] = S.safe[p.row]; } }
          return; }
        if (press(inp[i]) && p.stun <= 0) { const r = p.row + 1, x1 = r >= 6 ? 11.3 : rowX(r), y1 = r >= 8 ? laneY(i) : laneY(i) + (p.side ? 0.55 : -0.55); p.j = { x0: p.x, y0: p.y, x1, y1, t: 0 }; p.row = r; ev(S, 'dash', { i, x: p.x, y: p.y }); }
      });
      S.msg = S.msg && S.wait > 0 ? S.msg : '';
    },
    ai(S, i, B) {
      const p = S.P[i], o = S.P[1 - i]; if (p.j || p.fall > 0 || S.wait > 0) return { mx: 0, my: 0 };
      const r = p.row + 1;
      if (r >= 6) return { mx: 0, my: 0, dash: true };
      let side = S.known[r];
      if (side >= 0 && B.row !== r && S.R() < (1 - B.skill) * 0.35) side = 1 - side;   // a careless player forgets what he saw
      if (side < 0) {
        if (B.row !== r) { B.row = r; B.waitT = (o.row === r - 1 || o.row === r - 2) && !o.fall ? B.skill * 1.4 * S.R() : 0; B.guess = S.R() < 0.5 ? 0 : 1; }
        if (B.waitT > 0) { B.waitT -= 1 / 60; return { mx: 0, my: 0 }; }
        side = B.guess;
      }
      if (p.side !== side) return { mx: 0, my: side ? 1 : -1 };
      B.delay = (B.delay ?? 0) - 1 / 60; if (B.delay > 0) return { mx: 0, my: 0 };
      B.delay = 0.25 + (1 - B.skill) * 0.4;
      return { mx: 0, my: 0, dash: true };
    },
    view(S) {
      const out = [];
      for (let i = 0; i < 2; i++) {
        out.push({ id: 'bs' + i, k: 'slab', x: 0.9, y: laneY(i), z: -0.12, w: 1.4, d: 2.2, h: 0.24, c: 0x3a2e4f }, { id: 'be' + i, k: 'slab', x: 11.3, y: laneY(i), z: -0.12, w: 1.2, d: 2.2, h: 0.24, c: 'p' + i });
        for (let r = 0; r < 6; r++) for (const sd of [0, 1]) { if (S.broken.includes(`${i}_${r}_${sd}`) || (S.known[r] >= 0 && S.known[r] !== sd && S.broken.some((b) => b.endsWith(`_${r}_${sd}`)))) continue; out.push({ id: `gl${i}_${r}_${sd}`, k: 'glass', x: rowX(r), y: laneY(i) + (sd ? 0.55 : -0.55), w: 0.9, d: 0.95, c: S.known[r] === sd ? 0x5ef0a8 : 0xbfeaff }); }
      }
      return out;
    },
  },

  // ---------- Shell Game ----------
  shells: {
    action: true,
    setup(S) { S.cups = [0, 1, 2].map((k) => ({ id: k, x: 3 + k * 3, y: 4, fx: 3 + k * 3 })); S.sg = { ph: 'show', t: 1.4, round: 0, swaps: [] }; S.gem = 1; S.P.forEach((p) => { p.y = 8.5; }); newShells(S); },
    step(S, dt, inp) {
      const G = S.sg; G.t -= dt;
      if (G.ph === 'show') { S.msg = 'Watch the gem'; if (G.t <= 0) { G.ph = 'shuffle'; G.k = 0; G.st = 0; } }
      else if (G.ph === 'shuffle') {
        S.msg = 'Follow the cup'; const sw = G.swaps[G.k]; if (!sw) { G.ph = 'pick'; G.t = 4; S.cups.forEach((c) => { c.x = c.fx; c.y = 4; }); return; }
        G.st += dt / G.dur; const [a, b] = sw, A = S.cups[a], Bc = S.cups[b], u = Math.min(1, G.st);
        A.x = A.fx + (Bc.fx - A.fx) * u; Bc.x = Bc.fx + (A.fx - Bc.fx) * u; A.y = 4 - Math.sin(Math.PI * u) * 0.9; Bc.y = 4 + Math.sin(Math.PI * u) * 0.9;
        if (u >= 1) { const t = A.fx; A.fx = Bc.fx; Bc.fx = t; A.y = Bc.y = 4; G.k++; G.st = 0; }
      } else if (G.ph === 'pick') {
        S.msg = 'Lift a cup';
        S.P.forEach((p, i) => {
          if (!press(inp[i]) || G.lift[i] != null) return; const c = S.cups.find((q) => hyp(q.x - p.x, q.y - p.y) < 1.1); if (!c) return;
          G.lift[i] = c.id; p.dig = 0.3;
          if (c.id === S.gem) { const v = G.right ? 1 : 2; G.right++; p.score += v; ev(S, 'gem', { i, v, x: c.x, y: c.y }); } else ev(S, 'slip', { i, x: c.x, y: c.y });
        });
        if (G.t <= 0 || (G.lift[0] != null && G.lift[1] != null)) { G.ph = 'reveal'; G.t = 1.1; }
      } else if (G.ph === 'reveal') { S.msg = ''; if (G.t <= 0) newShells(S); }
    },
    plan(S, i, B) {
      const G = S.sg, p = S.P[i];
      if (B.round !== G.round) { B.round = G.round; B.lost = false; B.k = 0; B.cup = S.gem; }
      if (G.ph === 'shuffle' || G.ph === 'pick') while (B.k < (G.ph === 'pick' ? G.swaps.length : G.k)) { const [a, b] = G.swaps[B.k]; void a; void b; if (S.R() < (0.01 + (1 - B.skill) * 0.2) * (1 + G.round * 0.3)) B.lost = true; B.k++; }
      const cup = B.lost ? (B.pick ?? (B.pick = Math.floor(S.R() * 3))) : S.gem, c = S.cups[cup];
      if (G.ph === 'reveal' || G.ph === 'show') { B.pick = undefined; return seek(B, p.x, 8.5); }
      seek(B, c.x, c.y + 0.9);
    },
    ai(S, i) { const G = S.sg, p = S.P[i]; if (G.ph !== 'pick' || G.lift[i] != null) return null; const c = S.cups.find((q) => hyp(q.x - p.x, q.y - p.y) < 1.0); return c ? { mx: 0, my: 0, dash: true } : null; },
    view(S) {
      const G = S.sg, out = [];
      S.cups.forEach((c) => { const lifted = G.ph === 'show' || G.ph === 'reveal' || (G.lift && G.lift.includes(c.id)); out.push({ id: 'cup' + c.id, k: 'cup', x: c.x, y: c.y, z: lifted ? 0.7 : 0, c: 0xb8734a }); });
      const g = S.cups[S.gem]; if (G.ph === 'show' || G.ph === 'reveal' || (G.lift && G.lift.includes(S.gem))) out.push({ id: 'sgem', k: 'gem', x: g.x, y: g.y });
      return out;
    },
  },

  // ---------- Target Throw ----------
  darts: {
    still: true, action: true,
    setup(S) { S.darts = []; S.P.forEach((p, i) => { p.x = i ? 8.5 : 3.5; p.y = 9.8; p.fx = 0; p.fy = -1; p.cx = 6 + (i ? 1.2 : -1.2); p.cy = 4.5 + 1; p.dvx = 0; p.dvy = 0; p.cd = 0.5; }); },
    step(S, dt, inp) {
      const drift = 0.9 + 1.8 * S.t / S.T;
      S.P.forEach((p, i) => {
        p.cd = Math.max(0, p.cd - dt);
        p.dvx += gauss(S.R) * drift * 6 * dt - p.dvx * 1.5 * dt; p.dvy += gauss(S.R) * drift * 6 * dt - p.dvy * 1.5 * dt;
        const mx = inp[i] ? inp[i].mx || 0 : 0, my = inp[i] ? inp[i].my || 0 : 0;
        p.cx = clamp(p.cx + (p.dvx + mx * 2.6) * dt, 3, 9); p.cy = clamp(p.cy + (p.dvy + my * 2.6) * dt, 1.5, 7.5);
        if (press(inp[i]) && p.cd <= 0 && p.stun <= 0) {
          const d = hyp(p.cx - 6, p.cy - 4.5), v = d < 0.25 ? 5 : d < 0.8 ? 3 : d < 1.5 ? 2 : d < 2.1 ? 1 : 0;
          p.score += v; p.cd = 1.1; p.dig = 0.3; S.darts.push({ id: nid(S), x: p.cx, y: p.cy, o: i }); if (S.darts.length > 8) S.darts.shift();
          ev(S, v ? 'gem' : 'slip', { i, v: v || 1, x: p.cx, y: p.cy });
          const a = S.R() * 6.283; p.cx = 6 + Math.cos(a) * 1.8; p.cy = 4.5 + Math.sin(a) * 1.8;
        }
      });
    },
    ai(S, i, B) {
      const p = S.P[i], dx = 6 - p.cx, dy = 4.5 - p.cy, d = hyp(dx, dy), g = 0.45 + 0.55 * B.skill;
      if (B.tick == null || S.t > B.tick) { B.tick = S.t + 0.08 + (1 - B.skill) * 0.18; B.mx = clamp(dx * 2 * g + gauss(S.R) * (1 - B.skill) * 0.5, -1, 1); B.my = clamp(dy * 2 * g + gauss(S.R) * (1 - B.skill) * 0.5, -1, 1); }
      return { mx: B.mx, my: B.my, dash: p.cd <= 0 && d < 0.18 + (1 - B.skill) * 0.7 };
    },
    view(S) {
      const out = [{ id: 'tgt', k: 'target', x: 6, y: 4.5, r: 2.1 }];
      S.P.forEach((p, i) => out.push({ id: 'cr' + i, k: 'ring', x: p.cx, y: p.cy, z: 0.08, r: 0.42, c: 'p' + i }, { id: 'cd' + i, k: 'ball', x: p.cx, y: p.cy, z: 0.08, r: 0.06, c: 'p' + i, glow: 'p' + i }));
      S.darts.forEach((d) => out.push({ id: 'dt' + d.id, k: 'pin', x: d.x, y: d.y, c: 'p' + d.o }));
      return out;
    },
  },

  // ---------- Piece Sorter ----------
  sorter: {
    powers: ['speed', 'freeze'],
    setup(S) { S.pcs = []; for (let k = 0; k < 6; k++) addPiece(S, k % 2); S.P.forEach((p) => { p.carry = -1; }); },
    speed(S, i) { return S.P[i].carry >= 0 ? 0.8 : 1; },
    dashHit(S, a, d, nx, ny) { const D = S.P[d]; if (D.carry >= 0 && !D.pow.shield) { addPiece(S, d, { x: clamp(D.x + nx * 1.2, 1.5, W - 1.5), y: clamp(D.y + ny * 1.2, 0.8, H - 0.8) }); D.carry = -1; ev(S, 'bump', { i: d, x: D.x, y: D.y }); } return false; },
    step(S) {
      S.P.forEach((p, i) => {
        if (p.carry < 0) { const k = S.pcs.findIndex((q) => q.o === i && hyp(q.x - p.x, q.y - p.y) < 0.65); if (k >= 0) { p.carry = S.pcs[k].id; S.pcs.splice(k, 1); ev(S, 'pad', { i, x: p.x, y: p.y }); } }
        else if ((i ? p.x > W - 1.3 : p.x < 1.3) && p.y > 4 && p.y < 8) { p.carry = -1; p.score++; ev(S, 'gem', { i, v: 1, x: p.x, y: p.y }); }
      });
      for (const i of [0, 1]) if (S.pcs.filter((q) => q.o === i).length + (S.P[i].carry >= 0 ? 1 : 0) < 3) addPiece(S, i);
    },
    plan(S, i, B) {
      const p = S.P[i], o = S.P[1 - i];
      if (p.carry >= 0) return seek(B, i ? W - 0.8 : 0.8, 6, false);
      if (o.carry >= 0 && hyp(o.x - p.x, o.y - p.y) < 2.6 && S.R() < B.skill) return seek(B, o.x, o.y, true);
      const it = S.items.find((t) => hyp(t.x - p.x, t.y - p.y) < 1.8); if (it) return seek(B, it.x, it.y);
      const mine = S.pcs.filter((q) => q.o === i); if (!mine.length) return seek(B, 6, 6);
      const q = mine.reduce((a, b) => (hyp(b.x - p.x, b.y - p.y) + hyp(b.x - (i ? W : 0), b.y - 6) * 0.3 * B.skill < hyp(a.x - p.x, a.y - p.y) + hyp(a.x - (i ? W : 0), a.y - 6) * 0.3 * B.skill ? b : a));
      seek(B, q.x, q.y, hyp(q.x - p.x, q.y - p.y) > 4);
    },
    view(S) {
      const out = S.pcs.map((q) => ({ id: 'pc' + q.id, k: 'pawn', x: q.x, y: q.y, c: 'p' + q.o }));
      S.P.forEach((p, i) => { if (p.carry >= 0) out.push({ id: 'cy' + p.carry, k: 'pawn', x: p.x, y: p.y, z: 1.9, c: 'p' + i }); out.push({ id: 'bin' + i, k: 'pad', x: i ? W - 0.6 : 0.6, y: 6, r: 1.6, c: 'p' + i, op: 0.45 }); });
      return out;
    },
  },
};

// ---------- helpers ----------
function newWait(S, p) { Object.assign(p.f, { ph: 'wait', t: 1.2 + S.R() * 3, nib: 0 }); }
function place(p) { p.x = C8(p.cell); p.y = R8(p.cell); }
function jump(cell, d) { const c = (cell % 8) + d[0], r = ((cell / 8) | 0) + d[1]; return c < 0 || c > 7 || r < 0 || r > 7 ? -1 : r * 8 + c; }
function kbfs(from) { const d = new Array(64).fill(99), q = [from]; d[from] = 0; while (q.length) { const k = q.shift(); for (const m of KN) { const t = jump(k, m); if (t >= 0 && d[t] > d[k] + 1) { d[t] = d[k] + 1; q.push(t); } } } return d; }
function addStar(S) { for (let t = 0; t < 40; t++) { const k = Math.floor(S.R() * 64); if (S.P.every((p) => p.cell !== k) && S.stars2.every((s) => s.cell !== k)) { S.stars2.push({ id: nid(S), cell: k, v: S.R() < 0.15 ? 3 : 1 }); return; } } }
function land(S, i) {
  const p = S.P[i], o = S.P[1 - i];
  const k = S.stars2.findIndex((s) => s.cell === p.cell); if (k >= 0) { const v = S.stars2[k].v; p.score += v; ev(S, 'gem', { i, v, x: p.x, y: p.y }); S.stars2.splice(k, 1); addStar(S); }
  if (!o.j && o.cell === p.cell) { p.score += 2; ev(S, 'bump', { i: 1 - i, x: o.x, y: o.y }); hurt(S, 1 - i, 0.6, 'hit'); let far = 0, fd = -1; for (let c = 0; c < 64; c++) { const d = Math.abs((c % 8) - (p.cell % 8)) + Math.abs(((c / 8) | 0) - ((p.cell / 8) | 0)); if (d > fd && S.stars2.every((s) => s.cell !== c)) { fd = d; far = c; } } o.cell = far; place(o); }
}
function slide(S, cell, d, other) { const path = [cell]; let k = cell; for (;;) { const c = (k % 8) + DIRS[d][0], r = ((k / 8) | 0) + DIRS[d][1]; if (c < 0 || c > 7 || r < 0 || r > 7) break; const n = r * 8 + c; if (S.block.has(n) || n === other) break; path.push(n); k = n; } return path; }
function addCoin3(S) { for (let t = 0; t < 60; t++) { const k = Math.floor(S.R() * 64); if (!S.block.has(k) && S.P.every((p) => p.cell !== k) && S.coins3.every((q) => q.cell !== k)) { S.coins3.push({ id: nid(S), cell: k }); return; } } }
function serve(S, toward) { const a = (S.R() - 0.5) * 0.8; S.ball = { x: 6, y: 6, vx: 0, vy: 0, sx: (toward ? 1 : -1) * Math.cos(a) * 8, sy: Math.sin(a) * 8 }; S.wait = 0.8; S.hits = (S.hits || 0) + 1; }
function point(S, i) { S.P[i].score++; ev(S, 'gem', { i, v: 1, x: i ? 0.5 : W - 0.5, y: S.ball.y }); serve(S, 1 - i); }
function muzzle(p, i) { return i ? 9.4 : 2.6; }
function flight(v, el, wind) { let x = 0, z = 0.9, vx = Math.cos(el) * v, vz = Math.sin(el) * v; const dt = 1 / 60; for (let k = 0; k < 600 && z > 0; k++) { vx += wind * dt; vz -= 9.8 * dt; x += vx * dt; z += vz * dt; } return { dx: x }; }
function newBridge(S) { S.safe = Array.from({ length: 6 }, () => (S.R() < 0.5 ? 0 : 1)); S.known = new Array(6).fill(-1); S.broken = []; S.wait = 0; S.P.forEach((p, i) => { p.row = -1; p.side = 0; p.j = null; p.fall = 0; p.z = 0; spot(p, i); p.fx = 1; p.fy = 0; }); }
const laneY = (i) => (i ? 8.2 : 3.8), rowX = (r) => 2.4 + r * 1.5;
function spot(p, i) { p.x = 0.9; p.y = laneY(i); }
function newShells(S) {
  const G = S.sg; G.round++; G.ph = 'show'; G.t = 1.2; G.lift = [null, null]; G.right = 0; S.gem = Math.floor(S.R() * 3);
  G.swaps = []; const n = 3 + G.round * 2; for (let k = 0; k < n; k++) { const a = Math.floor(S.R() * 3); let b = Math.floor(S.R() * 2); if (b >= a) b++; G.swaps.push([a, b]); }
  G.dur = Math.max(0.24, 0.5 - G.round * 0.06);
  // swaps name cups by their id, so the gem's cup keeps its id while it moves
}
function addPiece(S, o, at) { const q = at || (() => { const s = freeSpot(S, 2); return { x: clamp(s.x, 2.5, W - 2.5), y: s.y }; })(); S.pcs.push({ id: nid(S), o, x: q.x, y: q.y }); }
void angDiff;
