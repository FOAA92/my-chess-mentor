// The fight arena: a castle courtyard with a chessboard floor, a colonnade, giant chess statues, banners, fire bowls,
// mist and a sky. Everything is built in code (no files, no download). Two moods: 'dusk' (fights on light squares) and
// 'night' (dark squares). Level 'phone' keeps the same place with fewer parts, no extra lights and smaller textures.
// How it is lit, and why: a fighter must stand out from the stage at a glance. So the stage is kept darker and hazier
// than the fighters, the bright part of the sky sits behind them, and two strong lights from behind draw their edges.
import * as THREE from 'three';
import { fallbackStyle, loadStyle } from './board3d_assets.js';

const MOODS = {
  dusk: { zenith: 0x1b1a3e, mid: 0x6a3f63, horizon: 0xf0935a, sun: 0xffd9a0, fog: 0x86606a, key: 0xfff0de, keyI: 3.6, rimL: 0xffb27a, rimLI: 3.0, rimR: 0x9a86ff, rimRI: 2.2, sky: 0xb9a3c9, ground: 0x4a3230, hemi: 0.95, stoneA: [112, 100, 92], stoneB: [44, 38, 46], wall: [128, 112, 104], sunPos: [0.16, 0.13, -1], cloud: 0.55, env: 0.75, haze: 0xffa56b },
  night: { zenith: 0x050816, mid: 0x13224a, horizon: 0x2c5688, sun: 0xb9d4ff, fog: 0x223856, key: 0xe6ecff, keyI: 3.5, rimL: 0x86bcff, rimLI: 3.0, rimR: 0xff9a5c, rimRI: 1.9, sky: 0x8aa6d6, ground: 0x2a2230, hemi: 0.95, stoneA: [92, 98, 114], stoneB: [32, 34, 48], wall: [92, 98, 114], sunPos: [-0.2, 0.2, -1], cloud: 0.6, env: 0.7, haze: 0x7fb4ff },
};

