// Champions fighters: play the shared Battle chess animations (KayKit, CC0) on a fighter with a different skeleton
// (the Champions are rigged with a Mixamo-style bone layout by Make-It-Animatable). World-space delta retarget:
// targetWorld = sourceAnimWorld * inverse(sourceRestWorld) * targetRestWorld, solved parent first, then the hips are
// moved by the source hip motion scaled by leg length. The target's A-pose is first turned to match the source rest
// pose bone by bone (arms and legs only, the torso stays as built). Pure three.js, no rendering here.
import * as THREE from 'three';

const MAP = { Hips: 'hips', Spine: 'spine', Spine2: 'chest', Head: 'head', LeftArm: 'upperarml', LeftForeArm: 'lowerarml', LeftHand: 'wristl', RightArm: 'upperarmr', RightForeArm: 'lowerarmr', RightHand: 'wristr', LeftUpLeg: 'upperlegl', LeftLeg: 'lowerlegl', LeftFoot: 'footl', LeftToeBase: 'toesl', RightUpLeg: 'upperlegr', RightLeg: 'lowerlegr', RightFoot: 'footr', RightToeBase: 'toesr' };
const firstSkinned = (root) => { let s = null; root.traverse((o) => { if (o.isSkinnedMesh && !s) s = o; }); return s; };
const wq = (b) => b.getWorldQuaternion(new THREE.Quaternion());

