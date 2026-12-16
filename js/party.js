// Party minigames on screen: draws a game from party_games.js on a 2D canvas over the whole screen and reads input
// (stick by touch or keys, one Dash button). Used by Battle chess (a capture settled by a minigame) and by the Party
// tab in Arena. The rules live in party_games.js.
import { GAMES, POWERS, DT, TIME, W, H, newGame, step, newBrain, aiInput } from './party_games.js';
import { CLASSES, isLight } from './battle_rules.js';
import { sound } from './sound.js';

const COL = ['#b266ff', '#34d6ff'];            // attacker, defender
const pieceCache = {};
function pieceImg(type, white) {
  const k = type + (white ? 'w' : 'b'); if (pieceCache[k]) return pieceCache[k];
  const sym = document.getElementById('pc-' + type), det = white ? '#3a3448' : '#d9d4e6';
  const inner = (sym ? sym.innerHTML : '<circle cx="22.5" cy="22.5" r="12"/>').replace(/var\(--det\)/g, det);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45"><g fill="${white ? '#f4f1fa' : '#1d1a26'}" stroke="${white ? '#2a2535' : '#cfc8e0'}" stroke-width="1.4" stroke-linejoin="round">${inner}</g></svg>`;
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return (pieceCache[k] = img);
}
// Soft glow sprite, drawn once per colour and reused (cheaper than canvas shadows on phones)
const glowCache = {};
function glow(c) {
  if (glowCache[c]) return glowCache[c];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, c); g.addColorStop(0.35, c + '88'); g.addColorStop(1, c + '00');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (glowCache[c] = cv);
}
const ICON = { speed: '»', shield: '◆', freeze: '✱', magnet: 'U', heavy: '▼' };
const ICOL = { speed: '#ffd84a', shield: '#5ef0a8', freeze: '#7fd8ff', magnet: '#ff6fb0', heavy: '#ff9a3c' };
export const gameList = () => Object.entries(GAMES).map(([id, g]) => ({ id, ...g }));

