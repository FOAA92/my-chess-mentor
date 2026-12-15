import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read('/home/claude/assets_dl/chess_set/chess_set_2k.gltf');
const keep = new Set(['board','piece_pawn_white_01','piece_rook_white_01','piece_knight_white_01','piece_bishop_white_01','piece_queen_white','piece_king_white',
 'piece_pawn_black_01','piece_rook_black_01','piece_knight_black_01','piece_bishop_black_01','piece_queen_black','piece_king_black']);
const scene = doc.getRoot().listScenes()[0];
for (const n of doc.getRoot().listNodes()) if (!keep.has(n.getName())) n.dispose();
await doc.transform(dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }));
await io.write('/home/claude/my-chess-mentor/assets/models/chess_set_1k.glb', doc);
for (const m of doc.getRoot().listMeshes()) { const p = m.listPrimitives()[0]; console.log(m.getName(), p.getAttribute('POSITION').getCount()); }
