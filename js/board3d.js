// My Chess Mentor: 3D board (three.js). Same API as the 2D board: set(o) draws, onTap(square) reports taps.
// Renderer only: rules stay in chess.js and the app. Renders on demand (no loop while idle) to save battery.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLYPH } from './board.js';
import { PIECE_SETS, BOARDS } from './board_styles.js';

const F = 'abcdefgh', START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const V2 = (r, y) => new THREE.Vector2(r, y);
const sqPos = (s) => new THREE.Vector3(F.indexOf(s[0]) - 3.5, 0, 4.5 - +s[1]);
const css = (n, fb) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || fb;
const HEIGHT = { p: 0.75, n: 1.08, b: 1.1, r: 0.9, q: 1.19, k: 1.37 };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- piece shapes (lathe profiles, units: one square = 1) ----------
function arc(cy, r, a0, a1, n = 8) { const p = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; p.push([Math.max(0, r * Math.cos(a)), cy + r * Math.sin(a)]); } return p; }
const BASE = [[0, 0], [0.37, 0], [0.37, 0.05], [0.345, 0.08], [0.345, 0.11], [0.28, 0.15]];
function lathe(pts, seg) { return new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), seg); }
function merge(parts) { return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false); }
function at(g, x, y, z, ry = 0) { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; }
function buildGeometries(seg) {
  const G = {};
  G.p = merge([lathe([...BASE, [0.2, 0.2], [0.14, 0.4], [0.21, 0.44], [0.21, 0.47], [0.12, 0.5], ...arc(0.61, 0.14, -35, 90)], seg)]);
  const rook = [lathe([...BASE, [0.25, 0.2], [0.21, 0.3], [0.2, 0.58], [0.27, 0.62], [0.27, 0.66], [0.24, 0.68], [0.26, 0.7], [0.29, 0.72], [0.29, 0.8], [0.2, 0.8], [0.2, 0.76], [0, 0.76]], seg)];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; rook.push(at(new THREE.BoxGeometry(0.1, 0.1, 0.08), Math.cos(a) * 0.245, 0.85, Math.sin(a) * 0.245, -a + Math.PI / 2)); }
  G.r = merge(rook);
  G.b = merge([lathe([...BASE, [0.22, 0.2], [0.15, 0.42], [0.13, 0.56], [0.21, 0.6], [0.21, 0.63], [0.13, 0.66], [0.17, 0.72], [0.19, 0.8], [0.17, 0.88], [0.11, 0.96], [0.04, 1.0], ...arc(1.05, 0.05, -60, 90, 6)], seg)]);
  const queen = [lathe([...BASE, [0.24, 0.2], [0.16, 0.44], [0.13, 0.7], [0.22, 0.74], [0.22, 0.77], [0.14, 0.8], [0.16, 0.86], [0.26, 1.0], [0.22, 1.02], [0.12, 1.04], [0.06, 1.08], ...arc(1.13, 0.055, -60, 90, 6)], seg)];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; queen.push(at(new THREE.SphereGeometry(0.035, 10, 8), Math.cos(a) * 0.245, 1.025, Math.sin(a) * 0.245)); }
  G.q = merge(queen);
  G.k = merge([lathe([...BASE, [0.25, 0.2], [0.17, 0.46], [0.14, 0.78], [0.23, 0.82], [0.23, 0.85], [0.15, 0.88], [0.17, 0.94], [0.24, 1.08], [0.2, 1.1], [0.1, 1.12], [0, 1.13]], seg),
    at(new THREE.BoxGeometry(0.07, 0.27, 0.07), 0, 1.245, 0), at(new THREE.BoxGeometry(0.21, 0.07, 0.07), 0, 1.27, 0)]);
  const s = new THREE.Shape(), K = [[0.18, 0.18], [0.21, 0.34], [0.12, 0.5], [0.2, 0.6], [0.38, 0.62], [0.43, 0.66], [0.42, 0.74], [0.3, 0.81], [0.16, 0.92], [0.12, 1.02], [0.06, 1.12], [0.0, 1.03], [-0.1, 0.97], [-0.2, 0.86], [-0.26, 0.7], [-0.28, 0.5], [-0.25, 0.3], [-0.24, 0.18]];
  s.moveTo(-0.24, 0.18); K.forEach(([x, y]) => s.lineTo(x, y));
  const head = new THREE.ExtrudeGeometry(s, { depth: 0.17, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 3, curveSegments: 4 }); head.translate(0, 0, -0.085);
  const eye = (z) => at(new THREE.SphereGeometry(0.028, 10, 8), 0.2, 0.82, z);
  G.n = merge([lathe([...BASE, [0.26, 0.2], [0, 0.2]], seg), head, eye(0.115), eye(-0.115)]);
  G.trim = new THREE.TorusGeometry(0.357, 0.013, 8, seg * 2); G.trim.rotateX(Math.PI / 2); G.trim.translate(0, 0.065, 0);
  return G;
}

