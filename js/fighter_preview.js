// My Chess Mentor: a turning 3D preview of a fighter for the My fighters workshop (Arena). Loads the base body, the
// shared moves and the kit parts once, then re-dresses on every change. Stops drawing when the canvas leaves the page.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { applyLook, loadKit } from './fighter_kit.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const FILE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const cache = {};
const load = (f) => (cache[f] ||= loader.loadAsync('assets/battle/' + f + '.glb'));
const MOVES = { idle: '2H_Melee_Idle', attack: '1H_Melee_Attack_Chop', cheer: 'Cheer', block: 'Blocking' };

export async function createPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  cam.position.set(0, 1.75, 6.4); cam.lookAt(0, 1.2, 0);
  try { const h = await new HDRLoader().loadAsync('assets/env/studio_512.hdr'); h.mapping = THREE.EquirectangularReflectionMapping; scene.environment = h; scene.environmentIntensity = 0.8; } catch (e) { /* lights below still work */ }
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9a6cff, 2.0); rim.position.set(-3, 2, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), new THREE.MeshStandardMaterial({ color: 0x1a1622, roughness: 0.6, metalness: 0.2 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.02, 8, 96), new THREE.MeshBasicMaterial({ color: 0xb266ff, toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.01; scene.add(ring);
  const [animG, kit] = await Promise.all([load('anims'), loadKit(loader)]);
  const clips = Object.fromEntries(animG.animations.map((c) => [c.name, c]));
  let holder = null, mixer = null, move = 'idle', live = true, last = performance.now(), yaw = 0.6, token = 0;
  function size() { const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  async function show(look) {
    const my = ++token, g = await load(look.base + '_' + FILE[look.piece]); if (my !== token) return;
    if (holder) scene.remove(holder);
    const root = applyLook(skClone(g.scene), look, kit); root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    holder = new THREE.Group(); holder.add(root); holder.rotation.y = yaw; scene.add(holder);
    mixer = new THREE.AnimationMixer(root); play(move);
  }
  function play(m) { move = m; if (!mixer) return; mixer.stopAllAction(); const c = clips[MOVES[m]] || clips.Idle; if (c) { const a = mixer.clipAction(c); a.reset().play(); if (m !== 'idle') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = false; mixer.addEventListener('finished', () => play('idle'), { once: true }); } } }
  function frame(t) {
    if (!live) return; if (!canvas.isConnected) { dispose(); return; }
    const dt = Math.min(0.05, (t - last) / 1000); last = t; yaw += dt * 0.5; if (holder) holder.rotation.y = yaw;
    if (mixer) mixer.update(dt); size(); renderer.render(scene, cam); requestAnimationFrame(frame);
  }
  function dispose() { live = false; renderer.dispose(); }
  requestAnimationFrame(frame);
  return { show, play, dispose };
}
