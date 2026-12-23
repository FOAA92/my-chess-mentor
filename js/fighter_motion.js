// How the Champions move in a fight. Each piece has its own stance, three attacks, special, guard and victory, written here
// as a few key poses. Between the keys, springs move the body, so there is wind-up, weight and follow-through. The feet stay
// planted on the floor and take real steps (no sliding), and hands and weapons are aimed at the opponent (inverse
// kinematics: you say where the hand goes, the arm bends to get it there).
// Everything is measured on the fighter's own body: hands in arm lengths from the middle of the shoulders, feet and
// crouch in leg lengths. Axes: x = the fighter's left, y = up, z = toward the opponent.
import * as THREE from 'three';

// ---------- the moves ----------
// drop crouch, lean forward (radians), open: chest turned to the camera, roll sideways, front and back: feet along z,
// R and L: hand positions, D: where the weapon points, grip: the left hand holds the shaft this far toward the tip.
const STANCE = {
  p: { drop: 0.2, lean: 0.34, open: 0.5, front: 0.42, back: -0.4, R: [-0.2, -0.3, 0.52], D: [0.15, 0.35, 0.93], L: [0.16, -0.12, 0.62], bob: 1.5 },
  n: { drop: 0.13, lean: 0.14, open: 0.7, front: 0.46, back: -0.46, R: [-0.52, -0.36, 0.06], D: [-0.02, 0.2, 0.98], L: [0.34, -0.3, 0.5], bob: 0.9 },
  b: { drop: 0.09, lean: 0.08, open: 0.62, front: 0.4, back: -0.42, R: [-0.16, -0.36, 0.44], D: [0.12, 0.8, 0.55], L: [0.02, -0.5, 0.4], bob: 0.8 },
  r: { drop: 0.16, lean: 0.26, open: 0.5, front: 0.44, back: -0.46, R: [-0.3, -0.5, 0.34], D: [0.5, 0.35, 0.72], grip: 0.42, bob: 0.6 },
  q: { drop: 0.05, lean: 0.03, open: 0.95, front: 0.4, back: -0.36, R: [-0.06, -0.18, 0.72], D: [0.05, 0.24, 0.96], L: [0.42, 0.2, -0.42], bob: 0.9 },
  k: { drop: 0.09, lean: 0.1, open: 0.55, front: 0.42, back: -0.44, R: [-0.34, -0.12, 0.26], D: [-0.12, 0.86, -0.42], L: [0.3, -0.55, 0.34], bob: 0.6 },
};
// Attacks: three keys, w = wound up, s = the blow lands, f = carried through. Only what changes is written; the rest is the stance.
const ATTACK = {
  p: [
    { w: { R: [-0.42, -0.2, -0.3], D: [0.1, 0.1, 1], open: 0.95, lean: 0.2 }, s: { R: [0.02, -0.08, 0.98], D: [0, 0, 1], open: -0.15, lean: 0.46, step: 0.38, hz: 0.24 }, f: { R: [0.06, -0.16, 0.86], open: -0.2, lean: 0.44, step: 0.34, hz: 0.2 } },
    { w: { L: [0.42, -0.2, -0.3], open: 0.0, lean: 0.22 }, s: { L: [-0.02, -0.12, 0.98], open: 0.95, lean: 0.44, step: 0.34, hz: 0.22 }, f: { L: [-0.1, -0.2, 0.84], open: 0.95, lean: 0.42, step: 0.3, hz: 0.2 } },
    { w: { R: [-0.62, 0.42, 0.1], D: [-0.3, 0.9, 0.2], L: [0.62, 0.42, 0.1], drop: 0.02, lean: -0.12 }, s: { R: [0.2, -0.24, 0.82], D: [0.6, -0.35, 0.7], L: [-0.2, -0.24, 0.82], drop: 0.28, lean: 0.55, step: 0.42, hz: 0.28 }, f: { R: [0.42, -0.5, 0.5], D: [0.8, -0.5, 0.2], L: [-0.42, -0.5, 0.5], drop: 0.3, lean: 0.56, step: 0.4, hz: 0.26 } },
  ],
  n: [
    { w: { R: [-0.42, -0.34, -0.5], D: [0.1, 0.06, 1], open: 1.1, lean: 0.0, hz: -0.1 }, s: { R: [-0.12, -0.22, 0.72], D: [0.06, 0.02, 1], open: 0.05, lean: 0.36, step: 0.5, hz: 0.32, drop: 0.24 }, f: { R: [-0.14, -0.24, 0.6], D: [0.06, 0.0, 1], open: 0.1, lean: 0.34, step: 0.46, hz: 0.28, drop: 0.24 } },
    { w: { R: [-0.42, 0.42, -0.24], D: [0.1, -0.14, 1], open: 1.0, lean: -0.1 }, s: { R: [-0.1, 0.2, 0.78], D: [0.05, -0.34, 0.94], open: 0.05, lean: 0.38, step: 0.42, hz: 0.28 }, f: { R: [-0.08, 0.02, 0.7], D: [0.05, -0.46, 0.88], open: 0.05, lean: 0.4, step: 0.4, hz: 0.26 } },
    { w: { R: [-0.62, -0.12, -0.2], D: [-0.9, 0.25, -0.2], open: 1.35, lean: 0.05, hz: -0.06 }, s: { R: [-0.06, -0.22, 0.7], D: [0.12, 0.02, 1], open: 0.1, lean: 0.24, step: 0.34, hz: 0.2 }, f: { R: [0.4, -0.3, 0.42], D: [0.92, -0.12, 0.3], open: -0.5, lean: 0.22, step: 0.32, hz: 0.18 } },
  ],
  b: [
    { w: { R: [-0.1, 0.62, -0.06], D: [0.05, 0.42, -0.9], L: [0.04, 0.5, 0.02], lean: -0.16, open: 0.7, drop: 0.02 }, s: { R: [0.0, -0.14, 0.82], D: [0.02, -0.12, 1], L: [0.04, -0.3, 0.7], lean: 0.36, open: 0.1, step: 0.42, hz: 0.24, drop: 0.16 }, f: { R: [0.06, -0.52, 0.56], D: [0.1, -0.86, 0.5], L: [0.1, -0.6, 0.48], lean: 0.42, open: 0.0, step: 0.4, hz: 0.24, drop: 0.2 } },
    { w: { R: [0.3, -0.62, 0.12], D: [0.4, -0.75, -0.5], open: -0.35, lean: 0.24, drop: 0.2 }, s: { R: [-0.08, -0.02, 0.84], D: [-0.1, 0.2, 0.97], open: 0.5, lean: 0.12, step: 0.34, hz: 0.2 }, f: { R: [-0.46, 0.5, 0.36], D: [-0.5, 0.84, -0.1], open: 0.95, lean: -0.08, step: 0.3, hz: 0.16 } },
    { w: { R: [-0.66, 0.06, -0.1], D: [-0.86, 0.36, -0.36], open: 1.25, lean: 0.02, hz: -0.06 }, s: { R: [-0.02, -0.12, 0.84], D: [0.1, 0.0, 1], open: 0.1, lean: 0.24, step: 0.36, hz: 0.22 }, f: { R: [0.52, -0.22, 0.3], D: [0.94, -0.06, -0.3], open: -0.55, lean: 0.2, step: 0.34, hz: 0.2 } },
  ],
  r: [
    { w: { R: [-0.16, 0.66, -0.16], D: [0.05, 0.3, -0.95], grip: -0.2, lean: -0.3, open: 0.6, drop: 0.0, hz: -0.1 }, s: { R: [-0.02, -0.34, 0.76], D: [0.02, -0.4, 0.92], grip: -0.24, lean: 0.56, open: 0.1, drop: 0.3, step: 0.46, hz: 0.28 }, f: { R: [0.0, -0.5, 0.68], D: [0.02, -0.62, 0.78], grip: -0.24, lean: 0.66, open: 0.05, drop: 0.36, step: 0.46, hz: 0.28 } },
    { w: { R: [-0.66, -0.1, -0.24], D: [-0.8, 0.3, -0.5], grip: -0.22, open: 1.35, lean: 0.06, hz: -0.1 }, s: { R: [-0.04, -0.26, 0.76], D: [0.14, 0.02, 1], grip: -0.24, open: 0.1, lean: 0.34, step: 0.42, hz: 0.26, drop: 0.24 }, f: { R: [0.46, -0.24, 0.4], D: [0.94, 0.12, 0.0], grip: -0.24, open: -0.6, lean: 0.28, step: 0.4, hz: 0.24, drop: 0.22 } },
    { w: { R: [-0.34, 0.6, -0.3], D: [-0.3, 0.2, -0.93], grip: -0.2, open: 1.1, lean: -0.24, drop: 0.02, hz: -0.1 }, s: { R: [0.02, -0.3, 0.76], D: [0.12, -0.38, 0.92], grip: -0.24, open: -0.1, lean: 0.54, drop: 0.32, step: 0.52, hz: 0.32 }, f: { R: [0.24, -0.52, 0.56], D: [0.4, -0.7, 0.6], grip: -0.24, open: -0.3, lean: 0.6, drop: 0.36, step: 0.5, hz: 0.32 } },
  ],
  q: [
    { w: { R: [-0.2, -0.16, 0.22], D: [0.05, 0.06, 1], open: 1.15, lean: -0.08, hz: -0.1 }, s: { R: [0.04, -0.02, 1.0], D: [0, 0.02, 1], L: [0.5, -0.1, -0.7], open: 0.9, lean: 0.3, step: 0.66, hz: 0.42, drop: 0.24 }, f: { R: [0.04, -0.04, 0.94], D: [0, 0.04, 1], L: [0.5, -0.1, -0.7], open: 0.9, lean: 0.28, step: 0.62, hz: 0.38, drop: 0.22 } },
    { w: { R: [0.42, 0.3, 0.3], D: [0.75, 0.6, -0.2], open: 0.3, lean: -0.05 }, s: { R: [-0.02, -0.02, 0.92], D: [-0.05, 0.05, 1], open: 0.8, lean: 0.2, step: 0.4, hz: 0.24 }, f: { R: [-0.56, -0.24, 0.46], D: [-0.86, -0.25, 0.4], open: 1.2, lean: 0.14, step: 0.36, hz: 0.2 } },
    { w: { R: [-0.3, 0.5, 0.1], D: [-0.1, 0.9, -0.4], open: 1.1, lean: -0.14 }, s: { R: [0.02, 0.04, 0.96], D: [0.04, -0.2, 0.97], L: [0.5, 0.1, -0.6], open: 0.6, lean: 0.3, step: 0.56, hz: 0.36, drop: 0.18 }, f: { R: [0.14, -0.3, 0.8], D: [0.2, -0.6, 0.77], open: 0.5, lean: 0.34, step: 0.52, hz: 0.34, drop: 0.2 } },
  ],
  k: [
    { w: { R: [-0.68, 0.16, -0.2], D: [-0.7, 0.55, -0.45], open: 1.3, lean: -0.04, hz: -0.1 }, s: { R: [-0.04, -0.14, 0.82], D: [0.1, 0.04, 1], open: 0.05, lean: 0.32, step: 0.42, hz: 0.26, drop: 0.18 }, f: { R: [0.5, -0.24, 0.42], D: [0.94, 0.0, 0.1], open: -0.6, lean: 0.28, step: 0.4, hz: 0.24, drop: 0.18 } },
    { w: { R: [0.46, 0.12, 0.2], D: [0.75, 0.6, -0.3], open: -0.5, lean: 0.06 }, s: { R: [-0.04, -0.08, 0.84], D: [-0.08, 0.05, 1], open: 0.45, lean: 0.28, step: 0.38, hz: 0.24, drop: 0.16 }, f: { R: [-0.6, -0.14, 0.3], D: [-0.92, 0.1, 0.1], open: 1.15, lean: 0.2, step: 0.36, hz: 0.22, drop: 0.16 } },
    { w: { R: [-0.14, 0.68, -0.12], D: [0.02, 0.36, -0.93], L: [0.06, 0.6, 0.0], open: 0.65, lean: -0.28, drop: 0.0, hz: -0.08 }, s: { R: [0.0, -0.28, 0.8], D: [0.02, -0.34, 0.94], L: [0.06, -0.4, 0.66], open: 0.1, lean: 0.5, drop: 0.28, step: 0.48, hz: 0.3 }, f: { R: [0.02, -0.5, 0.66], D: [0.04, -0.66, 0.75], L: [0.08, -0.56, 0.52], open: 0.05, lean: 0.58, drop: 0.32, step: 0.46, hz: 0.3 } },
  ],
};
// Specials: keys at given moments in seconds (battle_sim.js says when each one takes effect).
const SPECIAL = {
  lunge: [[0.05, { R: [-0.3, -0.3, -0.2], L: [0.3, -0.3, -0.2], D: [0, 0.1, 1], drop: 0.34, lean: 0.5 }], [0.14, { R: [-0.08, -0.06, 0.98], L: [0.1, -0.1, 0.96], D: [0, 0, 1], drop: 0.34, lean: 0.75, step: 0.5, hz: 0.3 }], [0.34, { R: [-0.05, -0.12, 0.92], L: [0.1, -0.16, 0.9], D: [0, -0.05, 1], drop: 0.34, lean: 0.7, step: 0.5, hz: 0.3 }]],
  bash: [[0.09, { L: [0.4, -0.2, 0.0], R: [-0.46, -0.34, -0.3], open: 0.1, lean: 0.02, hz: -0.14, drop: 0.22 }], [0.19, { L: [0.02, 0.02, 0.92], R: [-0.5, -0.3, -0.36], open: 1.15, lean: 0.4, step: 0.5, hz: 0.38, drop: 0.24 }], [0.34, { L: [0.0, -0.02, 0.84], R: [-0.5, -0.3, -0.36], open: 1.1, lean: 0.36, step: 0.48, hz: 0.34, drop: 0.24 }]],
  bolt: [[0.12, { L: [0.44, 0.24, -0.12], R: [-0.44, -0.3, -0.2], D: [-0.2, -0.5, 0.8], open: 0.15, lean: -0.14, hz: -0.1 }], [0.22, { L: [0.04, 0.06, 0.98], R: [-0.5, -0.26, -0.42], D: [-0.3, -0.5, 0.7], open: 1.05, lean: 0.24, step: 0.36, hz: 0.22, drop: 0.16 }], [0.4, { L: [0.04, 0.1, 0.92], R: [-0.5, -0.26, -0.42], D: [-0.3, -0.5, 0.7], open: 1.0, lean: 0.16, step: 0.34, hz: 0.18, drop: 0.14 }]],
  shot: [[0.12, { R: [0.5, 0.22, 0.2], D: [0.85, 0.45, -0.25], open: 0.1, lean: -0.06, hz: -0.06 }], [0.22, { R: [-0.08, 0.02, 0.96], D: [-0.1, 0.02, 1], open: 0.95, lean: 0.2, step: 0.36, hz: 0.2 }], [0.34, { R: [-0.62, 0.06, 0.42], D: [-0.9, 0.2, 0.3], open: 1.25, lean: 0.12, step: 0.34, hz: 0.18 }]],
  spin: [[0.14, { R: [-0.7, -0.12, -0.1], D: [-0.95, 0.05, -0.2], grip: -0.2, open: 1.3, lean: 0.14, drop: 0.26, turn: 0.35 }], [0.32, { R: [-0.35, -0.1, 0.82], D: [-0.2, 0.0, 0.98], grip: -0.2, open: 0.2, lean: 0.24, drop: 0.28, turn: -3.4 }], [0.56, { R: [-0.35, -0.12, 0.78], D: [-0.2, 0.0, 0.98], grip: -0.2, open: 0.2, lean: 0.24, drop: 0.26, turn: -6.283 }]],
  rally: [[0.26, { R: [-0.2, 0.86, 0.12], D: [0.0, 1, 0.05], L: [0.5, 0.36, 0.2], drop: -0.02, lean: -0.24, open: 0.9 }], [0.48, { R: [-0.2, 0.92, 0.14], D: [0.0, 1, 0.05], L: [0.56, 0.42, 0.2], drop: -0.02, lean: -0.3, open: 0.95 }], [0.66, { R: [-0.12, -0.26, 0.56], D: [0.0, 0.9, 0.4], L: [0.26, -0.36, 0.44], drop: 0.2, lean: 0.24, open: 0.6 }]],
};
const GUARD = {
  p: { R: [-0.1, 0.06, 0.52], D: [0.72, 0.68, 0.1], L: [0.14, 0.1, 0.56], lean: 0.12, drop: 0.24 }, n: { L: [0.04, 0.0, 0.6], R: [-0.44, -0.4, -0.14], D: [0.1, 0.3, 0.95], lean: 0.16, drop: 0.22, open: 0.35 },
  b: { R: [-0.24, 0.1, 0.56], D: [0.74, 0.62, 0.2], L: [0.18, 0.02, 0.5], lean: -0.04, drop: 0.14 }, r: { R: [-0.34, -0.08, 0.54], D: [0.86, 0.46, 0.1], grip: 0.62, lean: 0.04, drop: 0.2 },
  q: { R: [-0.2, 0.08, 0.6], D: [0.5, 0.84, 0.18], L: [0.4, 0.1, -0.4], lean: -0.1, drop: 0.1 }, k: { R: [-0.32, -0.02, 0.54], D: [0.82, 0.54, 0.1], grip: 0.55, lean: 0.0, drop: 0.16 },
};
const VICTORY = {
  p: { R: [-0.5, 0.72, 0.2], D: [-0.2, 1, 0.1], L: [0.5, 0.72, 0.2], open: 1.2, lean: -0.12, drop: 0, front: 0.24, back: -0.24 }, n: { R: [-0.42, 0.64, 0.24], D: [-0.05, 1, 0.12], L: [0.32, -0.36, 0.34], open: 1.2, lean: -0.1, drop: 0, front: 0.22, back: -0.22 },
  b: { R: [-0.06, -0.12, 0.44], D: [0, 1, 0.05], L: [0.06, -0.26, 0.42], open: 1.3, lean: 0.06, drop: 0, front: 0.16, back: -0.16 }, r: { R: [-0.42, -0.02, 0.32], D: [-0.3, 0.9, -0.3], L: [0.52, 0.66, 0.2], open: 1.2, lean: -0.14, drop: 0.02, front: 0.3, back: -0.3 },
  q: { R: [-0.6, -0.5, 0.22], D: [-0.4, -0.9, 0.2], L: [0.5, 0.62, 0.24], open: 1.35, lean: -0.08, drop: 0, front: 0.14, back: -0.14 }, k: { R: [-0.34, 0.8, 0.16], D: [-0.05, 1, 0.05], L: [0.44, -0.3, 0.2], open: 1.25, lean: -0.16, drop: 0, front: 0.28, back: -0.28 },
};
// Weight: how fast the body answers (higher = lighter fighter). Heavy pieces wind up slowly and swing past the mark.
const SNAP = { p: 1.2, n: 1, b: 1, r: 0.8, q: 1.22, k: 0.86 };

