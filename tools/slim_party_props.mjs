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
const doc = await io.read(path.join(DIR, 'props_raw.glb'));
await doc.transform(dedup(), weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizationVolume: 'scene' }));
await io.write(path.join(DIR, 'props.glb'), doc);
console.log('props.glb', fs.statSync(path.join(DIR, 'props.glb')).size, 'bytes');
