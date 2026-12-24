// My Chess Mentor: 3D assets. Loads the CC0 Staunton set, the studio light map and the marble textures,
// and builds the piece materials and the three boards. Falls back to shapes built in code if a file fails.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as Packs from './packs.js';

const ROOT = new URL('../assets/', import.meta.url).href;
const TYPES = { pawn: 'p', rook: 'r', castle: 'r', knight: 'n', bishop: 'b', queen: 'q', king: 'k' };
export const F = 'abcdefgh';

// ---------- small helpers ----------
export function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function radial(stops, size = 256) { const c = canvas(size), g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, size, size); return tex(c); }

// Fresnel rim light: edges glow in a colour, centres stay dark. Used by the Neon set.
function rim(mat, color, power, k) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { rimColor: { value: color }, rimPow: { value: power }, rimK: { value: k } });
    sh.fragmentShader = 'uniform vec3 rimColor; uniform float rimPow; uniform float rimK;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\nfloat rimF = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), rimPow);\ntotalEmissiveRadiance += rimColor * rimF * rimK;');
  };
  mat.customProgramCacheKey = () => `rim${power}${k}`;
  return mat;
}

// ---------- loading ----------
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader();
const cache = {};
const once = (k, f) => (cache[k] = cache[k] || f());

// Base: studio light map and the two wood veneers (used by boards and tables).
export async function loadBase(renderer) {
  const A = { styles: {}, scenes: {}, env: null, oak: null, walnut: null, renderer };
  const pm = new THREE.PMREMGenerator(renderer);
  const res = await Promise.allSettled([
    new HDRLoader().loadAsync(ROOT + 'env/studio_512.hdr').then((h) => { h.mapping = THREE.EquirectangularReflectionMapping; A.env = pm.fromEquirectangular(h).texture; h.dispose(); }),
    ...['oak', 'walnut'].map((w) => Promise.all(['diff', 'rough', 'nor_gl'].map((k) => tl.loadAsync(ROOT + `textures/${w}_${k}_1k.webp`))).then(([d, r, n]) => {
      d.colorSpace = THREE.SRGBColorSpace; [d, r, n].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }); A[w] = { d, r, n };
    })),
  ]);
  res.forEach((r) => r.status === 'rejected' && console.warn('3D asset not loaded', r.reason));
  pm.dispose();
  return A;
}

