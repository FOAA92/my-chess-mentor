// My Chess Mentor: My fighters (Remy 2026-12-16: make his own battle characters). A fighter is one of the CC0 base
// bodies (Heroes or Undead) wearing parts from assets/battle/kit.glb (tools/build_fighter_kit.py): helmet, weapon,
// shield and an armour colour. Fighting strength still comes from the chess piece it stands for, so a custom fighter
// looks new but plays fair. Saved per profile in localStorage mcm.fighters.v1: { list: [fighter] }.
import * as THREE from 'three';

const KEY = 'mcm.fighters.v1';
export const PIECES = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
export const BASES = { w: 'Hero body', b: 'Undead body' };
export const HELMETS = { keep: 'Keep its own', none: 'No helmet', great: 'Great helm', horned: 'Horned helm', crown: 'Crown', visor: 'Plumed helm' };
export const WEAPONS = { keep: 'Keep its own', sword: 'Sword', axe: 'Great axe', hammer: 'War hammer', spear: 'Spear', mace: 'Mace' };
export const SHIELDS = { keep: 'Keep its own', none: 'No shield', round: 'Round shield', kite: 'Kite shield', tower: 'Tower shield' };
export const TINTS = { none: ['Original', null], violet: ['Violet', 0xc9a2ff], cyan: ['Neon cyan', 0x9fe8ff], crimson: ['Crimson', 0xff9c9c], gold: ['Gold', 0xffd98a], emerald: ['Emerald', 0xa6f2c6], obsidian: ['Obsidian', 0x6a6478] };
const PART = { great: 'helmet_great', horned: 'helmet_horned', crown: 'helmet_crown', visor: 'helmet_visor', sword: 'weapon_sword', axe: 'weapon_axe', hammer: 'weapon_hammer', spear: 'weapon_spear', mace: 'weapon_mace', round: 'shield_round', kite: 'shield_kite', tower: 'shield_tower' };
const WSCALE = { sword: 0.88, axe: 0.85, hammer: 0.9, spear: 0.8, mace: 0.9 };
const SSCALE = { round: 0.45, kite: 0.42, tower: 0.42 };

// ---------- saved fighters ----------
const read = () => { try { return Object.assign({ list: [] }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { list: [] }; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { throw new Error('Storage full: remove a fighter first.'); } };
export const list = () => read().list;
export function blank(piece = 'n') { return { id: 'f' + Date.now().toString(36), name: 'My ' + PIECES[piece], base: 'w', piece, helmet: 'keep', weapon: 'keep', shield: 'keep', tint: 'none', on: true }; }
export function save(f) { const s = read(); const i = s.list.findIndex((x) => x.id === f.id); if (i >= 0) s.list[i] = f; else s.list.push(f); write(s); return f; }
export function remove(id) { const s = read(); s.list = s.list.filter((x) => x.id !== id); write(s); }
// The fighter that stands in for a chess piece on your side (the newest one switched on for that piece).
export function forPiece(type) { const L = read().list.filter((f) => f.piece === type && f.on !== false); return L[L.length - 1] || null; }

// ---------- dressing a fighter ----------
let kitP = null;
export function loadKit(loader) { return (kitP ||= loader.loadAsync('assets/battle/kit.glb').catch(() => null)); }
function part(kit, key) {
  const n = kit && kit.scene.getObjectByName(PART[key]); if (!n) return null;
  const c = n.clone(true); c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const g = new THREE.Group(); g.add(c); return g;   // the wrapper moves and scales; the node keeps its own (quantisation) transform
}
// The rigid items that hang on a bone (helmet on the head, weapons in the hands), not the skinned body.
const hung = (bone) => (bone ? bone.children.filter((c) => !c.isBone && (c.isMesh || c.type === 'Object3D' || c.isGroup) && !c.isSkinnedMesh) : []);
function sizeOf(o) { const b = new THREE.Box3(); o.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(o.parent.matrixWorld).invert(); o.traverse((m) => { if (m.isMesh) { m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); b.union(bb); } }); return b; }

// Dress a cloned fighter (root from SkeletonUtils.clone) in a saved look. kit = the loaded kit.glb, or null.
export function applyLook(root, look, kit) {
  if (!look) return root;
  let head = null, rh = null, lh = null;
  // three.js drops the dots from node names (handslot.r becomes handslotr)
  root.traverse((o) => { if (o.name === 'head' && !head) head = o; if (/^handslot\.?r$/.test(o.name)) rh = o; if (/^handslot\.?l$/.test(o.name)) lh = o; });
  if (head && look.helmet && look.helmet !== 'keep') {
    // Fit to the body's own helmet when it has one; hats and hoods are a different shape, so those use the body's size.
    const old = hung(head), undead = look.base === 'b', helm = old.find((o) => /helmet/i.test(o.name));
    let at = undead ? new THREE.Vector3(0, 0.64, 0) : new THREE.Vector3(0, 0.55, 0.07), w = undead ? 1.25 : 1.14;
    if (helm) { const b = sizeOf(helm); at = b.getCenter(new THREE.Vector3()); w = Math.max(1.0, Math.min(1.5, b.max.x - b.min.x)); }
    old.forEach((o) => { o.visible = false; });
    const p = look.helmet !== 'none' && part(kit, look.helmet);
    if (p) { const s = w / 1.24; p.scale.multiplyScalar(s); p.position.copy(at); if (look.helmet === 'crown') { p.scale.multiplyScalar(0.82); p.position.y += 0.2 * s; } head.add(p); }
  }
  if (rh && look.weapon && look.weapon !== 'keep') {
    const p = part(kit, look.weapon); if (p) { hung(rh).forEach((o) => { o.visible = false; }); p.scale.multiplyScalar(WSCALE[look.weapon] || 0.88); rh.add(p); }
  }
  if (lh && look.shield && look.shield !== 'keep') {
    hung(lh).forEach((o) => { o.visible = false; });
    const p = look.shield !== 'none' && part(kit, look.shield);
    if (p) { p.scale.multiplyScalar(SSCALE[look.shield] || 0.44); p.position.set(0, 0.02, 0.18); lh.add(p); }
  }
  const tint = (TINTS[look.tint] || [])[1];
  if (tint) root.traverse((o) => { if (o.isSkinnedMesh && o.material && !/glow/i.test(o.material.name)) { o.material = o.material.clone(); o.material.color.setHex(tint); } });
  return root;
}
