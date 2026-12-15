import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, quantize, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read('/home/claude/assets_dl/abg/ABeautifulGame.glb');
const keep = /^(King_[BW]|Queen_[BW]|Chessboard|Pawn_Body_[BW]1|Pawn_Top_[BW]1|Castle_[BW]1|Knight_[BW]1|Bishop_[BW]1)$/;
for (const n of doc.getRoot().listNodes()) { const nm = n.getName(); if (!keep.test(nm)) { if (!(n.listChildren().some(c => keep.test(c.getName())))) n.dispose(); } }
console.log('kept', doc.getRoot().listNodes().map(n => n.getName()).join(' '));
await doc.transform(dedup(), prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.35, error: 0.0004 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 78 }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write('/home/claude/my-chess-mentor/assets/models/modern_set_1k.glb', doc);
for (const m of doc.getRoot().listMeshes()) console.log(m.getName(), m.listPrimitives()[0].getAttribute('POSITION').getCount());