// A style = 12 pieces (6 types x 2 colours), each a list of parts {geo, mat}, plus height and footprint radius.
function newStyle() { return { parts: { w: {}, b: {} }, height: {}, radius: {}, board: null, knightYaw: 0 }; }
function finishStyle(st) {
  for (const t of ['p', 'r', 'n', 'b', 'q', 'k']) {
    const box = new THREE.Box3(); st.parts.w[t].forEach((p) => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); });
    st.height[t] = box.max.y; st.radius[t] = Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z) * 0.95;
  }
  return st;
}
// Compressed models store positions as small integers; turn every attribute back into plain floats before moving it.
function toFloat(geo) {
  const g = geo.clone();
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name]; if (a.array instanceof Float32Array && !a.normalized && !a.isInterleavedBufferAttribute) continue;
    const n = a.itemSize, arr = new Float32Array(a.count * n), get = [(i) => a.getX(i), (i) => a.getY(i), (i) => a.getZ(i), (i) => a.getW(i)];
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) arr[i * n + c] = get[c](i);
    g.setAttribute(name, new THREE.BufferAttribute(arr, n));
  }
  return g;
}
// Bake each mesh's place in the file into its own geometry, then stand the piece on y = 0, centred on its square.
function bakePiece(root, scale) {
  root.updateWorldMatrix(true, true);
  const parts = [], box = new THREE.Box3();
  root.traverse((o) => { if (o.isMesh) { const g = toFloat(o.geometry); g.applyMatrix4(o.matrixWorld); g.computeBoundingBox(); box.union(g.boundingBox); parts.push({ geo: g, mat: o.material }); } });
  const c = box.getCenter(new THREE.Vector3());
  parts.forEach((p) => { p.geo.translate(-c.x, -box.min.y, -c.z); p.geo.scale(scale, scale, scale); if (!p.geo.attributes.normal) p.geo.computeVertexNormals(); });
  return parts;
}
export function loadStyle(id) {
  return once('style:' + id, async () => {
    const st = newStyle();
    if (id === 'staunton' || id === 'mine') {
      const g = await gltf.loadAsync(ROOT + (id === 'mine' ? 'models/my_set.glb' : 'models/chess_set_1k.glb'));
      let scale = 1 / 0.05788, roots = {};
      g.scene.traverse((o) => { const m = /piece_(\w+?)_(white|black)/.exec(o.name || ''); if (m && TYPES[m[1]]) { const k = (m[2] === 'white' ? 'w' : 'b') + TYPES[m[1]]; if (!roots[k]) roots[k] = o; } });
      if (id === 'mine' && roots.wk) { const b = new THREE.Box3().setFromObject(roots.wk); scale = 1.64 / (b.max.y - b.min.y); }   // your king stands as tall as the Staunton king
      for (const k in roots) st.parts[k[0]][k[1]] = bakePiece(roots[k], scale);
      const board = g.scene.getObjectByName('board');
      if (board) { board.updateWorldMatrix(true, false); const bg = toFloat(board.geometry); bg.applyMatrix4(board.matrixWorld); bg.scale(scale, scale, scale); bg.computeBoundingBox(); bg.translate(0, -bg.boundingBox.max.y, 0); bg.rotateY(Math.PI); st.board = { geo: bg, mat: board.material }; }
      st.knightYaw = 0;
    } else if (id === 'modern') {
      const g = await gltf.loadAsync(ROOT + 'models/modern_set_1k.glb');
      const names = { King: 'k', Queen: 'q', Pawn_Body: 'p', Castle: 'r', Knight: 'n', Bishop: 'b' };
      g.scene.updateWorldMatrix(true, true);
      g.scene.traverse((o) => { const m = /^(King|Queen|Pawn_Body|Castle|Knight|Bishop)_([BW])\d?$/.exec(o.name || ''); if (m && !st.parts[m[2] === 'W' ? 'w' : 'b'][names[m[1]]]) st.parts[m[2] === 'W' ? 'w' : 'b'][names[m[1]]] = bakePiece(o, 16); });
      const board = g.scene.getObjectByName('Chessboard');
      if (board) { const bg = toFloat(board.geometry); bg.applyMatrix4(board.matrixWorld); bg.scale(16, 16, 16); bg.translate(0, -0.015 * 16, 0); bg.rotateY(Math.PI); st.board = { geo: bg, mat: board.material }; }
      st.knightYaw = Math.PI;
    } else if (id === 'tall' || id === 'club') {   // turned in code (js/piece_shapes.js)
      const [m, stn] = await Promise.all([import('./piece_shapes.js'), loadStyle('staunton')]); m.shapeStyle(st, id, stn);
    } else {
      geometricStyle(st);
    }
    return finishStyle(st);
  });
}

