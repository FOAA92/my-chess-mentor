// Battle mode arena: a side-view 3D duel drawn with three.js over the whole screen.
// Two graphics levels: 'phone' (no shadows, no post effects, lighter resolution) and 'full' (shadows, scene backdrop,
// bloom). The rules live in battle_rules.js and the fight itself in battle_sim.js; this file only draws and reads input.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CLASSES, isLight } from './battle_rules.js';
import { createDuel, step, aiInput, DT, ARENA, TIME } from './battle_sim.js';
import { sound } from './sound.js';
import { buildArena } from './arena3d.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { applyLook, loadKit } from './fighter_kit.js';
import { dress } from './fighter_look.js';
import { createMotion } from './fighter_motion.js';
import { createCloth } from './fighter_cloth.js';
import { createFx, weaponTip } from './fight_fx.js';
import { makeRetargeter, restHeight, restBox } from './fighter_retarget.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = {};
const load = (f) => (cache[f] ||= loader.loadAsync('assets/battle/' + f + '.glb'));
const ATTACK = { p: 'Dualwield_Melee_Attack_Stab', n: '1H_Melee_Attack_Slice_Diagonal', b: '1H_Melee_Attack_Stab', r: '2H_Melee_Attack_Chop', q: '1H_Melee_Attack_Stab', k: '2H_Melee_Attack_Chop' };
const ATTACK2 = { p: '1H_Melee_Attack_Stab', n: '1H_Melee_Attack_Chop', b: '1H_Melee_Attack_Chop', r: '2H_Melee_Attack_Chop', q: '1H_Melee_Attack_Slice_Diagonal', k: '1H_Melee_Attack_Slice_Diagonal' };
const SPECIAL = { lunge: '1H_Melee_Attack_Jump_Chop', bash: '1H_Melee_Attack_Chop', bolt: 'Spellcast_Shoot', spin: '2H_Melee_Attack_Spin', shot: '1H_Ranged_Shoot', rally: 'Spellcast_Summon' };
const SPECIAL_T = { lunge: 0.5, bash: 0.45, bolt: 0.5, spin: 0.7, shot: 0.42, rally: 0.8 };
const FILE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const SPECIAL_NAME = { lunge: 'Lunge', bash: 'Shield bash', bolt: 'Magic bolt', spin: 'Spin', shot: 'Crossbow', rally: 'Rally' };
// One invalid pixel would spread through the glow pass and black out the whole picture: catch it first.
const SCRUB = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 u; void main(){ vec3 c = texture2D(tDiffuse, u).rgb; if (!(c.r + c.g + c.b < 900.0) || !(c.r + c.g + c.b >= 0.0)) c = vec3(0.0); gl_FragColor = vec4(min(c, vec3(40.0)), 1.0); }' };
// Last touch on the picture (full level): a little more contrast, darker corners, fine film grain, and a short colour
// split plus zoom blur when a heavy blow lands (uniform hit, 0 to 1).
const GRADE = {
  uniforms: { tDiffuse: { value: null }, hit: { value: 0 }, t: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float hit, t; varying vec2 u; void main(){ vec2 d = u - 0.5; float r = dot(d, d);
    vec3 c = texture2D(tDiffuse, u).rgb; if (hit > 0.01) { vec2 o = d * hit * 0.035; vec3 z = vec3(0.0); for (int i = 0; i < 5; i++) { vec2 q = u - o * float(i) * 0.35; z += vec3(texture2D(tDiffuse, q + o * 0.35).r, texture2D(tDiffuse, q).g, texture2D(tDiffuse, q - o * 0.35).b); } c = mix(c, z / 5.0, min(1.0, r * 7.0)); }
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.35); float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 1.12); c *= 1.0 - 0.42 * smoothstep(0.16, 0.62, r * 1.25);
    c += (fract(sin(dot(gl_FragCoord.xy + t * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.022; gl_FragColor = vec4(c, 1.0); }`,
};
const ONCE = new Set(['attack', 'special', 'hit', 'stun', 'blockhit', 'dodge', 'dead', 'win']);
function blobTexture() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.45, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
export const preloadBattle = () => load('anims');

// opts: { duel (from setupDuel), you: 'att' | 'def' | null, skill (computer 0 to 1), gfx: 'phone' | 'full', names: { att, def } }
// Resolves to { winner: 'att' | 'def', left: winner health as a fraction of full health }.
export async function runDuel(opts) {
  const { duel, you, skill = 0.5, gfx = 'phone' } = opts;
  const full = gfx === 'full';
  const el = document.createElement('div'); el.id = 'battle'; el.className = 'battle' + (full ? ' full' : '');
  const youIdx = you === 'att' ? 0 : you === 'def' ? 1 : -1;
  const nm = (f) => f.label || `${f.color === 'w' ? 'White' : 'Black'} ${f.shiftFrom ? 'Knight as ' : ''}${CLASSES[f.type].name}`;
  el.innerHTML = `<div class="bt-hud"><div class="bt-side l"><span class="bt-name">${nm(duel.att)}${youIdx === 0 ? ' (you)' : ''}</span><div class="bt-bar"><i id="bt-hp0"></i></div><span class="bt-num" id="bt-n0"></span></div>
    <div class="bt-time" id="bt-time">${TIME}</div>
    <div class="bt-side r"><span class="bt-name">${nm(duel.def)}${youIdx === 1 ? ' (you)' : ''}</span><div class="bt-bar"><i id="bt-hp1"></i></div><span class="bt-num" id="bt-n1"></span></div></div>
    <div class="bt-top"><button class="p-btn ghost" id="bt-auto">${youIdx >= 0 ? 'Computer fights for me' : 'Watching'}</button><button class="p-btn ghost" id="bt-skip">Skip to the result</button></div>
    <div class="bt-banner" id="bt-banner"></div>
    <div class="bt-pad" ${youIdx < 0 ? 'hidden' : ''}><div class="bt-move"><button data-b="left" aria-label="Move left">&#9664;</button><button data-b="right" aria-label="Move right">&#9654;</button></div>
      <div class="bt-acts"><button data-b="block">Block</button><button data-b="dodge">Dodge</button><button data-b="special" id="bt-sp">${SPECIAL_NAME[CLASSES[youIdx === 1 ? duel.def.type : duel.att.type].special.kind]}</button><button data-b="attack" class="big">Attack</button></div></div>
    <p class="bt-turn">Turn your phone sideways for a bigger fight.</p><p class="bt-keys">Keys: A and D or arrows move, J or Space attack, K block (hold), L dodge, I special.</p>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);

  // ----- three.js scene -----
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: full, powerPreference: full ? 'high-performance' : 'default' }); }
  catch (e) { el.remove(); throw e; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, full ? 2 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  if (full) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
  el.prepend(renderer.domElement); renderer.domElement.className = 'bt-canvas';
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.5, 140);
  $('#bt-banner').textContent = 'Entering the arena'; $('#bt-banner').classList.add('show');
  // The place: a castle courtyard at dusk for light squares, at night for dark squares (js/arena3d.js).
  const arena = await buildArena(renderer, { mood: isLight(duel.square) ? 'dusk' : 'night', full }); arena.light(scene);
  let composer = null;
  if (full) {
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }] = await Promise.all(['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass'].map((n) => import(`three/addons/postprocessing/${n}.js`)));
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 4 }));
      composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(SCRUB)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.36, 0.55, 1.0)); composer.addPass(new OutputPass()); composer.addPass(new ShaderPass(GRADE)); composer.grade = composer.passes[composer.passes.length - 1];
    } catch (e) { composer = null; }
  }

  // ----- fighters -----
  $('#bt-banner').textContent = 'Loading the fighters';
  // Champions (HD pack 'cw' or 'cb') load from js/champions.js and borrow the shared animations through a retarget;
  // if they cannot load (offline, no file), the fight uses the matching standard fighter instead.
  const base = (f) => ({ cw: 'w', cb: 'b' }[f.pack] || f.pack || f.color);
  const champ = async (f) => {
    if (f.pack !== 'cw' && f.pack !== 'cb') return null;
    try { const C = await import('./champions.js'); return await C.fighter(loader, f.pack, f.type, skClone); } catch (e) { return null; }
  };
  const [animG, g0, g1, c0, c1] = await Promise.all([load('anims'), load(base(duel.att) + '_' + FILE[duel.att.type]), load(base(duel.def) + '_' + FILE[duel.def.type]), champ(duel.att), champ(duel.def)]);
  const kit = (duel.att.look || duel.def.look) ? await loadKit(loader) : null;
  const clips = Object.fromEntries(animG.animations.map((c) => [c.name, c]));
  const srcRig = (c0 || c1) ? skClone((await load('w_rook')).scene) : null;
  const blobG = new THREE.PlaneGeometry(2.1, 1.15).rotateX(-Math.PI / 2), blobM = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, color: 0x000000, opacity: full ? 0.5 : 0.75, fog: false });
  const F = [g0, g1].map((g, i) => {
    const f = i === 0 ? duel.att : duel.def, cs = i === 0 ? c0 : c1;
    const root = cs || (f.look ? applyLook(skClone(g.scene), f.look, kit) : g.scene); const obj = new THREE.Group(); obj.add(root);
    const big = f.type === 'r' && base(f) === 'b' ? 1.18 : f.type === 'k' ? 1.1 : f.type === 'p' ? 0.94 : 1;
    if (cs) { const want = restHeight(g.scene) * (f.type === 'r' ? 1.1 : 1.04), bx = restBox(cs), s = want / (bx.max.y - bx.min.y); root.scale.setScalar(s); root.position.y = -bx.min.y * s; }
    obj.scale.setScalar(big);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = full; o.frustumCulled = false; if (f.type === 'k' && !cs && o.material) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(f.color === 'w' ? 0x3a2a00 : 0x200a3a); } } });
    scene.add(obj);
    // Champions get full materials (js/fighter_look.js); standard fighters keep their flat paint and a warm flash.
    const look = cs ? dress(cs, { army: base(f), type: f.type, full }) : null, mats = [];
    if (!look) root.traverse((o) => { if (o.isMesh && o.material) { o.material = o.material.clone(); const k = f.type === 'k' && o.material.emissive && o.material.emissive.getHex(); o.material.userData.rest = k ? 1 : 0; if (!k) o.material.emissive = new THREE.Color(0xff7a3a); o.material.emissiveIntensity = o.material.userData.rest; mats.push(o.material); } });
    const mixer = new THREE.AnimationMixer(root), acts = {};
    const rt = cs ? makeRetargeter(srcRig, cs, animG.animations) : null;
    const get = (n) => { if (!acts[n]) { const c = rt ? rt.clip(n) : clips[n]; if (c) acts[n] = mixer.clipAction(c); } return acts[n]; };
    const blob = new THREE.Mesh(blobG, blobM); blob.position.y = 0.012; blob.renderOrder = 1; scene.add(blob);   // soft contact shadow: keeps the feet on the ground, phones included
    return { obj, root, mixer, get, cur: null, curKey: '', type: f.type, champ: !!cs, blob, look, mats };
  });
    // ----- effects: js/fight_fx.js; each army has its own colour of magic -----
  const fx = createFx(scene, { full, dust: arena.mood.stoneA.reduce((n, c) => (n << 8) | Math.min(255, c * 1.25 | 0), 0) });
  const MAGIC = { w: 0xb46cff, b: 0x4dff7a }, magic = (i) => MAGIC[base(i ? duel.def : duel.att)] || MAGIC.w, CHIPS = { w: 0xf4e6c8, b: 0xd9ccb0 };
  const tips = F.map((V) => weaponTip(V.root) || weaponTip(V.root, 'Left'));
  F.forEach((V, i) => { V.motion = V.champ ? createMotion(V.obj, V.root, V.type, tips[i]) : null; });   // Champions: own moves per piece (js/fighter_motion.js)
  F.forEach((V) => { V.cloth = V.motion ? createCloth(V.obj, V.root, V.type) : null; });   // capes and skirts that swing (js/fighter_cloth.js)
  const va = new THREE.Vector3(), vb = new THREE.Vector3();
  function trails() {   // the ribbon shows only while the weapon is really swinging
    F.forEach((V, i) => { const T = tips[i], st = S.f[i]; if (!T) return; let on = 0; const C = st.C;
      if (st.act === 'attack') on = st.t > C.wind * 0.45 && st.t < C.wind + C.act + 0.1 ? 1 : 0; else if (st.act === 'special') on = /lunge|bash|spin/.test(C.special.kind) && st.t > 0.08 ? 1 : 0;
      T.hand.updateWorldMatrix(true, false); T.hand.getWorldPosition(va); vb.copy(T.local).applyMatrix4(T.hand.matrixWorld); fx.trail(i, va.lerp(vb, 0.35), vb, on * (st.act === 'special' ? 1 : 0.75), st.act === 'special' ? magic(i) : 0xfff1d6); });
  }

  // ----- state and input -----
  const S = createDuel(duel.att, duel.def, (Math.random() * 1e9) | 0);
  const brains = [{ skill }, { skill }]; if (youIdx >= 0) brains[youIdx].skill = 0.6;   // when the computer fights for you, it fights at a steady middle level
  let auto = youIdx < 0, skip = false;
  const keys = new Set(), edge = new Set();
  const onKey = (e, down) => {
    const k = e.key.toLowerCase(); const map = { a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', j: 'attack', ' ': 'attack', k: 'block', l: 'dodge', shift: 'dodge', i: 'special' };
    const b = map[k]; if (!b) return; e.preventDefault();
    if (down) { if (!keys.has(b)) edge.add(b); keys.add(b); } else keys.delete(b);
  };
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  el.querySelectorAll('[data-b]').forEach((b) => {
    const n = b.dataset.b;
    const down = (e) => { e.preventDefault(); if (!keys.has(n)) edge.add(n); keys.add(n); b.classList.add('on'); };
    const up = (e) => { e.preventDefault(); keys.delete(n); b.classList.remove('on'); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
  });
  $('#bt-auto').onclick = () => { auto = true; $('#bt-auto').textContent = 'Computer is fighting'; $('#bt-auto').disabled = true; el.querySelector('.bt-pad').hidden = true; };
  $('#bt-skip').onclick = () => { skip = true; };
  const humanInput = () => {
    const I = { move: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), block: keys.has('block'), attack: edge.has('attack'), dodge: edge.has('dodge'), special: edge.has('special') };
    edge.clear(); return I;
  };

  // The rules let fighters stand 1.15 apart. The Champions have a wide stance, so they are drawn a little further apart
  // (drawing only: reach, hits and balance stay exactly as battle_sim.js says).
  let fallen = -1, thrown = 0, cheer = false;   // knockout: who fell, how far he was thrown, and when the winner starts to celebrate
  const roomy = F[0].motion || F[1].motion ? 0.34 : 0, seenX = (i) => S.f[i].x + (i === fallen ? thrown : 0) + roomy * (Math.sign(S.f[i].x - S.f[1 - i].x) || (i ? 1 : -1));
  // ----- animation choice -----
  function animate(i, dt) {
    const V = F[i], st = S.f[i], C = st.C;
    let key = st.act, clip, dur = 0;
    if (cheer && st.act !== 'dead') key = 'win';
    if (key === 'idle') clip = (V.type === 'r' || V.type === 'k') ? '2H_Melee_Idle' : 'Idle';
    else if (key === 'walk') clip = 'Walking_A'; else if (key === 'back') clip = 'Walking_Backwards';
    else if (key === 'block') clip = 'Blocking'; else if (key === 'blockhit') { clip = 'Block_Hit'; dur = 0.3; }
    else if (key === 'attack') { clip = st.combo === 2 ? ATTACK2[V.type] : ATTACK[V.type]; dur = C.wind + C.act + C.rec; key += st.combo; }
    else if (key === 'special') { clip = SPECIAL[C.special.kind]; dur = SPECIAL_T[C.special.kind]; }
    else if (key === 'hit') { clip = 'Hit_A'; dur = Math.max(0.25, st.stunT); } else if (key === 'stun') { clip = 'Hit_B'; dur = st.stunT; }
    else if (key === 'dodge') { clip = 'Dodge_Backward'; dur = 0.42; } else if (key === 'dead') clip = 'Death_A'; else if (key === 'win') clip = 'Cheer';
    const restart = key !== V.curKey || (ONCE.has(st.act) && st.t < dt * 1.5 && V.cur && V.cur.time > 0.05);
    if (restart) {
      const a = V.get(clip) || V.get('Idle'); if (!a) return;
      a.reset(); a.enabled = true;
      if (ONCE.has(st.act) || key === 'win') { a.setLoop(key === 'win' ? THREE.LoopRepeat : THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = dur ? a.getClip().duration / dur : 1; }
      else { a.setLoop(THREE.LoopRepeat, Infinity); a.timeScale = key === 'walk' || key === 'back' ? 1.15 : 1; }
      if (V.cur && V.cur !== a) a.crossFadeFrom(V.cur, key === 'dead' ? 0.12 : 0.08, false);
      a.play(); V.cur = a; V.curKey = key;
    }
    const sx = seenX(i); V.obj.position.x = sx; V.blob.position.x = sx; V.obj.rotation.y = st.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (V.look) V.look.flash(Math.max(0, st.flash / 0.18)); else V.mats.forEach((m) => { m.emissiveIntensity = st.flash > 0 ? 0.55 * st.flash / 0.18 : m.userData.rest; });
    if (!V.motion) V.mixer.update(dt);
    if (V.motion) { V.motion.update(dt, Object.assign(V.seen ||= {}, st, { x: sx }, hail === i ? { act: 'hail' } : S.over && S.winner !== (i ? 'def' : 'att') && st.act !== 'dead' ? { act: 'stun' } : null), cheer && S.winner === (i ? 'def' : 'att')); V.motion.steps().forEach(([x, z]) => { if (Math.abs(st.vx) > 1) fx.puff(x, z, -Math.sign(st.vx) * 0.3, 0.45, 0.22); }); }
    if (V.cloth) V.cloth.update(dt, st.act === 'dead');
  }
  function hud() {
    S.f.forEach((st, i) => { const p = Math.max(0, st.hp / st.max); $('#bt-hp' + i).style.width = (p * 100).toFixed(2) + '%'; $('#bt-n' + i).textContent = `${st.hp.toFixed(2)} / ${st.max.toFixed(2)}`; });
    $('#bt-time').textContent = Math.max(0, TIME - S.t).toFixed(0);
    if (youIdx >= 0) { const st = S.f[youIdx], sp = $('#bt-sp'); sp.disabled = st.cool > 0; sp.style.setProperty('--cd', st.cool > 0 ? (st.cool / st.C.special.cool).toFixed(3) : 0); }
  }
  // Smooth first: when frames come too slowly for most of a second, draw fewer pixels (up to three steps down, never up).
  const RATIO = full ? [2, 1.5, 1.15, 0.9] : [1.5, 1.2, 0.95, 0.75]; let level = 0, slow = 0, seen = 0;
  while (level < 3 && RATIO[level] > (devicePixelRatio || 1) && RATIO[level + 1] >= (devicePixelRatio || 1)) level++;
  function pace(ms) {
    if (++seen < 30 || ms > 400) return; slow = Math.max(0, slow + (ms > 24 ? 1 : -1)); if (slow < 40 || level >= 3) return;
    level++; slow = 0; seen = 0; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, RATIO[level])); if (composer) composer.setPixelRatio(renderer.getPixelRatio()); if (level >= 2) arena.lighter(); fit();
  }
  function fit() {
    const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (composer) composer.setSize(w, h);
  }
  const ro = new ResizeObserver(fit); ro.observe(el); fit();
  const view = { x: 0, d: 7 }; let now2 = 0;
  // Film shots around the fight: { at: camera, to: what it looks at, tilt }. blend slides between a shot and the fight camera.
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches, film = { on: 0, at: new THREE.Vector3(), to: new THREE.Vector3(), tilt: 0 }, look = new THREE.Vector3(); let shot = null, hail = -1;
  const setShot = (at, to, tilt = 0, cut = false) => { shot = { at, to, tilt }; if (cut || film.on < 0.01) { film.at.set(...at); film.to.set(...to); film.tilt = tilt; film.on = 1; } };
  const hero = (i, t, low = 0.95, near = 1) => { const x = seenX(i), d = S.f[i].dir, p = cam.aspect < 1 ? 1.25 : 1, h = F[i].type === 'p' ? 1.18 : F[i].type === 'r' ? 1.46 : 1.34; return [[x + d * (1.75 - t * 0.35) * near, low, (3.15 + t * 0.12) * near * p], [x + d * 0.12, h, 0]]; };
  function placeCam(dt) {
    const a = seenX(0), b = seenX(1), mid = (a + b) / 2, portrait = cam.aspect < 1, fov = portrait ? 50 : 32;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    // Pull back fast so nobody leaves the picture, come closer slowly.
    view.x += (mid - view.x) * (1 - Math.exp(-dt * 7));
    const half = Math.max(Math.abs(a - view.x), Math.abs(b - view.x)) + (portrait ? 0.95 : 1.3), need = half / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * cam.aspect) + 0.2;
    const dist = Math.min(portrait ? 22 : 15, Math.max(portrait ? 6.2 : 6.1, need)); view.d += (dist - view.d) * (1 - Math.exp(-dt * (dist > view.d ? 14 : 2.4)));
    cam.position.set(view.x + Math.sin(now2 * 0.4) * 0.06, (portrait ? 1.5 : 1.02) + view.d * 0.055 + Math.sin(now2 * 0.53) * 0.03, view.d); look.set(view.x, portrait ? 1.2 : 1.12 + (view.d - 6) * 0.02, 0);
    const goal = shot && !calmMotion ? 1 : 0; film.on += (goal - film.on) * (1 - Math.exp(-dt * 5.5)); if (film.on < 0.002) film.on = 0;
    if (shot) { const k = 1 - Math.exp(-dt * (fallen >= 0 && !cheer ? 13 : 6)); film.at.lerp(va.set(...shot.at), k); film.to.lerp(va.set(...shot.to), k); film.tilt += (shot.tilt - film.tilt) * k; }
    if (film.on) { const e = film.on * film.on * (3 - 2 * film.on); cam.position.lerp(film.at, e); look.lerp(film.to, e); }
    cam.lookAt(look); if (film.on) cam.rotation.z += film.tilt * film.on;
  }
  // ----- the fight -----
  const banner = (t, cls = '') => { const b = $('#bt-banner'); b.textContent = t; b.className = 'bt-banner ' + cls; };
  const bon = (f) => (f.bonuses.length ? f.bonuses.join(', ') : 'no bonus');
  banner(`${nm(duel.att)} attacks on ${duel.square}. Attacker: ${bon(duel.att)}. Defender: ${bon(duel.def)}.`, 'show');
  hud(); placeCam(1);
  let hurry = false; const onTap = (e) => { if (!e.target.closest || !e.target.closest('button')) hurry = true; }; el.addEventListener('pointerdown', onTap); addEventListener('keydown', onTap);
  let phase = 'intro', phaseT = 0, acc = 0, last = performance.now(), shake = 0; const push = { x: 0, v: 0 }, kick = (way, k) => { push.v += way * 2.6 * k; shake = Math.min(1, Math.max(shake, k)); };
  return await new Promise((resolve) => {
    function finish() {
      ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('keydown', onTap);
      renderer.setAnimationLoop(null); F.forEach((V) => V.mixer.stopAllAction()); arena.dispose(); fx.dispose(); F.forEach((V) => { if (V.cloth) V.cloth.dispose(); if (V.look) V.look.dispose(); }); if (composer) composer.dispose(); renderer.dispose(); renderer.forceContextLoss(); el.remove();
      const W = S.f[S.winner === 'att' ? 0 : 1];
      resolve({ winner: S.winner, left: Math.min(1, W.hp / W.C.hp) });
    }
    let koT = 0, landed = false, rate = 1;
    renderer.setAnimationLoop(() => {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); pace(now - last); last = now; phaseT += dt;
      rate = phase === 'end' && fallen >= 0 && !calmMotion ? (phaseT < 0.55 ? 0.16 : Math.min(1, 0.16 + (phaseT - 0.55) * 1.6)) : 1;   // slow motion on the knockout blow
      if (phase === 'intro') {
        // one hero shot each, then back to the fight camera during the count
        if (phaseT < 1.05) { hail = phaseT > 0.12 && phaseT < 0.8 ? 0 : -1; setShot(...hero(0, phaseT), -0.025, phaseT <= dt); }
        else if (phaseT < 2.1) { const t = phaseT - 1.05; hail = t > 0.12 && t < 0.8 ? 1 : -1; setShot(...hero(1, t), 0.025, t <= dt); } else { shot = null; hail = -1; }
        if (phaseT > 2.2 || hurry) { phase = 'count'; phaseT = 0; shot = null; hail = -1; }
      } else if (phase === 'count') {
        const n = 3 - Math.floor(phaseT / 0.5); banner(n > 0 ? String(n) : 'Fight!', 'show big');
        if (phaseT > 1.9) { phase = 'fight'; banner(''); sound.play('fight'); edge.clear(); } hurry = false;
      } else if (phase === 'fight') {
        if (skip) { while (!S.over) step(S, [aiInput(S, 0, brains[0]), aiInput(S, 1, brains[1])]); }
        acc += dt;
        while (acc >= DT && !S.over) {
          acc -= DT;
          const inp = [0, 1].map((i) => (i === youIdx && !auto ? humanInput() : aiInput(S, i, brains[i])));
          step(S, inp);
          for (const ev of S.events) {
            const st = S.f[ev.id];
            const foe = S.f[1 - ev.id], ex = seenX(ev.id), way = Math.sign(st.x - foe.x) || 1, y = F[ev.id].type === 'p' ? 1.05 : 1.3;
            if (ev.k === 'hit') { sound.play('hit'); fx.hit(ex - way * 0.3, y + (Math.random() - 0.5) * 0.3, way, ev.heavy, 0xffa648, CHIPS[base(ev.id ? duel.def : duel.att)] || CHIPS.w); kick(way, ev.heavy ? 1 : 0.45); if (F[ev.id].motion) F[ev.id].motion.jolt(ev.heavy ? 1 : 0.55, way * -st.dir); if (ev.id === youIdx && navigator.vibrate) try { navigator.vibrate(ev.heavy ? 60 : 30); } catch (e) { /* no vibration */ } }
            else if (ev.k === 'block') { sound.play('block'); fx.block(ex - way * 0.45, y, way); kick(way, 0.25); if (F[ev.id].motion) F[ev.id].motion.jolt(0.4, 1); }
            else if (ev.k === 'dodge') { sound.play('swing'); if (F[ev.id].motion) F[ev.id].motion.hop(); for (let k = 0; k < 3; k++) fx.puff(ex, 0.15, st.dir * 0.9, 0.8); }
            else if (ev.k === 'swing') sound.play('swing');
            else if (ev.k === 'shoot') { sound.play('shoot'); fx.cast(ex + st.dir * 0.75, 1.28, magic(ev.id)); }
            else if (ev.k === 'heal') { sound.play('heal'); fx.heal(ex, magic(ev.id)); }
            else if (ev.k === 'special' && ev.kind === 'spin') fx.slam(ex);
            else if (ev.k === 'ko') { sound.play('ko'); shake = 1; }
          }
        }
        if (S.over) { phase = 'end'; phaseT = 0; hurry = false; const w = S.winner === 'att' ? duel.att : duel.def; if (S.events.some((e) => e.k === 'time')) banner(`${nm(w)} wins on time`, 'show big'); else fallen = S.winner === 'att' ? 1 : 0; }
      } else if (phase === 'end') {
        const wi = S.winner === 'att' ? 0 : 1, li = 1 - wi, W = S.f[wi], L = S.f[li], ko = fallen >= 0, end = ko ? 3.9 : 2.6;
        W.t += dt * rate; W.flash = Math.max(0, W.flash - dt); L.flash = Math.max(0, L.flash - dt); L.t += dt * rate; S.freeze = 0;   // the last swing is carried through, in slow motion
        if (ko && phaseT < 1.5) { thrown = -L.dir * 1.05 * (1 - Math.pow(1 - Math.min(1, koT / 0.7), 3)); koT += dt * rate; const x = seenX(li); const far = cam.aspect < 1 ? 1.35 : 1; setShot([x + L.dir * 0.95, 0.62, 4.5 * far], [x + L.dir * 0.3, 0.95, 0], L.dir * 0.05); if (koT > 0.42 && !landed) { landed = true; fx.slam(seenX(li), 0xffe2b8); kick(-L.dir, 0.5); sound.play('hit'); } }
        else { if (!cheer) { cheer = true; const w = wi ? duel.def : duel.att; banner(`${nm(w)} wins${ko ? '' : ' on time'}`, 'show big'); sound.play('end'); } const t = phaseT - (ko ? 1.5 : 0); setShot(...hero(wi, Math.min(2.5, t), 0.62, 1.12), -W.dir * 0.03);
          if (Math.random() < 0.5) fx.sparks(seenX(wi) + (Math.random() - 0.5) * 2.2, 0.15, -0.5 + Math.random(), 0, 1, 1, magic(wi), 1.2, -2.6, 1.6); }
        if (ko && phaseT > 1.05 && F[li].look) { const b = Math.min(1, (phaseT - 1.05) / 1.35); F[li].look.burn(b, magic(li)); if (b < 1) fx.burn(seenX(li) - L.dir * 0.5, 0.25 + Math.random() * 0.35, magic(li)); else F[li].root.visible = false; F[li].blob.visible = b < 0.8; }
        if (phaseT > end || (hurry && phaseT > 0.7)) { phase = 'done'; return finish(); }
      }
      fx.shots(S.shots, (q) => magic(q.from), now / 1000); trails(); fx.update((S.freeze > 0 ? 0.25 : Math.max(rate, 0.5)) * dt);
      const frozen = S.freeze > 0; animate(0, frozen ? 0 : dt * rate); animate(1, frozen ? 0 : dt * rate); hud(); placeCam(dt);
      // the camera answers a blow: a push the way the blow travels, a small zoom, then it settles like a spring
      push.v += (-push.x * 260 - push.v * 17) * dt; push.x += push.v * dt; shake = Math.max(0, shake - dt * 3.2);
      cam.position.x += push.x + (Math.random() - 0.5) * 0.07 * shake * shake; cam.position.y += (Math.random() - 0.5) * 0.07 * shake * shake; cam.position.z -= shake * shake * 0.35; cam.rotation.z += push.x * 0.05;
      if (composer) composer.grade.uniforms.hit.value = shake > 0.5 ? (shake - 0.5) * 2 : 0;
      now2 = now / 1000; arena.update(now2, dt, view.x);
      if (composer) { composer.grade.uniforms.t.value = now2 % 10; composer.render(); } else renderer.render(scene, cam);
    });
  });
}
