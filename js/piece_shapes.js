// My Chess Mentor: two more realistic piece shapes, turned in code like on a lathe (smooth from close up, no model file).
// tall:  a slim 1950s tournament pattern: plain sweeping stems, one collar, a ball on top in the other side's colour.
// club:  a 19th century English pattern: stacked rings and barrels, made for the parlour and the coffee house.
// The knight keeps the carved head of the Staunton set (Poly Haven, CC0) on a new turned foot.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const TAU = Math.PI * 2, TOUCH = matchMedia('(pointer: coarse)').matches, SEG = TOUCH ? 32 : 60;   // fewer slices on phones and tablets

// A profile is written from the foot up: numbers are [radius, height]; words bend the line between them.
class Prof {
  constructor() { this.p = [[0, 0]]; }
  get r() { return this.p[this.p.length - 1][0]; } get y() { return this.p[this.p.length - 1][1]; }
  to(r, y) { this.p.push([Math.max(0, r), y]); return this; }
  bead(h, out, n = 9) { const r = this.r, y = this.y; for (let i = 1; i <= n; i++) { const a = Math.PI * i / n; this.to(r + out * Math.sin(a), y + h * (1 - Math.cos(a)) / 2); } return this; }        // a rounded ring
  cove(r1, y1, k = 1, n = 12) { const r = this.r, y = this.y; for (let i = 1; i <= n; i++) { const t = i / n; this.to(r + (r1 - r) * (1 - Math.pow(1 - t, 1 + k)), y + (y1 - y) * Math.pow(t, 1 + k * 0.6)); } return this; }   // sweeps in fast, then rises
  flare(r1, y1, k = 1, n = 12) { const r = this.r, y = this.y; for (let i = 1; i <= n; i++) { const t = i / n; this.to(r + (r1 - r) * Math.pow(t, 1 + k), y + (y1 - y) * t); } return this; }                         // opens like a cup
  ball(rad, n = 16) { const r = this.r, c = this.y + Math.sqrt(Math.max(0, rad * rad - r * r)), a0 = Math.asin(Math.min(1, -(c - this.y) / rad)); for (let i = 1; i <= n; i++) { const a = a0 + (Math.PI / 2 - a0) * i / n; this.to(rad * Math.cos(a), c + rad * Math.sin(a)); } return this; }
  dome(h, n = 10) { const r = this.r, y = this.y; for (let i = 1; i <= n; i++) { const a = Math.PI / 2 * i / n; this.to(r * Math.cos(a), y + h * Math.sin(a)); } return this; }
  step(dr) { return this.to(this.r + dr, this.y + 0.004); }
  geo(seg = SEG) {   // real edges stay crisp, curves stay smooth: a point is doubled where the line turns by more than 38 degrees
    const q = [this.p[0]]; for (let i = 1; i < this.p.length; i++) { const a = q[q.length - 1], b = this.p[i]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-5) q.push(b); }
    const parts = []; let run = [q[0]]; for (let i = 1; i < q.length; i++) { run.push(q[i]); const n = q[i + 1]; if (n) { const a = Math.atan2(q[i][1] - q[i - 1][1], q[i][0] - q[i - 1][0]), b = Math.atan2(n[1] - q[i][1], n[0] - q[i][0]); let d = Math.abs(b - a); if (d > Math.PI) d = TAU - d; if (d > 0.66) { parts.push(run); run = [q[i]]; } } } parts.push(run);
    return mergeGeometries(parts.map((r) => new THREE.LatheGeometry(r.map(([x, y]) => new THREE.Vector2(x, y)), seg)));
  }
}
const P = () => new Prof(), join = (L) => mergeGeometries(L.map((g) => { const h = g.index ? g : mergeVertices(g); for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'uv'].includes(k)) h.deleteAttribute(k); return h; }));
// Battlements: n blocks standing in a ring, with softened edges.
function blocks(n, r0, r1, y, h, gap) {
  const a = TAU / n - gap, b = 0.012, s = new THREE.Shape(), k = b / r1; s.absarc(0, 0, r1 - b, k, a - k, false); s.absarc(0, 0, r0 + b, a - k, k, true); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h - b, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: TOUCH ? 5 : 10 }).rotateX(-Math.PI / 2).translate(0, y, 0); return Array.from({ length: n }, (_, i) => g.clone().rotateY(i * TAU / n));
}
const pearls = (n, r, y, rad) => Array.from({ length: n }, (_, i) => new THREE.SphereGeometry(rad, TOUCH ? 10 : 18, TOUCH ? 8 : 12).translate(r * Math.cos(i * TAU / n), y, r * Math.sin(i * TAU / n)));
const ballAt = (y, r) => new THREE.SphereGeometry(r, TOUCH ? 24 : 36, TOUCH ? 16 : 24).translate(0, y, 0);
// A slanted saw cut in the bishop's hat: points inside the cut move toward the middle.
function saw(g, y0, half, depth) { const p = g.attributes.position, n = new THREE.Vector3(0.62, 0.785, 0); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.abs(x * n.x + (y - y0) * n.y); if (d < half && x > 0) { const k = 1 - depth * (1 - Math.pow(d / half, 4)) * Math.min(1, x / 0.05); p.setX(i, x * k); p.setZ(i, z * k); } } g.computeVertexNormals(); return g; }
function finer(prof, y0, y1) { const o = []; prof.p.forEach((q, i) => { const a = prof.p[i - 1]; if (a && q[1] > y0 && a[1] < y1) for (let k = 1; k < 6; k++) o.push([a[0] + (q[0] - a[0]) * k / 6, a[1] + (q[1] - a[1]) * k / 6]); o.push(q); }); prof.p = o; return prof; }
// The carved head without its old foot: triangles below the cut go, the new foot hides the seam.
function head(knight, cut, scale, lift) {
  const g = knight.toNonIndexed(), p = g.attributes.position, keep = []; for (let i = 0; i < p.count; i += 3) if (Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > cut) keep.push(i, i + 1, i + 2);
  const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; if (!a) continue; const n = a.itemSize, b = new Float32Array(keep.length * n); keep.forEach((v, j) => { for (let c = 0; c < n; c++) b[j * n + c] = a.array[v * n + c]; }); o.setAttribute(k, new THREE.BufferAttribute(b, n)); }
  return o.scale(scale, scale, scale).translate(0, lift, 0);
}