// Geometric: an original set made of clean turned and cut forms.
function geometricStyle(st) {
  const L = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const base = [[0, 0], [0.34, 0], [0.355, 0.015], [0.355, 0.07], [0.33, 0.09], [0.24, 0.1]];
  const RB = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, r);
  const merge = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  const geo = {
    p: merge([L([...base, [0.17, 0.12], [0.11, 0.42], [0.18, 0.46], [0.18, 0.5], [0, 0.5]]), new THREE.SphereGeometry(0.15, 48, 32).translate(0, 0.64, 0)]),
    r: merge([L([...base, [0.24, 0.12], [0.21, 0.7], [0.27, 0.74], [0.27, 0.96], [0, 0.96]]), ...[0, 1, 2, 3].map((i) => RB(0.1, 0.1, 0.56, 0.02).rotateY(i * Math.PI / 4).translate(0, 0.97, 0))]),
    n: merge([L([...base, [0.22, 0.12], [0.2, 0.32], [0, 0.32]]), RB(0.34, 0.5, 0.2, 0.05).rotateZ(-0.35).translate(-0.04, 0.58, 0), RB(0.42, 0.2, 0.2, 0.05).rotateZ(0.25).translate(0.12, 0.86, 0), RB(0.08, 0.16, 0.06, 0.02).translate(-0.06, 1.02, 0.06), RB(0.08, 0.16, 0.06, 0.02).translate(-0.06, 1.02, -0.06)]),
    b: merge([L([...base, [0.2, 0.12], [0.12, 0.62], [0.2, 0.66], [0.2, 0.7], [0.15, 0.72], [0.17, 0.86], [0.13, 1.0], [0.06, 1.08], [0, 1.1]]), new THREE.SphereGeometry(0.05, 24, 16).translate(0, 1.14, 0)]),
    q: merge([L([...base, [0.22, 0.12], [0.13, 0.78], [0.22, 0.82], [0.22, 0.86], [0.15, 0.88], [0.25, 1.1], [0.2, 1.13], [0, 1.13]]), new THREE.TorusGeometry(0.19, 0.035, 16, 48).rotateX(Math.PI / 2).translate(0, 1.16, 0), new THREE.SphereGeometry(0.07, 32, 20).translate(0, 1.26, 0)]),
    k: merge([L([...base, [0.24, 0.12], [0.14, 0.86], [0.23, 0.9], [0.23, 0.94], [0.16, 0.96], [0.24, 1.16], [0.2, 1.19], [0, 1.19]]), RB(0.08, 0.34, 0.08, 0.02).translate(0, 1.36, 0), RB(0.26, 0.08, 0.08, 0.02).translate(0, 1.4, 0)]),
  };
  const ivory = new THREE.MeshPhysicalMaterial({ color: '#efe9de', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.3 });
  const ebony = new THREE.MeshPhysicalMaterial({ color: '#141216', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.04 });
  for (const t in geo) { st.parts.w[t] = [{ geo: geo[t], mat: ivory }]; st.parts.b[t] = [{ geo: geo[t], mat: ebony }]; }
  st.knightYaw = -Math.PI / 2;
}

// Scenes: a room's light map (for reflections) and its picture (for the background), loaded only when picked.
// The fire in this photo is burnt out to pure yellow: bring it back to the orange of embers.
function calmFire(t) {
  try { const c = document.createElement('canvas'); c.width = t.image.width; c.height = t.image.height; const x = c.getContext('2d'); x.drawImage(t.image, 0, 0); const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const y = Math.max(0, Math.min(d[i], d[i + 1]) - d[i + 2]) / 255; d[i + 1] *= 1 - 0.5 * y; d[i + 2] = d[i + 2] + 38 * y; d[i] *= 1 - 0.12 * y; } x.putImageData(im, 0, 0); t.image = c; t.needsUpdate = true; } catch (e) { /* keep the photo as it is */ }
}
// A photographed room is lit by orange lamps, which would stain white pieces and boards. Like a camera's white balance:
// most of the colour cast goes, a little warmth stays, and very dark or bright rooms move toward a normal exposure.
function balance(t) {
  const d = t.image.data, half = d instanceof Uint16Array, get = half ? THREE.DataUtils.fromHalfFloat : (x) => x, put = half ? THREE.DataUtils.toHalfFloat : (x) => x, W = t.image.width, H = t.image.height, sum = [0, 0, 0]; let n = 0;
  for (let y = 0; y < H; y += 2) { const w = Math.sin((y + 0.5) / H * Math.PI); for (let x = 0; x < W; x += 2) { const i = (y * W + x) * 4; for (let c = 0; c < 3; c++) sum[c] += Math.min(6, get(d[i + c])) * w; n += w; } }
  const m = sum.map((v) => Math.max(1e-4, v / n)), l = m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11, ex = Math.max(0.6, Math.min(3, Math.pow(0.5 / l, 0.6))), g = m.map((v) => Math.min(6, Math.pow(l / v, 0.8)) * ex);
  for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = put(Math.min(5, get(d[i + c]) * g[c])); t.needsUpdate = true;
}
export function loadScene(id, file, renderer) {
  return once('scene:' + id + ':' + Packs.level(), async () => {
    const pm = new THREE.PMREMGenerator(renderer);
    const [h, back] = await Promise.all([new HDRLoader().loadAsync(await Packs.sceneUrl(file, 'light')), tl.loadAsync(await Packs.sceneUrl(file, 'back'))]);
    balance(h); h.mapping = THREE.EquirectangularReflectionMapping; const env = pm.fromEquirectangular(h).texture; h.dispose(); pm.dispose();
    if (id === 'fireside') calmFire(back);
    back.mapping = THREE.EquirectangularReflectionMapping; back.colorSpace = THREE.SRGBColorSpace;
    return { env, back };
  });
}

