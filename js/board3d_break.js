// A captured piece breaks apart: its own shape is cut into chunks, each with its own path (thrown, spinning, falling, sliding
// to a stop), all moved by the graphics card from one number, the time. The cut is made once per shape and kept.
import * as THREE from 'three';
const cuts = new WeakMap(), mats = new WeakMap(), CHUNKS = 22;
let sharedNoise = 0;
function rnd() { sharedNoise = (sharedNoise * 16807 + 11) % 2147483647; return sharedNoise / 2147483647; }

function cut(geo) {
  if (cuts.has(geo)) return cuts.get(geo);
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), p = g.attributes.position, n = p.count, seeds = []; sharedNoise = 977;
  for (let i = 0; i < CHUNKS; i++) { const k = (rnd() * n) | 0; seeds.push([p.getX(k), p.getY(k), p.getZ(k), rnd(), rnd(), rnd()]); }
  const c = new Float32Array(n * 3), r = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; let best = seeds[0], bd = 1e9;
    for (const s of seeds) { const d = (s[0] - x) ** 2 + (s[1] - y) ** 2 * 0.7 + (s[2] - z) ** 2; if (d < bd) { bd = d; best = s; } }
    for (let j = i; j < i + 3; j++) { c.set([best[0] * 0.75, best[1], best[2] * 0.75], j * 3); r.set([best[3], best[4], best[5]], j * 3); }
  }
  g.setAttribute('aMid', new THREE.BufferAttribute(c, 3)); g.setAttribute('aRnd', new THREE.BufferAttribute(r, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 6);
  cuts.set(geo, g); return g;
}
const TURN = `attribute vec3 aMid, aRnd; uniform float bT; uniform vec3 bDir;
  mat3 bRot(vec3 a, float w){ float s = sin(w), c = cos(w), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
  float bLand(){ float v = 1.6 + 2.6 * aRnd.x * (0.5 + aMid.y), h = max(aMid.y - 0.05, 0.0); return (v + sqrt(v * v + 19.0 * h)) / 9.5; }
  mat3 bSpin(){ float l = bLand(), t = min(bT, l) + max(0.0, min(bT - l, 0.25)) * 0.3; return bRot(normalize(aRnd - 0.5 + vec3(0.01)), t * (5.0 + 9.0 * aRnd.y)); }`;
function breaking(src) {
  if (mats.has(src)) return mats.get(src);
  const m = src.clone(), U = { bT: { value: 0 }, bDir: { value: new THREE.Vector3() } }; m.side = THREE.DoubleSide; const k0 = src.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { if (src.onBeforeCompile) src.onBeforeCompile.call(src, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = TURN + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = bSpin() * objectNormal;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float l = bLand(), v = 1.6 + 2.6 * aRnd.x * (0.5 + aMid.y), t = min(bT, l), slide = t + max(0.0, bT - l) * 0.3 * exp(-3.0 * max(0.0, bT - l));
        vec3 away = normalize(vec3(aMid.x, 0.0, aMid.z) + vec3(aRnd.z - 0.5, 0.0, aRnd.y - 0.5) * 0.25 + vec3(1e-4)); vec3 vel = away * (0.9 + 1.5 * aRnd.y) + bDir * (0.8 + 2.4 * aRnd.z * (0.4 + aMid.y));
        vec3 q = bSpin() * (transformed - aMid) * (1.0 - smoothstep(0.75, 1.0, bT)); transformed = aMid + q + vel * slide; transformed.y += v * t - 4.75 * t * t; if (bT > l) { float b = bT - l; transformed.y += max(0.0, 0.9 * b - 4.75 * b * b); } }`); };
  m.customProgramCacheKey = () => 'break' + k0; m.userData.U = U; mats.set(src, m); return m;
}
// group: the piece on the board; dir: the way the blow travels, in board directions. Swaps the piece for its chunks and
// returns { at(t) } with t from 0 to 1 second.
export function breakPiece(group, dir) {
  const list = [], body = group.children[0], d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -group.rotation.y);
  body.children.slice().forEach((x) => { if (!x.isMesh) return; const m = new THREE.Mesh(cut(x.geometry), breaking(x.material)); m.position.copy(x.position); m.quaternion.copy(x.quaternion); m.scale.copy(x.scale); m.castShadow = false; m.receiveShadow = true; body.remove(x); body.add(m); m.material.userData.U.bDir.value.copy(d); m.material.userData.U.bT.value = 0; list.push(m); });
  group.children.forEach((c) => { if (c.userData.contact) c.visible = false; });
  return { at(t) { list.forEach((m) => { m.material.userData.U.bT.value = t; }); } };
}
// Get the cut and the shader ready before the first capture, so the game does not stutter.
export function warmBreak(mesh) { return new THREE.Mesh(cut(mesh.geometry), breaking(mesh.material)); }
export function dropBreak(mat) { const m = mat && mats.get(mat); if (m) { m.dispose(); mats.delete(mat); } }