// Knocked out: thrown back, arms flung out, down on the back with a small bounce. Seconds: the back hits the floor at FALL.
const FALL = 0.46, KO = [{ R: [-0.7, 0.5, 0.35], D: [-0.6, 0.6, 0.5], L: [0.7, 0.55, 0.4], open: 0.5, lean: -0.3 }, { R: [-0.86, -0.1, -0.42], D: [-0.75, 0.0, -0.66], L: [0.8, -0.1, -0.5], open: 0.35, lean: -0.05 }];
const V3 = THREE.Vector3, Qt = THREE.Quaternion;
const out = (t) => 1 - (1 - t) * (1 - t) * (1 - t), inn = (t) => t * t * t, io = (t) => t * t * (3 - 2 * t);

// obj: the group that stands on the floor and faces +z before turning. root: the fighter inside it. tip: from weaponTip().
export function createMotion(obj, root, type, tip) {
  const B = {}; root.traverse((o) => { if (o.isBone) { const n = o.name.replace(/^mixamorig:?/, ''); if (!B[n]) B[n] = o; } });
  const need = ['Hips', 'Spine', 'Spine2', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']; if (need.some((n) => !B[n])) return null;
  const bones = Object.values(B), ST = STANCE[type], snap = SNAP[type];
  // measure the body in its rest pose, standing at the origin
  const keep = { p: obj.position.clone(), q: obj.quaternion.clone() }; obj.position.set(0, 0, 0); obj.quaternion.identity(); obj.updateMatrixWorld(true);
  const wp = (b) => b.getWorldPosition(new V3()), wq = (b) => b.getWorldQuaternion(new Qt()), rest = {}; bones.forEach((b) => { rest[b.name] = { q: b.quaternion.clone(), p: b.position.clone(), w: wq(b) }; });
  const hip0 = wp(B.Hips), leg = wp(B.LeftUpLeg).distanceTo(wp(B.LeftLeg)) + wp(B.LeftLeg).distanceTo(wp(B.LeftFoot)), arm = wp(B.LeftArm).distanceTo(wp(B.LeftForeArm)) + wp(B.LeftForeArm).distanceTo(wp(B.LeftHand));
  const ankle = { L: wp(B.LeftFoot), R: wp(B.RightFoot) }, wide = Math.max(0.1 * leg, Math.abs(ankle.L.x - ankle.R.x) * 0.36);
  obj.position.copy(keep.p); obj.quaternion.copy(keep.q); obj.updateMatrixWorld(true);

  // ----- springs -----
  const S = {}, spring = (k, target, w, z) => { const s = S[k] ||= { x: target, v: 0 }; s.goal = target; s.w = w * snap; s.z = z; };
  const advance = (dt) => { const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n; for (const k in S) { const s = S[k]; for (let i = 0; i < n; i++) { s.v += ((s.goal - s.x) * s.w * s.w - 2 * s.z * s.w * s.v) * h; s.x += s.v * h; } } };
  const X = (k) => S[k].x, hitS = (k, v) => { if (S[k]) S[k].v += v; };
  // ----- feet -----
  const feet = { L: null, R: null }; let lastX = null, vel = 0, tAll = Math.random() * 9;

  const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _q = new Qt(), _r = new Qt(), _p = new Qt();
  const turnW = (b, q) => { b.parent.getWorldQuaternion(_p); _r.copy(_p).invert().multiply(q).multiply(_p); b.quaternion.premultiply(_r); b.updateMatrixWorld(true); };   // turn a bone by q given in world axes
  const setW = (b, q) => { b.parent.getWorldQuaternion(_p); b.quaternion.copy(_p.invert().multiply(q)); b.updateMatrixWorld(true); };
  const axis = (x, y, z) => _e.set(x, y, z).applyQuaternion(obj.quaternion).normalize();
  function reach(A, M, E, target, pole) {   // two-bone reach: A shoulder or hip, M elbow or knee, E hand or foot
    A.getWorldPosition(_a); M.getWorldPosition(_b); E.getWorldPosition(_c); const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c); _d.copy(target).sub(_a); let d = _d.length(); const far = (l1 + l2) * 0.997; if (d > far) d = far; if (d < Math.abs(l1 - l2) * 1.03 + 1e-4) d = Math.abs(l1 - l2) * 1.03 + 1e-4; _d.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), up = Math.sqrt(Math.max(0, l1 * l1 - along * along)); const side = pole.clone().addScaledVector(_d, -pole.dot(_d)); if (side.lengthSq() < 1e-6) side.set(0, 1, 0).addScaledVector(_d, -_d.y); side.normalize();
    const knee = _a.clone().addScaledVector(_d, along).addScaledVector(side, up), end = _a.clone().addScaledVector(_d, d);
    _q.setFromUnitVectors(_b.clone().sub(_a).normalize(), knee.clone().sub(_a).normalize()); turnW(A, _q); M.getWorldPosition(_b); E.getWorldPosition(_c); _q.setFromUnitVectors(_c.sub(_b).normalize(), end.sub(_b).normalize()); turnW(M, _q);
  }

  // mix the stance with one key, or two keys with each other
  const full = (k) => { const o = Object.assign({}, ST, { step: 0, hz: 0, roll: 0, turn: 0 }, k); if (k && k.L && k.grip === undefined) o.grip = undefined; return o; };
  const mix = (a, b, t) => { const o = {}; for (const k of ['drop', 'lean', 'open', 'front', 'back', 'step', 'hz', 'roll', 'turn']) o[k] = a[k] + (b[k] - a[k]) * t; for (const k of ['R', 'D']) o[k] = a[k].map((v, i) => v + (b[k][i] - v) * t);
    const La = a.L || null, Lb = b.L || null; o.L = La && Lb ? La.map((v, i) => v + (Lb[i] - v) * t) : (t < 0.5 ? La : Lb); o.grip = a.grip !== undefined && b.grip !== undefined ? a.grip + (b.grip - a.grip) * t : (t < 0.5 ? a.grip : b.grip); return o; };
  const base = full(), guard = full(GUARD[type]), victory = full(VICTORY[type]), hailPose = Object.assign(mix(full(), full(VICTORY[type]), 0.8), { front: ST.front, back: ST.back }), ko = KO.map(full), att = ATTACK[type].map((a) => ({ w: full(a.w), s: full(a.s), f: full(a.f) })), spec = {};
  function aim(st, C, over) {
    const t = st.t, a = st.act;
    if (over && a !== 'dead') return [victory, 9]; if (a === 'hail') return [hailPose, 13]; if (a === 'dead') return [t < FALL * 0.62 ? ko[0] : ko[1], t < FALL * 0.62 ? 24 : 17];
    if (a === 'attack') { const K = att[(st.combo + 2) % 3], tw = C.wind * 0.72, ts = C.wind + C.act * 0.3, tf = C.wind + C.act + C.rec * 0.22, te = C.wind + C.act + C.rec;
      if (t < tw) return [mix(base, K.w, out(t / tw)), 34]; if (t < ts) return [mix(K.w, K.s, inn((t - tw) / (ts - tw))), 60]; if (t < tf) return [mix(K.s, K.f, out((t - ts) / (tf - ts))), 46]; return [mix(K.f, base, io(Math.min(1, (t - tf) / (te - tf)))), 22]; }
    if (a === 'special') { const kind = C.special.kind, K = spec[kind] ||= SPECIAL[kind].map(([q, k]) => [q, full(k)]), end = { lunge: 0.5, bash: 0.45, bolt: 0.5, spin: 0.7, shot: 0.42, rally: 0.8 }[kind]; let p = base, t0 = 0;
      for (const [q, k] of K) { if (t < q) return [mix(p, k, p === base ? out(t / q) : kind === 'spin' ? (t - t0) / (q - t0) : inn((t - t0) / (q - t0))), 48]; p = k; t0 = q; } const o = mix(p, base, io(Math.min(1, (t - t0) / Math.max(0.05, end - t0)))); if (kind === 'spin') o.turn = -6.283; return [o, 26]; }
    if (a === 'block' || a === 'blockhit') return [guard, 26];
    if (a === 'dodge') return [mix(guard, Object.assign({}, guard, { lean: -0.3, drop: 0.2 }), 1), 26];
    return [base, 15];
  }

  // st: the fighter's state in battle_sim.js. foe: the other fighter's x. 
  function update(dt, st, over) {
    tAll += dt; const dir = st.dir, cam = dir > 0 ? -1 : 1;   // which side of the fighter faces the camera
    if (lastX === null) lastX = st.x; vel += ((dt > 0 ? (st.x - lastX) / dt : vel) - vel) * Math.min(1, dt * 14); lastX = st.x; const fwd = vel * dir;
    // how far down: 0 standing, 1 flat on the back; pop: the throw upward and the small bounce after landing
    const dead = st.act === 'dead', q0 = dead ? Math.max(0, Math.min(1, (st.t - 0.05) / (FALL - 0.05))) : 0, down = Math.pow(q0, 1.8), aft = dead && st.t > FALL ? Math.min(1, (st.t - FALL) / 0.26) : 0, pop = 0.2 * Math.sin(q0 * Math.PI) + 0.07 * Math.sin(aft * Math.PI);
    const [K, w] = aim(st, st.C, over);
    // life in the pose: breathing, a small bounce on the toes, leaning into a run, swaying when stunned
    const calm = st.act === 'idle' || st.act === 'walk' || st.act === 'back' || st.act === 'block' ? 1 : 0.2, br = Math.sin(tAll * 2.1), bo = Math.sin(tAll * 5.2 * Math.sqrt(ST.bob)) * ST.bob; let lean = K.lean + br * 0.018 * calm + Math.max(-0.16, Math.min(0.16, fwd * 0.035)), roll = K.roll, stagger = 0, drop = K.drop + (0.012 * bo + 0.008 * br) * calm, open = K.open;
    if (st.act === 'stun') { const s = Math.min(1, st.t * 5); lean += (0.12 + 0.24 * Math.sin(tAll * 5.6)) * s; roll += 0.3 * Math.sin(tAll * 4.1) * s; drop += 0.14 * s; stagger = s; }
    if (st.act === 'hit') { const s = Math.max(0, 1 - st.t * 3.6); lean -= 0.62 * s; drop += 0.1 * s; stagger = 0.5 * s; }
    spring('drop', drop, Math.min(w, 26), 0.62); spring('lean', lean, Math.min(w, 24), 0.55); spring('open', open, Math.min(w, 30), 0.68); spring('roll', roll, 14, 0.5); spring('hz', K.hz, Math.min(w, 28), 0.72); spring('nod', -0.55 * (st.act === 'stun' ? stagger : 0), 17, 0.4); spring('hop', 0, 15, 0.8);
    for (let i = 0; i < 3; i++) { spring('R' + i, K.R[i] + (i === 1 ? br * 0.012 * calm - 0.3 * stagger : i === 2 ? -0.22 * stagger : -0.14 * stagger), w, 0.66); spring('D' + i, K.D[i], w * 0.92, 0.58); if (K.L) spring('L' + i, K.L[i] + (i === 1 ? br * 0.014 * calm - 0.3 * stagger : i === 2 ? -0.22 * stagger : 0.14 * stagger), w, 0.66); }
    if (K.grip !== undefined) spring('grip', K.grip, 20, 0.9); spring('two', K.grip !== undefined ? 1 : 0, 26, 1);
    if (!S.turn || Math.abs(S.turn.x - K.turn) > 3.6) S.turn = { x: K.turn, v: 0 }; spring('turn', K.turn, 40, 0.9); advance(dt);

    // ----- body -----
    bones.forEach((b) => { const r = rest[b.name]; b.quaternion.copy(r.q); b.position.copy(r.p); });
    const spin = X('turn'); obj.rotation.y = (dir > 0 ? Math.PI / 2 : -Math.PI / 2) + spin; obj.updateMatrixWorld(true);
    const yaw = X('open') * cam, L = X('lean'), rl = X('roll') * cam;
    const hipW = _a.set(0, hip0.y - Math.max(-0.03, X('drop')) * leg + Math.max(0, X('hop')) * leg * 0.25, X('hz') * leg - L * 0.1 * leg); if (dead) { hipW.y += (0.2 * leg - hipW.y) * down + pop * leg; hipW.z -= 0.3 * leg * down; } obj.localToWorld(hipW.divide(obj.scale)); B.Hips.position.copy(B.Hips.parent.worldToLocal(hipW)); B.Hips.updateMatrixWorld(true);
    turnW(B.Hips, _q.setFromAxisAngle(axis(0, 1, 0), yaw * 0.5)); turnW(B.Hips, _q.setFromAxisAngle(axis(1, 0, 0), L * 0.3 - (1.47 - 0.16 * Math.sin(aft * Math.PI)) * down)); turnW(B.Hips, _q.setFromAxisAngle(axis(0, 0, 1), rl * 0.3));
    const sp = [B.Spine, B.Spine1, B.Spine2].filter(Boolean), k = 1 / sp.length; sp.forEach((b) => { turnW(b, _q.setFromAxisAngle(axis(0, 1, 0), yaw * 0.5 * k)); turnW(b, _q.setFromAxisAngle(axis(1, 0, 0), L * 0.7 * k)); turnW(b, _q.setFromAxisAngle(axis(0, 0, 1), rl * 0.7 * k)); });
    // the head keeps its eyes on the opponent, turned a little to the camera so the face shows
    const look = over ? 0.75 : 0.3; if (dead) turnW(B.Head, _q.setFromAxisAngle(axis(1, 0, 0), 0.5 * Math.sin(q0 * Math.PI) - 0.12 * down)); else setW(B.Head, _q.copy(new Qt().setFromAxisAngle(axis(1, 0, 0), 0.06 + L * 0.2 - X('nod'))).multiply(new Qt().setFromAxisAngle(axis(0, 1, 0), look * cam + yaw * 0.12)).multiply(obj.quaternion).multiply(rest[B.Head.name].w));
    if (B.Neck && !dead) { const q = B.Head.getWorldQuaternion(new Qt()); turnW(B.Neck, _q.setFromAxisAngle(axis(1, 0, 0), -L * 0.35)); setW(B.Head, q); }

    // ----- arms -----
    const sh = B.LeftArm.getWorldPosition(new V3()).add(B.RightArm.getWorldPosition(_b)).multiplyScalar(0.5), at = (n) => { const v = new V3(X(n + 0), X(n + 1), X(n + 2)).multiplyScalar(arm).applyQuaternion(obj.quaternion).add(sh); if (dead) v.y = Math.max(0.09 * leg, v.y); return v; };
    const Dv = new V3(X('D0'), X('D1'), X('D2')).applyQuaternion(obj.quaternion).normalize(), hr = at('R');
    reach(B.RightArm, B.RightForeArm, B.RightHand, hr, axis(-0.62, -0.75, -0.25).clone());
    if (tip && tip.hand === B.RightHand) { B.RightHand.getWorldPosition(_a); _b.copy(tip.local).applyMatrix4(B.RightHand.matrixWorld).sub(_a).normalize(); turnW(B.RightHand, _q.setFromUnitVectors(_b, Dv)); }
    const two = Math.max(0, Math.min(1, X('two'))); let hl = S.L0 ? at('L') : null; if (S.grip) { const g = B.RightHand.getWorldPosition(new V3()).addScaledVector(Dv, X('grip') * arm); hl = hl ? hl.lerp(g, two) : g; }
    if (hl) { reach(B.LeftArm, B.LeftForeArm, B.LeftHand, hl, axis(0.62, -0.75, -0.25).clone()); if (type === 'p' && tip) { B.LeftHand.getWorldPosition(_a); _b.copy(B.LeftForeArm.getWorldPosition(_c)).sub(_a).negate().normalize(); } }

    // ----- legs: planted feet that step -----
    const lead = cam < 0 ? 'L' : 'R', wantF = { [lead]: K.front + K.step, [lead === 'L' ? 'R' : 'L']: K.back }, air = st.act === 'dodge' && st.t < 0.24;
    if (dead) {
      for (const f of ['L', 'R']) {   // the legs fly up with the throw, then drop: one knee stays bent
        const N = f === 'L' ? 'Left' : 'Right', foot = B[N + 'Foot'], bent = f === lead ? 1 : 0, F = feet[f] ||= { x: st.x, z: 0, t: 1, d: 0.1 }; F.landed = false; if (F.kx === undefined) { F.kx = F.x - st.x; F.kz = F.z; }
        const h = B[N + 'UpLeg'].getWorldPosition(new V3()), z = (bent ? 0.7 : 0.93) * leg, e = io(Math.min(1, q0 * 1.15)), tgt = new V3((st.x + F.kx) * (1 - e) + (h.x + dir * z) * e, ankle[f].y * (1 - e) + (bent ? ankle[f].y : 0.13 * leg) * e + Math.sin(q0 * Math.PI) * (bent ? 0.42 : 0.26) * leg + pop * 0.3 * leg * aft, F.kz * (1 - e) + (h.z + (f === 'L' ? -dir : dir) * 0.07) * e);
        reach(B[N + 'UpLeg'], B[N + 'Leg'], foot, tgt, axis((f === 'L' ? 1 : -1) * 0.25, 1, 0.4 * (1 - down)).clone());
        setW(foot, _q.copy(new Qt().setFromAxisAngle(axis(1, 0, 0), (bent ? -0.15 : -1.1) * down)).multiply(new Qt().setFromAxisAngle(axis(0, 1, 0), (f === 'L' ? 0.4 : -0.4) * down)).multiply(obj.quaternion).multiply(rest[foot.name].w)); foot.updateMatrixWorld(true);
      }
    } else for (const f of ['L', 'R']) {
      const o = lead === 'L' ? 'R' : 'L', sx = (f === 'L' ? 1 : -1) * wide, z = wantF[f] * leg, target = new V3(dir > 0 ? z : -z, 0, dir > 0 ? -sx : sx); target.x += st.x + vel * 0.07; const F = feet[f] ||= { x: target.x, z: target.z, t: 1, d: 0.15 }, other = feet[f === 'L' ? 'R' : 'L'];
      const off = Math.hypot(target.x - F.x, target.z - F.z), fast = Math.abs(vel) > 4.2 || (f === lead && K.step > 0.05);
      if (F.t >= 1 && (off > (st.act === 'idle' ? 0.13 : 0.2) * leg) && (!other || other.t >= 1 || other.t > 0.62 || fast || off > 0.62 * leg)) { F.t = 0; F.x0 = F.x; F.z0 = F.z; F.d = fast || air ? 0.09 : Math.max(0.12, 0.2 - Math.abs(vel) * 0.015); F.h = Math.min(0.2, 0.07 + off * 0.12); F.landed = false; }
      if (F.t < 1) { F.t = Math.min(1, F.t + dt / F.d); const e = io(F.t); F.x = F.x0 + (target.x - F.x0) * e; F.z = F.z0 + (target.z - F.z0) * e; if (F.t >= 1) F.landed = true; } else F.landed = false;
      if (off > 1.5 * leg) { F.x = target.x; F.z = target.z; F.t = 1; }   // a jump cut
      const lift = F.t < 1 ? Math.sin(F.t * Math.PI) * F.h * leg * 1.3 : 0, an = ankle[f].y, back = f !== lead, N = f === 'L' ? 'Left' : 'Right', foot = B[N + 'Foot'];
      const heel = back ? Math.max(0, Math.min(0.5, K.hz * 0.7 + K.step * 0.35)) : 0, tgt = new V3(F.x, an + lift + heel * 0.16 * leg + Math.max(0, X('hop')) * leg * 0.2, F.z), kneeOut = (f === 'L' ? 1 : -1) * 0.34 + cam * (back ? 0.5 : 0.1);
      if (Math.abs(spin) > 0.05 && Math.abs(spin) < 6.23) { const r = new V3(tgt.x - st.x, 0, tgt.z).applyAxisAngle(new V3(0, 1, 0), spin); tgt.x = st.x + r.x; tgt.z = r.z; tgt.y += 0.02; }
      reach(B[N + 'UpLeg'], B[N + 'Leg'], foot, tgt, axis(kneeOut, 0.05, 1).clone());
      setW(foot, _q.copy(new Qt().setFromAxisAngle(axis(1, 0, 0), (F.t < 1 ? 0.5 * Math.sin(F.t * Math.PI) : 0) + heel)).multiply(new Qt().setFromAxisAngle(axis(0, 1, 0), cam * (back ? 0.75 : 0.12))).multiply(obj.quaternion).multiply(rest[foot.name].w));
    }
  }
  return {
    update,
    // a blow lands on this fighter: k strength, way: +1 pushed back, -1 pushed forward
    jolt(k, way = 1) { hitS('lean', -7.5 * k * way); hitS('open', (Math.random() < 0.5 ? -3 : 3) * k); hitS('roll', (Math.random() - 0.5) * 4 * k); hitS('nod', 11 * k * way); hitS('drop', 1.6 * k); for (const h of ['R', 'L']) { hitS(h + '2', -5 * k); hitS(h + '1', 2.5 * k); } },
    hop() { hitS('hop', 9); },
    // steps that touched the floor in this frame: [x, z], for dust
    steps: () => ['L', 'R'].filter((f) => feet[f] && feet[f].landed).map((f) => [feet[f].x, feet[f].z]),
  };
}