// opts: { game: id or null (random), you: 'att' | 'def' | null (watch), skill (computer 0 to 1),
//   att: { type, color, frac }, def: { type, color, frac }, square (for the floor colour), lowGfx }
// Resolves to { winner: 'att' | 'def', left (winner health fraction, unchanged by a minigame), scores, game }.
export function runParty(opts) {
  const ids = Object.keys(GAMES), gid = opts.game && GAMES[opts.game] ? opts.game : ids[Math.floor(Math.random() * ids.length)];
  const G = GAMES[gid], att = opts.att, def = opts.def, F = [att, def];
  let youIdx = opts.you === 'att' ? 0 : opts.you === 'def' ? 1 : -1;
  const nm = (f) => `${f.color === 'w' ? 'White' : 'Black'} ${CLASSES[f.type].name}`;
  const S = newGame({ game: gid, seed: (Math.random() * 1e9) | 0, frac: [att.frac ?? 1, def.frac ?? 1] });
  const brains = [newBrain(youIdx === 0 ? 0.6 : opts.skill ?? 0.5), newBrain(youIdx === 1 ? 0.6 : opts.skill ?? 0.5)];
  const light = opts.square ? isLight(opts.square) : true;

  const el = document.createElement('div'); el.className = 'battle party'; el.id = 'party';
  el.innerHTML = `<canvas class="bt-canvas"></canvas>
    <div class="bt-hud"><div class="bt-side l"><span class="bt-name">${nm(att)}${youIdx === 0 ? ' (you)' : ''}</span><span class="pt-score" id="pt-s0" style="color:${COL[0]}">0</span><span class="pt-pow" id="pt-p0"></span></div>
      <div class="bt-time" id="pt-time">${TIME}</div>
      <div class="bt-side r"><span class="bt-name">${nm(def)}${youIdx === 1 ? ' (you)' : ''}</span><span class="pt-score" id="pt-s1" style="color:${COL[1]}">0</span><span class="pt-pow" id="pt-p1"></span></div></div>
    <div class="bt-top"><button class="p-btn ghost" id="pt-auto">${youIdx >= 0 ? 'Computer plays for me' : 'Watching'}</button><button class="p-btn ghost" id="pt-skip">Skip to the result</button></div>
    <div class="bt-banner" id="pt-banner"></div>
    <div class="pt-intro" id="pt-intro"><span class="p-micro">Minigame</span><h2>${G.name}</h2><p class="pt-goal">${G.goal}</p><p>${G.how}</p>
      <p class="small">Power-ups: whoever is behind gets them nearer and stronger. A tie goes to the attacker (${nm(att)}).${(att.frac ?? 1) < 1 || (def.frac ?? 1) < 1 ? ' Wounded pieces move a little slower.' : ''}</p>
      ${youIdx >= 0 ? '<p class="small">Move: touch and drag anywhere (or WASD, arrows). Dash: the Dash button (or Space, J).</p>' : ''}
      <button class="p-btn primary" id="pt-go">${youIdx >= 0 ? 'Start' : 'Watch'}</button></div>
    <div class="bt-pad" ${youIdx < 0 ? 'hidden' : ''}><div></div><div class="bt-acts"><button data-b="dash" class="big">Dash</button></div></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s), cv = $('canvas'), cx = cv.getContext('2d');
  let dpr = 1, vw = 0, vh = 0, sc = 40, ox = 0, oy = 0;
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, opts.lowGfx ? 1.5 : 2); vw = innerWidth; vh = innerHeight;
    cv.width = vw * dpr; cv.height = vh * dpr; cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
    const top = 70, bottom = youIdx >= 0 && vh > vw ? 150 : 16, side = youIdx >= 0 && vw > vh ? 120 : 12;
    sc = Math.min((vw - side * 2) / W, (vh - top - bottom) / H); ox = (vw - W * sc) / 2; oy = top + (vh - top - bottom - H * sc) / 2;
  }
  resize(); addEventListener('resize', resize);

  // ----- input -----
  const keys = new Set(); let stick = null, dashPress = false;
  const kd = (e) => { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!keys.has(e.code) && (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'ShiftLeft')) dashPress = true; keys.add(e.code); };
  const ku = (e) => keys.delete(e.code);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  cv.addEventListener('pointerdown', (e) => { if (youIdx < 0 || stick) return; stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (stick && e.pointerId === stick.id) { stick.x = e.clientX; stick.y = e.clientY; } });
  const up = (e) => { if (stick && e.pointerId === stick.id) stick = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  $('[data-b="dash"]').addEventListener('pointerdown', (e) => { e.preventDefault(); dashPress = true; });
  function yourInput() {
    let mx = 0, my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (stick) { const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy); if (d > 6) { const k = Math.min(1, d / 55); mx = dx / d * k; my = dy / d * k; } }
    const r = { mx, my, dash: dashPress }; dashPress = false; return r;
  }

  // ----- effects -----
  const fx = []; let shake = 0, flash = 0;
  const burst = (x, y, c, n, sp = 4) => { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, v = sp * (0.4 + Math.random()); fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.35 + Math.random() * 0.35, c }); } };
  const pops = [];
  function onEvents() {
    for (const e of S.ev) {
      const mine = e.i === youIdx;
      if (e.k === 'gem') { sound.play('coin'); burst(e.x, e.y, e.v > 1 ? '#ffc93c' : COL[e.i], e.v > 1 ? 14 : 7, 3); pops.push({ x: e.x, y: e.y, t: 0, txt: '+' + e.v, c: COL[e.i] }); }
      else if (e.k === 'power') { sound.play('power'); burst(e.x, e.y, ICOL[e.kind], 16, 5); pops.push({ x: e.x, y: e.y, t: 0, txt: POWERS[e.kind].name, c: ICOL[e.kind] }); }
      else if (e.k === 'block') { sound.play('block'); burst(e.x, e.y, '#5ef0a8', 12, 4); }
      else if (e.k === 'dash') sound.play('swing');
      else if (e.k === 'bump') { sound.play('hit'); shake = Math.max(shake, 0.25); burst(e.x, e.y, '#ffffff', 10, 5); if (mine && navigator.vibrate) navigator.vibrate(40); }
      else if (e.k === 'hit' || e.k === 'spike') { sound.play('hit'); shake = Math.max(shake, 0.3); burst(e.x, e.y, '#ff4d6d', 14, 5); if (mine && navigator.vibrate) navigator.vibrate(60); }
      else if (e.k === 'boom') { shake = Math.max(shake, 0.18); flash = Math.max(flash, 0.12); burst(e.x, e.y, '#ff8a3c', 18, 6); }
      else if (e.k === 'fall') { sound.play('ko'); shake = Math.max(shake, 0.35); burst(e.x, e.y, COL[e.i], 20, 6); if (mine && navigator.vibrate) navigator.vibrate(90); }
    }
    S.ev.length = 0;
  }

  // ----- drawing -----
  const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
  function floor(t) {
    cx.fillStyle = '#050407'; cx.fillRect(0, 0, vw, vh);
    const a = light ? ['#2a2531', '#221e29'] : ['#17141d', '#120f17'];
    if (S.ring) {
      const c = S.ring;
      for (let k = 0; k < 40; k++) { const sx = (k * 97.3) % vw, sy = (k * 57.7) % vh; cx.fillStyle = 'rgba(178,102,255,' + (0.08 + 0.06 * Math.sin(t * 1.3 + k)) + ')'; cx.fillRect(sx, sy, 2, 2); }
      cx.save(); cx.beginPath(); cx.arc(X(c.x), Y(c.y), c.r * sc, 0, 6.283); cx.clip();
      for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { cx.fillStyle = a[(i + j) % 2]; cx.fillRect(X(i), Y(j), sc + 1, sc + 1); }
      cx.restore();
      cx.globalCompositeOperation = 'lighter'; cx.strokeStyle = 'rgba(178,102,255,.85)'; cx.lineWidth = Math.max(2, sc * 0.08);
      cx.beginPath(); cx.arc(X(c.x), Y(c.y), c.r * sc, 0, 6.283); cx.stroke();
      cx.strokeStyle = 'rgba(178,102,255,.25)'; cx.lineWidth = sc * 0.35; cx.stroke(); cx.globalCompositeOperation = 'source-over';
    } else {
      for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) { cx.fillStyle = a[(i + j) % 2]; cx.fillRect(X(i), Y(j), sc + 1, sc + 1); }
      cx.globalCompositeOperation = 'lighter'; cx.strokeStyle = 'rgba(178,102,255,.7)'; cx.lineWidth = Math.max(2, sc * 0.06); cx.strokeRect(X(0), Y(0), W * sc, H * sc);
      cx.strokeStyle = 'rgba(178,102,255,.18)'; cx.lineWidth = sc * 0.3; cx.strokeRect(X(0), Y(0), W * sc, H * sc); cx.globalCompositeOperation = 'source-over';
    }
  }
  function traps(t) {
    for (const tr of S.traps) {
      const x = X(tr.x), y = Y(tr.y), r = tr.r * sc;
      if (tr.kind === 'ice') {
        cx.globalAlpha = tr.warn > 0 ? 0.25 + 0.25 * Math.sin(t * 20) : Math.min(1, tr.live) * 0.55;
        cx.fillStyle = '#9fe6ff'; cx.beginPath(); cx.arc(x, y, r, 0, 6.283); cx.fill();
        cx.strokeStyle = '#e8fbff'; cx.lineWidth = 2; cx.stroke(); cx.globalAlpha = 1; continue;
      }
      if (tr.warn > 0) {
        cx.strokeStyle = `rgba(255,77,109,${0.4 + 0.5 * (Math.sin(t * 22) > 0 ? 1 : 0)})`; cx.lineWidth = 2; cx.setLineDash([6, 5]);
        cx.beginPath(); cx.arc(x, y, r, 0, 6.283); cx.stroke(); cx.setLineDash([]);
      } else {
        cx.drawImage(glow('#ff3355'), x - r * 1.5, y - r * 1.5, r * 3, r * 3);
        cx.fillStyle = '#3a0f19'; cx.beginPath(); cx.arc(x, y, r, 0, 6.283); cx.fill();
        cx.fillStyle = '#ff6b85';
        for (let k = 0; k < 7; k++) { const a = k * 0.897, d = k ? r * 0.55 : 0, sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d, s = r * 0.32;
          cx.beginPath(); cx.moveTo(sx - s * 0.6, sy + s * 0.5); cx.lineTo(sx, sy - s); cx.lineTo(sx + s * 0.6, sy + s * 0.5); cx.closePath(); cx.fill(); }
      }
    }
    for (const m of S.meteors) {
      const x = X(m.x), y = Y(m.y), r = m.r * sc, k = 1 - m.warn;
      cx.fillStyle = `rgba(0,0,0,${0.25 + 0.4 * k})`; cx.beginPath(); cx.ellipse(x, y, r * (0.4 + 0.6 * k), r * (0.3 + 0.5 * k), 0, 0, 6.283); cx.fill();
      cx.strokeStyle = `rgba(255,77,109,${0.5 + 0.5 * k})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, r, 0, 6.283); cx.stroke();
      const hy = y - (1 - k) * Math.min(vh * 0.6, sc * 6); cx.drawImage(glow('#ff8a3c'), x - r, hy - r, r * 2, r * 2);
      cx.fillStyle = '#ffd2a8'; cx.beginPath(); cx.arc(x, hy, r * 0.28, 0, 6.283); cx.fill();
    }
  }
  function pickups(t) {
    for (const g of S.gems) {
      const x = X(g.x), y = Y(g.y) + Math.sin(t * 4 + g.x) * 2, s = sc * (g.v > 1 ? 0.36 : 0.26), c = g.v > 1 ? '#ffc93c' : '#4ee6ff';
      cx.globalAlpha = g.age < 0 ? 0.6 : 1; cx.drawImage(glow(c), x - s * 2.2, y - s * 2.2, s * 4.4, s * 4.4);
      cx.fillStyle = c; cx.beginPath(); cx.moveTo(x, y - s); cx.lineTo(x + s * 0.75, y); cx.lineTo(x, y + s); cx.lineTo(x - s * 0.75, y); cx.closePath(); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,.7)'; cx.beginPath(); cx.moveTo(x, y - s); cx.lineTo(x + s * 0.3, y - s * 0.2); cx.lineTo(x - s * 0.3, y - s * 0.2); cx.closePath(); cx.fill(); cx.globalAlpha = 1;
    }
    for (const st of S.stars) {
      const x = X(st.x), y = Y(st.y), s = sc * 0.3, rot = t * 1.5 + st.x;
      cx.drawImage(glow('#ffe066'), x - s * 2.4, y - s * 2.4, s * 4.8, s * 4.8); cx.fillStyle = '#ffe066'; cx.beginPath();
      for (let k = 0; k < 10; k++) { const a = rot + k * Math.PI / 5, d = k % 2 ? s * 0.45 : s; cx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } cx.closePath(); cx.fill();
    }
    for (const it of S.items) {
      const x = X(it.x), y = Y(it.y) + Math.sin(t * 3) * 3, s = sc * 0.42, c = ICOL[it.kind], fade = it.life - it.age < 2 && Math.sin(t * 18) > 0 ? 0.4 : 1;
      cx.globalAlpha = fade; cx.drawImage(glow(c), x - s * 2, y - s * 2, s * 4, s * 4);
      cx.fillStyle = '#16131d'; cx.strokeStyle = c; cx.lineWidth = 2; roundRect(x - s, y - s, s * 2, s * 2, s * 0.4); cx.fill(); cx.stroke();
      cx.fillStyle = c; cx.font = `700 ${s * 1.2}px system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(ICON[it.kind], x, y + 1); cx.globalAlpha = 1;
    }
  }
  function roundRect(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
  function players(t) {
    S.P.forEach((p, i) => {
      if (!p.alive) return;
      const x = X(p.x), y = Y(p.y), r = p.r * sc * (p.pow.heavy > 0 ? 1.25 : 1), c = COL[i];
      if (p.inv > 0 && Math.sin(t * 40) > 0.3) cx.globalAlpha = 0.5;
      cx.fillStyle = 'rgba(0,0,0,.45)'; cx.beginPath(); cx.ellipse(x, y + r * 0.85, r * 0.95, r * 0.4, 0, 0, 6.283); cx.fill();
      if (p.dashT > 0) for (let k = 1; k <= 4; k++) { cx.globalAlpha = 0.18 * (5 - k) / 4; cx.drawImage(glow(c), x - p.vx * sc * 0.02 * k - r * 1.6, y - p.vy * sc * 0.02 * k - r * 1.6, r * 3.2, r * 3.2); }
      cx.globalAlpha = p.inv > 0 && Math.sin(t * 40) > 0.3 ? 0.5 : 1;
      cx.drawImage(glow(c), x - r * 2, y - r * 2, r * 4, r * 4);
      cx.fillStyle = '#14111b'; cx.beginPath(); cx.arc(x, y, r, 0, 6.283); cx.fill();
      cx.strokeStyle = c; cx.lineWidth = Math.max(2, r * 0.16); cx.stroke();
      const img = pieceImg(F[i].type, F[i].color === 'w'); if (img.complete) cx.drawImage(img, x - r * 0.95, y - r * 1.05, r * 1.9, r * 1.9);
      cx.strokeStyle = c; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x + p.fx * r * 1.15, y + p.fy * r * 1.15); cx.lineTo(x + p.fx * r * 1.45, y + p.fy * r * 1.45); cx.stroke();
      if (p.pow.shield) { cx.strokeStyle = 'rgba(94,240,168,.85)'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(x, y, r * 1.35, 0, 6.283); cx.stroke(); }
      if (p.frozen > 0) { cx.fillStyle = 'rgba(127,216,255,.45)'; cx.beginPath(); cx.arc(x, y, r * 1.15, 0, 6.283); cx.fill(); }
      else if (p.stun > 0) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.09; cx.fillStyle = '#ffe066'; cx.beginPath(); cx.arc(x + Math.cos(a) * r * 0.8, y - r * 1.25 + Math.sin(a) * r * 0.25, 2.5, 0, 6.283); cx.fill(); }
      if (p.pow.speed > 0) { cx.drawImage(glow('#ffd84a'), x - r * 1.2, y + r * 0.2, r * 2.4, r * 1.4); }
      if (p.pow.magnet > 0) { cx.strokeStyle = 'rgba(255,111,176,.35)'; cx.setLineDash([4, 6]); cx.beginPath(); cx.arc(x, y, 3.2 * sc, 0, 6.283); cx.stroke(); cx.setLineDash([]); }
      if (i === youIdx) { cx.fillStyle = c; cx.font = `700 ${Math.max(11, sc * 0.3)}px system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'bottom'; cx.fillText('YOU', x, y - r * 1.5); }
      cx.globalAlpha = 1;
    });
  }
  function effects(dt) {
    cx.globalCompositeOperation = 'lighter';
    for (let k = fx.length - 1; k >= 0; k--) { const f = fx[k]; f.t += dt; if (f.t > f.life) { fx.splice(k, 1); continue; } f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.92; f.vy *= 0.92;
      const s = sc * 0.18 * (1 - f.t / f.life); cx.drawImage(glow(f.c), X(f.x) - s * 2, Y(f.y) - s * 2, s * 4, s * 4); }
    cx.globalCompositeOperation = 'source-over';
    for (let k = pops.length - 1; k >= 0; k--) { const p = pops[k]; p.t += dt; if (p.t > 0.9) { pops.splice(k, 1); continue; }
      cx.globalAlpha = 1 - p.t / 0.9; cx.fillStyle = p.c; cx.font = `700 ${Math.max(12, sc * 0.34)}px system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(p.txt, X(p.x), Y(p.y) - p.t * sc * 1.2); }
    cx.globalAlpha = 1;
    if (stick) { cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(stick.x0, stick.y0, 55, 0, 6.283); cx.stroke();
      const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy), k = d > 55 ? 55 / d : 1; cx.fillStyle = 'rgba(178,102,255,.55)'; cx.beginPath(); cx.arc(stick.x0 + dx * k, stick.y0 + dy * k, 22, 0, 6.283); cx.fill(); }
  }
  function draw(t, dt) {
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (shake > 0) { shake = Math.max(0, shake - dt); const m = shake * sc * 0.25; cx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); }
    floor(t); traps(t); pickups(t); players(t); effects(dt);
    if (flash > 0) { flash = Math.max(0, flash - dt); cx.fillStyle = `rgba(255,200,150,${flash})`; cx.fillRect(0, 0, vw, vh); }
  }
  let lastHud = '';
  function hud() {
    const left = Math.max(0, S.T - S.t), s = Math.ceil(left), pw = (p) => [p.pow.speed > 0 && 'Speed', p.pow.shield && 'Shield', p.pow.magnet > 0 && 'Magnet', p.pow.heavy > 0 && 'Heavy', p.frozen > 0 && 'Frozen'].filter(Boolean).join(' · ');
    const key = s + '|' + S.P[0].score + '|' + S.P[1].score + '|' + pw(S.P[0]) + '|' + pw(S.P[1]);
    if (key === lastHud) return; lastHud = key;
    $('#pt-time').textContent = s; $('#pt-time').classList.toggle('low', left <= 10);
    $('#pt-s0').textContent = S.P[0].score; $('#pt-s1').textContent = S.P[1].score; $('#pt-p0').textContent = pw(S.P[0]); $('#pt-p1').textContent = pw(S.P[1]);
  }

  // ----- flow -----
  return new Promise((resolve) => {
    let phase = 'intro', count = 0, acc = 0, last = performance.now(), raf = 0, endT = 0;
    const banner = (txt, big) => { const b = $('#pt-banner'); b.textContent = txt; b.classList.toggle('show', !!txt); b.classList.toggle('big', !!big); };
    const start = () => { if (phase !== 'intro') return; $('#pt-intro').hidden = true; phase = 'count'; count = 3.2; sound.play('fight'); };
    $('#pt-go').onclick = start;
    if (youIdx < 0) setTimeout(start, 2500);
    $('#pt-auto').onclick = () => { if (youIdx >= 0) { youIdx = -1; $('.bt-pad').hidden = true; $('#pt-auto').textContent = 'Watching'; } start(); };
    $('#pt-skip').onclick = () => { while (!S.done) { step(S, [aiInput(S, 0, brains[0]), aiInput(S, 1, brains[1])]); S.ev.length = 0; } $('#pt-intro').hidden = true; phase = 'play'; };
    function frame(now) {
      const dt = Math.min(0.25, (now - last) / 1000); last = now; const t = now / 1000;
      if (phase === 'count') { count -= dt; banner(count > 0.4 ? String(Math.ceil(count - 0.4)) : 'GO!', true); if (count <= 0) { phase = 'play'; banner(''); } }
      else if (phase === 'play' && !S.done) {
        acc += dt;
        while (acc >= DT && !S.done) { acc -= DT; step(S, [youIdx === 0 ? yourInput() : aiInput(S, 0, brains[0]), youIdx === 1 ? yourInput() : aiInput(S, 1, brains[1])]); onEvents(); }
      }
      if (S.done && phase !== 'end') {
        phase = 'end'; endT = 2.2; const r = S.result, w = r.winner === 'att' ? 0 : 1;
        sound.play(w === youIdx || youIdx < 0 ? 'end' : 'ko');
        banner(`${nm(F[w])} wins ${r.scores[w]} to ${r.scores[1 - w]}${r.tie ? ' (tie goes to the attacker)' : ''}`);
      }
      draw(t, dt); hud();
      if (phase === 'end') { endT -= dt; if (endT <= 0) return finish(); }
      raf = requestAnimationFrame(frame);
    }
    function finish() {
      cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', kd); removeEventListener('keyup', ku); el.remove();
      const r = S.result, w = r.winner === 'att' ? att : def;
      resolve({ winner: r.winner, left: Math.max(0.01, Math.min(1, w.frac ?? 1)), scores: r.scores, game: gid, tie: r.tie });
    }
    raf = requestAnimationFrame(frame);
  });
}
