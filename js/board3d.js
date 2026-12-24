// My Chess Mentor: 3D board (three.js). Same API as the 2D board: set(o) draws, onTap(square) reports taps.
// Renderer only: rules stay in chess.js and the app. Renders on demand (no loop while idle) to save battery.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GLYPH } from './board.js';
import { loadBase, loadStyle, loadScene, loadPhotoRoom, pieceMaterials, fallbackStyle, buildBoard, buildTable, labels, radial, canvas, tex, F } from './board3d_assets.js';
import { SCENES, DEFAULTS, migrate } from './board_styles.js';
const PHOTO_SETS = ['boxwood', 'steel', 'marblegold', 'crystalnight', 'rosewood', 'redbone', 'jade', 'brass'], PHOTO_BOARDS = ['walnutmaple', 'blackstone', 'marblegold', 'darkglass', 'rosewoodash', 'mahogany', 'greenmarble', 'oakbrass'];   // js/photo_looks.js
import { breakPiece, warmBreak, dropBreak } from './board3d_break.js';

const STRIKE = 0.76;   // a capturing piece lands on its target at this part of its move
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const sqPos = (s) => new THREE.Vector3(F.indexOf(s[0]) - 3.5, 0, 4.5 - +s[1]);
const css = (n, fb) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || fb;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function softSquare() { const c = canvas(256), g = c.getContext('2d'); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(255,255,255,${(0.75 * (1 - i / 26)) ** 1.6})`; g.lineWidth = 2; g.strokeRect(8 + i * 2, 8 + i * 2, 240 - i * 4, 240 - i * 4); } g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(8, 8, 240, 240); return tex(c); }
function outline(dashed) { const c = canvas(256), g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 14; if (dashed) g.setLineDash([34, 18]); g.strokeRect(14, 14, 228, 228); return tex(c); }

// Which square a tap means, from the piece hit and the square under the finger (see pickSquare).
export function choosePick(pieceSq, planeSq, o) {
  if (!pieceSq || pieceSq === planeSq) return planeSq || pieceSq;
  const dots = o.dots || [], turn = (o.fen || '').split(' ')[1] || 'w', m = {};
  (o.fen || '').split(' ')[0].split('/').forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; } m['abcdefgh'[f] + (8 - ri)] = ch; f++; } });
  const mine = (sq) => sq && m[sq] && (m[sq] === m[sq].toUpperCase() ? 'w' : 'b') === turn;
  if (planeSq && dots.includes(planeSq)) return planeSq;
  if (dots.includes(pieceSq)) return pieceSq;
  if (o.pick && planeSq && !mine(pieceSq)) return planeSq;
  if (!mine(pieceSq) && mine(planeSq)) return planeSq;
  return pieceSq;
}
export class Board3D {
  constructor(host, onTap, opt = {}) {
    this.host = host; this.onTap = onTap; this.o = { fen: 'start', flip: false };
    this.opt = migrate(Object.assign({}, DEFAULTS, opt));
    this.tier = this.pickTier(); this.meshes = {}; this.map = {}; this.fen = null; this.flip = false; this.tweens = []; this.fx = [];
    const R = (this.renderer = new THREE.WebGLRenderer({ antialias: this.tier === 'low', powerPreference: 'high-performance' }));
    R.setPixelRatio(Math.min(devicePixelRatio || 1, { high: 2, medium: 1.5, low: 1 }[this.tier]));
    R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.0;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = R.domElement; this.canvas.className = 'board3d'; this.canvas.setAttribute('role', 'img'); this.canvas.setAttribute('aria-label', 'Chess board, 3D');
    this.canvas.hidden = true; host.appendChild(this.canvas);
    // Phones can drop the 3D context when memory runs low. Tell the board view so it falls back to 2D, game intact.
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; if (this.onLost) this.onLost(); });
    const S = (this.scene = new THREE.Scene());
    this.bg = S.background = radial([[0, '#17122b'], [0.5, '#0a0813'], [1, '#040306']], 512);
    this.hemi = new THREE.HemisphereLight(0xcfc6ff, 0x0a0812, 0.25); S.add(this.hemi);
    const key = (this.key = new THREE.DirectionalLight(0xfff4e8, 3)); key.position.set(-6, 10, 5); key.castShadow = true;
    const sm = this.tier === 'high' ? 2048 : 1024; key.shadow.mapSize.set(sm, sm); Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 2, far: 30 });
    key.shadow.bias = -0.0002; key.shadow.normalBias = 0.02; key.shadow.radius = this.tier === 'high' ? 4 : 2; key.shadow.camera.updateProjectionMatrix(); S.add(key);
    this.rim = new THREE.DirectionalLight(0x9a5cff, 1.2); this.rim.position.set(7, 5, -8); S.add(this.rim);
    this.boardGroup = new THREE.Group(); this.pieces = new THREE.Group(); this.ov = new THREE.Group(); S.add(this.boardGroup, this.pieces, this.ov);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(18, 64), new THREE.MeshStandardMaterial({ color: 0x060509, roughness: 0.95, transparent: true, alphaMap: radial([[0, '#fff'], [0.5, '#999'], [1, '#000']]) }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.34; ground.receiveShadow = true; S.add(ground); this.ground0 = ground;
    this.camera = new THREE.PerspectiveCamera(27, 1, 0.5, 120);
    this.target = new THREE.Vector3(0, 0, 0.3);
    this.controls = new OrbitControls(this.camera, this.canvas);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.12, rotateSpeed: 0.6, zoomSpeed: 0.6, minPolarAngle: 0.02, maxPolarAngle: 1.22 });
    this.controls.target.copy(this.target);
    this.fine = matchMedia('(pointer: fine)').matches; this.controls.enabled = this.fine;
    this.canvas.style.touchAction = this.fine ? 'none' : 'manipulation';
    this.controls.addEventListener('change', () => this.req());
    this.overlayMats();
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    // Dragging a piece: picks it up and follows the hand; letting go is a tap on that square. Anywhere else the drag turns the camera.
    let held = null; const floor = (e, y) => { const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), this.camera); const p = new THREE.Vector3(); return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p); };
    const free = () => { this.controls.enabled = this.fine; held = null; this.canvas.style.cursor = ''; };
    this.canvas.addEventListener('pointerdown', (e) => { if (e.button) return; const s = this.pickSquare(e.clientX, e.clientY), ch = s && this.map[s], turn = (this.o.fen || '').split(' ')[1] || 'w'; if (!ch || (ch === ch.toUpperCase() ? 'w' : 'b') !== turn) return; held = { s, x: e.clientX, y: e.clientY, id: e.pointerId }; this.controls.enabled = false; }, true);
    this.canvas.addEventListener('touchmove', (e) => { if (held && e.cancelable) e.preventDefault(); }, { passive: false });
    addEventListener('pointermove', (e) => {
      if (!held || e.pointerId !== held.id) return;
      if (!held.m) { if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 7) return; if (this.o.pick !== held.s && this.onTap) this.onTap(held.s); if (this.o.pick !== held.s || this.tweens.length) return free(); held.m = this.meshes[held.s]; down = null; this.canvas.style.cursor = 'grabbing'; }
      const p = floor(e, 0.25); if (p) { held.m.position.set(Math.max(-4.6, Math.min(4.6, p.x)), 0.25, Math.max(-4.6, Math.min(4.6, p.z))); this.ground(held.m); this.req(); }
    });
    addEventListener('pointerup', (e) => {
      if (!held || e.pointerId !== held.id) return; const { m, s } = held; free(); if (!m) return;
      const p = m.position, f = Math.floor(p.x + 4), r = Math.floor(4 - p.z) + 1, to = f >= 0 && f < 8 && r >= 1 && r <= 8 ? F[f] + r : null;
      this.drop = { from: s, m, pos: m.position.clone() }; if (to && to !== s && this.onTap) this.onTap(to);
      const d = this.drop; this.drop = null; if (d && this.meshes[s] === m && !this.tweens.some((t) => t.m === m)) { this.tweens.push({ m, a: d.pos, b: sqPos(s), t0: performance.now(), dur: 160, lift: 0, motion: 'slide', hits: false }); this.req(); }
    });
    addEventListener('pointercancel', () => { if (held && held.m) { held.m.position.copy(sqPos(held.s)); this.ground(held.m); this.req(); } free(); });
    this.canvas.addEventListener('pointerup', (e) => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null; if (moved < 8 && dt < 700) { const s = this.pickSquare(e.clientX, e.clientY); if (s && this.onTap) this.onTap(s); } });
    this.canvas.addEventListener('dblclick', () => this.resetView());
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.loaded = this.init();
  }
  async init() {
    this.A = await loadBase(this.renderer);
    if (!this.A.env) { const pm = new THREE.PMREMGenerator(this.renderer); this.A.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
    this.shadowTex = radial([[0, 'rgba(0,0,0,0.9)'], [0.38, 'rgba(0,0,0,0.6)'], [0.7, 'rgba(0,0,0,0.18)'], [1, 'rgba(0,0,0,0)']], 128);
    this.padTex = radial([[0, 'rgba(255,255,255,0)'], [0.62, 'rgba(255,255,255,0)'], [0.74, 'rgba(255,255,255,1)'], [0.8, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']], 256);
    this.post(); await this.applyLook();
    document.fonts && document.fonts.ready.then(() => { this.relabel(); this.req(); });
    this.ready = true; this.resize(); this.place(false);
    const o = this.o; this.o = { fen: null, flip: o.flip }; this.set(o);
  }
  // Load whatever the current choices need (style, its board, the room), then rebuild the scene.
  async applyLook() {
    const o = this.opt, A = this.A, get = async (id) => { try { return (A.styles[id] = await loadStyle(id)); } catch (e) { console.warn('style not loaded', id, e); return null; } };
    this.st0 = this.st = (await get(o.style)) || this.fb || (this.fb = fallbackStyle());
    const isPhoto = PHOTO_SETS.includes(o.set) || PHOTO_BOARDS.includes(o.board) || (SCENES[o.scene] && SCENES[o.scene].photo);
    if (isPhoto) this.P = await import('./photo_looks.js');
    if (o.board === 'marble' && !A.styles.staunton) await get('staunton');
    this.modern = o.board === 'modern' ? await get('modern') : null;
    const sc = SCENES[o.scene]; this.room = null;
    if (this.yard) { this.scene.remove(this.yard.group); this.yard.dispose(); this.yard = null; this.scene.fog = null; }
    if (sc && sc.yard) {   // the castle courtyard of the fights, built in code around the board (js/arena3d.js)
      try { const { buildArena } = await import('./arena3d.js'), Y = await buildArena(this.renderer, { mood: sc.yard, full: this.tier === 'high' }); Y.light(this.scene); this.yardEnv = this.scene.environment; const g = Y.group; g.scale.setScalar(0.78); g.traverse((x) => { if (x.isLight) x.visible = false; if (x.isSprite) x.scale.multiplyScalar(0.6); }); Y.inlay.visible = false; Y.floor.position.z = 5; Y.floor.material.color.setScalar(0.5); Y.update(3, 0, 0); this.scene.fog.near = 17; this.scene.fog.far = 58; this.yard = Y; } catch (e) { console.warn('courtyard not built', e); }
    }
    if (sc && sc.file) { try { this.room = await loadScene(o.scene, sc.file, this.renderer); } catch (e) { console.warn('scene not loaded', e); } }
    this.rig = null; if (sc && sc.photo) { try { this.room = await loadPhotoRoom(sc.photo, this.renderer); this.rig = this.P.RIGS[sc.photo]; } catch (e) { console.warn('room not loaded', e); } }
    [this.pb && this.pb.grp, this.pt].forEach((g) => g && g.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); x.material.dispose(); } }));
    this.pb = this.pt = null; try { if (PHOTO_BOARDS.includes(o.board)) this.pb = await this.P.photoBoard(o.board, this.tier); if (this.rig) this.pt = await this.P.photoTable(this.rig.table, this.pb ? this.pb.bottom : -0.34, this.tier); } catch (e) { console.warn('photo board not built', e); }
    if (this.rig && this.tier !== 'low') { if (!this.still) { const { StillPhoto } = await import('./photo_light.js'); this.still = new StillPhoto(this.renderer, this.tier === 'high' ? 40 : 14); } } else if (this.still) { this.still.dispose(); this.still = null; }
    this.mats(); this.buildBoard(); this.lights(); this.finishTweens(); if (this.fen) this.rebuild(this.map);
    if (this.ready) { this.place(false); this.overlays(); this.req(); }
    this.warm();
  }
  warm() {   // prepare the breaking pieces while nothing happens
    if (this.opt.capture !== 'sparks') return; const go = () => { if (this.lost || !this.renderer) return; try { const g = new THREE.Group(); for (const c of ['w', 'b']) for (const t of 'pnbrqk') (this.st.parts[c][t] || []).forEach((p) => g.add(warmBreak(new THREE.Mesh(p.geo, this.m.own ? p.mat : this.m[c])))); this.renderer.compile(g, this.camera, this.scene); } catch (e) { /* it will compile at the first capture */ } };
    (window.requestIdleCallback || ((f) => setTimeout(f, 400)))(go, { timeout: 3000 });
  }
  pickTier() {
    const q = this.opt.quality; if (q !== 'auto') return q;
    const cores = navigator.hardwareConcurrency || 4, small = Math.min(screen.width, screen.height) <= 820, touch = matchMedia('(pointer: coarse)').matches;
    return cores <= 2 || small ? 'low' : touch ? 'medium' : 'high';   // phones: low (no post effects, no reflections) so they do not run out of graphics memory
  }
  post() {
    if (this.tier === 'low') { this.composer = null; return; }
    const rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 4 });
    const C = (this.composer = new EffectComposer(this.renderer, rt)); C.addPass(new RenderPass(this.scene, this.camera));
    if (this.tier === 'high') {
      this.gtao = new GTAOPass(this.scene, this.camera, 512, 512); this.gtao.blendIntensity = 0.9;
      this.gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 16 });
      this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
      C.addPass(this.gtao);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.3, 1.05); C.addPass(this.bloom);
    C.addPass(new ShaderPass({   // soft vignette: draws the eye to the board, like a camera lens
      uniforms: { tDiffuse: { value: null }, k: { value: 0.32 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float k; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float d = distance(vUv, vec2(0.5)); c.rgb *= 1.0 - k * smoothstep(0.32, 0.78, d); gl_FragColor = c; }',
    }));
    C.addPass(new OutputPass());
  }
  backdrop() {
    const sc = this.opt.scene, S = this.scene;
    if (this.yard) { S.environment = this.yardEnv; S.background = null; this.yard.group.position.set(0, (this.binfo ? this.binfo.bottom : -0.35) - 0.02, -4.4); }
    else if (this.room) { S.environment = this.room.env; S.background = this.room.back; S.backgroundBlurriness = ({ sharp: 0, soft: 0.07, blurred: 0.35 })[this.opt.backBlur] ?? 0.07; S.backgroundIntensity = this.rig ? this.rig.back : 0.6;
      if (this.rig) {   // the lens blur is already in the picture; only 'Sharp' loads the full one
        const room = this.room, b = this.opt.backBlur; S.backgroundBlurriness = b === 'blurred' ? 0.1 : 0;
        if (b === 'sharp') { if (room.full) S.background = room.full; else room.sharp().then((t) => { room.full = t; if (this.room === room) { this.backdrop(); this.req(); } }).catch(() => {}); }
      } }
    else if (sc === 'studio') { S.environment = this.A.env; S.background = this.A.env; S.backgroundBlurriness = 0.6; S.backgroundIntensity = 0.045; }
    else { S.environment = this.A.env; S.background = this.bg; S.backgroundBlurriness = 0; S.backgroundIntensity = 1; }
  }
  lights() {   // violet light and strong glow belong to the neon look; warm, softer light for wood, marble and rooms
    const neonB = this.opt.board === 'neon', set = this.opt.set, room = !!this.room;
    this.rim.color.set(neonB ? 0x9a5cff : 0xffe2c4); this.rim.intensity = room ? 0.35 : neonB ? 1.4 : 0.6;
    this.hemi.color.set(neonB ? 0xcfc6ff : 0xfff3e6); this.hemi.intensity = room ? 0.1 : 0.25;
    this.scene.environmentIntensity = room ? (neonB ? 0.5 : 0.9) : neonB ? 0.4 : 0.55;
    this.key.intensity = room ? 2.6 : neonB ? 2.4 : 3.2; this.key.color.set(0xfff4e8);
    if (this.yard) { const Y = this.yard.mood; this.key.color.set(Y.key).lerp(new THREE.Color(0xf2f4ff), 0.6); this.key.intensity = 3.1; this.rim.color.set(Y.rimL); this.rim.intensity = 2.2; this.hemi.color.set(Y.sky); this.hemi.intensity = 0.45; this.scene.environmentIntensity = this.opt.scene === 'courtyard' ? 0.5 : 0.85; }
    const G = this.rig; if (!this.second) { this.second = new THREE.DirectionalLight(); this.second.visible = false; this.scene.add(this.second); }
    this.second.visible = !!G; this.key.position.set(-6, 10, 5); this.rim.position.set(7, 5, -8); this.renderer.toneMapping = G ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping; this.renderer.toneMappingExposure = G ? G.exposure : 1;
    this.key.shadow.radius = this.tier === 'high' ? 4 : 2;
    if (G) {   // photo rooms: the lamps of that room, in their real places
      const put = (l, d) => { l.position.set(...d.at); l.color.set(d.c); l.intensity = d.i; }; put(this.key, G.key); put(this.second, G.second); put(this.rim, G.fill); this.hemi.intensity = 0; this.scene.environmentIntensity = G.env;
      if (!this.second.castShadow && this.tier !== 'low') { this.second.castShadow = true; const a = this.second.shadow, b = this.key.shadow; a.mapSize.copy(b.mapSize); Object.assign(a.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 2, far: 30 }); a.bias = b.bias; a.normalBias = b.normalBias; a.radius = b.radius; a.camera.updateProjectionMatrix(); }
      const U = this.P.crystalU; U.cL1.value.set(...G.key.at).normalize(); U.cL2.value.set(...G.second.at).normalize(); U.cC1.value.set(G.key.c).multiplyScalar(G.key.i * 0.4); U.cC2.value.set(G.second.c).multiplyScalar(G.second.i * 0.5);
      this.lamps = [{ light: this.key, at: this.key.position.clone(), size: G.key.size }, { light: this.second, at: this.second.position.clone(), size: G.second.size }];
    }
    this.backdrop();
    if (this.bloom) this.bloom.strength = set === 'neon' || neonB ? 0.34 : set === 'crystal' ? 0.18 : set === 'metal' ? 0.14 : 0.06;
  }
  mats() {
    if (this.m && this.m.list) this.m.list.forEach((x) => { dropBreak(x); x.dispose(); });
    if (this.P && PHOTO_SETS.includes(this.opt.set)) { const d = this.P.dressStyle(this.st0, this.opt.set, this.tier); this.st = d.st; this.m = d.m; return; }
    this.st = this.st0; const m = pieceMaterials(this.opt.set, this.st, this.opt.style, this.A, this.tier, css);
    if (this.m) ['w', 'b'].forEach((k) => { dropBreak(this.m[k]); if (this.m[k] && this.m[k].dispose) this.m[k].dispose(); });
    this.m = m;
  }
  overlayMats() {
    const accent = new THREE.Color(css('--ui-accent', '#8f00ff')), info = new THREE.Color(css('--ui-info', '#00f0ff'));
    const base = { transparent: true, depthWrite: false, toneMapped: false };
    this.om = {
      last: new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(css('--ui-accent-hi', '#b266ff')).multiplyScalar(1.15), map: softSquare(), opacity: 0.95 }),
      lastFill: new THREE.MeshBasicMaterial({ ...base, color: accent, opacity: 0.38 }),
      pick: new THREE.MeshBasicMaterial({ ...base, color: accent.clone().multiplyScalar(2), map: outline(false) }),
      hint: new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(css('--ui-warn', '#ffc224')).multiplyScalar(1.4), map: outline(true) }),
      check: new THREE.MeshBasicMaterial({ ...base, map: radial([[0, 'rgba(255,46,85,1)'], [0.45, 'rgba(255,46,85,0.55)'], [1, 'rgba(255,46,85,0)']]), color: new THREE.Color(1.6, 1.6, 1.6) }),
      wrong: new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(css('--ui-bad', '#ff2e55')), opacity: 0.45 }),
      power: new THREE.MeshBasicMaterial({ ...base, map: radial([[0, 'rgba(0,240,255,0.9)'], [0.5, 'rgba(0,240,255,0.35)'], [1, 'rgba(0,240,255,0)']]), color: new THREE.Color(1.3, 1.3, 1.3) }),
      trap: new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(css('--ui-bad', '#ff2e55')).multiplyScalar(1.3), map: outline(true) }),
      shield: new THREE.MeshBasicMaterial({ ...base, color: info.clone().multiplyScalar(1.5), map: outline(false) }),
      dot: new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(css('--ui-accent-hi', '#b266ff')).multiplyScalar(1.3), opacity: 0.9 }),
      arrow: new THREE.MeshBasicMaterial({ ...base, color: info.clone().multiplyScalar(1.25), opacity: 0.82, depthTest: false }),
      mine: new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(css('--ui-warn', '#ffc224')).multiplyScalar(1.1), opacity: 0.85, depthTest: false }),
    };
    this.sq = new THREE.PlaneGeometry(1, 1); this.sq.rotateX(-Math.PI / 2);
    this.dotG = new THREE.CircleGeometry(0.13, 24); this.dotG.rotateX(-Math.PI / 2);
    this.ringG = new THREE.RingGeometry(0.38, 0.47, 40); this.ringG.rotateX(-Math.PI / 2);
    this.badges = {};
  }
  buildBoard() {
    if (!this.A) return;
    this.boardGroup.clear(); if (this.mirror) { this.scene.remove(this.mirror); this.mirror.dispose(); this.mirror = null; }
    if (this.pmir) { this.pmir.dispose(); this.pmir = null; }
    const b = this.pb ? Object.assign(this.pb, { lab: this.pb.lab || labels(this.flip, this.pb.labelCol, this.pb.half) }) : buildBoard(this.opt.board, this.A, this.flip, this.tier, this.modern);
    const tableKind = this.room && SCENES[this.opt.scene].table;
    if (this.pb) { b.lab.position.y = b.labelY; b.grp.add(b.lab); if (b.mirror) this.pmir = new this.P.Mirror(this.tier === 'high' ? 1024 : 512); }
    if (tableKind) b.grp.add(buildTable(tableKind, this.A, b.bottom)); if (this.pt) this.boardGroup.add(this.pt);
    this.ground0.visible = !tableKind && !this.yard && !this.pt;
    this.boardGroup.add(b.grp); this.half = b.half; this.boardFlip = this.flip; this.binfo = b;
    if (b.reflect) {   // dark glass: the pieces reflect in the neon board
      const k = this.tier === 'high' ? 1024 : 512;
      this.mirror = new Reflector(new THREE.PlaneGeometry(8, 8), { textureWidth: k, textureHeight: k, color: 0x9a96b4, clipBias: 0.003 });
      this.mirror.rotation.x = -Math.PI / 2; this.mirror.position.y = -0.0015; this.scene.add(this.mirror);
      const before = this.mirror.onBeforeRender;   // markers (dots, arrows, badges) are not part of the world: keep them out of the reflection
      this.mirror.onBeforeRender = (...a) => { const v = this.ov.visible; this.ov.visible = false; before.apply(this.mirror, a); this.ov.visible = v; };
    }
  }
  // ---------- pieces ----------
  makePiece(ch) {
    const w = ch === ch.toUpperCase(), t = ch.toLowerCase(), g = new THREE.Group(), st = this.st, m = this.m;
    const body = new THREE.Group(); g.add(body);
    (st.parts[w ? 'w' : 'b'][t] || []).forEach((p) => { const x = new THREE.Mesh(p.geo, m.own ? p.mat : w ? m.w : m.b); x.castShadow = true; x.receiveShadow = true; body.add(x); });
    const r = st.radius[t] || 0.35;
    const sh = new THREE.Mesh(this.sq, new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.85 }));
    sh.scale.setScalar(r * 2.4); sh.position.y = 0.003; sh.renderOrder = 1; sh.userData.contact = true; g.add(sh);
    if (m.pad) {
      const pad = new THREE.Mesh(this.sq, new THREE.MeshBasicMaterial({ map: this.padTex, color: (w ? m.pad.w : m.pad.b).clone().multiplyScalar(2.2), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
      pad.scale.setScalar(r * 2.9); pad.position.y = 0.0035; pad.renderOrder = 1; pad.userData.contact = true; g.add(pad);
    }
    if (st.turn && t !== 'n' && t !== 'k' && t !== 'b') body.children.forEach((x) => { x.rotation.y = (this.turnN = ((this.turnN || 0) + 1) % 97) * 2.399; });
    g.userData.ch = ch; return g;
  }
  face(g, sq) {   // a knight looks toward the opponent, turned toward the centre, so its head shows in three-quarter view
    const ch = g.userData.ch; if (ch.toLowerCase() !== 'n') return;
    const dx = F.indexOf(sq[0]) < 4 ? 0.55 : -0.55, dz = ch === 'N' ? -1 : 1; g.rotation.y = Math.atan2(dx, dz) + (this.st.knightYaw || 0);
  }
  setPiece(sq, ch) { const g = this.makePiece(ch); this.face(g, sq); g.position.copy(sqPos(sq)); g.userData.sq = sq; this.pieces.add(g); this.meshes[sq] = g; return g; }
  rebuild(map) { this.pieces.clear(); this.meshes = {}; for (const s in map) this.setPiece(s, map[s]); }
  parse(fen) { const map = {}; fen.split('/').forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; } map[F[f] + (8 - ri)] = ch; f++; } }); return map; }
  syncPieces(fen) {
    const nw = this.parse(fen), old = this.map, dur = this.dur();
    this.map = nw; this.fen = fen;
    if (!this.pieces.children.length || !dur) { this.finishTweens(); this.rebuild(nw); return; }
    const gone = [], came = [];
    new Set([...Object.keys(old), ...Object.keys(nw)]).forEach((s) => { if (old[s] !== nw[s]) { if (old[s]) gone.push(s); if (nw[s]) came.push(s); } });
    if (!gone.length && !came.length) return;
    if (gone.length > 4 || came.length > 3) { this.finishTweens(); this.rebuild(nw); return; }
    this.finishTweens();
    const used = new Set(), from0 = this.o.last ? this.o.last.slice(0, 2) : null, moves = [];
    came.forEach((c) => {
      let g = gone.find((x) => !used.has(x) && old[x] === nw[c] && x === from0) || gone.find((x) => !used.has(x) && old[x] === nw[c]);
      if (!g && from0 && this.o.last.slice(2, 4) === c && old[from0] && old[from0].toLowerCase() === 'p' && !used.has(from0)) g = from0;   // promotion
      if (g) { used.add(g); moves.push([g, c]); }
    });
    const meshes = {}; for (const s in this.meshes) if (!gone.includes(s)) meshes[s] = this.meshes[s];
    const t0 = performance.now(); let blow = new THREE.Vector3(), blowT = dur * 0.62;
    moves.forEach(([a, b]) => {
      const m = this.meshes[a]; meshes[b] = m; m.userData.sq = b;
      const hits = !!old[b] && this.opt.capture !== 'none'; if (hits) { blow = sqPos(b).sub(sqPos(a)).normalize(); blowT = dur * (0.8 + Math.min(sqPos(a).distanceTo(sqPos(b)), 6) * 0.07) * 1.45 * (STRIKE - 0.05); }
      const dr = this.drop && this.drop.from === a && this.drop.m === m ? this.drop : null; if (dr) { this.drop = null; if (hits) blowT = 30; }
      const knight = old[a].toLowerCase() === 'n', dist = sqPos(a).distanceTo(sqPos(b));
      this.tweens.push({ m, a: dr ? dr.pos : sqPos(a), b: sqPos(b), t0, dur: dr ? 130 : dur * (0.8 + Math.min(dist, 6) * 0.07) * (hits ? 1.45 : 1.1), lift: dr ? 0 : this.liftFor(knight, dist), motion: dr ? 'slide' : this.opt.motion, hits: hits && !dr,
        done: () => { if (old[a] !== nw[b]) { this.pieces.remove(m); const n = this.makePiece(nw[b]); this.face(n, b); n.position.copy(sqPos(b)); n.userData.sq = b; this.pieces.add(n); this.meshes[b] = n; if (this.opt.capture !== 'none') this.burst(b, nw[b] === nw[b].toUpperCase(), 1.4); } } });
    });
    gone.filter((s) => !used.has(s)).forEach((s) => { const m = this.meshes[s]; if (!m) return; const w = old[s] === old[s].toUpperCase(), cap = this.opt.capture;
      if (cap === 'none') { this.fx.push({ kind: 'out', m, t0: t0 + dur * 0.7, dur: 1 }); return; }
      if (cap === 'fade') { this.fx.push({ kind: 'topple', m, dir: blow, t0: t0 + blowT, dur: Math.max(420, dur * 1.7) }); return; }
      this.fx.push({ kind: 'break', m, dir: blow, w, t0: t0 + blowT, dur: 1000 }); });
    came.filter((c) => !moves.some((x) => x[1] === c)).forEach((c) => { const m = this.makePiece(nw[c]); this.face(m, c); m.position.copy(sqPos(c)); m.userData.sq = c; m.scale.setScalar(0.001); this.pieces.add(m); meshes[c] = m; this.fx.push({ kind: 'in', m, t0, dur }); });
    this.meshes = meshes; this.req();
  }
  // When the sound of the last move should play: as the piece touches the board.
  landing(from, to, hit) { if (this.tweens.some((t) => t.dur === 130)) return 90; const d = this.dur(), k = 0.8 + Math.min(sqPos(from).distanceTo(sqPos(to)), 6) * 0.07; return hit && this.opt.capture !== 'none' ? d * k * 1.45 * (STRIKE - 0.03) : d * k * 1.02; }
  dur() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 0; return { slow: 620, normal: 340, fast: 170, off: 0 }[this.opt.anim] ?? 340; }
  finishTweens() {
    this.tweens.forEach((t) => { t.m.position.copy(t.b); this.ground(t.m); this.lean(t, 0); t.done && t.done(); }); this.tweens = [];
    this.fx.forEach((f) => { if (f.kind === 'out' || f.kind === 'topple' || f.kind === 'break') this.pieces.remove(f.m); if (f.kind === 'settle') f.m.rotation.set(0, 0, 0); if (f.kind === 'ring') this.scene.remove(f.m); if (f.kind === 'in') f.m.scale.setScalar(1); if (f.kind === 'burst') this.scene.remove(f.pts); if (f.kind === 'squash') f.m.scale.set(1, 1, 1); }); this.fx = [];
  }
  // Weight: a landed piece rocks a little and comes to rest.
  settle(t, k) { const d = t.b.clone().sub(t.a); if (d.lengthSq() < 1e-6) return; d.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -t.m.rotation.y); this.fx.push({ kind: 'settle', m: t.m.children[0], d, k: 0.075 * k, t0: performance.now(), dur: 300 + 160 * k }); }
  shock(p, ch) {   // a ring of light runs out over the board where the blow lands
    if (this.opt.capture !== 'sparks') return; const c = (ch === ch.toUpperCase() ? this.m.wfx : this.m.bfx).clone().multiplyScalar(1.6);
    const m = new THREE.Mesh(this.sq, new THREE.MeshBasicMaterial({ map: this.padTex, color: c, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); m.position.set(p.x, 0.013, p.z); m.renderOrder = 2; this.scene.add(m); this.fx.push({ kind: 'ring', m, t0: performance.now(), dur: 420 });
  }
  burst(sq, white, k) {
    const n = 40, p = sqPos(sq), pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos.set([p.x, 0.35, p.z], i * 3); const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.6; vel.push([Math.cos(a) * s, 1.2 + Math.random() * 2.2, Math.sin(a) * s]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = (white ? this.m.wfx : this.m.bfx).clone().multiplyScalar(2.2);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: col, map: this.dotTex || (this.dotTex = radial([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']], 64)), size: 0.1 * k, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.scene.add(pts); this.fx.push({ kind: 'burst', pts, vel, t0: performance.now(), dur: 650 });
  }
  // ---------- overlays ----------
  overlays() {
    const o = this.o, ov = this.ov;
    ov.children.forEach((c) => { if (c.userData.own) c.geometry.dispose(); }); ov.clear();
    const plane = (s, mat, y, sc = 1) => { const m = new THREE.Mesh(this.sq, mat); m.position.copy(sqPos(s)); m.position.y = y; m.scale.setScalar(sc); m.renderOrder = 2; ov.add(m); };
    const hl = this.opt.highlight; if (o.last && hl !== 'off') { const mat = hl === 'fill' ? this.om.lastFill : this.om.last; plane(o.last.slice(0, 2), mat, 0.004, 0.97); plane(o.last.slice(2, 4), mat, 0.004, 0.97); }
    if (o.check) plane(o.check, this.om.check, 0.006, 1.25);
    (o.wrong || []).forEach((s) => plane(s, this.om.wrong, 0.007, 0.9));
    (o.hl || []).forEach((s) => plane(s, this.om.hint, 0.008, 0.94));
    (o.marks || []).forEach((m) => { if (this.om[m.kind]) plane(m.sq, this.om[m.kind], 0.0075, m.kind === 'power' ? 1.1 : 0.9); });
    if (o.pick) plane(o.pick, this.om.pick, 0.009, 0.96);
    (o.dots || []).forEach((s) => { const m = new THREE.Mesh(this.map[s] ? this.ringG : this.dotG, this.om.dot); m.position.copy(sqPos(s)); m.position.y = 0.012; m.renderOrder = 3; ov.add(m); });
    (o.arrows || []).forEach((u) => { if (u && u.length >= 4) ov.add(this.arrow(u)); });
    (o.mine || []).forEach((u) => { if (u.length >= 4) { const m = this.arrow(u); m.material = this.om.mine; ov.add(m); } else { const m = new THREE.Mesh(this.ringG, this.om.mine); m.position.copy(sqPos(u)); m.position.y = 0.014; m.renderOrder = 10; ov.add(m); } });
    if (o.badge) ov.add(this.badge(o.badge));
  }
  arrow(u) {
    const a = sqPos(u.slice(0, 2)), b = sqPos(u.slice(2, 4)), len = a.distanceTo(b), L = len - 0.1, hl = 0.44, sw = 0.085, hw = 0.25;
    const s = new THREE.Shape(); s.moveTo(0.2, -sw); s.lineTo(L - hl, -sw); s.lineTo(L - hl, -hw); s.lineTo(L, 0); s.lineTo(L - hl, hw); s.lineTo(L - hl, sw); s.lineTo(0.2, sw); s.closePath();
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, this.om.arrow); m.position.set(a.x, 0.05, a.z); m.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x); m.renderOrder = 10; m.userData.own = true; return m;
  }
  badge({ sq, key }) {
    const col = css(`--lb-${key}`, '#ffffff'), id = key + col;
    if (!this.badges[id]) {
      const c = canvas(128), g = c.getContext('2d'); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 18; g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
      g.fillStyle = css('--ui-bg', '#050407'); g.font = `700 ${GLYPH[key].length > 1 ? 40 : 52}px Outfit, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(GLYPH[key], 64, 68);
      this.badges[id] = new THREE.SpriteMaterial({ map: tex(c), depthTest: false, transparent: true, toneMapped: false });
    }
    const sp = new THREE.Sprite(this.badges[id]), p = sqPos(sq), ch = this.map[sq];
    sp.position.set(p.x + 0.2, (ch ? this.st.height[ch.toLowerCase()] : 0.3) + 0.14, p.z + 0.15); sp.scale.setScalar(0.6); sp.renderOrder = 11; return sp;
  }
  // ---------- camera ----------
  // Player view on a phone looks down more steeply (0.5 instead of 0.8): on a small board the front pieces otherwise
  // hide the pawns behind them, and taps land on the wrong piece.
  polar() { const phone = Math.min(screen.width, screen.height) <= 820 && matchMedia('(pointer: coarse)').matches; return this.opt.cam === 'top' ? 0.03 : this.opt.cam === 'low' ? 1.02 : this.opt.cam === 'seat' ? 1.17 : phone ? 0.5 : 0.8; }
  // Smallest distance that keeps the board and the tallest pieces in view, then centre the picture (view offset).
  fit(polar, az) {
    const cam = this.camera, pts = [], v = new THREE.Vector3();
    const h = this.half || 4.5; for (const x of [-h, h]) for (const z of [-h, h]) { pts.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x * 0.78, 1.1, z * 0.78)); }
    cam.clearViewOffset();
    const box = (r) => { cam.position.setFromSphericalCoords(r, polar, az).add(this.target); cam.lookAt(this.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach((p) => { v.copy(p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }); return { w: x1 - x0, h: y1 - y0, cy: (y0 + y1) / 2 }; };
    let r = 7, b; for (; r < 40; r += 0.1) { b = box(r); if (b.w <= 1.97 && b.h <= 1.97) break; }
    return { r, cy: b.cy };
  }
  nudge(x, y) { this.camera.setViewOffset(1000, 1000, x * 1000, -(this.cy || 0) * 500 + y * 1000, 1000, 1000); }
  offset(cy) { this.cy = cy; this.camera.setViewOffset(1000, 1000, 0, -cy * 500, 1000, 1000); this.camera.updateProjectionMatrix(); }
  place(animate) {
    const az = this.flip ? Math.PI : 0, polar = this.polar(), keep = this.camera.position.clone(), { r, cy } = this.fit(polar, az), C = this.controls;
    this.camera.position.copy(keep); this.camera.lookAt(this.target);
    C.minAzimuthAngle = -Infinity; C.maxAzimuthAngle = Infinity; this.offset(cy); C.minDistance = r * 0.7; C.maxDistance = r * 1.3;
    const end = () => { if (this.fine) { C.minAzimuthAngle = az - 0.9; C.maxAzimuthAngle = az + 0.9; } C.update(); };
    if (!animate || !this.dur()) { this.camera.position.setFromSphericalCoords(r, polar, az).add(this.target); this.camera.lookAt(this.target); end(); this.req(); return; }
    const s0 = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.target));
    let a0 = s0.theta, a1 = az; while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
    if (Math.abs(a1 - a0) < 1e-3 && Math.abs(s0.phi - polar) < 1e-3) { end(); return; }
    C.enabled = false;
    this.camAnim = { t0: performance.now(), dur: 750, s0, a0, a1, p1: polar, r1: r, end: () => { C.enabled = this.fine; end(); } };
    this.req();
  }
  resetView() { this.place(true); }
  setFlip(f, animate) { this.flip = f; if (this.boardFlip !== f) this.relabel(); this.place(animate); }
  relabel() {   // only the coordinates change when the board turns
    const b = this.binfo; if (!b) return; const y = b.lab.position.y; b.grp.remove(b.lab); b.lab.material.map.dispose(); b.lab.material.dispose();
    b.lab = labels(this.flip, b.labelCol, b.half); b.lab.position.y = y; b.grp.add(b.lab); this.boardFlip = this.flip;
  }
  // ---------- API ----------
  set(o) {
    this.o = Object.assign({ flip: this.o.flip }, o);
    if (!this.ready) return;
    const fen = (this.o.fen === 'start' || !this.o.fen ? START : this.o.fen).split(' ')[0];
    if (!!this.o.flip !== this.flip) this.setFlip(!!this.o.flip, this.fen !== null);
    if (fen !== this.fen) this.syncPieces(fen);
    this.overlays(); this.req();
  }
  async style(opt) {
    const old = this.opt; this.opt = Object.assign({}, this.opt, opt);
    if (opt.quality && opt.quality !== old.quality) return 'reload';
    if (!this.ready) return;
    const changed = (k) => k in opt && opt[k] !== old[k];
    if (['style', 'set', 'board', 'scene'].some(changed)) await this.applyLook();
    if (changed('cam')) this.place(true);
    if (changed('backBlur')) this.backdrop();
    if (changed('anim') || changed('motion') || changed('capture')) this.finishTweens();
    this.lights(); this.overlays(); this.req();
  }
  // A tap can land on a tall piece that stands in front of the square meant (worse on phones: small board, low
  // camera). So we look at both: the piece the ray hits and the board square under the finger, and choose the one
  // that makes sense now: a highlighted target first, then a piece of the side to move, then the piece, then the square.
  pickSquare(cx, cy) {
    const b = this.canvas.getBoundingClientRect(), ndc = new THREE.Vector2((cx - b.left) / b.width * 2 - 1, -((cy - b.top) / b.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    let pieceSq = null; const hit = this.ray.intersectObjects(this.pieces.children, true)[0];
    if (hit) { let g = hit.object; while (g && !g.userData.sq) g = g.parent; if (g) pieceSq = g.userData.sq; }
    let planeSq = null; const p = new THREE.Vector3();
    if (this.ray.ray.intersectPlane(this.plane, p)) { const f = Math.floor(p.x + 4), r = Math.floor(4 - p.z) + 1; if (f >= 0 && f < 8 && r >= 1 && r <= 8) planeSq = F[f] + r; }
    return choosePick(pieceSq, planeSq, this.o || {});
  }
  screenOf(sq, y = 0.02) { const v = sqPos(sq); v.y = y; v.project(this.camera); const b = this.canvas.getBoundingClientRect(); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height }; }
  resize() {
    const w = Math.max(1, Math.round(this.host.clientWidth - 10)); if (w === this.w) return; this.w = w;
    this.renderer.setSize(w, w, false); if (this.gtao) this.gtao.setSize(w * this.renderer.getPixelRatio(), w * this.renderer.getPixelRatio()); this.canvas.style.width = '100%'; this.canvas.style.height = 'auto';
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, w); }
    this.camera.aspect = 1; this.camera.updateProjectionMatrix(); this.req();
  }
  req() { this.more = false; if (!this.raf && !this.hidden && this.ready) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  show(on) { this.hidden = !on; this.canvas.hidden = !on; if (on) { this.resize(); this.req(); } }
  liftFor(knight, dist) { const mo = this.opt.motion; return mo === 'slide' ? (knight ? 0.3 : 0.02) : mo === 'hop' ? 0.55 + dist * 0.05 : knight ? 0.85 : 0.32 + dist * 0.035; }
  lean(t, amt) {   // the piece tips slightly toward where it is going, like a hand carrying it
    const body = t.m.children[0], d = new THREE.Vector3().subVectors(t.b, t.a); if (!body || d.lengthSq() < 1e-6) return; if (t.motion === 'slide') amt *= 0.35;
    d.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -t.m.rotation.y); body.rotation.set(d.z * 0.16 * amt, 0, -d.x * 0.16 * amt);
  }
  ground(m) { const y = m.position.y; m.children.forEach((c) => { if (c.userData.contact) { c.position.y = 0.003 - y; c.material.opacity = Math.max(0.15, 0.85 - y * 0.9); } }); }
  loop() {
    this.raf = 0; const now = performance.now(); let busy = false;
    if (this.camAnim) {
      const A = this.camAnim, k = Math.min(1, (now - A.t0) / A.dur), e = ease(k);
      const sp = new THREE.Spherical(A.s0.radius + (A.r1 - A.s0.radius) * e, A.s0.phi + (A.p1 - A.s0.phi) * e, A.a0 + (A.a1 - A.a0) * e);
      this.camera.position.setFromSpherical(sp).add(this.target); this.camera.lookAt(this.target);
      if (k >= 1) { this.camAnim = null; A.end(); } else busy = true;
    }
    this.tweens = this.tweens.filter((t) => {
      const k = Math.max(0, Math.min(1, (now - t.t0) / t.dur)); let e, y, tip;
      if (t.hits) {   // a capture: draw back, rise, strike down on the square, rest
        const back = Math.min(1, k / 0.3), go = Math.max(0, Math.min(1, (k - 0.24) / (STRIKE - 0.24)));
        e = -0.09 / Math.max(1, t.a.distanceTo(t.b)) * 2 * Math.sin(back * Math.PI * 0.5) * (1 - go) + go * go * (1.6 * go - 0.6); y = t.lift * 1.25 * (Math.sin(back * Math.PI * 0.5) * 0.7 * (1 - go) + Math.sin(Math.PI * Math.pow(go, 0.9)) * 0.75); tip = go < 1 ? -1.3 * Math.sin(back * Math.PI * 0.5) * (1 - go) + 1.9 * go * (1 - go) * 2 : 0;
        if (go >= 1 && !t.struck) { t.struck = true; this.shock(t.b, t.m.userData.ch); this.settle(t, 1.5); }
      } else { e = ease(k); const u = Math.pow(k, 0.86); y = Math.sin(Math.PI * u) * t.lift; tip = Math.sin(Math.PI * e) * (1 - k * 0.6) * 1.2; }
      t.m.position.lerpVectors(t.a, t.b, e); t.m.position.y = Math.max(0, y); this.ground(t.m); if (!t.struck) this.lean(t, tip);
      if (k >= 1) { t.m.position.copy(t.b); this.ground(t.m); if (!t.struck) { this.lean(t, 0); if (t.motion === 'hop') this.fx.push({ kind: 'squash', m: t.m.children[0], t0: now, dur: 180 }); else this.settle(t, 0.6); } t.done && t.done(); return false; } busy = true; return true;
    });
    this.fx = this.fx.filter((f) => {
      if (f.kind === 'wait') { if (now >= f.at) { f.go(); return false; } busy = true; return true; }
      const k = Math.max(0, Math.min(1, (now - f.t0) / f.dur));
      if (f.kind === 'out') { const s = 1 - ease(k); f.m.scale.set(s, s, s); f.m.position.y = -0.25 * ease(k); if (k >= 1) { this.pieces.remove(f.m); return false; } }
      if (now >= f.t0 && f.kind === 'break') { if (!f.b) { f.b = breakPiece(f.m, f.dir); this.burst(f.m.userData.sq, f.w, 1); } f.b.at(k); if (k >= 1) { this.pieces.remove(f.m); return false; } }
      if (now >= f.t0 && f.kind === 'topple') {   // knocked over: tips on the edge of its foot, bounces once, sinks away
        const b = f.m.children[0], d = f.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -f.m.rotation.y), q = Math.min(1, k / 0.42), a = (q * q + (k > 0.42 ? -0.12 * Math.sin(Math.min(1, (k - 0.42) / 0.2) * Math.PI) : 0)) * 1.5, r = (this.st.radius[f.m.userData.ch.toLowerCase()] || 0.35) * 0.8, s = 1 - ease(Math.max(0, (k - 0.66) / 0.34));
        b.quaternion.setFromAxisAngle(new THREE.Vector3(d.z, 0, -d.x), a); b.position.set(d.x * r * (1 - Math.cos(a)), r * Math.sin(a) * 0.9, d.z * r * (1 - Math.cos(a))); f.m.position.copy(sqPos(f.m.userData.sq)).addScaledVector(f.dir, 0.62 * (1 - Math.pow(1 - Math.min(1, k / 0.5), 2))); f.m.scale.setScalar(Math.max(0.001, s)); f.m.children.forEach((c) => { if (c.userData.contact) c.visible = false; }); if (k >= 1) { this.pieces.remove(f.m); return false; }
      }
      if (f.kind === 'settle') { const w = Math.sin(k * Math.PI * 3) * (1 - k) * (1 - k) * f.k; f.m.rotation.set(f.d.z * w, 0, -f.d.x * w); if (k >= 1) { f.m.rotation.set(0, 0, 0); return false; } }
      if (f.kind === 'ring') { const q = 1 - Math.pow(1 - k, 3); f.m.scale.setScalar(0.6 + q * 1.9); f.m.material.opacity = (1 - k) * 0.85; if (k >= 1) { this.scene.remove(f.m); f.m.material.dispose(); return false; } }
      if (f.kind === 'squash') { const q = Math.sin(Math.PI * k) * 0.12; f.m.scale.set(1 + q * 0.5, 1 - q, 1 + q * 0.5); if (k >= 1) { f.m.scale.set(1, 1, 1); return false; } }
      if (f.kind === 'in') { f.m.scale.setScalar(Math.max(0.001, ease(k))); if (k >= 1) return false; }
      if (f.kind === 'burst') {
        const a = f.pts.geometry.attributes.position, dt = 1 / 60;
        for (let i = 0; i < f.vel.length; i++) { f.vel[i][1] -= 5.5 * dt; a.array[i * 3] += f.vel[i][0] * dt; a.array[i * 3 + 1] = Math.max(0.02, a.array[i * 3 + 1] + f.vel[i][1] * dt); a.array[i * 3 + 2] += f.vel[i][2] * dt; }
        a.needsUpdate = true; f.pts.material.opacity = 1 - k;
        if (k >= 1) { this.scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); return false; }
      }
      busy = true; return true;
    });
    if (this.controls.enabled && this.controls.update()) busy = true;
    if (this.yard) this.yard.update(now / 1000, 0, 0);
    this.draw(busy);
    this.frames = (this.frames || 0) + 1;
    if (busy) this.req();
  }
  // One picture. In a photo room, once nothing moves, keep adding pictures until the still photo is finished (js/photo_light.js).
  draw(busy) {
    const mir = () => { if (this.pmir) this.pmir.render(this.renderer, this.scene, this.camera, [this.boardGroup, this.ov, this.ground0]); };
    if (busy || !this.still || !this.composer || this.noStill) { if (this.still) this.still.reset(); mir(); if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera); if (!busy && this.still && !this.noStill) this.req(); return; }
    if (this.moved()) this.still.reset(); const C = this.composer;
    if (this.still.n === 2) this.tS = performance.now(); if (this.still.n === 12 && performance.now() - this.tS > 1200) return;   // slow graphics card: a shorter exposure this time (the first two include loading)
    this.still.step(() => { mir(); C.renderToScreen = false; C.render(); C.renderToScreen = true; return C.readBuffer.texture; }, this.camera, this.target, this.lamps, 0.028, (x, y) => this.nudge(x, y));
    if (!this.still.done) { this.more = true; this.raf = this.raf || requestAnimationFrame((t) => this.loop(t)); }
  }
  moved() { const m = !this.more; this.more = false; return m; }   // a redraw someone asked for (not our own next step) starts a new photo
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.controls.dispose(); if (this.mirror) this.mirror.dispose(); if (this.pmir) this.pmir.dispose(); if (this.still) this.still.dispose(); if (this.yard) this.yard.dispose(); this.renderer.dispose(); this.canvas.remove(); }
}
