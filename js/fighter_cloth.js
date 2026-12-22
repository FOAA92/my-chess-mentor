// Capes, skirts and tabards that move. The Champions are one skin each, with no separate cloth, so at load every point of the
// skin gets a number for how loose it hangs: far from the bones and low down = loose. In a fight, two springs (cloth behind,
// cloth in front) lag behind the body, and the graphics card moves each point by that lag times its looseness.
// Costs a few numbers per frame; the models stay as they are.
import * as THREE from 'three';
const V3 = THREE.Vector3, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// how freely each piece's cloth swings (the rook is plated, the queens wear long gowns)
const FREE = { p: 0.9, n: 1, b: 1, r: 0.8, q: 0.85, k: 1 };
const name = (b) => b.name.replace(/^mixamorig:?/, '');

function looseness(mesh) {   // adds the attribute: x looseness, y behind (1) or in front (0)
  const g = mesh.geometry; if (g.userData.cloth) return g.userData.cloth;
  const sk = mesh.skeleton, at = {}; sk.bones.forEach((b, i) => { at[name(b)] ||= new V3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); });
  if (!at.Hips || !at.Head || !at.LeftArm || !at.LeftFoot || !at.RightFoot) return null;
  const foot = at.LeftFoot.clone().add(at.RightFoot).multiplyScalar(0.5), up = at.Head.clone().sub(foot), H = up.length() * 1.14; up.normalize();
  const left = at.LeftArm.clone().sub(at.RightArm); left.addScaledVector(up, -left.dot(up)).normalize(); const fwd = left.clone().cross(up).normalize();
  const segs = [['Hips', 'Spine2'], ['Spine2', 'Head'], ['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot']].filter(([a, b]) => at[a] && at[b]).map(([a, b]) => new THREE.Line3(at[a], at[b]));
  const P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = P.count, out = new Float32Array(n * 2), v = new V3(), c = new V3(), armBone = sk.bones.map((b) => /Arm|Hand|Head|Neck|Shoulder/.test(name(b)));
  const hipY = at.Hips.clone().sub(foot).dot(up) / H, top = at.LeftArm.clone().sub(foot).dot(up) / H, mid = at.Hips.clone();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); let d = 1e9; for (const s of segs) { s.closestPointToPoint(v, true, c); d = Math.min(d, c.distanceTo(v)); } d /= H;
    const y = c.copy(v).sub(foot).dot(up) / H, z = c.copy(v).sub(mid).dot(fwd) / H; let arm = 0; for (let k = 0; k < 4; k++) if (armBone[si.getComponent(i, k)]) arm += sw.getComponent(i, k);
    const low = sm(0.035, 0.1, d), high = sm(0.1, 0.16, d), far = y < hipY ? low + (high - low) * sm(hipY * 0.75, hipY, y) : high;   // boots and thighs are close to the bones, cloth is not
    out[i * 2] = far * Math.pow(Math.max(0, Math.min(1, (top - y) / top)), 1.35) * sm(0.75, 0.35, arm); out[i * 2 + 1] = sm(0.05, -0.05, z);
  }
  g.setAttribute('aCloth', new THREE.BufferAttribute(out, 2)); return g.userData.cloth = { H };
}

const HEAD = 'attribute vec2 aCloth; uniform vec3 uClothB, uClothF, uClothUp; uniform float uClothT, uClothW;\n';
const MOVE = `#include <skinning_vertex>
  { vec3 co = mix(uClothF, uClothB, aCloth.y) * aCloth.x; float cp = dot(position, uClothUp) * 9.0;
    float wv = sin(uClothT * 5.1 + cp * uClothW + aCloth.y * 2.0) + 0.5 * sin(uClothT * 8.3 + cp * 1.7 * uClothW);
    transformed += co * (1.0 + 0.16 * wv * aCloth.x); }`;