function tall(knight) {
  const foot = (r, h) => P().to(r - 0.012, 0).to(r, 0.012).to(r, 0.05).bead(0.055, 0.012).to(r - 0.03, 0.112).cove(r * 0.6, 0.112 + h, 0.8);
  const k = { main: join([foot(0.375, 0.16).cove(0.115, 0.98, 0.9, 22).step(0.09).bead(0.05, 0.018).to(0.125, 1.045).flare(0.225, 1.37, 0.75, 16).bead(0.03, 0.006).to(0.2, 1.405).dome(0.085).geo()]), tip: ballAt(1.545, 0.066) };
  const q = { main: join([foot(0.36, 0.15).cove(0.108, 0.88, 0.9, 22).step(0.085).bead(0.046, 0.017).to(0.115, 0.942).flare(0.225, 1.22, 0.9, 16).to(0.232, 1.236).to(0.2, 1.236).to(0.185, 1.215).dome(0.085).geo(), ...pearls(9, 0.207, 1.238, 0.034)]), tip: ballAt(1.345, 0.052) };
  const b = { main: join([foot(0.32, 0.13).cove(0.095, 0.7, 0.9, 20).step(0.075).bead(0.042, 0.015).to(0.1, 0.758).flare(0.162, 0.86, -0.35, 10).cove(0.045, 1.13, -0.42, 16).to(0, 1.135).geo()]), tip: ballAt(1.165, 0.048) };
  const r = { main: join([foot(0.335, 0.13).cove(0.17, 0.62, 0.7, 18).step(0.035).bead(0.04, 0.014).to(0.19, 0.675).flare(0.225, 0.76, 0.6).to(0.225, 0.84).to(0.15, 0.84).to(0.14, 0.8).to(0, 0.8).geo(), ...blocks(6, 0.15, 0.225, 0.835, 0.085, 0.3)]) };
  const p = { main: join([foot(0.27, 0.1).cove(0.082, 0.46, 0.9, 18).step(0.068).bead(0.036, 0.013).to(0.075, 0.51).ball(0.135, 20).geo()]) };
  const n = { main: join([P().to(0.328, 0).to(0.34, 0.012).to(0.34, 0.05).bead(0.055, 0.012).to(0.31, 0.112).cove(0.285, 0.2, 0.6).bead(0.03, 0.012).to(0.27, 0.235).to(0, 0.235).geo(), head(knight, 0.27, 0.9, -0.035)]) };
  return { k, q, b, r, p, n };
}
function club(knight) {
  const foot = (r, h) => P().to(r - 0.015, 0).to(r, 0.015).to(r, 0.045).bead(0.05, 0.014).step(-0.03).to(r - 0.035, 0.11).cove(r * 0.66, 0.11 + h * 0.55, 0.4).bead(0.045, 0.022).step(-0.02).cove(r * 0.42, 0.17 + h, 0.7);
  const ring = (pf, rs) => { rs.forEach(([out, h]) => { pf.bead(h, out).step(-0.004); }); return pf; };
  const k = { main: join([ring(foot(0.37, 0.16).flare(0.178, 0.6, 0.3), [[0.055, 0.05], [0.03, 0.035]]).cove(0.105, 0.78, 0.6).flare(0.13, 0.86, 0.5).bead(0.045, 0.06).step(-0.03).bead(0.035, 0.04).step(-0.03).flare(0.185, 1.12, 0.6).bead(0.04, 0.02).step(-0.04).dome(0.1).geo(), P().to(0.03, 1.28).to(0.05, 1.3).bead(0.035, 0.02).to(0.034, 1.35).flare(0.062, 1.41, 0.6).ball(0.074, 14).geo()]) };
  const q = { main: join([ring(foot(0.345, 0.15).flare(0.165, 0.54, 0.3), [[0.05, 0.048], [0.026, 0.032]]).cove(0.095, 0.7, 0.6).flare(0.118, 0.77, 0.5).bead(0.042, 0.055).step(-0.028).bead(0.032, 0.035).step(-0.026).flare(0.16, 0.98, 0.7).bead(0.036, 0.018).step(-0.035).dome(0.07).geo(), P().to(0.03, 1.1).to(0.048, 1.115).ball(0.082, 16).geo()]) };
  const bp = finer(ring(foot(0.31, 0.13).flare(0.135, 0.44, 0.3), [[0.045, 0.044]]).cove(0.08, 0.58, 0.6).bead(0.038, 0.055).step(-0.018).bead(0.028, 0.03).to(0.08, 0.665).flare(0.142, 0.77, -0.4, 12).cove(0.03, 1.02, -0.42, 18), 0.72, 1);
  const b = { main: join([saw(bp.ball(0.042, 12).geo(TOUCH ? 56 : 96), 0.875, 0.021, 0.42)]) };
  const r = { main: join([ring(foot(0.32, 0.13).flare(0.185, 0.36, 0.3), [[0.035, 0.042]]).to(0.178, 0.42).cove(0.168, 0.66, 0.2).bead(0.04, 0.045).step(-0.012).flare(0.215, 0.76, 0.4).to(0.215, 0.8).to(0.145, 0.8).to(0.135, 0.76).to(0, 0.76).geo(), ...blocks(8, 0.145, 0.215, 0.795, 0.075, 0.26)]) };
  const p = { main: join([foot(0.265, 0.1).cove(0.075, 0.42, 0.6).bead(0.036, 0.06).step(-0.02).bead(0.026, 0.03).to(0.07, 0.5).ball(0.125, 20).geo()]) };
  const n = { main: join([foot(0.33, 0.05).to(0.27, 0.225).bead(0.03, 0.02).to(0.26, 0.262).to(0, 0.262).geo(), head(knight, 0.27, 0.86, 0.005)]) };
  return { k, q, b, r, p, n };
}
// st: an empty style; stn: the loaded Staunton style. Parts marked alt are made of the other side's material.
export function shapeStyle(st, id, stn) {
  const S = (id === 'tall' ? tall : club)(stn.parts.w.n[0].geo), ivory = new THREE.MeshPhysicalMaterial({ color: '#e9dfcb', roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2 }), ebony = new THREE.MeshPhysicalMaterial({ color: '#17130f', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.18 });
  for (const t in S) for (const c of ['w', 'b']) { const me = c === 'w' ? ivory : ebony, him = c === 'w' ? ebony : ivory; st.parts[c][t] = [{ geo: S[t].main, mat: me }]; if (S[t].tip) st.parts[c][t].push({ geo: S[t].tip, mat: him, alt: true }); }
  st.knightYaw = stn.knightYaw;
}
