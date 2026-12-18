// Compress assets/party/props_raw.glb into assets/party/props.glb (dedup, weld, meshopt). Run from a folder with
// @gltf-transform and meshoptimizer installed: node /path/to/tools/slim_party_props.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import path from 'node:path'; import fs from 'node:fs';
await MeshoptEncoder.ready;
const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'assets', 'party');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
// node slim_party_props.mjs          -> assets/party/props.glb
// node slim_party_props.mjs kit      -> assets/battle/kit.glb (the My fighters parts)
const KIT = process.argv[2] === 'kit', IN = KIT ? path.join(DIR, '..', 'battle', 'kit_raw.glb') : path.join(DIR, 'props_raw.glb');
const OUTF = KIT ? path.join(DIR, '..', 'battle', 'kit.glb') : path.join(DIR, 'props.glb');
const doc = await io.read(IN);
await doc.transform(dedup(), weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizationVolume: 'scene' }));
await io.write(OUTF, doc);
console.log(path.basename(OUTF), fs.statSync(OUTF).size, 'bytes');