// obj stands on the floor and faces +z; root is the fighter in it (call after dress()).
export function createCloth(obj, root, type) {
  const meshes = []; root.traverse((o) => { if (o.isSkinnedMesh && o.material) meshes.push(o); }); if (!meshes.length) return null;
  const made = [], list = [];
  for (const o of meshes) {
    const info = looseness(o); if (!info) continue;
    const U = { uClothB: { value: new V3() }, uClothF: { value: new V3() }, uClothUp: { value: new V3(0, 1, 0) }, uClothT: { value: 0 }, uClothW: { value: 1 / info.H } };
    const patch = (m, key) => { const before = m.onBeforeCompile, k0 = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.onBeforeCompile = (s, r) => { if (before) before.call(m, s, r); Object.assign(s.uniforms, U); s.vertexShader = HEAD + s.vertexShader.replace('#include <skinning_vertex>', MOVE); }; m.customProgramCacheKey = () => key + k0; m.needsUpdate = true; };
    patch(o.material, 'cloth'); if (o.castShadow || o.customDepthMaterial === undefined) { const dm = new THREE.MeshDepthMaterial(); patch(dm, 'clothd'); o.customDepthMaterial = dm; made.push(dm); }
    list.push({ o, U });
  }
  if (!list.length) return null;
  let hips = null, chest = null; root.traverse((b) => { if (b.isBone) { const n = name(b); if (n === 'Hips') hips ||= b; else if (n === 'Spine2' || (n === 'Spine1' && !chest)) chest = b; } });
  const box = new THREE.Box3().setFromObject(root), H = Math.max(0.5, box.max.y - box.min.y), free = FREE[type] || 1;
  const L = [-1, 1].map((s) => ({ s, p: new V3(), v: new V3(), at: null })), a = new V3(), b = new V3(), q = new THREE.Quaternion(), fwd = new V3(), inv = new THREE.Matrix3(), up = new V3(); let T = Math.random() * 9;
  const rest = hips.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(obj.getWorldQuaternion(new THREE.Quaternion()));   // so the hips' own forward is known
  return {
    // after the body has been posed for this frame
    update(dt, down) {
      if (dt <= 0) return; T += dt; hips.getWorldQuaternion(q).multiply(rest); fwd.set(0, 0, 1).applyQuaternion(q); hips.getWorldPosition(a); chest.getWorldPosition(b); a.lerp(b, 0.35);
      for (const S of L) {
        b.copy(a).addScaledVector(fwd, S.s * 0.16 * H); if (!S.at) S.at = b.clone(); const moved = b.clone().sub(S.at); S.at.copy(b); if (moved.length() > 0.5 * H) moved.set(0, 0, 0);
        S.p.addScaledVector(moved, -0.9); const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n; for (let i = 0; i < n; i++) { S.v.addScaledVector(S.p, -92 * h).multiplyScalar(Math.max(0, 1 - 6.2 * h)); S.p.addScaledVector(S.v, h); }
        const most = 0.24 * H * (down ? 0.35 : 1), len = S.p.length(); if (len > most) { S.p.multiplyScalar(most / len); S.v.multiplyScalar(0.8); }
      }
      for (const { o, U } of list) {
        inv.setFromMatrix4(o.matrixWorld).invert();
        L.forEach((S, i) => {   // cloth blows away from the body freely, but the legs stop it from swinging through them
          b.copy(S.p).multiplyScalar(free); const inward = -b.dot(fwd) * S.s; if (inward > 0) b.addScaledVector(fwd, inward * S.s * 0.7);
          b.addScaledVector(fwd, S.s * 0.012 * H * (1 + Math.sin(T * 1.7 + i))); b.y = Math.max(-0.01 * H, b.y * 0.5) + (b.x * b.x + b.z * b.z) / H * 0.9; (i ? U.uClothF : U.uClothB).value.copy(b).applyMatrix3(inv);
        });
        U.uClothUp.value.copy(up.set(0, 1, 0).applyMatrix3(inv)).normalize(); U.uClothT.value = T;
      }
    },
    dispose() { made.forEach((m) => m.dispose()); list.forEach(({ o }) => { o.customDepthMaterial = undefined; }); },
  };
}