// Photo rooms: the same, but the light map is used as made (no white balance: warm lamps should stay warm).
export function loadPhotoRoom(name, renderer) {
  return once('photo:' + name, async () => {
    const pm = new THREE.PMREMGenerator(renderer), P = ROOT + 'photo/' + name, [h, back] = await Promise.all([new HDRLoader().loadAsync(P + '_light.hdr'), tl.loadAsync(P + '_soft.jpg')]);
    h.mapping = THREE.EquirectangularReflectionMapping; const env = pm.fromEquirectangular(h).texture; h.dispose(); pm.dispose();
    back.mapping = THREE.EquirectangularReflectionMapping; back.colorSpace = THREE.SRGBColorSpace;
    const sharp = () => tl.loadAsync(P + '_back.jpg').then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t; });
    return { env, back, sharp, photo: name };
  });
}

// ---------- piece materials (finishes) ----------
// "classic" keeps each style's own materials; the other finishes dress any style.
export function pieceMaterials(finish, style, styleId, A, tier, css) {
  const hi = tier === 'high', m = { own: finish === 'classic' };
  const stauntonNormal = styleId === 'staunton' ? (style.parts.w.p[0].mat.normalMap || null) : null;
  if (finish === 'crystal') {
    const glass = (color, att, dist) => hi
      ? new THREE.MeshPhysicalMaterial({ color, transmission: 1, roughness: 0.04, thickness: 0.9, ior: 1.52, dispersion: 0.25, attenuationColor: att, attenuationDistance: dist, clearcoat: 1, envMapIntensity: 1.6, specularIntensity: 1 })
      : new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.82, clearcoat: 1, envMapIntensity: 1.8 });
    m.w = glass('#ffffff', new THREE.Color('#f2f2ff'), 5); m.b = glass('#c9bfe0', new THREE.Color('#2b1d45'), 0.8);
    m.wfx = new THREE.Color('#e9f6ff'); m.bfx = new THREE.Color('#b266ff');
  } else if (finish === 'metal') {
    m.w = new THREE.MeshPhysicalMaterial({ color: '#e4e7ee', metalness: 1, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.25 });
    m.b = new THREE.MeshPhysicalMaterial({ color: '#d4a84f', metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.25 });
    m.wfx = new THREE.Color('#eef4ff'); m.bfx = new THREE.Color('#ffcf6a');
  } else if (finish === 'neon') {
    const wg = new THREE.Color(css('--ui-accent-hi', '#b266ff')), bg = new THREE.Color(css('--ui-info', '#00f0ff'));
    m.w = rim(new THREE.MeshPhysicalMaterial({ color: '#d9d3ec', metalness: 0.1, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0.4, sheenColor: wg, normalMap: stauntonNormal, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: 1.1 }), wg.clone().multiplyScalar(1.4), 3.2, 1);
    m.b = rim(new THREE.MeshPhysicalMaterial({ color: '#0c0a12', metalness: 0.55, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, normalMap: stauntonNormal, normalScale: new THREE.Vector2(0.2, 0.2), envMapIntensity: 1.4 }), bg.clone().multiplyScalar(1.6), 2.6, 1);
    m.wfx = wg; m.bfx = bg; m.pad = { w: wg, b: bg };
  } else {
    m.wfx = new THREE.Color('#ffe8c8'); m.bfx = new THREE.Color('#ffb070');
  }
  return m;
}

