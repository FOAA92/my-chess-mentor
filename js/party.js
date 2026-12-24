// Party minigames on screen: draws a game from party_games.js on a 2D canvas over the whole screen and reads input
// (stick by touch or keys, one Dash button). Used by Battle chess (a capture settled by a minigame) and by the Party
// tab in Arena. The rules live in party_games.js.
import { GAMES, POWERS, DT, TIME, W, H, newGame, step, newBrain, aiInput, hasPowers } from './party_games.js';
import { CLASSES } from './battle_rules.js';
import { createStage } from './party3d.js';
import { sound } from './sound.js';

const COL = ['#b266ff', '#34d6ff'];            // attacker, defender
const BUTTON = { tug: 'Pull', dig: 'Dig' };
export const gameList = () => Object.entries(GAMES).map(([id, g]) => ({ id, ...g }));

// opts: { game: id or null (random), you: 'att' | 'def' | null (watch), skill (computer 0 to 1),
//   att: { type, color, frac }, def: { type, color, frac }, square (for the floor colour), lowGfx }
// Resolves to { winner: 'att' | 'def', left (winner health fraction, unchanged by a minigame), scores, game }.
// The controls, shown on every intro card: keyboard and touch side by side.
const btn = (gid) => BUTTON[gid] || GAMES[gid].button || 'Dash';
function controlsHtml(gid) {
  const act = btn(gid), k = (t) => `<kbd>${t}</kbd>`, G = GAMES[gid], wasd = `${k('W')}${k('A')}${k('S')}${k('D')} or arrow keys`;
  const stick = { aim: 'Aim / pick a direction', updown: `Up and down (${k('W')} ${k('S')} or ${k('↑')} ${k('↓')})`, dirs: 'Step on an arrow: press its direction' }[G.keys] || 'Move';
  const rows = gid === 'tug'
    ? [[`${k('Space')} or ${k('J')}`, `${act}: press when the ring closes on the rope`], ['Touch', `the ${act} button, bottom right`]]
    : G.noStick ? [[`${k('Space')} or ${k('J')}`, act], ['Touch', `the ${act} button, bottom right`]]
    : [[wasd, stick], [`${k('Space')} or ${k('J')}`, act], ['Touch', `drag anywhere to ${G.keys === 'aim' ? 'aim' : G.keys === 'updown' ? 'move up and down' : G.keys === 'dirs' ? 'point' : 'move'}, the ${act} button bottom right`]];
  return `<table class="pt-keys">${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
}
export async function runParty(opts) {
  const ids = Object.keys(GAMES), gid = opts.game && GAMES[opts.game] ? opts.game : ids[Math.floor(Math.random() * ids.length)];
  const G = GAMES[gid], att = opts.att, def = opts.def, F = [att, def];
  let youIdx = opts.you === 'att' ? 0 : opts.you === 'def' ? 1 : -1;
  const nm = (f) => f.label || `${f.color === 'w' ? 'White' : 'Black'} ${CLASSES[f.type].name}`;
  const seed = (Math.random() * 1e9) | 0, gameOpts = { game: gid, seed, frac: [att.frac ?? 1, def.frac ?? 1] };
  const S = newGame(gameOpts);
  const PRACTICE = 15;   // seconds; a practice round never counts (Remy 2026-12-17, Mario Party style)
  const brains = [newBrain(youIdx === 0 ? 0.6 : opts.skill ?? 0.5), newBrain(youIdx === 1 ? 0.6 : opts.skill ?? 0.5)];

  const el = document.createElement('div'); el.className = 'battle party'; el.id = 'party';
  el.innerHTML = `<div class="pt-touch"></div><div class="bt-hud"><div class="bt-side l"><span class="bt-name">${nm(att)}${youIdx === 0 ? ' (you)' : ''}</span><span class="pt-score" id="pt-s0" style="color:${COL[0]}">0</span><span class="pt-pow" id="pt-p0"></span></div>
      <div class="bt-time" id="pt-time">${TIME}</div>
      <div class="bt-side r"><span class="bt-name">${nm(def)}${youIdx === 1 ? ' (you)' : ''}</span><span class="pt-score" id="pt-s1" style="color:${COL[1]}">0</span><span class="pt-pow" id="pt-p1"></span></div></div>
    <div class="pt-msg" id="pt-msg"></div><div class="bt-top"><button class="p-btn ghost" id="pt-auto">${youIdx >= 0 ? 'Computer plays for me' : 'Watching'}</button><button class="p-btn ghost" id="pt-skip">Skip to the result</button></div>
    <div class="bt-banner" id="pt-banner"></div>
    ${youIdx >= 0 && matchMedia('(pointer: fine)').matches ? `<div class="pt-hint">${gid === 'tug' ? `<kbd>Space</kbd> ${BUTTON[gid] || 'Pull'} on the beat` : G.noStick ? `<kbd>Space</kbd> ${btn(gid)}` : `<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ${G.keys === 'aim' ? 'aim' : G.keys === 'updown' ? 'up / down' : G.keys === 'dirs' ? 'step' : 'move'} · <kbd>Space</kbd> ${btn(gid)}`}</div>` : ''}
    <div class="pt-intro" id="pt-intro"><span class="p-micro">Minigame</span><h2>${G.name}</h2><p class="pt-goal">${G.goal}</p><p>${G.how}</p>
      <p class="small">${hasPowers(gid) ? 'Power-ups: whoever is behind gets them nearer and stronger. ' : ''}A tie goes to the attacker (${nm(att)}).${(att.frac ?? 1) < 1 || (def.frac ?? 1) < 1 ? ' Wounded pieces move a little slower.' : ''}</p>
      ${youIdx >= 0 ? controlsHtml(gid) : ''}
      <p class="pt-ready" id="pt-ready" hidden></p>
      <div class="acts" style="justify-content:center">${youIdx >= 0 ? `<button class="p-btn accent-outline" id="pt-practice" disabled>Practice first (${PRACTICE} s, does not count)</button>` : ''}<button class="p-btn primary" id="pt-go" disabled>${youIdx >= 0 ? 'Start for real' : 'Watch'}</button></div></div>
    <div class="bt-pad" ${youIdx < 0 ? 'hidden' : ''}><div></div><div class="bt-acts"><button data-b="dash" class="big">${btn(gid)}</button></div></div><svg class="pt-stick" hidden><circle cx="60" cy="60" r="55"/><circle class="k" cx="60" cy="60" r="22"/></svg>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s), cv = $('.pt-touch');
  $('#pt-banner').textContent = 'Loading'; $('#pt-banner').classList.add('show');
  let stage;
  try { stage = await createStage(el, S, { F, youIdx, lowGfx: opts.lowGfx }); }
  catch (e) { el.remove(); throw e; }
  $('#pt-banner').classList.remove('show');
  const resize = () => stage.resize(innerWidth, innerHeight);
  resize(); addEventListener('resize', resize);

  // ----- input -----
  const keys = new Set(); let stick = null, dashPress = false;
  const kd = (e) => { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!keys.has(e.code) && (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'ShiftLeft')) dashPress = true; keys.add(e.code); };
  const ku = (e) => keys.delete(e.code);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  cv.addEventListener('pointerdown', (e) => { if (youIdx < 0 || stick || S.game === 'tug' || GAMES[S.game].noStick) return; stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); drawStick(); });
  const stickEl = el.querySelector('.pt-stick');
  const drawStick = () => { if (!stick) { stickEl.setAttribute('hidden', ''); return; } stickEl.removeAttribute('hidden'); stickEl.style.left = (stick.x0 - 60) + 'px'; stickEl.style.top = (stick.y0 - 60) + 'px';
    const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy), k = d > 55 ? 55 / d : 1; const kn = stickEl.querySelector('.k'); kn.setAttribute('cx', 60 + dx * k); kn.setAttribute('cy', 60 + dy * k); };
  cv.addEventListener('pointermove', (e) => { if (stick && e.pointerId === stick.id) { stick.x = e.clientX; stick.y = e.clientY; drawStick(); } });
  const up = (e) => { if (stick && e.pointerId === stick.id) { stick = null; drawStick(); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  $('[data-b="dash"]').addEventListener('pointerdown', (e) => { e.preventDefault(); dashPress = true; });
  function yourInput() {
    let mx = 0, my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (stick) { const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy); if (d > 6) { const k = Math.min(1, d / 55); mx = dx / d * k; my = dy / d * k; } }
    const r = { mx, my, dash: dashPress }; dashPress = false; return r;
  }

  // ----- sound for game events (the 3D stage draws them) -----
  function onEvents() {
    for (const e of S.ev) {
      const mine = e.i === youIdx;
      if (stage) stage.event(e);
      if (e.k === 'gem' || e.k === 'tick' || e.k === 'pad') sound.play('coin');
      else if (e.k === 'power' || e.k === 'lap') sound.play('power');
      else if (e.k === 'block') sound.play('block');
      else if (e.k === 'dash' || e.k === 'pass') sound.play('swing');
      else if (e.k === 'dig') sound.play('swing');
      else if (e.k === 'pull') { sound.play(e.label === 'Perfect' ? 'power' : 'swing'); if (mine) flashText(e.label); }
      else if (e.k === 'bump' || e.k === 'hit' || e.k === 'spike' || e.k === 'slip') { sound.play('hit'); if (mine && navigator.vibrate) navigator.vibrate(50); if (mine && e.k === 'hit' && S.game === 'tug') flashText('Miss'); }
      else if (e.k === 'boom') sound.play('ko');
      else if (e.k === 'fall') { sound.play('ko'); if (mine && navigator.vibrate) navigator.vibrate(90); }
      else if (e.k === 'go') { sound.play('fight'); flashText('Go!'); }
      else if (e.k === 'zone') sound.play('power');
      else if (e.k === 'pad') sound.play('swing');
    }
    S.ev.length = 0;
  }
  let flashT = 0; const flashText = (txt) => { const b = $('#pt-banner'); b.textContent = txt; b.classList.add('show', 'big'); flashT = 0.6; };
  let lastHud = '';
  function hud() {
    const left = Math.max(0, S.T - S.t), s = Math.ceil(left), pw = (p) => [p.pow.speed > 0 && 'Speed', p.pow.shield && 'Shield', p.pow.magnet > 0 && 'Magnet', p.pow.heavy > 0 && 'Heavy', p.frozen > 0 && 'Frozen'].filter(Boolean).join(' · ');
    const key = s + '|' + S.P[0].score + '|' + S.P[1].score + '|' + pw(S.P[0]) + '|' + pw(S.P[1]);
    if (S.game === 'memory') { const w = S.mem.show > 0; const b = $('#pt-banner'); if (w && b.textContent !== 'Watch the pads') { b.textContent = 'Watch the pads'; b.classList.add('show'); b.classList.remove('big'); } else if (!w && b.textContent === 'Watch the pads') b.classList.remove('show'); }
    const mEl = $('#pt-msg'), msg = S.msg || ''; if (mEl.textContent !== msg) mEl.textContent = msg;
    if (key === lastHud) return; lastHud = key;
    $('#pt-time').textContent = s; $('#pt-time').classList.toggle('low', left <= 10);
    const fmt = (i) => (S.game === 'race' ? `${S.P[i].score} / ${S.track.laps}` : S.P[i].score); $('#pt-s0').textContent = fmt(0); $('#pt-s1').textContent = fmt(1); $('#pt-p0').textContent = pw(S.P[0]); $('#pt-p1').textContent = pw(S.P[1]);
  }

  // ----- flow -----
  return new Promise((resolve) => {
    let phase = 'intro', count = 0, acc = 0, last = performance.now(), raf = 0, endT = 0;
    const banner = (txt, big) => { const b = $('#pt-banner'); b.textContent = txt; b.classList.toggle('show', !!txt); b.classList.toggle('big', !!big); };
    let practice = false;
    const start = (prac) => { if (phase !== 'intro') return; practice = !!prac; S.T = practice ? PRACTICE : TIME; $('#pt-intro').hidden = true; phase = 'count'; count = 3.2; sound.play('fight'); $('#pt-time').classList.toggle('prac', practice); };
    $('#pt-go').onclick = () => start(false); el.querySelectorAll('#pt-go, #pt-practice').forEach((b) => { b.disabled = false; });   // the stage is ready now
    if ($('#pt-practice')) $('#pt-practice').onclick = () => start(true);
    // After practice: a fresh game with the same layout, then back to the intro card to start for real.
    const endPractice = () => {
      Object.keys(S).forEach((k) => { delete S[k]; }); Object.assign(S, newGame(gameOpts)); lastHud = '';
      phase = 'intro'; banner(''); $('#pt-ready').hidden = false; $('#pt-ready').textContent = 'Practice over. Practise again, or start for real when you are ready.'; $('#pt-intro').hidden = false;
    };
    if (youIdx < 0) setTimeout(() => start(false), 2500);
    $('#pt-auto').onclick = () => { if (youIdx >= 0) { youIdx = -1; $('.bt-pad').hidden = true; $('#pt-auto').textContent = 'Watching'; } start(false); };
    $('#pt-skip').onclick = () => { while (!S.done) { step(S, [aiInput(S, 0, brains[0]), aiInput(S, 1, brains[1])]); S.ev.length = 0; } $('#pt-intro').hidden = true; phase = 'play'; };
    function frame(now) {
      const dt = Math.min(0.25, (now - last) / 1000); last = now; const t = now / 1000;
      if (phase === 'count') { count -= dt; banner(count > 0.4 ? String(Math.ceil(count - 0.4)) : 'GO!', true); if (count <= 0) { phase = 'play'; banner(''); } }
      else if (phase === 'play' && !S.done) {
        acc += dt;
        while (acc >= DT && !S.done) { acc -= DT; step(S, [youIdx === 0 ? yourInput() : aiInput(S, 0, brains[0]), youIdx === 1 ? yourInput() : aiInput(S, 1, brains[1])]); onEvents(); }
      }
      if (S.done && practice && phase === 'play') { practice = false; banner('Practice over', true); phase = 'pause'; setTimeout(endPractice, 1200); }
      if (S.done && phase !== 'end' && phase !== 'pause' && phase !== 'intro') {
        phase = 'end'; endT = 2.2; const r = S.result, w = r.winner === 'att' ? 0 : 1;
        if (stage.win) stage.win(w);
        sound.play(w === youIdx || youIdx < 0 ? 'win' : 'ko');
        banner(`${nm(F[w])} wins ${r.scores[w]} to ${r.scores[1 - w]}${r.tie ? ' (tie goes to the attacker)' : ''}`);
      }
      stage.draw(t, phase === 'play' || phase === 'end' ? dt : dt * 0.5); hud();
      if (flashT > 0) { flashT -= dt; if (flashT <= 0 && phase === 'play') banner(''); }
      if (phase === 'end') { endT -= dt; if (endT <= 0) return finish(); }
      raf = requestAnimationFrame(frame);
    }
    function finish() {
      cancelAnimationFrame(raf); removeEventListener('resize', resize); stage.dispose(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); el.remove();
      const r = S.result, w = r.winner === 'att' ? att : def;
      resolve({ winner: r.winner, left: Math.max(0.01, Math.min(1, w.frac ?? 1)), scores: r.scores, game: gid, tie: r.tie });
    }
    raf = requestAnimationFrame(frame);
  });
}
