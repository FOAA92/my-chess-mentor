// Repairs for the Champions models, done once when a model loads, so nobody has to download the fighters again:
// 1. triangles left over from cutting weapons free (webs between arm, weapon and cape) are taken out; the list is
//    assets/champions/fixes.json, made by tools/find_champion_webs.py;
// 2. the queens' shoes were tied to the gown: they follow the foot again;
// 3. both knights carry a new domed, painted shield, built here in code (js drawing, no file).
import * as THREE from 'three';
const V3 = THREE.Vector3, nm = (b) => b.name.replace(/^mixamorig:?/, '');
const bindPos = (sk, n) => { const i = sk.bones.findIndex((b) => nm(b) === n); return i < 0 ? null : new V3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); };
export function unpack(list) { const s = new Set(); let k = 0; for (let i = 0; i < list.length; i += 2) { k += list[i]; for (let j = 0; j < list[i + 1]; j++) s.add(k + j); k += list[i + 1]; } return s; }   // skip, run, skip, run

function dropTriangles(mesh, list) {
  const g = mesh.geometry, ix = g.index; if (!ix || !list || !list.length) return; const gone = unpack(list), keep = new (ix.array.constructor)(ix.count - gone.size * 3); let n = 0;
  for (let t = 0; t < ix.count / 3; t++) if (!gone.has(t)) for (let e = 0; e < 3; e++) keep[n++] = ix.getX(t * 3 + e); g.setIndex(new THREE.BufferAttribute(keep, 1));
}
export function shoes(mesh) {
  const g = mesh.geometry, sk = mesh.skeleton, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = new V3(), c = new V3(), foot = {}, H = bindPos(sk, 'Head').y - bindPos(sk, 'LeftFoot').y;
  for (const s of ['Left', 'Right']) { const a = bindPos(sk, s + 'Foot'), b = bindPos(sk, s + 'ToeBase'); foot[s] = { i: sk.bones.findIndex((x) => nm(x) === s + 'Foot'), l: new THREE.Line3(a, b ? b.clone().add(b.clone().sub(a).multiplyScalar(0.8)) : a), a }; }
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); for (const s of ['Left', 'Right']) { const F = foot[s]; if (v.y > F.a.y + 0.035 * H) continue; F.l.closestPointToPoint(v, true, c); if (Math.hypot(v.x - c.x, v.z - c.z) < 0.052 * H) { si.setXYZW(i, F.i, 0, 0, 0); sw.setXYZW(i, 1, 0, 0, 0); } } }
  si.needsUpdate = sw.needsUpdate = true;
}

// The Heroic king's hammer: the inner half of its head and the upper shaft hung on the arm bones, so it tore apart when he
// moved. Everything inside the hammer's own space (measured in the rest pose, in body heights) now follows the hand.
export function hammer(mesh) {
  const g = mesh.geometry, sk = mesh.skeleton, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = new V3(), hand = sk.bones.findIndex((b) => nm(b) === 'RightHand'); let lo = 1e9, hi = -1e9;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } const H = hi - lo, mid = (hi + lo) / 2;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); const x = v.x / H, y = (v.y - mid) / H, z = v.z / H, head = y > 0.15 && x < -0.2 && Math.abs(z) < 0.07, shaft = y > 0.05 && y < 0.17 && Math.abs(x + 0.234 + y * 0.105) < 0.018 && Math.abs(z - 0.008) < 0.018; if (head || shaft) { si.setXYZW(i, hand, 0, 0, 0); sw.setXYZW(i, 1, 0, 0, 0); } }
  si.needsUpdate = sw.needsUpdate = true;
}
export const rebind = (mesh, id) => { if (id.endsWith('_q')) shoes(mesh); if (id === 'cw_k') hammer(mesh); };