// Fallback style (code shapes) if a model file cannot load.
export function fallbackStyle() {
  const A = { geo: {}, height: {}, radius: {} }; fallbackGeometries(A);
  const st = newStyle(), w = new THREE.MeshPhysicalMaterial({ color: '#ece6da', roughness: 0.3, clearcoat: 1 }), b = new THREE.MeshPhysicalMaterial({ color: '#16141a', roughness: 0.25, clearcoat: 1 });
  for (const t in A.geo) { st.parts.w[t] = [{ geo: A.geo[t], mat: w }]; st.parts.b[t] = [{ geo: A.geo[t], mat: b }]; }
  st.knightYaw = -Math.PI / 2; return finishStyle(st);
}

// ---------- procedural fallback shapes (used only if the model file fails) ----------
function arc(cy, r, a0, a1, n = 8) { const p = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; p.push([Math.max(0, r * Math.cos(a)), cy + r * Math.sin(a)]); } return p; }
function fallbackGeometries(A) {
  const B = [[0, 0], [0.37, 0], [0.37, 0.05], [0.345, 0.08], [0.345, 0.11], [0.28, 0.15]], L = (p) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  const merge = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  A.geo.p = L([...B, [0.2, 0.2], [0.14, 0.4], [0.21, 0.44], [0.21, 0.47], [0.12, 0.5], ...arc(0.61, 0.14, -35, 90)]);
  A.geo.r = L([...B, [0.25, 0.2], [0.2, 0.58], [0.29, 0.72], [0.29, 0.9], [0, 0.9]]);
  A.geo.b = L([...B, [0.22, 0.2], [0.13, 0.56], [0.21, 0.6], [0.13, 0.66], [0.19, 0.8], [0.04, 1.0], ...arc(1.05, 0.05, -60, 90, 6)]);
  A.geo.q = L([...B, [0.24, 0.2], [0.13, 0.7], [0.22, 0.74], [0.14, 0.8], [0.26, 1.0], [0.06, 1.08], ...arc(1.13, 0.055, -60, 90, 6)]);
  A.geo.k = merge([L([...B, [0.25, 0.2], [0.14, 0.78], [0.23, 0.82], [0.15, 0.88], [0.24, 1.08], [0, 1.13]]), new THREE.BoxGeometry(0.07, 0.27, 0.07).translate(0, 1.245, 0), new THREE.BoxGeometry(0.21, 0.07, 0.07).translate(0, 1.27, 0)]);
  const s = new THREE.Shape(); s.moveTo(-0.24, 0.18); [[0.18, 0.18], [0.21, 0.34], [0.12, 0.5], [0.2, 0.6], [0.38, 0.62], [0.43, 0.7], [0.3, 0.81], [0.12, 1.02], [0.06, 1.12], [-0.1, 0.97], [-0.26, 0.7], [-0.25, 0.3]].forEach(([x, y]) => s.lineTo(x, y));
  const head = new THREE.ExtrudeGeometry(s, { depth: 0.17, bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 3 }); head.translate(0, 0, -0.085); head.rotateY(-Math.PI / 2);
  A.geo.n = merge([L([...B, [0.26, 0.2], [0, 0.2]]), head]);
  for (const t in A.geo) { A.geo[t].computeBoundingBox(); A.height[t] = A.geo[t].boundingBox.max.y; A.radius[t] = 0.37; }
}

