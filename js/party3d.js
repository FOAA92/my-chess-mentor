// Party minigames in 3D (three.js): the stage for every game in party_games.js and party_more.js.
// Game units (x, y on a 12 by 12 field) map to three.js (x - 6, 0, y - 6). Two levels: phone (no shadows, no bloom,
// lighter pixel ratio) and full (shadows, image-based light, bloom). Fighters are the rigged Battle chess models with
// their shared animations; everything else is built in code so the pack stays small.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { makeRetargeter, restHeight, restBox } from './fighter_retarget.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { buildArena } from './arena3d.js';
import { dress } from './fighter_look.js';
import { createCloth } from './fighter_cloth.js';
import { SCRUB, GRADE } from './fight_passes.js';
import { applyLook, loadKit } from './fighter_kit.js';
import { HOOKS } from './party_more.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = {};
const load = (f) => (cache[f] ||= loader.loadAsync('assets/battle/' + f + '.glb'));
// Modelled props (tools/build_party_props.py). prop(name, pivot) gives a fresh copy whose origin is the chosen point of
// its bounding box: 'center', 'bottom' (centre of the base) or 'hinge' (back bottom edge, for the chest lid).
const loadProps = () => (cache.props ||= loader.loadAsync('assets/party/props.glb'));
function propKit(gltf) {
  if (!gltf) return null;
  gltf.scene.updateMatrixWorld(true);
  const box = {}; const B = new THREE.Box3();
  return function prop(name, pivot = 'center') {
    const src = gltf.scene.getObjectByName(name); if (!src) return null;
    const bb = box[name] ||= B.setFromObject(src).clone();
    const c = bb.getCenter(new THREE.Vector3()), at = pivot === 'bottom' ? new THREE.Vector3(c.x, bb.min.y, c.z) : pivot === 'hinge' ? new THREE.Vector3(c.x, bb.min.y, bb.min.z) : c;
    const copy = src.clone(true); copy.applyMatrix4(src.parent.matrixWorld); copy.position.sub(at);
    copy.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    const g = new THREE.Group(); g.add(copy); g.userData.size = bb.getSize(new THREE.Vector3()); return g;
  };
}
const FILE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
// The field stands in the same castle courtyard as the fights (js/arena3d.js). Night for the games with glowing parts.
const NIGHT = new Set(['gems', 'race', 'memory', 'paint', 'quickdraw', 'stopclock', 'laser', 'trail', 'rook', 'pong', 'dance', 'shells', 'tug', 'lance']);
// How far the courtyard lies below the field, and whether its floor is there at all (lava games have none).
const DROP = { sumo: -7, bridge: -4, stack: -4, lava: -1.3, tug: -1.6, default: -0.34 }, NOFLOOR = new Set(['lava', 'bridge', 'stack']);
// floors for pack two: grass (green felt with mown stripes), snow, a dark neon grid; anything else gets the chess board
const FLOOR = { golf: 'grass', soccer: 'grass', herd: 'grass', fishing: 'grass', mole: 'grass', snowball: 'snow', trail: 'grid', laser: 'grid', pong: 'grid', dance: 'grid', bridge: 'void', stack: 'void', darts: 'grass', cannon: 'grass' };
const PCOL = [0xb266ff, 0x34d6ff];
const ICOL = { speed: 0xffd84a, shield: 0x5ef0a8, freeze: 0x7fd8ff, magnet: 0xff6fb0, heavy: 0xff9a3c };
const ICON = { speed: '»', shield: '◆', freeze: '✱', magnet: 'U', heavy: '▼' };
const PAD = [0xff4d6d, 0x34d6ff, 0x5ef0a8, 0xffd84a];
const W2 = (x) => x - 6;