// ---------- small tools ----------
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// Smooth noise that repeats at the edges, several sizes added together. Values about 0 to 1.
function noise(size, cell, octaves, seed) {
  const out = new Float32Array(size * size); let amp = 0.5;
  for (let o = 0; o < octaves; o++) {
    const n = cell << o, r = rng(seed + o * 77), g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r();
    const k = n / size;
    for (let y = 0; y < size; y++) {
      const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), a = (y0 % n) * n, b = ((y0 + 1) % n) * n;
      for (let x = 0; x < size; x++) { const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), xa = x0 % n, xb = (x0 + 1) % n;
        const p = g[a + xa] + (g[a + xb] - g[a + xa]) * sx, q = g[b + xa] + (g[b + xb] - g[b + xa]) * sx; out[y * size + x] += (p + (q - p) * sy) * amp; }
    }
    amp *= 0.5;
  }
  return out;
}
function canvasOf(size, data) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size); im.data.set(data); x.putImageData(im, 0, 0); return c; }
function texOf(size, data, srgb, rep) { const t = new THREE.CanvasTexture(canvasOf(size, data)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 8; return t; }

// Stone in three pictures: colour, surface bumps and shine. cells > 0 cuts it into slabs, coloured like a chessboard.
function stone(size, { cells = 0, a, b = a, rep = [1, 1], seed = 1, bump = 1.6, wet = 0.35 }) {
  const n1 = noise(size, 4, 5, seed), n2 = noise(size, 24, 3, seed + 9), h = new Float32Array(size * size);
  const col = new Uint8ClampedArray(size * size * 4), nor = new Uint8ClampedArray(size * size * 4), rou = new Uint8ClampedArray(size * size * 4), s = cells ? size / cells : size;
  const tone = Array.from({ length: Math.max(1, cells * cells) }, rng(seed + 5));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, k = i * 4, v = n1[i], w = n2[i]; let edge = 1, C = a, t = 0.5;
    if (cells) {
      const cx = (x / s) | 0, cy = (y / s) | 0, ex = Math.min(x % s, s - 1 - (x % s)), ey = Math.min(y % s, s - 1 - (y % s));
      const e = Math.min(ex, ey) + (w - 0.45) * s * 0.012; edge = Math.min(1, Math.max(0, (e - s * 0.004) / (s * 0.014))); C = (cx + cy) % 2 ? b : a; t = tone[cy * cells + cx];
    }
    const crack = 1 - 0.3 * Math.max(0, 1 - Math.abs(v - 0.5) / 0.012) * Math.max(0, Math.min(1, (w - 0.45) * 6));
    h[i] = edge * 0.3 + v * 0.34 + w * 0.2 + (crack - 1) * 0.25 + t * 0.05;
    const shade = (0.62 + v * 0.55 + (w - 0.45) * 0.35 + (t - 0.5) * 0.22) * (0.32 + 0.68 * edge) * crack;
    col[k] = C[0] * shade; col[k + 1] = C[1] * shade; col[k + 2] = C[2] * shade; col[k + 3] = 255;
    const r = 0.86 - wet * Math.max(0, Math.min(1, (0.62 - v) * 3.2)) * edge + (w - 0.45) * 0.25;
    rou[k] = 255; rou[k + 1] = Math.max(60, Math.min(255, r * 255)); rou[k + 2] = 0; rou[k + 3] = 255;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, k = i * 4, l = h[y * size + (x + size - 1) % size], r = h[y * size + (x + 1) % size], u = h[((y + size - 1) % size) * size + x], d = h[((y + 1) % size) * size + x];
    const nx = (l - r) * bump * size / 128, ny = (d - u) * bump * size / 128, m = 1 / Math.hypot(nx, ny, 1);
    nor[k] = (nx * m * 0.5 + 0.5) * 255; nor[k + 1] = (ny * m * 0.5 + 0.5) * 255; nor[k + 2] = (m * 0.5 + 0.5) * 255; nor[k + 3] = 255;
  }
  return { map: texOf(size, col, true, rep), normalMap: texOf(size, nor, false, rep), roughnessMap: texOf(size, rou, false, rep) };
}
function soft(size, stops) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, a]) => g.addColorStop(o, a)); x.fillStyle = g; x.fillRect(0, 0, size, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

const NOISE_GLSL = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;

// A cloth banner with an emblem. Two colours: ivory army (violet and gold) and undead army (crimson and iron).
function bannerTex(kind, emblem) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 640; const x = c.getContext('2d'), W = kind === 'w';
  const g = x.createLinearGradient(0, 0, 256, 0); (W ? ['#3a1a5e', '#6a34a6', '#3a1a5e'] : ['#3d070d', '#8a1420', '#3d070d']).forEach((k, i) => g.addColorStop(i / 2, k));
  x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 0); x.lineTo(256, 540);
  if (W) { x.lineTo(128, 636); x.lineTo(0, 540); } else for (let i = 0; i <= 8; i++) x.lineTo(256 - i * 32, i % 2 ? 630 - (i * 37) % 60 : 520 + (i * 53) % 50);
  x.closePath(); x.fillStyle = g; x.fill(); x.save(); x.clip(); x.strokeStyle = W ? '#d9b25a' : '#8d8a90'; x.lineWidth = 9; x.strokeRect(16, -20, 224, W ? 540 : 505); x.lineWidth = 3; x.strokeRect(29, -20, 198, W ? 526 : 490); x.restore();
  x.fillStyle = W ? '#e7c677' : '#c9c4bd'; x.font = '190px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.translate(128, 265); emblemPath(x, emblem); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function emblemPath(x, e) {   // simple crown, tower and mitre, drawn by hand so they look the same on every device
  x.beginPath();
  if (e === 'crown') { x.moveTo(-70, 50); x.lineTo(-82, -45); x.lineTo(-40, 0); x.lineTo(0, -75); x.lineTo(40, 0); x.lineTo(82, -45); x.lineTo(70, 50); x.closePath(); x.fill(); x.fillRect(-70, 62, 140, 16); }
  else if (e === 'tower') { x.moveTo(-60, -70); x.lineTo(-60, -30); x.lineTo(-42, -14); x.lineTo(-48, 50); x.lineTo(48, 50); x.lineTo(42, -14); x.lineTo(60, -30); x.lineTo(60, -70); x.lineTo(34, -70); x.lineTo(34, -48); x.lineTo(13, -48); x.lineTo(13, -70); x.lineTo(-13, -70); x.lineTo(-13, -48); x.lineTo(-34, -48); x.lineTo(-34, -70); x.closePath(); x.fill(); x.fillRect(-64, 60, 128, 18); }
  else { x.moveTo(0, -84); x.quadraticCurveTo(66, -12, 36, 50); x.lineTo(-36, 50); x.quadraticCurveTo(-66, -12, 0, -84); x.fill(); x.fillRect(-54, 60, 108, 18); }
}