// ---------- canvas textures ----------
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function noise(g, w, h, n, alpha, light) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${light ? '255,255,255' : '0,0,0'},${Math.random() * alpha})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } }
function boardCanvas(id, glow, flip) {
  const B = BOARDS[id], N = 2048, u = N / 9, c = canvas(N), g = c.getContext('2d'), e = glow ? canvas(1024) : null, eg = e && e.getContext('2d');
  g.fillStyle = B.frame; g.fillRect(0, 0, N, N);
  if (id === 'walnut') { for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(20,10,4,${Math.random() * 0.25})`; g.lineWidth = 1 + Math.random() * 3; const y = Math.random() * N; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(N / 3, y + Math.random() * 30 - 15, 2 * N / 3, y + Math.random() * 30 - 15, N, y + Math.random() * 20 - 10); g.stroke(); } }
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    const x = (f + 0.5) * u, y = (r + 0.5) * u, light = (f + r) % 2 === 0;
    g.fillStyle = light ? B.l : B.d; g.fillRect(x, y, u + 0.5, u + 0.5);
    if (id === 'walnut') { g.save(); g.beginPath(); g.rect(x, y, u, u); g.clip(); const vert = (f + r) % 2; for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${light ? '90,50,20' : '30,14,6'},${0.08 + Math.random() * 0.14})`; g.lineWidth = 1 + Math.random() * 2.5; g.beginPath(); const p = Math.random() * u; if (vert) { g.moveTo(x + p, y); g.bezierCurveTo(x + p + 8, y + u / 3, x + p - 8, y + 2 * u / 3, x + p + 4, y + u); } else { g.moveTo(x, y + p); g.bezierCurveTo(x + u / 3, y + p + 8, x + 2 * u / 3, y + p - 8, x + u, y + p + 4); } g.stroke(); } g.restore(); }
  }
  if (id === 'slate') noise(g, N, N, 60000, 0.12, true);
  if (id === 'neon') {
    noise(g, N, N, 30000, 0.05, true);
    g.strokeStyle = 'rgba(178,102,255,0.55)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { const p = (i + 0.5) * u; g.beginPath(); g.moveTo(p, 0.5 * u); g.lineTo(p, 8.5 * u); g.moveTo(0.5 * u, p); g.lineTo(8.5 * u, p); g.stroke(); }
    eg.fillStyle = '#000'; eg.fillRect(0, 0, 1024, 1024); const k = 1024 / 9;
    eg.strokeStyle = '#7a2cff'; eg.lineWidth = 1.5; for (let i = 0; i <= 8; i++) { const p = (i + 0.5) * k; eg.beginPath(); eg.moveTo(p, 0.5 * k); eg.lineTo(p, 8.5 * k); eg.moveTo(0.5 * k, p); eg.lineTo(8.5 * k, p); eg.stroke(); }
    eg.strokeStyle = '#00d8ff'; eg.lineWidth = 5; eg.strokeRect(0.32 * k, 0.32 * k, 8.36 * k, 8.36 * k);
    g.strokeStyle = '#00f0ff'; g.lineWidth = 8; g.strokeRect(0.32 * u, 0.32 * u, 8.36 * u, 8.36 * u);
  } else { g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 6; g.strokeRect(0.5 * u - 3, 0.5 * u - 3, 8 * u + 6, 8 * u + 6); }
  // coordinates on both sides, each readable from its own player's chair
  g.fillStyle = id === 'walnut' ? 'rgba(240,222,186,0.95)' : id === 'neon' ? 'rgba(205,160,255,1)' : 'rgba(220,216,232,0.9)';
  g.font = `700 ${Math.round(u * 0.3)}px "JetBrains Mono", ui-monospace, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lab = (t, x, y, rot) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillText(t, 0, 0); g.restore(); };
  for (let i = 0; i < 8; i++) {
    const p = (i + 1) * u;
    if (!flip) { lab(F[i], p, 8.75 * u, 0); lab(String(8 - i), 0.25 * u, p, 0); }
    else { lab(F[i], p, 0.25 * u, Math.PI); lab(String(8 - i), 8.75 * u, p, Math.PI); }
  }
  return { map: tex(c), emissive: e ? tex(e) : null };
}
function radial(stops, size = 256) { const c = canvas(size), g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, size, size); return tex(c); }
function outline(dashed) { const c = canvas(256), g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 14; if (dashed) g.setLineDash([34, 18]); g.strokeRect(14, 14, 228, 228); return tex(c); }

export class Board3D {
  constructor(host, onTap, opt = {}) {
    this.host = host; this.onTap = onTap; this.o = { fen: 'start', flip: false };
    this.opt = Object.assign({ set: 'neon', board: 'neon', cam: 'player', anim: 'normal', quality: 'auto' }, opt);
    this.tier = this.pickTier(); this.meshes = {}; this.map = {}; this.fen = null; this.flip = false; this.tweens = []; this.fx = [];
    const R = (this.renderer = new THREE.WebGLRenderer({ antialias: this.tier !== 'low', powerPreference: 'high-performance' }));
    R.setPixelRatio(Math.min(devicePixelRatio || 1, { high: 2, medium: 1.5, low: 1 }[this.tier]));
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = R.domElement; this.canvas.className = 'board3d'; this.canvas.setAttribute('role', 'img'); this.canvas.setAttribute('aria-label', 'Chess board, 3D');
    host.appendChild(this.canvas);
    const S = (this.scene = new THREE.Scene());
    S.background = radial([[0, '#16112a'], [0.55, '#0a0812'], [1, '#050407']], 512);
    const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; S.environmentIntensity = 0.55; pm.dispose();
    this.hemi = new THREE.HemisphereLight(0xcfc6ff, 0x0a0812, 0.55); S.add(this.hemi);
    const key = (this.key = new THREE.DirectionalLight(0xffffff, 1.8)); key.position.set(-4, 11, 6); key.castShadow = true;
    const sm = this.tier === 'high' ? 2048 : 1024; key.shadow.mapSize.set(sm, sm); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    S.add(key);
    const rim = (this.rim = new THREE.DirectionalLight(0x9a5cff, 0.9)); rim.position.set(6, 4, -7); S.add(rim);
    this.G = buildGeometries(this.tier === 'low' ? 24 : 40);
    this.boardGroup = new THREE.Group(); this.pieces = new THREE.Group(); this.ov = new THREE.Group(); S.add(this.boardGroup, this.pieces, this.ov);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshStandardMaterial({ color: 0x050407, roughness: 1, transparent: true, alphaMap: radial([[0, '#fff'], [0.55, '#888'], [1, '#000']]) }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.32; ground.receiveShadow = true; S.add(ground);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.5, 80);
    this.target = new THREE.Vector3(0, 0, 0.25);
    this.controls = new OrbitControls(this.camera, this.canvas);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.12, rotateSpeed: 0.6, zoomSpeed: 0.6, minPolarAngle: 0.02, maxPolarAngle: 1.2 });
    this.controls.target.copy(this.target);
    this.fine = matchMedia('(pointer: fine)').matches; this.controls.enabled = this.fine;
    this.canvas.style.touchAction = this.fine ? 'none' : 'manipulation';
    this.controls.addEventListener('change', () => this.req());
    this.mats(); this.buildBoard(); this.overlayMats();
    this.post(); this.lights();
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    this.canvas.addEventListener('pointerup', (e) => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null; if (moved < 8 && dt < 700) { const s = this.pickSquare(e.clientX, e.clientY); if (s && this.onTap) this.onTap(s); } });
    this.canvas.addEventListener('dblclick', () => this.resetView());
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    document.fonts && document.fonts.ready.then(() => { this.buildBoard(); this.req(); });
    this.resize(); this.place(false);
  }
  pickTier() {
    const q = this.opt.quality; if (q !== 'auto') return q;
    const cores = navigator.hardwareConcurrency || 4, small = Math.min(screen.width, screen.height) <= 820, touch = matchMedia('(pointer: coarse)').matches;
    return cores <= 2 ? 'low' : small || touch ? 'medium' : 'high';
  }
  post() {
    if (this.tier === 'low') { this.composer = null; return; }
    const C = (this.composer = new EffectComposer(this.renderer)); C.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.22, 1.1); C.addPass(this.bloom); C.addPass(new OutputPass());
  }
  lights() {   // violet light and strong glow belong to the neon look; warm, softer light for wood, stone and ivory
    const neonB = this.opt.board === 'neon', neonP = this.opt.set === 'neon';
    this.rim.color.set(neonB ? 0x9a5cff : 0xffe2c4); this.rim.intensity = neonB ? 0.9 : 0.55;
    this.hemi.color.set(neonB ? 0xcfc6ff : 0xfff3e6);
    if (this.bloom) this.bloom.strength = neonP ? 0.32 : this.opt.set === 'crystal' ? 0.22 : 0.1;
  }
  // ---------- materials ----------
  mats() {
    const P = PIECE_SETS[this.opt.set] || PIECE_SETS.neon, hi = this.tier === 'high';
    const m = {};
    if (this.opt.set === 'crystal') {
      const glass = (color, att, dist) => hi ? new THREE.MeshPhysicalMaterial({ color, transmission: 1, roughness: 0.06, thickness: 0.7, ior: 1.5, attenuationColor: att, attenuationDistance: dist, clearcoat: 1, envMapIntensity: 1.4 })
        : new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.8, clearcoat: 1, envMapIntensity: 1.6 });
      m.w = glass(P.w, new THREE.Color('#e8e4ff'), 3); m.b = glass(P.b, new THREE.Color('#3a1a6a'), 0.5);
    } else if (this.opt.set === 'classic') {
      m.w = new THREE.MeshPhysicalMaterial({ color: P.w, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 });
      m.b = new THREE.MeshPhysicalMaterial({ color: P.b, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.3 });
    } else {
      const wg = new THREE.Color(css(P.wg, '#b266ff')), bg = new THREE.Color(css(P.bg, '#00f0ff'));
      m.w = new THREE.MeshPhysicalMaterial({ color: P.w, metalness: 0.25, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15, emissive: wg, emissiveIntensity: 0.02 });
      m.b = new THREE.MeshPhysicalMaterial({ color: P.b, metalness: 0.6, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, emissive: bg, emissiveIntensity: 0.025 });
      m.wt = new THREE.MeshBasicMaterial({ color: wg.clone().multiplyScalar(4), toneMapped: false });
      m.bt = new THREE.MeshBasicMaterial({ color: bg.clone().multiplyScalar(2.6), toneMapped: false });
      m.wfx = wg; m.bfx = bg;
    }
    m.wfx = m.wfx || new THREE.Color('#fff2d8'); m.bfx = m.bfx || new THREE.Color('#ffb070');
    if (this.m) ['w', 'b', 'wt', 'bt'].forEach((k) => this.m[k] && this.m[k].dispose());
    this.m = m;
  }
  overlayMats() {
    const accent = new THREE.Color(css('--ui-accent', '#8f00ff')), info = new THREE.Color(css('--ui-info', '#00f0ff'));
    const base = { transparent: true, depthWrite: false, toneMapped: false };
    this.om = {
      last: new THREE.MeshBasicMaterial({ ...base, color: accent, opacity: 0.38 }),
      pick: new THREE.MeshBasicMaterial({ ...base, color: accent.clone().multiplyScalar(2), map: outline(false) }),
      hint: new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(css('--ui-warn', '#ffc224')).multiplyScalar(1.4), map: outline(true) }),
      check: new THREE.MeshBasicMaterial({ ...base, map: radial([[0, 'rgba(255,46,85,1)'], [0.45, 'rgba(255,46,85,0.55)'], [1, 'rgba(255,46,85,0)']]), color: new THREE.Color(1.6, 1.6, 1.6) }),
      dot: new THREE.MeshBasicMaterial({ ...base, color: new THREE.Color(css('--ui-accent-hi', '#b266ff')).multiplyScalar(1.3), opacity: 0.9 }),
      arrow: new THREE.MeshBasicMaterial({ ...base, color: info.clone().multiplyScalar(1.25), opacity: 0.82, depthTest: false }),
    };
    this.sq = new THREE.PlaneGeometry(1, 1); this.sq.rotateX(-Math.PI / 2);
    this.dotG = new THREE.CircleGeometry(0.13, 24); this.dotG.rotateX(-Math.PI / 2);
    this.ringG = new THREE.RingGeometry(0.38, 0.47, 40); this.ringG.rotateX(-Math.PI / 2);
    this.badges = {};
  }
  buildBoard() {
    this.boardGroup.clear();
    const id = this.opt.board in BOARDS ? this.opt.board : 'neon', B = BOARDS[id], t = boardCanvas(id, id === 'neon', this.flip);
    this.boardFlip = this.flip;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ map: t.map, roughness: this.opt.board === 'neon' ? 0.45 : this.opt.board === 'walnut' ? 0.5 : 0.7, metalness: this.opt.board === 'neon' ? 0.3 : 0.05, emissive: t.emissive ? 0xffffff : 0x000000, emissiveMap: t.emissive, emissiveIntensity: t.emissive ? 1.9 : 0 }));
    top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
    const side = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 9), new THREE.MeshStandardMaterial({ color: B.frame, roughness: 0.6, metalness: 0.2 }));
    side.position.y = -0.151; side.receiveShadow = true; side.castShadow = true;
    this.boardGroup.add(top, side);
  }
  // ---------- pieces ----------
  makePiece(ch) {
    const w = ch === ch.toUpperCase(), t = ch.toLowerCase(), g = new THREE.Group();
    const body = new THREE.Mesh(this.G[t], w ? this.m.w : this.m.b); body.castShadow = true; body.receiveShadow = true; g.add(body);
    const trim = w ? this.m.wt : this.m.bt; if (trim) g.add(new THREE.Mesh(this.G.trim, trim));
    g.userData.ch = ch; return g;
  }
  setPiece(sq, ch) { const g = this.makePiece(ch); this.face(g, sq); g.position.copy(sqPos(sq)); g.userData.sq = sq; this.pieces.add(g); this.meshes[sq] = g; return g; }
  face(g, sq) {   // a knight looks toward the centre files and a little toward the opponent, so its profile shows
    const ch = g.userData.ch; if (ch.toLowerCase() !== 'n') return;
    const dx = F.indexOf(sq[0]) < 4 ? 1 : -1, dz = ch === 'N' ? -0.45 : 0.45; g.rotation.y = Math.atan2(-dz, dx);
  }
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
    let t0 = performance.now();
    moves.forEach(([a, b]) => {
      const m = this.meshes[a]; meshes[b] = m; m.userData.sq = b;
      const knight = old[a].toLowerCase() === 'n', dist = sqPos(a).distanceTo(sqPos(b));
      this.tweens.push({ m, a: sqPos(a), b: sqPos(b), t0, dur: dur * (0.8 + Math.min(dist, 6) * 0.07), lift: knight ? 0.55 : 0.08 + dist * 0.015,
        done: () => { if (old[a] !== nw[b]) { this.pieces.remove(m); const n = this.makePiece(nw[b]); this.face(n, b); n.position.copy(sqPos(b)); n.userData.sq = b; this.pieces.add(n); this.meshes[b] = n; this.burst(b, nw[b] === nw[b].toUpperCase(), 1.4); } } });
    });
    gone.filter((s) => !used.has(s)).forEach((s) => { const m = this.meshes[s]; if (!m) return; const w = old[s] === old[s].toUpperCase(); this.fx.push({ kind: 'out', m, t0: t0 + dur * 0.62, dur: dur * 0.9 }); this.burstLater(s, !w ? false : true, t0 + dur * 0.62); });
    came.filter((c) => !moves.some((x) => x[1] === c)).forEach((c) => { const m = this.makePiece(nw[c]); this.face(m, c); m.position.copy(sqPos(c)); m.userData.sq = c; m.scale.setScalar(0.001); this.pieces.add(m); meshes[c] = m; this.fx.push({ kind: 'in', m, t0, dur }); });
    this.meshes = meshes; this.req();
  }
  dur() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 0; return { normal: 340, fast: 170, off: 0 }[this.opt.anim] ?? 340; }
  finishTweens() {
    this.tweens.forEach((t) => { t.m.position.copy(t.b); t.done && t.done(); }); this.tweens = [];
    this.fx.forEach((f) => { if (f.kind === 'out') this.pieces.remove(f.m); if (f.kind === 'in') f.m.scale.setScalar(1); if (f.kind === 'burst') this.scene.remove(f.pts); }); this.fx = [];
  }
  burstLater(sq, white, at) { this.fx.push({ kind: 'wait', at, go: () => this.burst(sq, white, 1) }); }
  burst(sq, white, k) {
    const n = 40, p = sqPos(sq), pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos.set([p.x, 0.35, p.z], i * 3); const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.6; vel.push([Math.cos(a) * s, 1.2 + Math.random() * 2.2, Math.sin(a) * s]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = (white ? this.m.wfx : this.m.bfx).clone().multiplyScalar(2.2);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size: 0.09 * k, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.scene.add(pts); this.fx.push({ kind: 'burst', pts, vel, t0: performance.now(), dur: 650 });
  }
  // ---------- overlays ----------
  overlays() {
    const o = this.o, ov = this.ov;
    ov.children.forEach((c) => { if (c.userData.own) c.geometry.dispose(); }); ov.clear();
    const plane = (s, mat, y, sc = 1) => { const m = new THREE.Mesh(this.sq, mat); m.position.copy(sqPos(s)); m.position.y = y; m.scale.setScalar(sc); m.renderOrder = 2; ov.add(m); };
    if (o.last) { plane(o.last.slice(0, 2), this.om.last, 0.004); plane(o.last.slice(2, 4), this.om.last, 0.004); }
    if (o.check) plane(o.check, this.om.check, 0.006, 1.25);
    (o.hl || []).forEach((s) => plane(s, this.om.hint, 0.008, 0.94));
    if (o.pick) plane(o.pick, this.om.pick, 0.009, 0.96);
    (o.dots || []).forEach((s) => { const m = new THREE.Mesh(this.map[s] ? this.ringG : this.dotG, this.om.dot); m.position.copy(sqPos(s)); m.position.y = 0.012; m.renderOrder = 3; ov.add(m); });
    (o.arrows || []).forEach((u) => { if (u && u.length >= 4) ov.add(this.arrow(u)); });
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
    sp.position.set(p.x + 0.28, (ch ? HEIGHT[ch.toLowerCase()] : 0.3) + 0.25, p.z); sp.scale.setScalar(0.62); sp.renderOrder = 11; return sp;
  }
  // ---------- camera ----------
  polar() { return this.opt.cam === 'top' ? 0.03 : 0.66; }
  // Smallest distance that keeps the board and the tallest pieces in view, then centre the picture (view offset).
  fit(polar, az) {
    const cam = this.camera, pts = [], v = new THREE.Vector3();
    for (const x of [-4.5, 4.5]) for (const z of [-4.5, 4.5]) { pts.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x * 0.84, 1.25, z * 0.84)); }
    cam.clearViewOffset();
    const box = (r) => { cam.position.setFromSphericalCoords(r, polar, az).add(this.target); cam.lookAt(this.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach((p) => { v.copy(p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }); return { w: x1 - x0, h: y1 - y0, cy: (y0 + y1) / 2 }; };
    let r = 7, b; for (; r < 40; r += 0.1) { b = box(r); if (b.w <= 1.95 && b.h <= 1.95) break; }
    return { r, cy: b.cy };
  }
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
  setFlip(f, animate) { this.flip = f; if (this.boardFlip !== f) this.buildBoard(); this.place(animate); }
  // ---------- API ----------
  set(o) {
    this.o = Object.assign({ flip: this.o.flip }, o);
    const fen = (this.o.fen === 'start' || !this.o.fen ? START : this.o.fen).split(' ')[0];
    if (!!this.o.flip !== this.flip) this.setFlip(!!this.o.flip, this.fen !== null);
    if (fen !== this.fen) this.syncPieces(fen);
    this.overlays(); this.req();
  }
  style(opt) {
    const old = this.opt; this.opt = Object.assign({}, this.opt, opt);
    if (opt.quality && opt.quality !== old.quality) return 'reload';
    if (opt.set && opt.set !== old.set) { this.mats(); this.finishTweens(); this.rebuild(this.map); }
    if (opt.board && opt.board !== old.board) this.buildBoard();
    if (opt.cam && opt.cam !== old.cam) this.place(true);
    if (opt.anim && opt.anim !== old.anim) this.finishTweens();
    this.lights();
    this.overlays(); this.req();
  }
  pickSquare(cx, cy) {
    const b = this.canvas.getBoundingClientRect(), ndc = new THREE.Vector2((cx - b.left) / b.width * 2 - 1, -((cy - b.top) / b.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const hit = this.ray.intersectObjects(this.pieces.children, true)[0];
    if (hit) { let g = hit.object; while (g && !g.userData.sq) g = g.parent; if (g) return g.userData.sq; }
    const p = new THREE.Vector3(); if (!this.ray.ray.intersectPlane(this.plane, p)) return null;
    const f = Math.floor(p.x + 4), r = Math.floor(4 - p.z) + 1;
    return f >= 0 && f < 8 && r >= 1 && r <= 8 ? F[f] + r : null;
  }
  screenOf(sq, y = 0.02) { const v = sqPos(sq); v.y = y; v.project(this.camera); const b = this.canvas.getBoundingClientRect(); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height }; }
  resize() {
    const w = Math.max(1, Math.round(this.host.clientWidth - 10)); if (w === this.w) return; this.w = w;
    this.renderer.setSize(w, w, false); this.canvas.style.width = '100%'; this.canvas.style.height = 'auto';
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, w); }
    this.camera.aspect = 1; this.camera.updateProjectionMatrix(); this.req();
  }
  req() { if (!this.raf && !this.hidden) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  show(on) { this.hidden = !on; this.canvas.hidden = !on; if (on) { this.resize(); this.req(); } }
  loop() {
    this.raf = 0; const now = performance.now(); let busy = false;
    if (this.camAnim) {
      const A = this.camAnim, k = Math.min(1, (now - A.t0) / A.dur), e = ease(k);
      const sp = new THREE.Spherical(A.s0.radius + (A.r1 - A.s0.radius) * e, A.s0.phi + (A.p1 - A.s0.phi) * e, A.a0 + (A.a1 - A.a0) * e);
      this.camera.position.setFromSpherical(sp).add(this.target); this.camera.lookAt(this.target);
      if (k >= 1) { this.camAnim = null; A.end(); } else busy = true;
    }
    this.tweens = this.tweens.filter((t) => {
      const k = Math.max(0, Math.min(1, (now - t.t0) / t.dur)), e = ease(k);
      t.m.position.lerpVectors(t.a, t.b, e); t.m.position.y = Math.sin(Math.PI * e) * t.lift;
      if (k >= 1) { t.m.position.copy(t.b); t.done && t.done(); return false; } busy = true; return true;
    });
    this.fx = this.fx.filter((f) => {
      if (f.kind === 'wait') { if (now >= f.at) { f.go(); return false; } busy = true; return true; }
      const k = Math.max(0, Math.min(1, (now - f.t0) / f.dur));
      if (f.kind === 'out') { const s = 1 - ease(k); f.m.scale.set(s, s, s); f.m.position.y = -0.25 * ease(k); if (k >= 1) { this.pieces.remove(f.m); return false; } }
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
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    this.frames = (this.frames || 0) + 1;
    if (busy) this.req();
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.controls.dispose(); this.renderer.dispose(); this.canvas.remove(); }
}