function canvasTex(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const glowTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const blobTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
function iconTex(ch, col) { return canvasTex(128, 128, (x) => { x.fillStyle = '#16131d'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#' + col.toString(16).padStart(6, '0'); x.lineWidth = 10; x.strokeRect(6, 6, 116, 116); x.fillStyle = x.strokeStyle; x.font = '700 78px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70); }); }
function labelSprite(text, col) {
  const t = canvasTex(256, 64, (x) => { x.font = '800 40px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 128, 34); x.fillStyle = col; x.fillText(text, 128, 34); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.6, 0.4, 1); s.renderOrder = 10; return s;
}
function lavaTexture() {
  const t = canvasTex(256, 256, (x) => { x.fillStyle = '#7a1600'; x.fillRect(0, 0, 256, 256); for (let k = 0; k < 160; k++) { const px = Math.random() * 256, py = Math.random() * 256; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, 30); g.addColorStop(0, 'rgba(255,190,60,.9)'); g.addColorStop(1, 'rgba(255,80,0,0)'); x.fillStyle = g; x.fillRect(px + ox - 30, py + oy - 30, 60, 60); } } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}
const mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.1 }, o));
const glowMat = (c, op = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, toneMapped: false });

export async function createStage(host, S, opts) {
  const full = !opts.lowGfx, F = opts.F, youIdx = opts.youIdx;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: full, powerPreference: full ? 'high-performance' : 'default' }); }
  catch (e) { throw e; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, full ? 2 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  if (full) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  renderer.domElement.className = 'bt-canvas'; host.prepend(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.5, 160);
  const arena = await buildArena(renderer, { mood: NIGHT.has(S.game) ? 'night' : 'dusk', full }); arena.light(scene);
  arena.group.position.set(0, DROP[S.game] ?? DROP.default, -5.2); arena.floor.visible = !NOFLOOR.has(S.game); arena.inlay.visible = false; arena.floor.position.z = 5; arena.floor.material.color.setScalar(S.game === 'sumo' ? 0.7 : 0.42);   // darker, so the field stands out
  { const c = arena.key; c.intensity *= 0.78; c.position.set(-5, 11, 9 + 5.2); c.target.position.set(0, 0, 5.2); if (full) { Object.assign(c.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9, near: 1, far: 34 }); c.shadow.camera.updateProjectionMatrix(); } arena.lighter(); }   // one sharp shadow over the whole field
  let composer = null;
  if (full) {
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }] = await Promise.all(['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass'].map((n) => import(`three/addons/postprocessing/${n}.js`)));
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 4 }));
      composer.addPass(new RenderPass(scene, cam)); composer.addPass(new ShaderPass(SCRUB)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.34, 0.5, 1.0)); composer.addPass(new OutputPass()); composer.addPass(new ShaderPass(GRADE)); composer.grade = composer.passes[composer.passes.length - 1];
    } catch (e) { composer = null; }
  }
  const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = full; m.receiveShadow = full; } }); return o; };
  const world = new THREE.Group(); scene.add(world);

  // ---------- floors ----------
  const texL = new THREE.TextureLoader();
  const wood = (n) => { const t = texL.load(`assets/textures/${n}_diff_1k.webp`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const oak = wood('oak'), walnut = wood('walnut');
  const sqL = mat(0xd9c7a6, { map: oak, roughness: 0.5 }), sqD = mat(0x6b4a33, { map: walnut, roughness: 0.5 });
  function board(n = 8, size = 12, y = 0) {
    const g = new THREE.Group(), s = size / n, geo = new THREE.BoxGeometry(s, 0.3, s);
    for (let c = 0; c < n; c++) for (let r = 0; r < n; r++) { const m = new THREE.Mesh(geo, (c + r) % 2 ? sqD : sqL); m.position.set(-size / 2 + s * (c + 0.5), y - 0.15, -size / 2 + s * (r + 0.5)); m.receiveShadow = full; g.add(m); }
    return g;
  }
  function frame(size = 12) {
    const g = new THREE.Group(), fm = mat(0x2a1f18, { map: walnut, roughness: 0.4 });
    for (const [x, z, w, d] of [[0, -size / 2 - 0.35, size + 1.4, 0.7], [0, size / 2 + 0.35, size + 1.4, 0.7], [-size / 2 - 0.35, 0, 0.7, size], [size / 2 + 0.35, 0, 0.7, size]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d), fm); m.position.set(x, -0.05, z); m.castShadow = m.receiveShadow = full; g.add(m);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w * (w > d ? 1 : 0.06) || 0.06, 0.04, d * (d > w ? 1 : 0.06) || 0.06), glowMat(0x9b5cff)); strip.position.set(x, 0.24, z); g.add(strip);
    }
    return g;
  }
  const G = S.game, dyn = {};
  if (G === 'sumo') {
    const plat = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 64), mat(0x2a2233, { roughness: 0.35, metalness: 0.3 }));
    disc.position.y = -0.25; disc.receiveShadow = full; plat.add(disc);
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.985, 64), mat(0xffffff, { map: canvasTex(512, 512, (x) => { for (let c = 0; c < 8; c++) for (let r = 0; r < 8; r++) { x.fillStyle = (c + r) % 2 ? '#5b3f2c' : '#d6c29e'; x.fillRect(c * 64, r * 64, 64, 64); } }), roughness: 0.5 }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.005; top.receiveShadow = full; plat.add(top);
    const rimR = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 8, 96), glowMat(0xb266ff)); rimR.rotation.x = Math.PI / 2; plat.add(rimR);
    world.add(plat); dyn.plat = plat;
    // the ring stands on a tall pillar, high above the courtyard
    const pil = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.9, 7, 40), mat(0x5a5058, { roughness: 0.85 }))); pil.position.y = -3.9; plat.add(pil); const cap = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.62, 0.9, 40), mat(0x6a5f66, { roughness: 0.8 }))); cap.position.y = -0.9; plat.add(cap);
  } else if (G === 'race') {
    const T = S.track, ring = new THREE.Mesh(new THREE.RingGeometry(T.rin, T.rout, 96, 1), mat(0x26232e, { roughness: 0.75 }));
    for (const lr of [(T.rin + T.rout) / 2]) for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2, m = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.4), glowMat(0xffffff, 0.55)); m.rotation.x = -Math.PI / 2; m.rotation.z = -a; m.position.set(Math.cos(a) * lr, 0.012, Math.sin(a) * lr); world.add(m); } ring.rotation.x = -Math.PI / 2; ring.receiveShadow = full; world.add(ring);
    const island = new THREE.Mesh(new THREE.CylinderGeometry(T.rin, T.rin, 0.4, 64), mat(0x2c4a2e, { roughness: 0.9 })); island.position.y = 0.2; island.receiveShadow = full; world.add(shadowy(island));
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(T.rout + 0.25, T.rout + 0.25, 0.6, 96, 1, true), mat(0x3a2e4f, { side: THREE.DoubleSide })); wall.position.y = 0.3; world.add(wall);
    const neon = new THREE.Mesh(new THREE.TorusGeometry(T.rout + 0.25, 0.03, 6, 128), glowMat(0x34d6ff)); neon.rotation.x = Math.PI / 2; neon.position.y = 0.6; world.add(neon);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.25, T.rout - T.rin), mat(0xffffff, { map: canvasTex(16, 64, (x) => { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#111' : '#fff'; x.fillRect(0, k * 8, 8, 8); x.fillStyle = k % 2 ? '#fff' : '#111'; x.fillRect(8, k * 8, 8, 8); } }) }));
    line.rotation.x = -Math.PI / 2; line.position.set(0, 0.01, -(T.rin + T.rout) / 2); world.add(line);
    const under = board(8, 16, -0.32); world.add(under);
    dyn.pads = S.pads.map((q) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (x) => { x.strokeStyle = '#ffd84a'; x.lineWidth = 9; for (const o of [16, 36]) { x.beginPath(); x.moveTo(12, o + 14); x.lineTo(32, o - 2); x.lineTo(52, o + 14); x.stroke(); } }), transparent: true, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; const a = Math.atan2(q.y - 6, q.x - 6); m.rotation.z = -a; m.position.set(W2(q.x), 0.02, W2(q.y)); world.add(m); return m; });
  } else if (G === 'lava') {
    const lavaT = lavaTexture();
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ map: lavaT, toneMapped: false, color: 0xb8a08c })); lava.rotation.x = -Math.PI / 2; lava.position.y = -1.2; world.add(lava); dyn.lavaT = lavaT;
    const lavaLight = new THREE.PointLight(0xff5a1a, full ? 40 : 25, 20); lavaLight.position.set(0, -0.5, 0); world.add(lavaLight);
    const geo = new THREE.BoxGeometry(1.42, 0.8, 1.42);
    dyn.tiles = S.tiles.map((t, k) => { const m = new THREE.Mesh(geo, ((k % 8) + ((k / 8) | 0)) % 2 ? sqD.clone() : sqL.clone()); m.position.set(-6 + (k % 8) * 1.5 + 0.75, -0.4, -6 + ((k / 8) | 0) * 1.5 + 0.75); m.castShadow = m.receiveShadow = full; world.add(m); return m; });
  } else if (G === 'tug') {
    for (const sx of [-1, 1]) { const b = board(4, 6, 0); b.position.x = sx * 4.5; world.add(b); }
    const pitT = lavaTexture(); pitT.repeat.set(1, 2.5); dyn.lavaT = pitT; const pit = new THREE.Mesh(new THREE.PlaneGeometry(3, 8), new THREE.MeshBasicMaterial({ map: pitT, toneMapped: false, color: 0xb8a08c })); pit.rotation.x = -Math.PI / 2; pit.position.y = -1.5; world.add(pit);
    const pl = new THREE.PointLight(0xff5a1a, 30, 12); pl.position.set(0, -0.8, 0); world.add(pl);
    dyn.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), mat(0xc9a26a, { roughness: 0.9 })); dyn.rope.rotation.z = Math.PI / 2; dyn.rope.position.y = 0.95; world.add(dyn.rope);
    dyn.flag = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.4, 4), glowMat(0xffd84a)); dyn.flag.rotation.x = Math.PI; world.add(dyn.flag);
    dyn.target = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 8, 48), glowMat(0xffffff, 0.85)); dyn.target.rotation.x = Math.PI / 2; dyn.target.position.set(0, 0.06, 0); world.add(dyn.target);
    dyn.beat = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), glowMat(0xb266ff)); dyn.beat.rotation.x = Math.PI / 2; world.add(dyn.beat);
  } else if (G === 'dig') {
    const sand = canvasTex(512, 512, (x) => { x.fillStyle = '#c8a46a'; x.fillRect(0, 0, 512, 512); for (let k = 0; k < 9000; k++) { x.fillStyle = `rgba(${90 + Math.random() * 80},${60 + Math.random() * 50},20,${Math.random() * 0.25})`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); } });
    const f = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 12), mat(0xffffff, { map: sand, roughness: 1 })); f.position.y = -0.15; f.receiveShadow = full; world.add(f); world.add(frame());
    dyn.holes = [];
  } else if (FLOOR[G] === 'grass' || FLOOR[G] === 'snow' || FLOOR[G] === 'grid') {
    const kind = FLOOR[G], tex = canvasTex(512, 512, (x) => {
      if (kind === 'grass') { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#2f6b34' : '#367a3b'; x.fillRect(0, k * 64, 512, 64); } for (let k = 0; k < 7000; k++) { x.fillStyle = `rgba(${20 + Math.random() * 40},${80 + Math.random() * 70},${30 + Math.random() * 30},0.35)`; x.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 3); } }
      else if (kind === 'snow') { x.fillStyle = '#aab6c8'; x.fillRect(0, 0, 512, 512); for (let k = 0; k < 5000; k++) { const v = 150 + Math.random() * 60; x.fillStyle = `rgba(${v},${v},${v + 10},0.5)`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); } }
      else { x.fillStyle = '#0d0b14'; x.fillRect(0, 0, 512, 512); x.strokeStyle = 'rgba(155,92,255,.55)'; x.lineWidth = 2; for (let k = 0; k <= 512; k += 32) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, 512); x.stroke(); x.beginPath(); x.moveTo(0, k); x.lineTo(512, k); x.stroke(); } }
    });
    const f = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 12), mat(0xffffff, { map: tex, roughness: kind === 'grid' ? 0.35 : 0.95, metalness: kind === 'grid' ? 0.3 : 0 })); f.position.y = -0.15; f.receiveShadow = full; world.add(f); world.add(frame());
  } else if (FLOOR[G] === 'void') {
    const pitT = lavaTexture(); pitT.repeat.set(3, 3); dyn.lavaT = pitT; const pit = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ map: pitT, toneMapped: false, color: 0x9a7a60 })); pit.rotation.x = -Math.PI / 2; pit.position.y = -4; world.add(pit);
  } else {
    world.add(board()); world.add(frame());
  }
  if (S.walls) { const wm = mat(0x4a3f5c, { roughness: 0.6 }); for (const w of S.walls) { const len = Math.hypot(w[2] - w[0], w[3] - w[1]) + 0.16, m = new THREE.Mesh(new THREE.BoxGeometry(w[0] === w[2] ? 0.16 : len, 0.7, w[0] === w[2] ? len : 0.16), wm); m.position.set(W2((w[0] + w[2]) / 2), 0.35, W2((w[1] + w[3]) / 2)); world.add(shadowy(m)); const cap = new THREE.Mesh(new THREE.BoxGeometry(w[0] === w[2] ? 0.17 : len, 0.03, w[0] === w[2] ? len : 0.17), glowMat(0x9b5cff, 0.8)); cap.position.copy(m.position); cap.position.y = 0.71; world.add(cap); } }
  if (S.grid) { dyn.tiles2 = S.grid.own.map((_, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.44), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 0.4, emissive: 0x000000 })); m.rotation.x = -Math.PI / 2; m.position.set(-6 + (k % 8) * 1.5 + 0.75, 0.012, -6 + ((k / 8) | 0) * 1.5 + 0.75); world.add(m); return m; }); }
  if (G === 'memory') dyn.pads = S.pads.map((q, k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 48), new THREE.MeshStandardMaterial({ color: PAD[k], emissive: PAD[k], emissiveIntensity: 0.15, roughness: 0.3 })); m.position.set(W2(q.x), 0.06, W2(q.y)); m.receiveShadow = full; world.add(m); return m; });
  if (G === 'hill') {
    dyn.zone = new THREE.Group(); const z1 = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 48), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.25, toneMapped: false }));
    const z2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 64), glowMat(0xffd84a)); z2.rotation.x = Math.PI / 2; z2.position.y = 0.05;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 6, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); beam.position.y = 3;
    dyn.zone.add(z1, z2, beam); world.add(dyn.zone);
    dyn.ghost = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 })); dyn.ghost.rotation.x = Math.PI / 2; dyn.ghost.position.y = 0.04; world.add(dyn.ghost);
  }
  if (G === 'shield') {
    const wm = mat(0x5a5262, { roughness: 0.85 });
    for (const [x, z, w, d] of [[0, -6.9, 14, 0.6], [0, 6.9, 14, 0.6], [-6.9, 0, 0.6, 14], [6.9, 0, 0.6, 14]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.6, d), wm); m.position.set(x, 0.8, z); world.add(shadowy(m)); }
  }

  // ---------- fighters ----------
  const [animG, propsG, ...fg] = await Promise.all([load('anims'), loadProps().catch(() => null), ...F.map((f) => load(({ cw: 'w', cb: 'b' }[f.pack] || f.pack || f.color) + '_' + FILE[f.type]))]);
  const prop = propKit(propsG);
  const kit = F.some((f) => f.look) ? await loadKit(loader) : null;
  const clips = Object.fromEntries(animG.animations.map((c) => [c.name, c]));
  // Champions HD (Your team = Champions): the same fighters as in the fights, with the shared clips retargeted to them.
  const champs = await Promise.all(F.map(async (f) => {
    if (f.pack !== 'cw' && f.pack !== 'cb') return null;
    try { const C = await import('./champions.js'); return await C.fighter(loader, f.pack, f.type, skClone); } catch (e) { return null; }
  }));
  const srcRig = champs.some(Boolean) ? skClone((await load('w_rook')).scene) : null;
  const SIZE = 1.22;   // drawn a little larger than their reach, so faces and armour can be seen
  const P = fg.map((g, i) => {
    const cs = champs[i];
    let root, look = null;
    if (cs) { const bx = restBox(cs), sc = restHeight(g.scene) * 1.04 / (bx.max.y - bx.min.y); cs.scale.setScalar(sc); cs.position.y = -bx.min.y * sc; root = cs; look = dress(cs, { army: F[i].pack === 'cw' ? 'w' : 'b', type: F[i].type, full }); }
    else root = applyLook(skClone(g.scene), F[i].look, kit);
    const obj = new THREE.Group(); obj.add(root); obj.scale.setScalar(SIZE);
    root.traverse((o) => { if (o.isMesh) { o.castShadow = full; o.frustumCulled = false; } });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 40), glowMat(PCOL[i], 0.9)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02;
    const base = new THREE.Group(); base.add(blob, ring); world.add(base); world.add(obj);
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 16), new THREE.MeshBasicMaterial({ color: 0x5ef0a8, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false })); bubble.position.y = 0.7; bubble.visible = false; obj.add(bubble);
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.2 })); ice.position.y = 0.75; ice.visible = false; obj.add(ice);
    let tag = null; if (i === youIdx) { tag = labelSprite('YOU', '#' + PCOL[i].toString(16)); tag.position.y = 2.45; obj.add(tag); }
    if (G === 'lance' && prop) { const l = prop('lance'); l.rotation.y = Math.PI; l.scale.setScalar(0.9); l.position.set(0.25, 0.95, 0.75); obj.add(l); }
    else if (G === 'lance') { const l = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.6, 10), mat(i ? 0x9ad9ff : 0xd8b8ff, { metalness: 0.6, roughness: 0.3 })); l.rotation.x = Math.PI / 2; l.position.set(0.25, 0.9, 0.9); obj.add(l); }
    const cloth = cs ? createCloth(obj, root, F[i].type) : null;
    const mixer = new THREE.AnimationMixer(root), acts = {};
    const rt = cs ? makeRetargeter(srcRig, cs, animG.animations) : null;
    const get = (n) => { if (!acts[n]) { const c = rt ? rt.clip(n) : clips[n]; if (c) acts[n] = mixer.clipAction(c); } return acts[n]; };
    return { obj, base, root, mixer, get, cur: null, key: '', bubble, ice, look, cloth, pop: 0, yaw: i ? -Math.PI / 2 : Math.PI / 2 };
  });
  function play(V, name, once, speed = 1) {
    const a = V.get(name) || V.get('Idle'); if (!a) return;
    if (V.cur === a && !once) { a.timeScale = speed; return; }
    a.reset(); a.enabled = true; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = !!once; a.timeScale = speed;
    if (V.cur && V.cur !== a) a.crossFadeFrom(V.cur, 0.12, false);
    a.play(); V.cur = a;
  }

  // ---------- props pools ----------
  const pool = new Map(), chests = [];   // object -> mesh, rebuilt per frame by key
  const gemGeo = new THREE.OctahedronGeometry(0.28, 0), starShape = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 0.14 : 0.32; (k ? starShape.lineTo.bind(starShape) : starShape.moveTo.bind(starShape))(Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
  const coinGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 24);
  const M = {
    gem: new THREE.MeshStandardMaterial({ color: 0x4ee6ff, emissive: 0x18a8c8, emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.15 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffc93c, emissive: 0xb07000, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.25 }),
    spikeWarn: new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.6, toneMapped: false }),
    spike: new THREE.MeshStandardMaterial({ color: 0xd0d4dc, metalness: 0.9, roughness: 0.25 }),
    ice: new THREE.MeshStandardMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.1 }),
    oil: new THREE.MeshStandardMaterial({ color: 0x0b0a10, roughness: 0.05, metalness: 0.4 }),
    goldGem: new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xc08000, emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.12, flatShading: true }),
    rock: new THREE.MeshStandardMaterial({ color: 0x3a2a22, emissive: 0xff4a10, emissiveIntensity: 0.6, roughness: 0.9, flatShading: true }),
  };
  const items = {}; for (const k of Object.keys(ICON)) items[k] = new THREE.MeshStandardMaterial({ map: iconTex(ICON[k], ICOL[k]), emissive: ICOL[k], emissiveIntensity: 0.25, roughness: 0.4 });
  function get(key, make) { let m = pool.get(key); if (!m) { m = make(); pool.set(key, m); world.add(m); } m.userData.seen = true; return m; }
  const ringW = (r, c, op = 0.8) => { const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m; };
  const ids = new WeakMap(); let nid = 0; const idOf = (o) => { if (!ids.has(o)) ids.set(o, ++nid); return ids.get(o); };

  // ---------- pack two: things the game lists in view(S) (party_extra_a.js and _b.js), built once per id ----------
  const VH = HOOKS[G] && HOOKS[G].view, matC = new Map();
  const colOf = (c) => (c === 'p0' ? PCOL[0] : c === 'p1' ? PCOL[1] : c ?? 0xffffff);
  const mC = (c, o = {}) => { const k = colOf(c) + JSON.stringify(o); let m = matC.get(k); if (!m) { m = o.glow ? glowMat(colOf(c), o.op ?? 1) : mat(colOf(c), o); matC.set(k, m); } return m; };
  const unit = { sph: new THREE.SphereGeometry(1, 24, 16), cyl: new THREE.CylinderGeometry(1, 1, 1, 28), box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CircleGeometry(1, 40), ring: new THREE.RingGeometry(0.82, 1, 40), cone: new THREE.ConeGeometry(1, 1, 20) };
  const beamGeo = new THREE.BoxGeometry(1, 0.04, 0.12).translate(0.5, 0, 0), laserGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 10).rotateZ(Math.PI / 2).translate(0.5, 0, 0);
  const mesh = (g, m) => shadowy(new THREE.Mesh(g, m));
  const flat = (g, m) => { const q = new THREE.Mesh(g, m); q.rotation.x = -Math.PI / 2; return q; };
  const ringTex = canvasTex(256, 256, (x) => { const cols = ['#f2efe6', '#1c1a22', '#e03e52', '#1c1a22', '#f2efe6', '#e03e52']; for (let k = 0; k < 6; k++) { x.fillStyle = cols[k]; x.beginPath(); x.arc(128, 128, 126 - k * 21, 0, 6.283); x.fill(); } x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(128, 128, 15, 0, 6.283); x.fill(); });
  const waterTex = canvasTex(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#1d5d8a'); g.addColorStop(1, '#13406a'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(255,255,255,.12)'; for (let k = 0; k < 40; k++) { x.beginPath(); const y = Math.random() * 256; x.moveTo(Math.random() * 256, y); x.lineTo(Math.random() * 256, y + 4); x.stroke(); } });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  function makeObj(o) {
    const g = new THREE.Group();
    switch (o.k) {
      case 'ball': g.add(mesh(unit.sph, o.glow ? mC(o.c, { emissive: colOf(o.glow), emissiveIntensity: 0.6, roughness: 0.3 }) : mC(o.c, { roughness: 0.35 }))); break;
      case 'mound': { const m = mesh(unit.sph, mC(0xb9c4d6, { roughness: 0.9 })); m.scale.set(1, 0.45, 1); g.add(m); for (let k = 0; k < 3; k++) { const b = mesh(unit.sph, mC(0xffffff, { roughness: 0.5 })); b.scale.setScalar(0.32); b.position.set(Math.cos(k * 2.1) * 0.45, 0.42, Math.sin(k * 2.1) * 0.45); g.add(b); } break; }
      case 'hole': { const m = flat(unit.disc, new THREE.MeshBasicMaterial({ color: 0x050407 })); m.position.y = 0.012; g.add(m); const r = flat(unit.ring, mC(0xdddddd, { roughness: 0.4 })); r.position.y = 0.013; r.scale.setScalar(1.15); g.add(r); break; }
      case 'flag': { const pole = mesh(unit.cyl, mC(0xdedede, { metalness: 0.6, roughness: 0.3 })); pole.scale.set(0.03, 1, 0.03); pole.position.y = 0.5; g.add(pole); const f = mesh(new THREE.PlaneGeometry(0.55, 0.34), new THREE.MeshStandardMaterial({ color: colOf(o.c), side: THREE.DoubleSide, emissive: colOf(o.c), emissiveIntensity: 0.3 })); f.position.set(0.28, 0.82, 0); g.add(f); g.userData.f = f; break; }
      case 'pillar': case 'tower': { const m = mesh(unit.cyl, mC(o.c, { roughness: 0.5, metalness: 0.2 })); m.position.y = 0.5; g.add(m); if (o.k === 'tower') { for (let k = 0; k < 6; k++) { const b = mesh(unit.box, mC(o.c, { roughness: 0.5 })); b.scale.set(0.22, 0.22, 0.22); const a = k * Math.PI / 3; b.position.set(Math.cos(a) * 0.85, 1.08, Math.sin(a) * 0.85); m.add(b); } const r = flat(unit.ring, glowMat(colOf(o.c), 0.9)); r.position.y = 0.02; r.scale.setScalar(1.6); g.add(r); } break; }
      case 'beam': g.add(new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: colOf(o.c), transparent: true, opacity: o.op ?? 1, toneMapped: false, depthWrite: false }))); break;
      case 'laser': { g.add(new THREE.Mesh(laserGeo, glowMat(colOf(o.c)))); const h = new THREE.Mesh(laserGeo, new THREE.MeshBasicMaterial({ color: colOf(o.c), transparent: true, opacity: 0.25, toneMapped: false, depthWrite: false })); h.scale.set(1, 3, 3); g.add(h); break; }
      case 'pad': { const m = flat(unit.disc, new THREE.MeshBasicMaterial({ color: colOf(o.c), transparent: true, opacity: o.op ?? 0.5, toneMapped: false, depthWrite: false })); m.position.y = 0.014; g.add(m); break; }
      case 'ring': { const m = flat(unit.ring, glowMat(colOf(o.c), 0.95)); m.position.y = 0.02; g.add(m); break; }
      case 'lamp': { const post = mesh(unit.cyl, mC(0x2a2433, { metalness: 0.5, roughness: 0.4 })); post.scale.set(0.12, 1, 0.12); post.position.y = 0.5; g.add(post); const bulb = new THREE.Mesh(unit.sph, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 0.2 })); bulb.position.y = 1.15; bulb.scale.setScalar(0.42); g.add(bulb); const L = new THREE.PointLight(0xffffff, 0, 8); L.position.y = 1.2; g.add(L); g.userData.bulb = bulb; g.userData.L = L; break; }
      case 'balloon': { const b = mesh(unit.sph, new THREE.MeshStandardMaterial({ color: colOf(o.c), roughness: 0.25, metalness: 0.05, emissive: colOf(o.c), emissiveIntensity: 0.15 })); b.scale.set(1, 1.15, 1); g.add(b); g.userData.b = b; const s = mesh(unit.cyl, mC(0xdddddd)); s.scale.set(0.01, 0.6, 0.01); s.position.y = -0.3; g.add(s); break; }
      case 'sheep': { const body = mesh(unit.sph, mC(0xb5b0a6, { roughness: 1 })); body.scale.set(0.42, 0.32, 0.3); body.position.y = 0.42; g.add(body); for (let k = 0; k < 7; k++) { const t = mesh(unit.sph, mC(0xc4c0b6, { roughness: 1 })); t.scale.setScalar(0.16); t.position.set((k % 4 - 1.5) * 0.18, 0.6, (k < 4 ? -0.1 : 0.1)); g.add(t); } const head = mesh(unit.sph, mC(0x2b2522)); head.scale.set(0.15, 0.14, 0.13); head.position.set(0.42, 0.5, 0); g.add(head); for (const [lx, lz] of [[0.2, 0.15], [0.2, -0.15], [-0.2, 0.15], [-0.2, -0.15]]) { const l = mesh(unit.cyl, mC(0x2b2522)); l.scale.set(0.04, 0.3, 0.04); l.position.set(lx, 0.15, lz); g.add(l); } break; }
      case 'coin': g.add(prop ? prop('coin') : mesh(coinGeo, M.gold)); break;
      case 'star': { const q = prop ? prop('star') : mesh(starGeo, M.gold); if (o.gold) q.scale.setScalar(1.3); g.add(q); break; }
      case 'gem': g.add(prop ? prop('gem') : mesh(gemGeo, M.gem)); break;
      case 'wallbit': { const m = new THREE.Mesh(unit.box, glowMat(colOf(o.c), 0.85)); m.scale.set(0.26, 0.5, 0.26); m.position.y = 0.25; g.add(m); break; }
      case 'pawn': { const base = mesh(unit.cyl, mC(o.c, { roughness: 0.35, metalness: 0.15 })); base.scale.set(0.24, 0.1, 0.24); base.position.y = 0.05; const body = mesh(unit.cone, mC(o.c, { roughness: 0.35 })); body.scale.set(0.16, 0.42, 0.16); body.position.y = 0.3; const head = mesh(unit.sph, mC(o.c, { roughness: 0.3 })); head.scale.setScalar(0.12); head.position.y = 0.56; g.add(base, body, head); break; }
      case 'water': { const m = flat(unit.disc, new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.92 })); m.scale.set(1, 0.5, 1); m.position.y = 0.01; g.add(m); g.userData.w = m; break; }
      case 'line': g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]), new THREE.LineBasicMaterial({ color: colOf(o.c) }))); break;
      case 'fish': { const b = mesh(unit.sph, mC(o.c, { roughness: 0.3, metalness: 0.4, emissive: colOf(o.c), emissiveIntensity: 0.2 })); b.scale.set(0.3, 0.14, 0.1); g.add(b); const t = mesh(unit.cone, mC(o.c)); t.scale.set(0.12, 0.16, 0.04); t.rotation.z = Math.PI / 2; t.position.x = -0.32; g.add(t); break; }
      case 'box': { const m = mesh(unit.box, mC(o.c, { roughness: 0.6 })); m.position.y = 0.5; g.add(m); const top = new THREE.Mesh(unit.box, glowMat(0x9b5cff, 0.7)); top.scale.set(1.01, 0.03, 1.01); top.position.y = 1.0; g.add(top); break; }
      case 'paddle': { const m = mesh(unit.box, mC(o.c, { roughness: 0.3, metalness: 0.3, emissive: colOf(o.c), emissiveIntensity: 0.35 })); m.position.y = 0.5; g.add(m); break; }
      case 'mole': { const b = mesh(unit.sph, mC(o.c, { roughness: 0.8 })); b.scale.set(0.34, 0.42, 0.34); b.position.y = 0.3; g.add(b); for (const ex of [-0.1, 0.1]) { const e = mesh(unit.sph, mC(0x111111)); e.scale.setScalar(0.045); e.position.set(ex, 0.52, 0.28); g.add(e); } const n = mesh(unit.sph, mC(0xff9ab0)); n.scale.setScalar(0.06); n.position.set(0, 0.44, 0.33); g.add(n); break; }
      case 'cannon': { const wheel = mesh(unit.cyl, mC(0x4a3424, { roughness: 0.8 })); wheel.scale.set(0.32, 0.12, 0.32); wheel.rotation.x = Math.PI / 2; wheel.position.y = 0.32; g.add(wheel); const piv = new THREE.Group(); piv.position.y = 0.45; const barrel = mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.1, 18).rotateZ(-Math.PI / 2).translate(0.45, 0, 0), mC(0x2a2a30, { metalness: 0.7, roughness: 0.35 })); piv.add(barrel); const band = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 20).rotateY(Math.PI / 2).translate(0.9, 0, 0), glowMat(colOf(o.c))); piv.add(band); g.add(piv); g.userData.piv = piv; break; }
      case 'meter': { const bg = new THREE.Mesh(unit.box, new THREE.MeshBasicMaterial({ color: 0x15121c })); bg.scale.set(1.2, 0.02, 0.16); g.add(bg); const fill = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0), glowMat(colOf(o.c))); fill.scale.set(1, 0.03, 0.12); fill.position.x = -0.6; g.add(fill); g.userData.fill = fill; break; }
      case 'arrowmark': { const sh = new THREE.Shape(); sh.moveTo(0.5, 0); sh.lineTo(-0.1, 0.42); sh.lineTo(-0.1, 0.16); sh.lineTo(-0.5, 0.16); sh.lineTo(-0.5, -0.16); sh.lineTo(-0.1, -0.16); sh.lineTo(-0.1, -0.42); sh.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }).rotateX(Math.PI / 2), glowMat(colOf(o.c))); g.add(m); g.userData.m = m; break; }
      case 'slab': { const m = mesh(unit.box, mC(o.c, { roughness: 0.4, metalness: 0.15, transparent: o.op != null, opacity: o.op ?? 1, emissive: colOf(o.c), emissiveIntensity: o.tint ? 0.18 : 0.06 })); g.add(m); g.userData.m = m; break; }
      case 'glass': { const m = new THREE.Mesh(unit.box, new THREE.MeshStandardMaterial({ color: colOf(o.c), transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.4 })); m.scale.set(o.w, 0.08, o.d); g.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(unit.box), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); e.scale.copy(m.scale); g.add(e); g.userData.m = m; break; }
      case 'cup': { const m = mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.9, 28, 1, true), new THREE.MeshStandardMaterial({ color: colOf(o.c), roughness: 0.55, side: THREE.DoubleSide })); m.position.y = 0.45; const top = mesh(new THREE.CircleGeometry(0.42, 28), mC(o.c, { roughness: 0.55 })); top.rotation.x = -Math.PI / 2; top.position.y = 0.9; const knob = mesh(unit.sph, mC(0xffd84a, { metalness: 0.6, roughness: 0.3 })); knob.scale.setScalar(0.1); knob.position.y = 0.98; g.add(m, top, knob); break; }
      case 'target': { const stand = mesh(unit.box, mC(0x3a2a1e)); stand.scale.set(0.2, 2.2, 0.2); stand.position.set(0, 1.1, 0.15); const face = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ map: ringTex, roughness: 0.6 })); face.rotation.x = -Math.PI / 2; face.position.y = 0.03; g.add(face); void stand; break; }
      case 'pin': { const m = mesh(unit.cyl, mC(0xd8d8e0, { metalness: 0.8, roughness: 0.2 })); m.scale.set(0.025, 0.5, 0.025); m.position.y = 0.25; m.rotation.x = 0.25; g.add(m); const f = new THREE.Mesh(unit.cone, glowMat(colOf(o.c))); f.scale.set(0.07, 0.16, 0.07); f.position.set(0, 0.52, -0.06); g.add(f); break; }
      default: g.add(mesh(unit.sph, mC(o.c)));
    }
    return g;
  }
  function view(t) {
    if (!VH) return;
    for (const o of VH(S, t)) {
      const g = get('v' + o.id, () => makeObj(o)), z = o.z || 0;
      g.position.set(W2(o.x), z, W2(o.y)); g.visible = !o.hide;
      if (o.k === 'ball') g.scale.setScalar(o.r);
      else if (o.k === 'pillar' || o.k === 'tower') g.scale.set(o.r, o.h, o.r);
      else if (o.k === 'box') g.scale.set(o.r * 2, o.h, o.r * 2);
      else if (o.k === 'paddle') g.scale.set(o.r * 2, o.h, o.len);
      else if (o.k === 'mound' || o.k === 'pad' || o.k === 'ring' || o.k === 'hole') g.scale.setScalar(o.r || 0.5);
      else if (o.k === 'water') g.scale.setScalar(o.r);
      else if (o.k === 'beam' || o.k === 'laser') { g.scale.set(o.len, 1, 1); g.rotation.y = -o.ang; }
      else if (o.k === 'flag') { g.scale.setScalar((o.h || 1.4) / 1.1); g.userData.f.rotation.y = Math.sin(t * 4) * 0.25; }
      else if (o.k === 'balloon') { g.scale.setScalar(o.r); g.position.y = z + o.r * 1.1 + 0.6; g.rotation.z = Math.sin(t * 2 + o.x) * 0.08; }
      else if (o.k === 'sheep' || o.k === 'fish') { if (o.ang != null && isFinite(o.ang)) g.rotation.y = -o.ang; if (o.k === 'fish') g.rotation.z = Math.sin(t * 20) * 0.4; }
      else if (o.k === 'coin' || o.k === 'star' || o.k === 'gem') { g.position.y = 0.45 + Math.sin(t * 3 + o.x) * 0.06; g.rotation.y = t * 2.4; }
      else if (o.k === 'lamp') { g.scale.setScalar(o.h / 1.6); g.userData.bulb.material.color.setHex(o.c); g.userData.bulb.material.emissive.setHex(o.c); g.userData.L.color.setHex(o.c); g.userData.L.intensity = o.c === 0x555060 ? 0 : (full ? 14 : 8) * (o.pulse ? 0.7 + 0.3 * Math.abs(Math.sin(o.pulse * Math.PI)) : 1); }
      else if (o.k === 'line') { const a = g.children[0].geometry.attributes.position; a.setXYZ(0, 0, 0, 0); a.setXYZ(1, W2(o.x2) - W2(o.x), (o.z2 || 0) - z, W2(o.y2) - W2(o.y)); a.needsUpdate = true; g.children[0].geometry.computeBoundingSphere(); }
      else if (o.k === 'cannon') { g.rotation.y = -o.ang; g.userData.piv.rotation.z = o.pitch; }
      else if (o.k === 'meter') { g.userData.fill.scale.x = Math.max(0.001, o.s * 1.2); g.position.y = 2.3; }
      else if (o.k === 'arrowmark') { g.rotation.y = -o.ang; g.scale.setScalar(o.s || 0.5); g.userData.m.material = mC(o.c, { glow: 1 }); }
      else if (o.k === 'slab') { g.scale.set(o.w, o.h, o.d); g.position.y = z + o.h / 2; }
      else if (o.k === 'glass') { g.userData.m.material.color.setHex(colOf(o.c)); }
      else if (o.k === 'mole') { g.position.y = z - 0.1; }
      else if (o.k === 'cup') g.position.y = z;
      else if (o.k === 'target') g.scale.setScalar(o.r);
    }
  }
  // ---------- particles ----------
  const sparks = []; const sGeo = new THREE.PlaneGeometry(1, 1);
  function burst(x, y, z, color, n = 12, sp = 4, size = 0.22) {
    for (let k = 0; k < n; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.position.set(W2(x), y, W2(z)); s.scale.setScalar(size); world.add(s);
      const a = Math.random() * 6.283, u = Math.random(); sparks.push({ s, v: new THREE.Vector3(Math.cos(a) * sp * u, 1.5 + Math.random() * sp, Math.sin(a) * sp * u), t: 0, life: 0.4 + Math.random() * 0.4, size });
    }
  }
  void sGeo;
  const flashL = new THREE.PointLight(0xffa060, 0, 10); world.add(flashL);
  let shake = 0, drift = 0;

  // ---------- camera ----------
  let vw = 1, vh = 1; const place = (x, z, d, se, ce) => { cam.position.set(x, d * se, z + d * ce); cam.lookAt(x, 0, z); cam.updateMatrixWorld(true); };
  function resize(w, h) {
    vw = w; vh = h; renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    if (composer) composer.setSize(w, h);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    // Come as close as the field allows: every corner stays in view, below the score and above the buttons.
    const port = w < h, el = (port ? 66 : 46) * Math.PI / 180, R = G === 'race' ? 6 : G === 'sumo' ? 5.4 : 6.75, top = port ? 0.66 : 0.7, low = port ? -0.62 : -0.93, p = new THREE.Vector3(), se = Math.sin(el), ce = Math.cos(el);
    const fits = (d) => { let z = 0; for (let k = 0; k < 14; k++) { place(0, z, d, se, ce); const y = p.set(R, 0, R).project(cam).y; z += (low - y) * -d * 0.32 * -1; if (Math.abs(low - y) < 0.004) break; } place(0, z, d, se, ce); let ok = true; for (const x of [-R, R]) for (const q of [-R, R]) { p.set(x, q < 0 ? 0.9 : 0, q).project(cam); if (Math.abs(p.x) > 0.97 || p.y > top) ok = false; } return ok ? z : null; };
    let a = 8, b = 60, z = 0; for (let k = 0; k < 18; k++) { const m = (a + b) / 2, q = fits(m); if (q === null) a = m; else { b = m; z = q; } }
    cam.userData = { d: b, z, se, ce }; scene.fog.near = b + 3; scene.fog.far = b + 48;
  }

  // ---------- frame ----------
  function draw(t, dt) {
    pool.forEach((m) => { m.userData.seen = false; });
    // players
    S.P.forEach((p, i) => {
      const V = P[i];
      V.obj.visible = V.base.visible = p.alive !== false;
      V.obj.position.set(W2(p.x), p.z || 0, W2(p.y)); V.base.position.set(W2(p.x), 0, W2(p.y)); V.base.visible = V.base.visible && !((p.z || 0) < -0.2);
      if (G === 'tug') V.yaw = i ? -Math.PI / 2 : Math.PI / 2;
      else { const sp = Math.hypot(p.vx, p.vy); if (sp > 0.4 || (Math.hypot(p.fx, p.fy) > 0.1 && (G === 'shield' || G === 'lance'))) { const want = Math.atan2(sp > 0.4 && G !== 'shield' ? p.vx : p.fx, sp > 0.4 && G !== 'shield' ? p.vy : p.fy); let d = want - V.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; V.yaw += d * Math.min(1, dt * 14); } }
      V.obj.rotation.y = V.yaw;
      const big = SIZE * (p.pow.heavy > 0 ? 1.25 : 1); V.pop = Math.max(0, V.pop - dt * 4); const sq = 1 + Math.sin(V.pop * Math.PI) * 0.18;
      V.obj.scale.set(big * (2 - sq), big * sq, big * (2 - sq));
      V.bubble.visible = !!p.pow.shield; V.ice.visible = p.frozen > 0;
      V.obj.visible = V.obj.visible && !(p.inv > 0 && Math.sin(t * 40) > 0.4 && p.stun <= 0);
      // animation
      if (S.done) play(V, S.result && ((S.result.winner === 'att') === (i === 0)) ? 'Cheer' : 'Death_B', S.result && ((S.result.winner === 'att') !== (i === 0)));
      else if (p.frozen > 0) V.mixer.timeScale = 0;
      else {
        V.mixer.timeScale = 1;
        if (p.stun > 0) play(V, 'Hit_A', false, 0.6);
        else if (p.dig > 0) play(V, '1H_Melee_Attack_Chop', false, 1.6);
        else if (G === 'tug') play(V, 'Block', false);
        else if (p.dashT > 0) play(V, 'Dodge_Forward', false, 1.4);
        else { const sp = Math.hypot(p.vx, p.vy); sp > 0.6 ? play(V, 'Running_A', false, Math.min(1.6, 0.5 + sp / 4.2)) : play(V, 'Idle', false); }
      }
      V.mixer.update(dt); if (V.cloth) V.cloth.update(dt, false); if (V.look) V.look.flash(p.stun > 0 ? Math.max(0, Math.sin(t * 16)) * 0.5 : 0);
      if (p.stun > 0 && p.frozen <= 0) for (let k = 0; k < 3; k++) { const s = get(`stun${i}_${k}`, () => new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowMat(0xffe066))); const a = t * 6 + k * 2.09; s.position.set(W2(p.x) + Math.cos(a) * 0.35, 1.65, W2(p.y) + Math.sin(a) * 0.35); }
      if (p.pow.speed > 0 || p.boost > 0) { if (Math.random() < 0.5) burst(p.x, 0.15, p.y, 0xffd84a, 1, 0.5, 0.18); }
      if (p.pow.magnet > 0) { const m = get('mag' + i, () => ringW(3.2, 0xff6fb0, 0.35)); m.position.set(W2(p.x), 0.04, W2(p.y)); }
      if (G === 'dig') { const m = get('heat' + i, () => ringW(0.75, 0xffffff, 0.9)); m.position.set(W2(p.x), 0.04, W2(p.y)); const h = p.heat || 0; m.material.color.setRGB(0.3 + 0.7 * h, 0.4 + 0.2 * (1 - h), 1 - h); m.scale.setScalar(1 + 0.15 * Math.sin(t * (4 + 14 * h))); }
    });
    // items
    for (const it of S.items) { const m = get('it' + idOf(it), () => { const box = shadowy(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), items[it.kind])); if (!prop) return box; box.scale.setScalar(0.8); const g = new THREE.Group(), f = prop('item_frame'); f.scale.setScalar(0.92); g.add(box, f); return g; }); m.position.set(W2(it.x), 0.75 + Math.sin(t * 3) * 0.12, W2(it.y)); m.rotation.y = t * 1.5; m.visible = !(it.life - it.age < 2 && Math.sin(t * 18) > 0); }
    // game objects
    for (const g of S.gems || []) { const m = get('g' + idOf(g), () => { if (!prop) return shadowy(new THREE.Mesh(gemGeo, g.v > 1 ? M.gold : M.gem)); const q = prop('gem'); if (g.v > 1) q.traverse((o) => { if (o.isMesh) o.material = M.goldGem; }); return q; }); const gs = (g.v > 1 ? 1.35 : 1) * (prop ? 1.15 : 1); m.scale.set(gs, gs * (prop ? 1 : 1.5), gs); m.position.set(W2(g.x), 0.45 + Math.sin(t * 3 + g.x) * 0.08, W2(g.y)); m.rotation.y = t * 2; }
    for (const st of S.stars || []) { const m = get('s' + idOf(st), () => (prop ? prop('star') : shadowy(new THREE.Mesh(starGeo, M.gold)))); m.position.set(W2(st.x), 0.5, W2(st.y)); m.rotation.y = t * 2.4; }
    for (const c of S.coins || []) { const m = get('c' + idOf(c), () => (prop ? prop('coin') : shadowy(new THREE.Mesh(coinGeo, M.gold)))); m.position.set(W2(c.x), 0.45, W2(c.y)); if (prop) m.rotation.set(0, t * 3, 0); else m.rotation.set(Math.PI / 2, 0, t * 3); }
    for (const tr of S.traps || []) {
      const k = idOf(tr);
      if (tr.kind === 'ice') { const m = get('ice' + k, () => { const q = new THREE.Mesh(new THREE.CircleGeometry(tr.r, 40), M.ice); q.rotation.x = -Math.PI / 2; return q; }); m.position.set(W2(tr.x), 0.02, W2(tr.y)); m.material.opacity = tr.warn > 0 ? 0.2 + 0.2 * Math.sin(t * 20) : 0.55; continue; }
      const w = get('sw' + k, () => ringW(tr.r, 0xff3355)); w.position.set(W2(tr.x), 0.03, W2(tr.y)); w.visible = tr.warn > 0 ? Math.sin(t * 22) > 0 : true; w.material.opacity = tr.warn > 0 ? 0.9 : 0.4;
      const sp = get('sp' + k, () => { if (prop) { const g = prop('spikes', 'bottom'); g.scale.setScalar(tr.r / 0.5 * 0.85); return g; } const g = new THREE.Group(); for (let j = 0; j < 7; j++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 8), M.spike); const a = j * 0.9, d = j ? tr.r * 0.55 : 0; c.position.set(Math.cos(a) * d, 0.3, Math.sin(a) * d); g.add(shadowy(c)); } return g; });
      sp.position.set(W2(tr.x), tr.warn > 0 ? -0.7 : Math.min(0, -0.7 + (2.6 - tr.live) * 6), W2(tr.y));
    }
    for (const mt of S.meteors || []) {
      const k = idOf(mt), f = 1 - mt.warn;
      const r = get('mr' + k, () => ringW(mt.r, 0xff4d6d)); r.position.set(W2(mt.x), 0.03, W2(mt.y)); r.scale.setScalar(0.4 + 0.6 * f);
      const rock = get('mk' + k, () => (prop ? prop('meteor') : shadowy(new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), M.rock)))); rock.position.set(W2(mt.x) - (1 - f) * 3, 0.4 + (1 - f) * 12, W2(mt.y) - (1 - f) * 2); rock.rotation.set(t * 3, t * 2, 0);
      if (Math.random() < 0.6) burst(mt.x - (1 - f) * 3 + 6 - 6, 0.4 + (1 - f) * 12, mt.y - (1 - f) * 2, 0xff8a3c, 1, 0.3, 0.35);
    }
    if (view) view(t);
    if (dyn.tiles2) S.grid.own.forEach((o, k) => { const m = dyn.tiles2[k]; m.material.opacity = o < 0 ? 0 : 0.78; if (o >= 0) { m.material.color.setHex(PCOL[o]); m.material.emissive.setHex(PCOL[o]); m.material.emissiveIntensity = 0.25; } });
    if (FLOOR[G] === 'void' && dyn.lavaT) dyn.lavaT.offset.set(t * 0.01, t * 0.007);
    if (G === 'sumo') dyn.plat.scale.set(S.ring.r, 1, S.ring.r);
    if (G === 'lava') { dyn.lavaT.offset.set(t * 0.02, t * 0.013); S.tiles.forEach((tl, k) => { const m = dyn.tiles[k], y = tl.st === 'sunk' ? -2.2 : tl.st === 'rise' ? -0.4 - 1.8 * (tl.t / 0.6) : tl.st === 'warn' ? -0.4 + Math.sin(t * 30) * 0.03 : -0.4; m.position.y += (y - m.position.y) * Math.min(1, dt * 10); m.material.emissive = m.material.emissive || new THREE.Color(); m.material.emissive.setHex(tl.st === 'warn' ? 0xff2200 : 0x000000); m.material.emissiveIntensity = tl.st === 'warn' ? 0.6 + 0.4 * Math.sin(t * 20) : 0; }); }
    if (G === 'race') { for (const o of S.oil) { const m = get('oil' + idOf(o), () => { const q = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), M.oil); q.rotation.x = -Math.PI / 2; return q; }); m.position.set(W2(o.x), 0.015, W2(o.y)); } dyn.pads.forEach((m, k) => { m.material.opacity = 0.6 + 0.4 * Math.sin(t * 6 + k); }); }
    if (G === 'tug') {
      const a = S.P[0].x, b = S.P[1].x; dyn.rope.scale.y = (b - a); dyn.rope.position.x = W2((a + b) / 2); dyn.flag.position.set(W2((a + b) / 2), 1.25, 0);
      const n = Math.round((S.t - 1.2) / S.beat), bt = 1.2 + n * S.beat, next = bt >= S.t ? bt : bt + S.beat, f = Math.max(0, Math.min(1, (next - S.t) / S.beat));
      dyn.beat.scale.setScalar(0.45 + f * 1.6); dyn.beat.position.set(0, 0.07, 0); dyn.lavaT.offset.set(0, t * 0.03);
      dyn.beat.material.color.setHex((Math.round((next - 1.2) / S.beat) % 12 === 0) ? 0xffd84a : 0xb266ff);
    }
    if (G === 'bomb' && S.bomb) {
      const b = S.bomb, m = get('bomb', () => { if (prop) { const g = prop('bomb'); g.traverse((o) => { if (o.isMesh && o.material.name === 'bomb_shell') { o.material = o.material.clone(); o.material.emissive.setHex(0xff2200); o.material.emissiveIntensity = 0; g.userData.s = o; } }); if (g.userData.s) return g; } const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), new THREE.MeshStandardMaterial({ color: 0x15131a, roughness: 0.35, metalness: 0.4, emissive: 0xff2200, emissiveIntensity: 0 })); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.25), mat(0x8a6a3a)); f.position.y = 0.38; g.add(shadowy(s), f); g.userData.s = s; return g; });
      m.visible = b.holder >= 0;
      if (b.holder >= 0) { const h = S.P[b.holder]; m.position.set(W2(h.x), 2.1, W2(h.y)); const rate = 2 + 16 * (1 - b.fuse / b.max); m.userData.s.material.emissiveIntensity = Math.sin(t * rate) > 0 ? 1.2 : 0; m.scale.setScalar(1 + 0.1 * Math.max(0, Math.sin(t * rate))); if (Math.random() < 0.5) burst(h.x, 2.6, h.y, 0xffc060, 1, 0.6, 0.12); }
    }
    if (G === 'dig') for (const h of dyn.holes) h.material.opacity = Math.max(0, h.material.opacity - dt * 0.02);
    if (G === 'shield') for (const a of S.arrows) {
      const k = idOf(a);
      const line = get('al' + k, () => { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 18), new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.5, toneMapped: false, depthWrite: false })); q.rotation.x = -Math.PI / 2; return q; });
      line.visible = a.warn > 0; line.position.set(W2(a.x + a.dx * 9), 0.05, W2(a.y + a.dy * 9)); line.rotation.z = -Math.atan2(a.dx, a.dy) + Math.PI;
      const ar = get('aa' + k, () => { if (prop) { const g = prop('arrow'); g.children[0].rotation.y += Math.PI; if (a.v > 1) g.traverse((o) => { if (o.isMesh && o.material.name === 'steel') o.material = M.gold; }); return g; } const g = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9), mat(0x8a6a3a)); sh.rotation.x = Math.PI / 2; const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), a.v > 1 ? M.gold : M.spike); tip.rotation.x = Math.PI / 2; tip.position.z = 0.5; g.add(sh, tip); return g; });
      ar.position.set(W2(a.x), 0.9, W2(a.y)); ar.rotation.y = Math.atan2(a.dx, a.dy); ar.visible = a.warn <= 0;
    }
    if (G === 'memory') dyn.pads.forEach((m, k) => { const lit = S.mem.lit === k; m.material.emissiveIntensity += ((lit ? 2.2 : 0.15) - m.material.emissiveIntensity) * Math.min(1, dt * 18); m.position.y = lit ? 0.12 : 0.06; });
    if (G === 'hill') { dyn.zone.position.set(W2(S.zone.x), 0, W2(S.zone.y)); dyn.zone.scale.set(S.zone.r, 1, S.zone.r); dyn.ghost.position.set(W2(S.nextZone.x), 0.04, W2(S.nextZone.y)); dyn.ghost.scale.setScalar(S.zone.r); dyn.ghost.visible = S.moveAt - S.t < 2 && Math.sin(t * 10) > -0.3; }
    for (let k = chests.length - 1; k >= 0; k--) {
      const ch = chests[k]; ch.t += dt; const u = ch.t;
      ch.g.position.y = Math.min(0, -0.4 + u * 2.4);
      ch.hinge.rotation.x = -Math.min(1.9, Math.max(0, (u - 0.25) * 7));
      const s = Math.min(1, Math.max(0, (u - 0.35) * 4)); ch.gem.scale.setScalar(Math.max(0.01, s)); ch.gem.position.y = 0.3 + s * 0.6; ch.gem.rotation.y = u * 4;
      if (u > 1.6) { const f = 1 - (u - 1.6) / 0.4; ch.g.scale.setScalar(Math.max(0.01, f)); }
      if (u > 2) { world.remove(ch.g); chests.splice(k, 1); }
    }
    if (trophy) { trophy.rotation.y += dt * 2.2; trophy.position.y = 2.2 + Math.sin(t * 3) * 0.08; }
    pool.forEach((m, key) => { if (!m.userData.seen) { world.remove(m); pool.delete(key); } });
    // particles
    for (let k = sparks.length - 1; k >= 0; k--) { const p = sparks[k]; p.t += dt; if (p.t > p.life) { world.remove(p.s); p.s.material.dispose(); sparks.splice(k, 1); continue; } p.v.y -= 9 * dt; p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar(p.size * (1 - p.t / p.life)); }
    flashL.intensity = Math.max(0, flashL.intensity - dt * 160);
    // camera
    const u = cam.userData, d = u.d || 18; shake = Math.max(0, shake - dt * 1.6);
    const live = S.P.filter((p) => p.alive !== false), fx = live.length ? live.reduce((n, p) => n + W2(p.x), 0) / live.length : 0; drift += (fx * 0.1 - drift) * Math.min(1, dt * 2);   // leans a little toward the action
    place(drift, u.z || 0, d, u.se || 0.72, u.ce || 0.69); cam.position.x += (Math.random() - 0.5) * shake * 0.6; cam.position.y += (Math.random() - 0.5) * shake * 0.6;
    arena.update(t, dt, 0); arena.key.position.x = -5; if (composer) { composer.grade.uniforms.t.value = t % 10; composer.grade.uniforms.hit.value = Math.max(0, shake - 0.3) * 1.2; }
    if (composer) composer.render(); else renderer.render(scene, cam);
  }
  function event(e) {
    const c = e.i != null ? PCOL[e.i] : 0xffffff;
    if (e.k === 'gem') {
      burst(e.x, 0.6, e.y, e.v > 1 ? 0xffc93c : c, e.v > 1 ? 18 : 9, 3.2); if (e.i != null) P[e.i].pop = 1;
      if (G === 'dig' && prop) {   // a chest rises out of the hole and springs open
        const g = new THREE.Group(), base = prop('chest_base', 'bottom'), hinge = new THREE.Group(), lid = prop('chest_lid', 'hinge');
        const sz = base.userData.size; hinge.position.set(0, sz.y, -sz.z / 2); hinge.add(lid); g.add(base, hinge);
        const gem = prop('gem'); gem.position.y = 0.3; gem.scale.setScalar(0.01); if (e.v > 1) gem.traverse((o) => { if (o.isMesh) o.material = M.goldGem; }); g.add(gem);
        g.position.set(W2(e.x), -0.4, W2(e.y)); g.rotation.y = Math.random() * 0.6 - 0.3; world.add(g); chests.push({ g, hinge, gem, t: 0 });
      }
    }
    else if (e.k === 'power') { burst(e.x, 0.8, e.y, ICOL[e.kind] || 0xffffff, 18, 4); if (e.i != null) P[e.i].pop = 1; }
    else if (e.k === 'block') burst(e.x, 0.9, e.y, 0x5ef0a8, 12, 3);
    else if (e.k === 'bump' || e.k === 'hit' || e.k === 'spike') { burst(e.x, 0.9, e.y, 0xff4d6d, 14, 4); shake = Math.max(shake, 0.35); }
    else if (e.k === 'boom') { burst(e.x, 0.5, e.y, 0xff8a3c, 26, 6, 0.4); flashL.position.set(W2(e.x), 1, W2(e.y)); flashL.intensity = full ? 80 : 50; shake = Math.max(shake, 0.5); }
    else if (e.k === 'fall') { burst(e.x, 0.3, e.y, G === 'lava' ? 0xff6a00 : c, 22, 5, 0.35); shake = Math.max(shake, 0.45); }
    else if (e.k === 'dig') { if (G === 'dig') { const h = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), new THREE.MeshBasicMaterial({ color: 0x3a2510, transparent: true, opacity: 0.8 })); h.rotation.x = -Math.PI / 2; h.position.set(W2(e.x), 0.012, W2(e.y)); world.add(h); dyn.holes.push(h); if (dyn.holes.length > 30) world.remove(dyn.holes.shift()); } burst(e.x, 0.3, e.y, 0xc8a46a, 10, 2.5); }
    else if (e.k === 'pass') { burst(e.x, 2, e.y, 0xffc060, 12, 3); P[e.i].pop = 1; }
    else if (e.k === 'pull') { burst(e.x, 1, e.y, e.label === 'Perfect' ? 0xffd84a : c, e.label === 'Perfect' ? 12 : 6, 2.5); P[e.i].pop = 0.6; }
    else if (e.k === 'pad' || e.k === 'tick' || e.k === 'lap') burst(e.x, 0.3, e.y, c, 6, 2);
    else if (e.k === 'slip') burst(e.x, 0.2, e.y, 0x55506a, 10, 2);
  }
  // The winner's trophy: spins above the winner while the result shows.
  let trophy = null;
  function win(i) { if (!prop || !P[i]) return; trophy = prop('trophy', 'bottom'); trophy.scale.setScalar(0.9); P[i].obj.add(trophy); trophy.position.y = 2.2; }
  function dispose() { arena.dispose(); P.forEach((V) => { if (V.cloth) V.cloth.dispose(); if (V.look) V.look.dispose(); }); if (composer) composer.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); }
  return { draw, event, resize, dispose, win };
}