// src: a scene with the KayKit skeleton (its own copy, it gets animated here). tgt: the Champions fighter scene.
// Returns { clip(name) -> AnimationClip for tgt, mesh }.
export function makeRetargeter(src, tgt, animations) {
  // Work in the fighter's own frame: a turn or move on the board (its parents) must not leak into the bone math.
  const alone = (fn) => { const par = tgt.parent; if (par) par.remove(tgt); try { return fn(); } finally { if (par) par.add(tgt); } };
  return alone(() => build(src, tgt, animations, alone));
}
function build(src, tgt, animations, alone) {
  const srcMesh = firstSkinned(src), tgtMesh = firstSkinned(tgt);
  const srcNames = new Set(srcMesh.skeleton.bones.map((b) => b.name));
  const srcBy = Object.fromEntries(srcMesh.skeleton.bones.map((b) => [b.name, b]));
  const tb = tgtMesh.skeleton.bones;
  const srcOf = (b) => { const s = MAP[b.name.replace(/^mixamorig:?/, '')]; return s && srcNames.has(s) ? s : undefined; };
  src.updateMatrixWorld(true); tgt.updateMatrixWorld(true);
  const srcRest = {}, tgtRest = {}, restLocal = {};
  srcMesh.skeleton.bones.forEach((b) => { srcRest[b.name] = wq(b); });
  tb.forEach((b) => { restLocal[b.name] = b.quaternion.clone(); });
  // match the target's limbs to the source rest pose
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), d1 = new THREE.Vector3(), d2 = new THREE.Vector3();
  for (const b of tb) {
    const sn = srcOf(b); if (!sn || /Hips|Spine|Head|Neck/.test(b.name)) continue;
    const c = b.children.find((x) => x.isBone && srcOf(x)); if (!c) continue;
    const sb = srcBy[sn], sc = srcBy[srcOf(c)]; if (!sb || !sc) continue;
    sb.getWorldPosition(v1); sc.getWorldPosition(v2); d1.subVectors(v2, v1).normalize();
    b.getWorldPosition(v1); c.getWorldPosition(v2); d2.subVectors(v2, v1).normalize();
    const nw = new THREE.Quaternion().setFromUnitVectors(d2, d1).multiply(wq(b));
    b.quaternion.copy(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(nw)); b.updateMatrixWorld(true);
  }
  tgt.updateMatrixWorld(true);
  tb.forEach((b) => { tgtRest[b.name] = wq(b); });
  tb.forEach((b) => b.quaternion.copy(restLocal[b.name])); tgt.updateMatrixWorld(true);
  const hipS = srcBy.hips, hipRest = hipS.getWorldPosition(new THREE.Vector3());
  const hipT = tb.find((b) => /Hips$/.test(b.name)), hipTRest = hipT.position.clone();
  const len = (a, b) => a.getWorldPosition(new THREE.Vector3()).distanceTo(b.getWorldPosition(new THREE.Vector3()));
  const scale = len(tb.find((b) => /LeftUpLeg$/.test(b.name)), tb.find((b) => /LeftFoot$/.test(b.name))) / len(srcBy.upperlegl, srcBy.footl);
  // The clips come from figures with very short legs. Up and down motion follows leg length, but steps and leans along the
  // floor follow body height: with leg length they became 3 times too long, and fighters slid away and snapped back.
  const headY = (m, re) => { const b = m.skeleton.bones.find((x) => re.test(x.name)); return b ? b.getWorldPosition(new THREE.Vector3()).y : 1; };
  const flat = Math.min(scale, headY(tgtMesh, /Head$/) / Math.max(0.2, headY(srcMesh, /^head$/)));
  const FEET_S = ['footl', 'footr', 'toesl', 'toesr'].map((n) => srcBy[n]).filter(Boolean), FEET_T = tb.filter((b) => /(Left|Right)(Foot|ToeBase)$/.test(b.name));
  const low = (list) => Math.min(...list.map((b) => b.getWorldPosition(v1).y)), lowS = low(FEET_S), lowT = low(FEET_T);
  const byName = Object.fromEntries(animations.map((c) => [c.name, c])), done = {};
  const mixer = new THREE.AnimationMixer(src);

  function clip(name) { if (done[name] !== undefined) return done[name]; return alone(() => sample(name)); }
  function sample(name) {
    const c = byName[name]; if (!c) return (done[name] = null);
    mixer.stopAllAction(); const act = mixer.clipAction(c); act.play();
    const fps = 30, n = Math.max(2, Math.round(c.duration * fps) + 1), times = new Float32Array(n), hp = new Float32Array(n * 3);
    const qv = Object.fromEntries(tb.map((b) => [b.name, new Float32Array(n * 4)]));
    const pw = new THREE.Quaternion(), w = new THREE.Vector3(), inv = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const t = Math.min(c.duration, i / fps); times[i] = t; mixer.setTime(t); src.updateMatrixWorld(true);
      tb.forEach((b) => b.quaternion.copy(restLocal[b.name])); hipT.position.copy(hipTRest); tgt.updateMatrixWorld(true);
      for (const b of tb) {
        const sn = srcOf(b);
        if (sn) { const q = wq(srcBy[sn]).multiply(srcRest[sn].clone().invert()).multiply(tgtRest[b.name]); b.parent.getWorldQuaternion(pw); b.quaternion.copy(pw.invert().multiply(q)); b.updateMatrixWorld(true); }
        b.quaternion.toArray(qv[b.name], i * 4);
      }
      hipS.getWorldPosition(w); w.sub(hipRest); const f = /^Dodge/.test(name) ? flat * 0.35 : flat; w.set(w.x * f, w.y * scale, w.z * f);
      inv.copy(hipT.parent.matrixWorld).invert(); const base = hipT.parent.localToWorld(hipTRest.clone());
      hipT.position.copy(v2.copy(base).add(w).applyMatrix4(inv)); hipT.updateMatrixWorld(true);
      // plant the feet: the lowest foot stands as high above the floor as in the original clip, never through it
      if (!/^Death/.test(name)) { const lift = Math.max(0, low(FEET_S) - lowS) * scale - (low(FEET_T) - lowT); w.y += lift; hipT.position.copy(v2.copy(base).add(w).applyMatrix4(inv)); }
      hipT.position.toArray(hp, i * 3);
    }
    act.stop(); tb.forEach((b) => b.quaternion.copy(restLocal[b.name])); hipT.position.copy(hipTRest); tgt.updateMatrixWorld(true);
    const tracks = tb.map((b) => new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, qv[b.name]));
    tracks.push(new THREE.VectorKeyframeTrack(hipT.name + '.position', times, hp));
    return (done[name] = new THREE.AnimationClip(name, c.duration, tracks));
  }
  return { clip, mesh: tgtMesh };
}

// Height of a skinned fighter as drawn in its rest pose (bones applied), measured in the root's own space,
// so a 0.01 armature scale or a parent's scale does not change the answer.
export function restHeight(root) {
  root.updateMatrixWorld(true); const box = new THREE.Box3(), inv = root.matrixWorld.clone().invert(), v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return; const pos = o.geometry.attributes.position, step = Math.max(1, (pos.count / 4000) | 0);
    for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv); box.expandByPoint(v); }
  });
  restBox.last = box;
  return box.max.y - box.min.y;
}
export function restBox(root) { restHeight(root); return restBox.last; }