// ---------- boards ----------
function labels(flip, color, half) {   // coordinates on the frame, readable from the player's chair
  const N = 2048, c = canvas(N), g = c.getContext('2d'), u = N / (half * 2), off = half - 4;
  g.fillStyle = color; g.font = `700 ${Math.round(u * 0.3)}px "JetBrains Mono", ui-monospace, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const at = (t, x, y, r) => { g.save(); g.translate(x * u, y * u); g.rotate(r); g.fillText(t, 0, 0); g.restore(); };
  for (let i = 0; i < 8; i++) {
    const p = half - 3.5 + i, edge = off / 2;
    if (!flip) { at(F[i], p, half * 2 - edge, 0); at(String(8 - i), edge, p, 0); } else { at(F[i], p, edge, Math.PI); at(String(8 - i), half * 2 - edge, p, Math.PI); }
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false, toneMapped: false, opacity: 0.92 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m;
}
function neonCanvas() {
  const N = 2048, u = N / 9, c = canvas(N), g = c.getContext('2d'), e = canvas(1024), eg = e.getContext('2d'), k = 1024 / 9;
  g.fillStyle = '#05040a'; g.fillRect(0, 0, N, N);
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) { g.fillStyle = (f + r) % 2 === 0 ? 'rgba(46,36,84,0.92)' : 'rgba(10,8,18,0.9)'; g.fillRect((f + 0.5) * u, (r + 0.5) * u, u + 0.5, u + 0.5); }
  eg.fillStyle = '#000'; eg.fillRect(0, 0, 1024, 1024);
  [[g, u, 'rgba(178,102,255,0.5)', 2], [eg, k, '#7a2cff', 1.6]].forEach(([x, s, col, w]) => { x.strokeStyle = col; x.lineWidth = w; for (let i = 0; i <= 8; i++) { const p = (i + 0.5) * s; x.beginPath(); x.moveTo(p, 0.5 * s); x.lineTo(p, 8.5 * s); x.moveTo(0.5 * s, p); x.lineTo(8.5 * s, p); x.stroke(); } });
  eg.strokeStyle = '#00d8ff'; eg.lineWidth = 5; eg.strokeRect(0.3 * k, 0.3 * k, 8.4 * k, 8.4 * k); g.strokeStyle = '#00f0ff'; g.lineWidth = 8; g.strokeRect(0.3 * u, 0.3 * u, 8.4 * u, 8.4 * u);
  return { map: tex(c), emissive: tex(e) };
}
function woodCanvas() {   // fallback only
  const N = 1024, u = N / 9, c = canvas(N), g = c.getContext('2d'); g.fillStyle = '#3a2416'; g.fillRect(0, 0, N, N);
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) { g.fillStyle = (f + r) % 2 === 0 ? '#d9b98c' : '#8a5a35'; g.fillRect((f + 0.5) * u, (r + 0.5) * u, u + 0.5, u + 0.5); }
  return tex(c);
}
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };   // same grain every time
function woodTiles(light) {
  const parts = []; seed = light ? 7 : 13;
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    if (((f + r) % 2 === 1) !== light) continue;
    const g = new RoundedBoxGeometry(0.99, 0.16, 0.99, 2, 0.012), uv = g.attributes.uv, ou = rnd() * 0.7, ov = rnd() * 0.7, sw = (f + r) % 2 === 0;
    for (let i = 0; i < uv.count; i++) { const x = uv.getX(i) * 0.28, y = uv.getY(i) * 0.28; uv.setXY(i, (sw ? y : x) + ou, (sw ? x : y) + ov); }   // grain turns 90 degrees square to square, like real inlay
    g.translate(f - 3.5, -0.08, 3.5 - r); parts.push(g);
  }
  return mergeGeometries(parts);
}
export { labels };
export function buildBoard(id, A, flip, tier, modern) {
  const grp = new THREE.Group(), receive = (m) => { m.receiveShadow = true; return m; };
  let half = 4.5, labelCol = 'rgba(220,216,232,0.9)', reflect = false, labelY = 0.002, bottom = -0.31;
  const model = id === 'marble' ? (A.styles.staunton && A.styles.staunton.board) : id === 'modern' ? (modern && modern.board) : null;
  if ((id === 'marble' || id === 'modern') && model) {   // a model's own board
    const b = receive(new THREE.Mesh(model.geo, model.mat)); b.castShadow = true; grp.add(b);
    const bb = model.geo.boundingBox || (model.geo.computeBoundingBox(), model.geo.boundingBox);
    half = bb.max.x; bottom = bb.min.y; labelCol = id === 'marble' ? 'rgba(236,232,224,0.9)' : 'rgba(240,214,170,0.95)';
    if (id === 'modern') labelY = Math.max(0.002, bb.max.y - 0.0);
  } else if (id === 'walnut' && A.oak && A.walnut) {   // inlaid oak and walnut squares, walnut frame
    half = 4.74; labelCol = 'rgba(244,226,190,0.95)'; bottom = -0.34;
    const mat = (T, color, rough) => new THREE.MeshPhysicalMaterial({ map: T.d, roughnessMap: T.r, normalMap: T.n, normalScale: new THREE.Vector2(0.5, 0.5), color, roughness: rough, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 1 });
    grp.add(receive(new THREE.Mesh(woodTiles(true), mat(A.oak, '#fff3e0', 1))), receive(new THREE.Mesh(woodTiles(false), mat(A.walnut, '#c8915f', 1))));
    const fr = mat(A.walnut, '#6e4a33', 1); fr.map = A.walnut.d.clone(); fr.map.repeat.set(3, 3); fr.map.needsUpdate = true;
    const frame = receive(new THREE.Mesh(new RoundedBoxGeometry(9.48, 0.32, 9.48, 4, 0.08), fr));
    frame.position.y = -0.18; frame.castShadow = true; grp.add(frame); labelY = -0.018;
  } else {
    const t = neonCanvas(), top = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshPhysicalMaterial({ map: t.map, emissive: 0xffffff, emissiveMap: t.emissive, emissiveIntensity: 1.9, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, transparent: tier !== 'low', opacity: tier === 'low' ? 1 : 0.72 }));
    top.rotation.x = -Math.PI / 2; grp.add(receive(top)); labelCol = 'rgba(205,160,255,1)'; reflect = tier !== 'low';
    const side = new THREE.Mesh(new RoundedBoxGeometry(9.1, 0.3, 9.1, 3, 0.05), new THREE.MeshPhysicalMaterial({ color: '#07060b', roughness: 0.25, metalness: 0.6, clearcoat: 1 }));
    side.position.y = -0.157; grp.add(receive(side));
  }
  const lab = labels(flip, labelCol, half); lab.position.y = labelY; grp.add(lab);
  return { grp, half, reflect, lab, labelCol, bottom };
}

// A table under the board in the room scenes, so the board rests on something.
export function buildTable(kind, A, y) {
  let mat;
  if ((kind === 'walnut' || kind === 'oak') && A[kind]) {
    const T = A[kind], d = T.d.clone(), r = T.r.clone(), n = T.n.clone(); [d, r, n].forEach((t) => { t.repeat.set(2.2, 1.6); t.needsUpdate = true; });
    mat = new THREE.MeshPhysicalMaterial({ map: d, roughnessMap: r, normalMap: n, color: kind === 'walnut' ? '#8a6446' : '#d9c3a2', roughness: 1, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  } else if (kind === 'stone') mat = new THREE.MeshStandardMaterial({ color: '#77736c', roughness: 0.85, metalness: 0 });
  else mat = new THREE.MeshPhysicalMaterial({ color: '#0b0a0e', roughness: 0.2, metalness: 0.3, clearcoat: 1 });
  const t = new THREE.Mesh(new RoundedBoxGeometry(17, 0.5, 13, 4, 0.12), mat); t.position.y = y - 0.25; t.receiveShadow = true; return t;
}