// ---------- shields ----------
function horse(x) {   // a horse's head looking left, in a box from -1 to 1
  x.beginPath(); x.moveTo(-0.08, -0.95); x.lineTo(0.06, -0.72); x.bezierCurveTo(0.5, -0.66, 0.86, -0.2, 0.84, 0.5); x.bezierCurveTo(0.83, 0.72, 0.74, 0.86, 0.62, 0.95); x.bezierCurveTo(0.4, 0.8, 0.1, 0.82, -0.16, 0.95); x.bezierCurveTo(-0.3, 0.6, 0.02, 0.38, 0.1, 0.02); x.bezierCurveTo(-0.02, 0.14, -0.2, 0.16, -0.34, 0.17); x.bezierCurveTo(-0.46, 0.22, -0.52, 0.42, -0.68, 0.42); x.bezierCurveTo(-0.82, 0.42, -0.9, 0.26, -0.84, 0.1); x.bezierCurveTo(-0.76, -0.12, -0.56, -0.3, -0.44, -0.54); x.bezierCurveTo(-0.36, -0.68, -0.24, -0.74, -0.14, -0.76); x.closePath();
}
function paint(army) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), W = army === 'w', R = N / 2; x.translate(R, R); let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  x.fillStyle = W ? '#b08a3e' : '#3a3a40'; x.fillRect(-R, -R, N, N);
  const g = x.createRadialGradient(0, 0, 20, 0, 0, R * 0.84); (W ? ['#5d2f92', '#452070', '#281046'] : ['#7c1a1c', '#54100f', '#26090a']).forEach((k, i) => g.addColorStop(i / 2, k)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * 0.83, 0, 7); x.fill();
  for (let i = 0; i < 16; i++) { x.save(); x.rotate(i * Math.PI / 8); x.beginPath(); x.moveTo(0, 0); x.lineTo(R * 0.83 * Math.sin(0.098), -R * 0.83 * Math.cos(0.098)); x.lineTo(-R * 0.83 * Math.sin(0.098), -R * 0.83 * Math.cos(0.098)); x.fillStyle = W ? 'rgba(255,240,220,.10)' : 'rgba(0,0,0,.28)'; x.fill(); x.restore(); }
  x.lineWidth = R * 0.025; for (const [r, k] of W ? [[0.84, '#f0d080'], [0.62, '#dcb35a'], [0.985, '#8a6526']] : [[0.84, '#6e6d75'], [0.62, '#57565e'], [0.985, '#1b1b1f']]) { x.strokeStyle = k; x.beginPath(); x.arc(0, 0, R * r, 0, 7); x.stroke(); }
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12 + 0.13, px = Math.cos(a) * R * 0.915, py = Math.sin(a) * R * 0.915, q = x.createRadialGradient(px - 5, py - 5, 1, px, py, 19); q.addColorStop(0, W ? '#fff3cc' : '#d8d6d0'); q.addColorStop(0.7, W ? '#b98a35' : '#77757c'); q.addColorStop(1, W ? '#6b4a16' : '#1d1c20'); x.fillStyle = q; x.beginPath(); x.arc(px, py, 19, 0, 7); x.fill(); }
  x.save(); x.scale(R * 0.5, R * 0.5); x.translate(0.03, 0.02); horse(x); x.fillStyle = W ? '#f2ead8' : '#cfc3a4'; x.fill(); x.lineWidth = 0.05; x.strokeStyle = W ? '#e6bf62' : '#1a1012'; x.stroke();
  x.fillStyle = W ? '#4a1f80' : '#0f0a0a'; x.beginPath(); x.ellipse(-0.24, -0.26, W ? 0.055 : 0.13, W ? 0.05 : 0.11, 0.4, 0, 7); x.fill(); if (!W) { x.fillStyle = '#58ff7a'; x.beginPath(); x.arc(-0.24, -0.26, 0.045, 0, 7); x.fill(); }
  x.strokeStyle = W ? '#a97f35' : '#3a2b26'; x.lineCap = 'round'; for (let i = 0; i < 7; i++) { const t = i / 6; x.lineWidth = 0.05 - 0.02 * t; x.beginPath(); x.moveTo(0.16 + 0.62 * Math.sin(t * 1.35), -0.6 + 1.15 * t * t + 0.1 * t); x.quadraticCurveTo(0.2 + t * 0.3, -0.42 + t * 0.7, 0.1 + t * 0.26, -0.3 + t * 0.72); x.stroke(); }   // mane
  x.lineWidth = 0.035; x.beginPath(); x.moveTo(-0.72, 0.22); x.quadraticCurveTo(-0.62, 0.26, -0.56, 0.2); x.stroke(); x.beginPath(); x.moveTo(0.02, -0.12); x.quadraticCurveTo(-0.02, 0.06, -0.2, 0.1); x.stroke();   // mouth and jaw
  x.restore();
  for (let i = 0; i < (W ? 26 : 90); i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * R * 0.95, l = 12 + rnd() * (W ? 46 : 110), b = rnd() * 6.3; x.strokeStyle = W ? `rgba(255,250,235,${0.1 + rnd() * 0.2})` : rnd() < 0.5 ? `rgba(150,140,130,${0.15 + rnd() * 0.3})` : `rgba(8,5,6,${0.3 + rnd() * 0.4})`; x.lineWidth = 1 + rnd() * 2.6; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a) * r + Math.cos(b) * l, Math.sin(a) * r + Math.sin(b) * l); x.stroke(); }
  if (!W) for (let i = 0; i < 60; i++) { const a = rnd() * 6.3, r = (0.5 + 0.5 * rnd()) * R, q = 8 + rnd() * 34, z = x.createRadialGradient(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, q); z.addColorStop(0, 'rgba(92,48,24,.55)'); z.addColorStop(1, 'rgba(70,34,18,0)'); x.fillStyle = z; x.fillRect(-R, -R, N, N); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let made = {};
export function shield(army) {   // radius 1, dome toward +y, the picture upright toward -z
  if (made[army]) return new THREE.Mesh(made[army].g, made[army].m);
  const p = [[0, 0.36], [0.05, 0.35], [0.12, 0.3], [0.17, 0.235], [0.2, 0.225], [0.45, 0.185], [0.7, 0.105], [0.83, 0.05], [0.845, 0.085], [0.97, 0.05], [1, 0.02], [0.99, -0.02], [0.84, -0.02], [0.6, 0.06], [0.3, 0.13], [0, 0.15]]; if (army === 'b') p.splice(0, 3, [0, 0.62], [0.03, 0.5], [0.13, 0.27]);   // the Undead shield has a spike
  const g = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 48), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, 0.5 + P.getX(i) * 0.5, 0.5 - P.getZ(i) * 0.5);
  if (army === 'b') for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getZ(i)); if (r > 0.93) { const a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 - 0.05 * Math.max(0, Math.sin(a * 5 + 1)) * Math.max(0, Math.sin(a * 13)); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } }   // dents in the rim
  g.computeVertexNormals(); made[army] = { g, m: new THREE.MeshStandardMaterial({ map: paint(army), roughness: 0.6, side: THREE.DoubleSide }) }; return new THREE.Mesh(g, made[army].m);
}
function place(mesh, bone, centre, normal, up, radius) {   // bind space to the bone
  const y = normal.clone().normalize(), z = up.clone().addScaledVector(y, -up.dot(y)).normalize().negate(), x = y.clone().cross(z), m = new THREE.Matrix4().makeBasis(x, y, z).scale(new V3(radius, radius, radius)).setPosition(centre); m.premultiply(bone.inv); m.decompose(mesh.position, mesh.quaternion, mesh.scale); mesh.frustumCulled = false; mesh.name = 'shield_new'; bone.b.add(mesh);
}

export function mend(root, id, fix) {
  let me = null; root.traverse((o) => { if (o.isSkinnedMesh && !me) me = o; }); if (!me) return root; const g = me.geometry, sk = me.skeleton, army = id[1];
  if (!g.userData.mended) { g.userData.mended = true; if (fix && fix.drop) dropTriangles(me, fix.drop); rebind(me, id); }
  if (id === 'cw_n' && fix && fix.shield) { const i = sk.bones.findIndex((b) => nm(b) === 'LeftForeArm'), S = fix.shield; place(shield('w'), { b: sk.bones[i], inv: sk.boneInverses[i] }, new V3(...S.c), new V3(...S.n), new V3(...S.u), S.r); }
  if (id === 'cb_n') {   // swap the plain disc for the new shield, same place and size
    const old = []; root.traverse((o) => { if (o.isMesh && /^shield_\d/.test(o.name)) old.push(o); }); const S = fix && fix.shield;
    if (old.length && S) { const o = old[0], par = o.parent; o.updateMatrix(); place(shield('b'), { b: par, inv: o.matrix }, new V3(...S.c), new V3(...S.n), new V3(...S.u), S.r); old.forEach((q) => q.parent.remove(q)); }
  }
  return root;
}