// Builds the arena. Returns { group, update(t, dt, focusX), sun, env() }. The caller adds group to its scene and calls
// light(scene) once: it sets fog, background and the lights.
export async function buildArena(renderer, { mood = 'dusk', full = true } = {}) {
  const M = MOODS[mood], G = new THREE.Group(), R = rng(mood === 'dusk' ? 11 : 23), U = { t: { value: 0 } }, moving = [];
  const S = full ? 1024 : 512;
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 0 }, o));
  const shadow = (m, cast = true) => { m.castShadow = full && cast; m.receiveShadow = full; return m; };

  // ----- sky -----
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { t: U.t, zen: { value: new THREE.Color(M.zenith) }, mid: { value: new THREE.Color(M.mid) }, hor: { value: new THREE.Color(M.horizon) }, sunC: { value: new THREE.Color(M.sun) }, sunD: { value: new THREE.Vector3(...M.sunPos).normalize() }, cl: { value: M.cloud }, night: { value: mood === 'night' ? 1 : 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE_GLSL + `uniform float t, cl, night; uniform vec3 zen, mid, hor, sunC, sunD; varying vec3 d;
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.0);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.24, y)); c = mix(c, zen, smoothstep(0.18, 0.75, y));
        float s = max(dot(v, sunD), 0.0); c += sunC * (pow(s, 1400.0) * 5.0 + pow(s, 60.0) * 0.3 + pow(s, 7.0) * 0.24);
        vec2 p = v.xz / (v.y + 0.22) * 1.3; float f = fbm(p + vec2(t * 0.012, 0.0)); f = smoothstep(0.42, 0.85, f + 0.18 * fbm(p * 3.1 - t * 0.01));
        vec3 lit = mix(mid * 0.55, hor * 1.15 + sunC * 0.25 * pow(s, 4.0), smoothstep(0.9, 0.2, f)); c = mix(c, lit, f * cl * smoothstep(0.02, 0.16, v.y));
        if (night > 0.5) { vec2 g = v.xy / (abs(v.z) + 0.35) * 70.0, q = floor(g); float st = step(0.965, h21(q)) * smoothstep(0.16, 0.02, length(fract(g) - 0.5 - 0.3 * (vec2(h21(q + 1.0), h21(q + 2.0)) - 0.5))); c += st * (0.5 + 0.5 * sin(t * 2.0 + h21(q + 3.0) * 40.0)) * 0.8 * smoothstep(0.1, 0.4, v.y) * (1.0 - f); }
        gl_FragColor = vec4(c, 1.0); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('gl_FragColor = vec4(c, 1.0); #include', 'gl_FragColor = vec4(c, 1.0);\n#include'),
  })); sky.renderOrder = -10; G.add(sky);

  // ----- floor: a giant chessboard of worn stone, with a ring of metal let into it -----
  const floorT = stone(S, { cells: 4, a: M.stoneA, b: M.stoneB, rep: [9, 6], seed: 3, wet: 0.5 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), std({ ...floorT, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 1.2 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -4; floor.receiveShadow = full; G.add(floor);
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(M.fog).multiplyScalar(0.42), fog: false })); beyond.rotation.x = -Math.PI / 2; beyond.position.set(0, -0.05, -40); G.add(beyond);
  const metal = std({ color: mood === 'dusk' ? 0xc99a4a : 0x9aa6b8, metalness: 1, roughness: 0.38, envMapIntensity: 1.6 });
  const ringOf = (r0, r1) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96), metal); m.rotation.x = -Math.PI / 2; m.scale.set(1, 0.44, 1); m.position.y = 0.014; m.receiveShadow = full; return m; };
  const inlay = new THREE.Group(); inlay.add(ringOf(7.0, 7.14)); if (full) inlay.add(ringOf(7.28, 7.34)); G.add(inlay);

  // ----- walls and columns -----
  const wallT = stone(full ? 512 : 256, { cells: 0, a: M.wall, seed: 8, rep: [1, 1], wet: 0.12, bump: 1.1 });
  const wallM = std({ ...wallT, normalScale: new THREE.Vector2(0.8, 0.8) });
  const profile = [[0.62, 0], [0.62, 0.22], [0.54, 0.3], [0.56, 0.42], [0.42, 0.56], [0.4, 0.7], [0.36, 3.0], [0.33, 5.1], [0.4, 5.2], [0.38, 5.3], [0.56, 5.62], [0.62, 5.7], [0.62, 5.95]].map(([r, y]) => new THREE.Vector2(r, y));
  const colG = new THREE.LatheGeometry(profile, full ? 20 : 12);
  if (full) { const p = colG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.7 && y < 5.05) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - 0.05 * (0.5 + 0.5 * Math.cos(a * 10)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } colG.computeVertexNormals(); }
  const STEP = 3.6, NCOL = 11, x0 = -STEP * (NCOL - 1) / 2, m4 = new THREE.Matrix4();
  const cols = shadow(new THREE.InstancedMesh(colG, wallM, NCOL)); for (let i = 0; i < NCOL; i++) cols.setMatrixAt(i, m4.makeTranslation(x0 + i * STEP, 0.6, -7.4)); G.add(cols);
  // one arch between two columns: a block with a round opening
  const sh = new THREE.Shape(); sh.moveTo(-STEP / 2, 0); sh.lineTo(-STEP / 2, 2.7); sh.lineTo(STEP / 2, 2.7); sh.lineTo(STEP / 2, 0); sh.lineTo(STEP / 2 - 0.5, 0); sh.absarc(0, 0, STEP / 2 - 0.5, 0, Math.PI, false); sh.closePath();
  const archG = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: full ? 16 : 9 }); archG.translate(0, 0, -0.45);
  { const uv = archG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.3, uv.getY(i) * 0.3); }
  const arches = shadow(new THREE.InstancedMesh(archG, wallM, NCOL - 1)); for (let i = 0; i < NCOL - 1; i++) arches.setMatrixAt(i, m4.makeTranslation(x0 + (i + 0.5) * STEP, 6.5, -7.4)); G.add(arches);
  const merlon = shadow(new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.8, 0.95), wallM, 32)); for (let i = 0; i < 32; i++) merlon.setMatrixAt(i, m4.makeTranslation(-18.6 + i * 1.2, 9.6, -7.4)); G.add(merlon);
  const box = (w, h, d, x, y, z, mt = wallM) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); uv.setXY(i, uv.getX(i) * (ax > 0.5 ? d : w) * 0.3, uv.getY(i) * (ay > 0.5 ? d : h) * 0.3); } const m = shadow(new THREE.Mesh(g, mt)); m.position.set(x, y, z); G.add(m); return m; };
  box(44, 0.3, 3.4, 0, 0.15, -7.2); box(44, 0.3, 2.6, 0, 0.45, -7.4); box(44, 0.18, 1.15, 0, 9.18, -7.4);
  // corner towers close the picture left and right
  for (const s of [-1, 1]) { const tw = shadow(new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 13, full ? 24 : 14), wallM)); tw.position.set(s * 14.6, 6.5, -5.6); G.add(tw);
    const cap = shadow(new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.4, 1, full ? 24 : 14), wallM)); cap.position.set(s * 14.6, 12.6, -5.6); G.add(cap); }

  // ----- far castle and hills: dark shapes in the haze give depth -----
  const far = (color) => new THREE.MeshBasicMaterial({ color, fog: true });
  const farC = new THREE.Color(M.fog).lerp(new THREE.Color(M.mid), 0.5).multiplyScalar(0.62), farM = far(farC), farM2 = far(farC.clone().lerp(new THREE.Color(M.horizon), 0.32)); farM.fog = farM2.fog = false;
  const TW = [[-23, 9, 1.5], [-19.5, 13, 1.1], [-16.6, 10.5, 1.9], [-13, 8, 1.2], [-9.4, 11.5, 0.9], [-7.6, 7.5, 1.4], [7.4, 8, 1.6], [9.6, 14.5, 1.3], [12.4, 18.5, 1.7], [15.4, 13, 1.2], [18.6, 10, 2], [22, 12.5, 1.1], [25, 8, 1.6]], Q = new THREE.Quaternion();
  const farBoxes = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.08, 1, 10), farM, TW.length), rings = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.24, 1.06, 1, 10), farM, TW.length), spires = new THREE.InstancedMesh(new THREE.ConeGeometry(1.2, 1, 10), farM, TW.length);
  TW.forEach(([x, h, w], i) => { const z = -36 - (i % 3) * 2; farBoxes.setMatrixAt(i, m4.compose(new THREE.Vector3(x * 1.35, h / 2, z), Q, new THREE.Vector3(w, h, w))); rings.setMatrixAt(i, m4.compose(new THREE.Vector3(x * 1.35, h, z), Q, new THREE.Vector3(w, 0.9, w))); spires.setMatrixAt(i, m4.compose(new THREE.Vector3(x * 1.35, h + 0.4 + w * 1.5, z), Q, new THREE.Vector3(w, w * 3, w))); });
  const curtain = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), farM, 46); for (let i = 0; i < 46; i++) { const x = -36 + i * 1.6, h = Math.abs(x) < 9 ? 3.2 : 6.2; curtain.setMatrixAt(i, m4.compose(new THREE.Vector3(x, h / 2 - (i % 2) * 0.35, -37), Q, new THREE.Vector3(1.62, h, 1.4))); }
  G.add(farBoxes, rings, spires, curtain);
  const hill = new THREE.Shape(); hill.moveTo(-70, 0); for (let x = -70; x <= 70; x += 3.5) hill.lineTo(x, 4 + 3 * Math.sin(x * 0.11 + 1) + 1.8 * Math.sin(x * 0.27) + R() * 1.2); hill.lineTo(70, 0); const hm = new THREE.Mesh(new THREE.ShapeGeometry(hill), farM2); hm.position.z = -46; G.add(hm);
  if (full) {   // lit windows in the far castle
    const wp = [], r2 = rng(99); for (let i = 0; i < 70; i++) { const T = TW[(r2() * TW.length) | 0]; wp.push(T[0] * 1.35 + (r2() - 0.5) * T[2], 2 + r2() * (T[1] - 3), -33.4); }; const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    G.add(new THREE.Points(wg, new THREE.PointsMaterial({ color: new THREE.Color(0xffb45a).multiplyScalar(1.6), size: 0.2, transparent: true, opacity: 0.75, fog: false, depthWrite: false })));
  }

  // ----- giant chess statues between the columns -----
  let st = null; try { st = full ? await loadStyle('staunton') : null; } catch (e) { /* use the shapes built in code */ } if (!st) st = fallbackStyle();
  const statW = std({ color: mood === 'dusk' ? 0xb7a48e : 0x98a3b5, roughness: 0.62, normalMap: wallT.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) }), statB = std({ color: 0x2b2830, roughness: 0.42, metalness: 0.35, normalMap: wallT.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
  [['r', 'w', -10.8], ['n', 'w', -7.2], ['k', 'w', -3.6], ['q', 'b', 3.6], ['n', 'b', 7.2], ['r', 'b', 10.8]].forEach(([t, c, x]) => {
    const g = new THREE.Group(), s = 3.2 / st.height.k; (st.parts[c][t] || []).forEach((p) => { const m = shadow(new THREE.Mesh(p.geo, c === 'w' ? statW : statB)); g.add(m); });
    g.scale.setScalar(s); g.position.set(x + STEP / 2 * 0, 1.5, -5.1); if (t === 'n') g.rotation.y = (x < 0 ? 0.9 : -0.9) + (st.knightYaw || 0); G.add(g); box(2.1, 1.5, 2.1, x, 0.75, -5.1); box(2.4, 0.22, 2.4, x, 0.11, -5.1);
  });

  // ----- banners, moving in the wind -----
  const bg = new THREE.PlaneGeometry(1.35, 3.3, 6, 14); bg.translate(0, -1.65, 0);
  const bm = {}; for (const [k, e] of [['w', 'crown'], ['w', 'tower'], ['b', 'crown'], ['b', 'mitre']]) {
    const mt = std({ map: bannerTex(k, e), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
    mt.onBeforeCompile = (s) => { s.uniforms.uT = U.t; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hangB = -position.y / 3.3; float phB = instanceMatrix[3].x * 1.7; transformed.z += hangB * (sin(uT * 1.7 + position.x * 1.6 - hangB * 5.0 + phB) * 0.16 + sin(uT * 0.7 + phB) * 0.12); transformed.x += hangB * sin(uT * 1.1 + phB) * 0.05;`); };
    bm[k + e] = mt;
  }
  const bannerAt = (key, xs) => { const m = new THREE.InstancedMesh(bg, bm[key], xs.length); xs.forEach((x, i) => m.setMatrixAt(i, m4.makeTranslation(x, 6.35, -6.75))); m.frustumCulled = false; G.add(m); };
  bannerAt('wcrown', [-10.8 - 1.8 + 1.8, -3.6]); bannerAt('wtower', [-7.2, -14.4]); bannerAt('bcrown', [3.6, 10.8]); bannerAt('bmitre', [7.2, 14.4]);

  // ----- fire bowls -----
  const bowls = [-9, -1.8, 1.8, 9].map((x) => [x, -4.6]), iron = std({ color: 0x1d1a1e, metalness: 0.8, roughness: 0.5 });
  const bowlG = new THREE.LatheGeometry([[0.05, 0], [0.34, 0.02], [0.3, 0.1], [0.08, 0.2], [0.07, 1.15], [0.2, 1.25], [0.5, 1.5], [0.54, 1.62], [0.46, 1.6], [0.1, 1.42]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  const bowl = shadow(new THREE.InstancedMesh(bowlG, iron, bowls.length)); bowls.forEach(([x, z], i) => bowl.setMatrixAt(i, m4.makeTranslation(x, 0, z))); G.add(bowl);
  const fireG = new THREE.PlaneGeometry(1.15, 1.9); fireG.translate(0, 0.78, 0);
  const fire = new THREE.InstancedMesh(fireG, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: U.t },
    vertexShader: 'varying vec2 u; varying float ph; void main(){ u = uv; ph = instanceMatrix[3].x; vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }',
    fragmentShader: NOISE_GLSL + `uniform float t; varying vec2 u; varying float ph; void main(){ vec2 p = vec2((u.x - 0.5) * 2.0, u.y); float n = fbm(vec2(p.x * 1.9 + ph * 3.0, p.y * 2.2 - t * 1.9)); float n2 = fbm(vec2(p.x * 4.0 - ph, p.y * 4.5 - t * 3.1));
      float w = mix(0.62, 0.05, pow(p.y, 0.8)); float x = abs(p.x + (n - 0.5) * 0.9 * p.y); float b = smoothstep(w, w * 0.15, x) * smoothstep(0.0, 0.09, p.y) * smoothstep(1.0, 0.25, p.y + (n2 - 0.35) * 0.65); b = clamp(b * (0.65 + n2), 0.0, 1.2);
      vec3 c = mix(vec3(0.9, 0.14, 0.02), vec3(1.0, 0.55, 0.12), smoothstep(0.15, 0.6, b)); c = mix(c, vec3(1.0, 0.9, 0.55), smoothstep(0.6, 1.1, b)); gl_FragColor = vec4(c * b * 2.3, b);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }), bowls.length); bowls.forEach(([x, z], i) => fire.setMatrixAt(i, m4.makeTranslation(x, 1.5, z))); fire.frustumCulled = false; fire.renderOrder = 5; G.add(fire);
  const glowT = soft(128, [[0, 'rgba(255,190,110,.75)'], [0.25, 'rgba(255,130,50,.28)'], [1, 'rgba(255,90,20,0)']]);
  const halos = bowls.map(([x, z]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.6 })); s.position.set(x, 2.1, z + 0.05); s.scale.setScalar(3.4); s.renderOrder = 4; G.add(s);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.2), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.35 })); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.02, z + 0.3); G.add(p); return s; });
  const fl = full ? [-5.4, 5.4].map((x) => { const l = new THREE.PointLight(0xff8a3c, 26, 11, 2); l.position.set(x, 2.3, -3.2); G.add(l); return l; }) : [];

  // ----- light shafts, mist, embers -----
  const shaftT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128); for (let i = 0; i < 128; i++) for (let j = 0; j < 64; j++) { const u = Math.sin(j / 63 * Math.PI), v = 1 - i / 127, k = (i * 64 + j) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 255 * Math.pow(u, 1.6) * Math.pow(v, 0.7) * Math.min(1, i / 16); } x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
  const shafts = []; if (full) for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 9.5), new THREE.MeshBasicMaterial({ map: shaftT, color: M.haze, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })); m.position.set(-7.2 + i * 3.6, 3.7, -5.6 + (i % 2) * 0.5); m.rotation.set(-0.42, 0, M.sunPos[0] > 0 ? 0.2 : -0.24); m.renderOrder = 3; G.add(m); shafts.push(m); }
  const mistT = (() => { const n = noise(128, 3, 4, 41), d = new Uint8ClampedArray(128 * 128 * 4); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = y * 128 + x, e = Math.sin(x / 127 * Math.PI) * Math.sin(y / 127 * Math.PI); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; d[i * 4 + 3] = 255 * Math.pow(e, 1.4) * Math.max(0, Math.min(1, (n[i] - 0.3) * 2.2)); } return new THREE.CanvasTexture(canvasOf(128, d)); })();
  for (let i = 0; i < (full ? 7 : 3); i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.6), new THREE.MeshBasicMaterial({ map: mistT, color: new THREE.Color(M.fog).lerp(new THREE.Color(M.haze), 0.45), transparent: true, opacity: 0.34, depthWrite: false, fog: false })); m.position.set(-12 + i * (full ? 4 : 10), 0.75, -3.6 - (i % 3) * 1.5); m.userData = { x: m.position.x, s: 0.16 + R() * 0.2, p: R() * 9 }; m.renderOrder = 2; G.add(m); moving.push(m); }
  const NE = full ? 150 : 45, ep = new Float32Array(NE * 3), es = new Float32Array(NE * 2); for (let i = 0; i < NE; i++) { ep.set([-11 + R() * 22, R() * 6, -6.5 + R() * 9], i * 3); es.set([R() * 10, 0.4 + R()], i * 2); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.setAttribute('sd', new THREE.BufferAttribute(es, 2));
  const embers = new THREE.Points(eg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: U.t, px: { value: renderer.getPixelRatio() } },
    vertexShader: 'attribute vec2 sd; uniform float t, px; varying float a; void main(){ vec3 p = position; float y = mod(p.y + t * 0.42 * sd.y, 6.0); p.y = y; p.x += sin(t * 0.8 * sd.y + sd.x) * 0.45; p.z += cos(t * 0.6 + sd.x) * 0.3; a = smoothstep(0.0, 0.6, y) * smoothstep(6.0, 3.5, y) * (0.45 + 0.55 * sin(t * 5.0 * sd.y + sd.x * 7.0)); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_PointSize = px * 26.0 * sd.y / -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - 0.5); float k = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(1.0, 0.5, 0.16) * 1.9, k * max(a, 0.0)); }' })); embers.frustumCulled = false; embers.renderOrder = 6; G.add(embers);

  // ----- lights -----
  const key = new THREE.DirectionalLight(M.key, M.keyI); key.position.set(-3.2, 5.4, 8);
  if (full) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -7.5, right: 7.5, top: 5.5, bottom: -5, near: 0.5, far: 26 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3; }
  const rimL = new THREE.DirectionalLight(M.rimL, M.rimLI); rimL.position.set(-5.2, 5.6, -7);
  if (full) { rimL.castShadow = true; rimL.shadow.mapSize.set(1024, 1024); Object.assign(rimL.shadow.camera, { left: -7, right: 7, top: 5, bottom: -5, near: 5.6, far: 24 }); rimL.shadow.bias = -0.0006; rimL.shadow.normalBias = 0.03; rimL.shadow.radius = 4; } const rimR = new THREE.DirectionalLight(M.rimR, M.rimRI); rimR.position.set(6.5, 3.6, -5.5);
  const hemi = new THREE.HemisphereLight(M.sky, M.ground, full ? M.hemi : M.hemi * 1.7);
  G.add(key, key.target, rimL, rimL.target, rimR, rimR.target, hemi);

  // Reflections come from the arena itself, so metal shows the sunset and the fires, not another room.
  function light(scene) {
    scene.background = null; scene.fog = new THREE.Fog(M.fog, 10, 52);
    const pm = new THREE.PMREMGenerator(renderer), hold = [embers, ...halos, ...shafts, ...moving]; hold.forEach((o) => { o.visible = false; });
    const tmp = new THREE.Scene(); tmp.add(G); const rt = pm.fromScene(tmp, 0.03, 0.1, 90, { position: new THREE.Vector3(0, 1.4, 1) }); hold.forEach((o) => { o.visible = true; });
    scene.add(G); scene.environment = rt.texture; scene.environmentIntensity = full ? M.env : M.env * 1.25; pm.dispose(); G.userData.env = rt;
  }
  function update(t, dt, focusX = 0) {
    U.t.value = t; const f = 0.82 + 0.12 * Math.sin(t * 9.1) + 0.1 * Math.sin(t * 14.7 + 1.3);
    halos.forEach((h, i) => { h.material.opacity = 0.5 * (0.85 + 0.15 * Math.sin(t * 8 + i * 2.1)); }); fl.forEach((l, i) => { l.intensity = 26 * (i ? f : 1.64 - f); });
    moving.forEach((m) => { m.position.x = m.userData.x + Math.sin(t * 0.09 + m.userData.p) * 2.4; m.material.opacity = 0.22 + 0.12 * Math.sin(t * m.userData.s + m.userData.p); }); shafts.forEach((s, i) => { s.material.opacity = 0.085 + 0.035 * Math.sin(t * 0.5 + i * 1.7); });
    key.position.x = focusX - 3.2; key.target.position.x = focusX; rimL.position.x = focusX - 5.2; rimL.target.position.x = focusX;   // the sharp shadow area follows the fight
  }
  function dispose() {
    if (G.userData.env) G.userData.env.dispose();
    G.traverse((o) => { if (o.geometry) o.geometry.dispose(); (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => { ['map', 'normalMap', 'roughnessMap'].forEach((k) => { if (m[k]) m[k].dispose(); }); m.dispose(); }); });
  }
  // Slow device: give up the second shadow and the light shafts first.
  function lighter() { rimL.castShadow = false; shafts.forEach((s) => { s.visible = false; }); }
  return { group: G, floor, inlay, light, update, dispose, lighter, key, mood: M };
}
