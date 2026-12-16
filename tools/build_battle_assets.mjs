// Build assets/battle: the fighters for Battle mode, from the CC0 KayKit Adventurers and Skeletons packs
// (github.com/KayKit-Game-Assets). One shared animation file (all characters use the same rig) plus one small
// file per fighter with only the props it uses. Run from a folder with @gltf-transform installed:
// node tools/build_battle_assets.mjs /path/to/KayKit-Character-Pack-Adventures-1.0 /path/to/KayKit-Character-Pack-Skeletons-1.0
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, mergeDocuments, unpartition, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
import path from 'node:path'; import fs from 'node:fs';
const [ADV, SKE] = process.argv.slice(2);
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'assets', 'battle');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const A = (n) => path.join(ADV, 'addons/kaykit_character_pack_adventures/Characters/gltf', n + '.glb');
const S = (n) => path.join(SKE, 'addons/kaykit_character_pack_skeletons/Characters/gltf', n + '.glb');
const SW = (n) => path.join(SKE, 'addons/kaykit_character_pack_skeletons/Assets/gltf', n + '.gltf');
const CLIPS = ['Idle', '2H_Melee_Idle', 'Walking_A', 'Walking_Backwards', 'Running_A', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal',
  '1H_Melee_Attack_Stab', '1H_Melee_Attack_Jump_Chop', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin', 'Dualwield_Melee_Attack_Stab', '1H_Ranged_Shoot',
  '2H_Ranged_Shoot', 'Spellcast_Shoot', 'Spellcast_Long', 'Spellcast_Summon', 'Block', 'Blocking', 'Block_Hit', 'Hit_A', 'Hit_B', 'Dodge_Backward',
  'Dodge_Forward', 'Death_A', 'Death_B', 'Cheer', 'Taunt', 'Jump_Full_Short'];
// id, source file, props to keep (node names), extra weapons from the skeleton assets [file, slot]
const FIGHTERS = [
  ['w_pawn', A('Rogue'), ['Knife', 'Knife_Offhand', 'Rogue_Cape'], []],
  ['w_knight', A('Knight'), ['1H_Sword', 'Round_Shield', 'Knight_Helmet', 'Knight_Cape'], []],
  ['w_bishop', A('Mage'), ['1H_Wand', 'Spellbook_open', 'Mage_Hat', 'Mage_Cape'], []],
  ['w_rook', A('Barbarian'), ['2H_Axe', 'Barbarian_Hat', 'Barbarian_Cape'], []],
  ['w_queen', A('Rogue_Hooded'), ['1H_Crossbow', 'Knife_Offhand', 'Rogue_Cape'], []],
  ['w_king', A('Knight'), ['2H_Sword', 'Knight_Helmet', 'Knight_Cape'], []],
  ['b_pawn', S('Skeleton_Minion'), [], [['Skeleton_Blade', 'handslot.r']]],
  ['b_knight', S('Skeleton_Warrior'), ['Skeleton_Warrior_Helmet'], [['Skeleton_Blade', 'handslot.r'], ['Skeleton_Shield_Small_A', 'handslot.l']]],
  ['b_bishop', S('Skeleton_Mage'), ['Skeleton_Mage_Hat'], [['Skeleton_Staff', 'handslot.r']]],
  ['b_rook', S('Skeleton_Warrior'), [], [['Skeleton_Axe', 'handslot.r'], ['Skeleton_Shield_Large_A', 'handslot.l']]],
  ['b_queen', S('Skeleton_Rogue'), ['Skeleton_Rogue_Hood', 'Skeleton_Rogue_Cape'], [['Skeleton_Crossbow', 'handslot.r'], ['Skeleton_Blade', 'handslot.l']]],
  ['b_king', S('Skeleton_Warrior'), ['Skeleton_Warrior_Helmet'], [['Skeleton_Blade', 'handslot.r'], ['Skeleton_Shield_Large_B', 'handslot.l']]],
];
fs.mkdirSync(OUT, { recursive: true });
const sizes = {};
// 1. Shared animations: rig only, the listed clips
{
  const d = await io.read(S('Skeleton_Warrior')); const r = d.getRoot();
  for (const a of r.listAnimations()) if (!CLIPS.includes(a.getName())) { for (const c of a.listChannels()) c.dispose(); for (const sm of a.listSamplers()) { sm.dispose(); } a.dispose(); }
  for (const n of r.listNodes()) if (n.getMesh()) { n.getMesh().dispose(); n.setMesh(null); }
  for (const s of r.listSkins()) s.dispose();
  await d.transform(resample({ tolerance: 0.0005 }));
  for (const a of r.listAnimations()) for (const c of a.listChannels()) {
    const o = c.getSampler().getOutput(); const v = o.getArray(); const k = o.getElementSize(); let same = true;
    for (let i = k; i < v.length && same; i++) if (Math.abs(v[i] - v[i % k]) > 1e-4) same = false;
    if (same && c.getTargetPath() === 'scale') { c.getSampler().dispose(); c.dispose(); }
  }
  for (const acc of r.listAccessors()) if (acc.listParents().every((p) => p.propertyType === 'Root')) acc.dispose();
  await d.transform(prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high' }), unpartition());
  await io.write(path.join(OUT, 'anims.glb'), d);
}
// 2. Fighters: meshes and chosen props, no animations
for (const [id, src, keep, extra] of FIGHTERS) {
  const d = await io.read(src); const r = d.getRoot();
  for (const a of r.listAnimations()) { for (const c of a.listChannels()) c.dispose(); for (const sm of a.listSamplers()) { sm.dispose(); } a.dispose(); }
  for (const n of r.listNodes()) {
    if (n.getMesh() && !n.getSkin() && !keep.includes(n.getName())) { n.getMesh().dispose(); n.dispose(); }
  }
  for (const [w, slot] of extra) {
    const wd = await io.read(SW(w));
    const before = new Set(r.listNodes());
    const map = mergeDocuments(d, wd);
    const sceneW = wd.getRoot().listScenes()[0];
    const newRoots = sceneW.listChildren().map((c) => map.get(c));
    const hand = r.listNodes().find((n) => n.getName() === slot);
    for (const nn of newRoots) hand.addChild(nn);
    for (const s of r.listScenes()) if (s !== r.listScenes()[0]) s.dispose();
  }
  for (const a of r.listAccessors()) if (a.listParents().every((p) => p.propertyType === 'Root')) a.dispose();
  await d.transform(prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high' }), unpartition());
  const f = path.join(OUT, id + '.glb'); await io.write(f, d); sizes[id] = fs.statSync(f).size;
}
sizes.anims = fs.statSync(path.join(OUT, 'anims.glb')).size;
console.log(sizes, 'total', Object.values(sizes).reduce((a, b) => a + b, 0));
