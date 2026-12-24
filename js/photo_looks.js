// My Chess Mentor: the four photo looks (study, dark modern, candlelit hall, crystal night). Board, pieces, table and light.
// Pieces are "cut from the solid": grain, veins and brushing are worked out in 3D from the place inside the block, so they
// run through a piece the way they do in real wood, marble and metal. Loaded only when one of these looks is chosen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const ROOT = new URL('../assets/photo/', import.meta.url).href;

// Light per room. at: where the light stands; size: how wide it is (a wide light gives soft shadows).
export const RIGS = {
  study: { env: 0.85, back: 0.55, exposure: 1.18, key: { at: [-8, 7.5, 1.5], c: '#ffcf9c', i: 3.5, size: 1.3 }, second: { at: [8, 6.5, -4.5], c: '#8db8ff', i: 1.05, size: 2.2 }, fill: { at: [2, 7, 9], c: '#ffe2c4', i: 0.3 }, table: 'oak' },
  modern: { env: 0.8, back: 0.85, exposure: 1, key: { at: [-9, 7, 1.5], c: '#f6f9ff', i: 2.05, size: 2.8 }, second: { at: [5, 7, -8], c: '#ffd0a0', i: 0.9, size: 2 }, fill: { at: [5, 6, 8], c: '#dfe8f5', i: 0.35 }, table: 'blackstone' },
  hall: { env: 0.8, back: 0.85, exposure: 1.1, key: { at: [-8, 5.6, 0.5], c: '#ffd3a6', i: 2.5, size: 1.2 }, second: { at: [8, 5.5, -2], c: '#ffc08a', i: 1.4, size: 1.2 }, fill: { at: [9.5, 10, 1], c: '#b4ccff', i: 1.15 }, table: 'oldstone' },
  night: { env: 4.4, back: 1.15, exposure: 1.22, key: { at: [6.5, 7.5, -3.5], c: '#e9eeff', i: 2.6, size: 1.6 }, second: { at: [-7.5, 5.5, -2.5], c: '#9a63ff', i: 1.9, size: 1.6 }, fill: { at: [-1, 9, 7], c: '#d3d0ff', i: 0.7 }, table: 'slate' },
  // the scanned rooms: lamps stand where the windows and lights of the photograph are
  salon: { env: 1, back: 0.8, exposure: 1.05, key: { at: [5.5, 6.5, -6], c: '#eef3ff', i: 2.6, size: 2.6 }, second: { at: [-6, 8, 3.5], c: '#ffd9a8', i: 1.5, size: 1.6 }, fill: { at: [1, 7, 9], c: '#ffe8cc', i: 0.4 }, table: 'mahogany' },
  cafe: { env: 0.95, back: 0.8, exposure: 1.02, key: { at: [-6, 8.5, -1.5], c: '#fff1de', i: 2.4, size: 2 }, second: { at: [8, 5.5, -3], c: '#ffd29a', i: 1.1, size: 1.6 }, fill: { at: [3, 7, 9], c: '#f1f3ff', i: 0.35 }, table: 'cafemarble' },
  palace: { env: 1, back: 0.75, exposure: 1.02, key: { at: [6, 6, -6.5], c: '#f2f6ff', i: 2.7, size: 2.6 }, second: { at: [-8.5, 5, -1.5], c: '#ffe0b4', i: 1.2, size: 2 }, fill: { at: [-1, 8, 8], c: '#fff3df', i: 0.35 }, table: 'honedpale' },
  lodge: { env: 1, back: 0.85, exposure: 1.06, key: { at: [-6.5, 8, -2], c: '#ffdcb0', i: 2.7, size: 1.3 }, second: { at: [8, 5.5, -4.5], c: '#dfe9ff', i: 1.4, size: 2 }, fill: { at: [1, 7, 9], c: '#ffe6c8', i: 0.35 }, table: 'oak' },
};

// ---------- solid materials ----------
const NOISE = (oct) => `
varying vec3 vObj;
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < ${oct}; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float vein(vec3 p, float w){ vec3 q = p + 0.9 * vec3(fbm(p * 1.3), fbm(p * 1.3 + 9.0), fbm(p * 1.3 + 17.0)); float n = abs(2.0 * vn(q * 1.6) - 1.0); return pow(1.0 - smoothstep(0.0, w, n), 1.6); }
float fine(float f){ return clamp(1.2 - 1.6 * f, 0.0, 1.0); }
vec3 bumpN(vec3 n, vec3 view, float h){ vec3 dx = dFdx(view), dy = dFdy(view), r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g); }
`;
// Each recipe sets col (colour), rgh (roughness), met (metalness) and hgt (height for the small relief) from vObj.
const RECIPES = {
  boxwood: `vec3 p = vObj; float w = fbm(p * vec3(1.4, 0.35, 1.4)); float r = length(p.xz * vec2(1.0, 0.82) + vec2(0.95, 0.4)) + 0.16 * w; float ring = 0.5 + 0.5 * sin(r * 62.0 + 3.0 * w); ring = pow(ring, 2.2);
    float fib = vn(p * vec3(46.0, 2.2, 46.0)), k = fine(fwidth(p.x * 46.0)); fib = mix(0.5, fib, k); float dots = smoothstep(0.8, 0.95, vn(p * vec3(70.0, 9.0, 70.0))) * k;
    col = mix(vec3(0.66, 0.41, 0.16), vec3(0.45, 0.24, 0.075), ring * 0.55 + 0.3 * w); col *= 0.86 + 0.28 * fib; col *= 1.0 - 0.28 * dots; rgh = 0.36 + 0.14 * fib; hgt = (fib * 0.6 - dots) * 0.0011;`,
  ebony: `vec3 p = vObj; float w = fbm(p * vec3(2.0, 0.5, 2.0)); float fib = vn(p * vec3(52.0, 2.0, 52.0)), k = fine(fwidth(p.x * 52.0)); fib = mix(0.5, fib, k); float st = smoothstep(0.55, 0.8, fbm(p * vec3(7.0, 0.8, 7.0) + w));
    col = mix(vec3(0.0095, 0.0075, 0.0068), vec3(0.036, 0.021, 0.0135), st * 0.8) * (0.75 + 0.5 * fib); rgh = 0.33 + 0.16 * fib; hgt = fib * 0.0009;`,
  steel: `vec3 p = vObj; float a = atan(p.z, p.x), k = fine(fwidth(p.y * 70.0)), k2 = fine(fwidth(p.y * 190.0)); float b = mix(0.5, vn(vec3(a * 1.2, p.y * 70.0, 3.0)), k), c = mix(0.5, vn(vec3(a * 3.0, p.y * 190.0, 8.0)), k2); b = b * 0.55 + c * 0.45; float big = fbm(p * 3.0);
    col = vec3(0.60, 0.605, 0.61) * (0.86 + 0.2 * b); rgh = 0.2 + 0.2 * b + 0.06 * big; met = 1.0; hgt = b * 0.0034;`,
  blacksteel: `vec3 p = vObj; float a = atan(p.z, p.x), k = fine(fwidth(p.y * 150.0)); float b = mix(0.5, vn(vec3(a * 1.6, p.y * 150.0, 3.0)), k), big = fbm(p * 3.0);
    col = vec3(0.028, 0.029, 0.032) * (0.8 + 0.4 * b); rgh = 0.34 + 0.12 * b + 0.08 * big; met = 0.75; hgt = b * 0.0011;`,
  marblew: `vec3 p = vObj * 1.25 + 3.0; float v = vein(p, 0.16), v2 = vein(p * 2.3 + 5.0, 0.1), cl = fbm(p * 2.2);
    col = mix(vec3(0.66, 0.655, 0.64), vec3(0.48, 0.47, 0.455), cl * 0.8); col = mix(col, vec3(0.20, 0.18, 0.16), v * 0.8); col = mix(col, vec3(0.44, 0.33, 0.2), v2 * 0.42); rgh = 0.15 + 0.05 * cl;`,
  marbleb: `vec3 p = vObj * 1.35 + 1.7; float v = vein(p, 0.085), v2 = vein(p * 2.1 + 4.0, 0.05), cl = fbm(p * 2.5);
    col = mix(vec3(0.006), vec3(0.028, 0.026, 0.025), cl); float g = clamp(v + v2 * 0.7, 0.0, 1.0); col = mix(col, vec3(0.86, 0.55, 0.19), g); met = g * 0.95; rgh = mix(0.1, 0.28, g);`,
  // Slabs and tables: the same idea, for flat stone. Every square is cut from another part of the block (its own offset).
  slabw: `vec3 p = vObj * 0.62; float id = h31(vec3(floor(vObj.x + 4.0), floor(vObj.z + 4.0), 3.0)); p += id * 37.0; if (id > 0.5) p.xz = p.zx; float v = vein(p, 0.13), v2 = vein(p * 2.6 + 5.0, 0.07), cl = fbm(p * 2.4);
    col = mix(vec3(0.60, 0.585, 0.56), vec3(0.42, 0.41, 0.395), cl * 0.9); col = mix(col, vec3(0.15, 0.145, 0.145), v * 0.8); col = mix(col, vec3(0.30, 0.25, 0.19), v2 * 0.45); rgh = 0.11 + 0.06 * cl;`,
  slabb: `vec3 p = vObj * 0.7; float id = h31(vec3(floor(vObj.x + 4.0), floor(vObj.z + 4.0), 5.0)); p += id * 29.0; float far = fine(fwidth(vObj.x) * 26.0), v = vein(p, 0.05) * far, v2 = vein(p * 2.4 + 4.0, 0.035) * far, cl = fbm(p * 2.2);
    col = mix(vec3(0.005), vec3(0.021, 0.0205, 0.022), cl); col = mix(col, vec3(0.46, 0.43, 0.39), v * 0.75 + v2 * 0.35); rgh = 0.09 + 0.05 * cl;`,
  honedblack: `vec3 p = vObj; float n = fbm(p * 1.3), k = fine(fwidth(p.x * 60.0)), s = mix(0.5, vn(p * 60.0), k); col = vec3(0.0085, 0.009, 0.0105) * (0.7 + 0.8 * n) * (0.8 + 0.4 * s); rgh = 0.36 + 0.16 * n + 0.08 * s; hgt = (s * 0.5 + fbm(p * 12.0)) * 0.0022;`,
  honedpale: `vec3 p = vObj; float n = fbm(p * 1.8 + 4.0), k = fine(fwidth(p.x * 55.0)), s = mix(0.5, vn(p * 55.0), k); col = mix(vec3(0.27, 0.285, 0.29), vec3(0.40, 0.415, 0.415), n) * (0.9 + 0.2 * s); rgh = 0.36 + 0.14 * n; hgt = s * 0.0011;`,
  maple: `vec3 p = vObj; float w = fbm(p * vec3(1.3, 0.3, 1.3)); float r = length(p.xz * vec2(1.0, 0.8) + vec2(1.2, 0.3)) + 0.2 * w; float ring = pow(0.5 + 0.5 * sin(r * 46.0 + 3.0 * w), 3.0); float k = fine(fwidth(p.x * 50.0)), fib = mix(0.5, vn(p * vec3(50.0, 2.6, 50.0)), k), curl = fbm(vec3(p.x * 3.0, p.y * 11.0, p.z * 3.0));
    col = mix(vec3(0.68, 0.47, 0.25), vec3(0.55, 0.345, 0.155), ring * 0.45 + 0.35 * w) * (0.9 + 0.2 * fib) * (0.88 + 0.24 * curl); rgh = 0.3 + 0.12 * fib; hgt = fib * 0.0007;`,
  rosewood: `vec3 p = vObj; float w = fbm(p * vec3(1.8, 0.45, 1.8)); float r = length(p.xz * vec2(1.0, 0.75) + vec2(0.7, 0.5)) + 0.3 * w; float band = 0.5 + 0.5 * sin(r * 78.0 + 5.0 * w), k = fine(fwidth(p.x * 60.0)), fib = mix(0.5, vn(p * vec3(60.0, 2.2, 60.0)), k), pore = smoothstep(0.78, 0.92, vn(p * vec3(64.0, 6.0, 64.0))) * k;
    col = mix(vec3(0.135, 0.043, 0.0205), vec3(0.046, 0.0165, 0.0105), smoothstep(0.3, 0.95, band) * 0.85) * (0.75 + 0.5 * fib); col *= 1.0 - 0.5 * pore; rgh = 0.3 + 0.14 * fib; hgt = (fib * 0.5 - pore) * 0.0011;`,
  bone: `vec3 p = vObj; float k = fine(fwidth(p.x * 48.0)), fl = smoothstep(0.76, 0.94, vn(p * vec3(48.0, 4.0, 48.0))) * k, cl = fbm(p * vec3(2.4, 1.2, 2.4)), age = fbm(p * 5.0 + 3.0);
    col = mix(vec3(0.62, 0.50, 0.31), vec3(0.47, 0.335, 0.165), cl * 0.9); col = mix(col, vec3(0.40, 0.27, 0.13), fl * 0.5); col *= 0.88 + 0.22 * age; rgh = 0.3 + 0.1 * cl; hgt = -fl * 0.0012;`,
  redbone: `vec3 p = vObj; float k = fine(fwidth(p.x * 48.0)), fl = smoothstep(0.76, 0.94, vn(p * vec3(48.0, 4.0, 48.0))) * k, cl = fbm(p * vec3(2.4, 1.2, 2.4)), age = smoothstep(0.52, 0.8, fbm(p * 4.0 + 5.0));
    col = mix(vec3(0.185, 0.0125, 0.0085), vec3(0.075, 0.0045, 0.0045), cl); col = mix(col, vec3(0.29, 0.06, 0.028), age * 0.5); col = mix(col, vec3(0.05, 0.003, 0.003), fl * 0.7); rgh = 0.28 + 0.12 * cl; hgt = -fl * 0.0012;`,
  jade: `vec3 p = vObj * 1.5 + 2.0; float a = fbm(p * 1.1 + 0.8 * fbm(p * 2.0)), b = fbm(p * 3.4 + 4.0), v = vein(p * 0.8, 0.12), sp = smoothstep(0.7, 0.86, vn(p * 9.0));
    col = mix(vec3(0.007, 0.034, 0.021), vec3(0.036, 0.115, 0.066), smoothstep(0.25, 0.75, a)); col = mix(col, vec3(0.13, 0.24, 0.155), v * 0.4); col *= 0.75 + 0.5 * b; col = mix(col, vec3(0.006, 0.03, 0.018), sp * 0.4); rgh = 0.17 + 0.08 * b;`,
  alabaster: `vec3 p = vObj; float w = fbm(p * 1.6), band = 0.5 + 0.5 * sin(p.y * 13.0 + p.x * 3.0 + 7.0 * w), v = vein(p * 1.2 + 3.0, 0.1), cl = fbm(p * 3.0 + 6.0);
    col = mix(vec3(0.68, 0.54, 0.36), vec3(0.50, 0.30, 0.135), smoothstep(0.3, 0.95, band) * 0.75); col = mix(col, vec3(0.74, 0.65, 0.50), cl * 0.5); col = mix(col, vec3(0.30, 0.15, 0.06), v * 0.5); rgh = 0.2 + 0.07 * cl;`,
  brass: `vec3 p = vObj; float a = atan(p.z, p.x), k = fine(fwidth(p.y * 120.0)), b = mix(0.5, vn(vec3(a * 1.4, p.y * 120.0, 3.0)), k), big = fbm(p * 2.6), pat = smoothstep(0.5, 0.78, fbm(p * 5.5 + 2.0)) * 0.55;
    col = mix(vec3(0.83, 0.58, 0.23), vec3(0.60, 0.37, 0.115), big) * (0.9 + 0.16 * b); col = mix(col, vec3(0.20, 0.115, 0.045), pat); met = 1.0; rgh = 0.2 + 0.09 * b + 0.26 * pat + 0.05 * big; hgt = b * 0.0011;`,
  bronze: `vec3 p = vObj; float big = fbm(p * 2.4), pat = smoothstep(0.52, 0.78, fbm(p * 5.0 + 7.0)), s = vn(p * 30.0) * fine(fwidth(p.x * 30.0));
    col = mix(vec3(0.115, 0.062, 0.036), vec3(0.042, 0.027, 0.02), big); col = mix(col, vec3(0.23, 0.115, 0.058), pat * 0.5); met = 0.92; rgh = 0.3 + 0.14 * big + 0.08 * s; hgt = s * 0.0008;`,
  slabcream: `vec3 p = vObj * 0.62; float id = h31(vec3(floor(vObj.x + 4.0), floor(vObj.z + 4.0), 7.0)); p += id * 31.0; if (id > 0.5) p.xz = p.zx; float v = vein(p, 0.09), v2 = vein(p * 2.4 + 5.0, 0.05), cl = fbm(p * 2.2);
    col = mix(vec3(0.66, 0.575, 0.44), vec3(0.52, 0.42, 0.285), cl * 0.9); col = mix(col, vec3(0.32, 0.20, 0.10), v * 0.6); col = mix(col, vec3(0.74, 0.69, 0.60), v2 * 0.6); rgh = 0.12 + 0.06 * cl;`,
  slabgreen: `vec3 p = vObj * 0.75; float id = h31(vec3(floor(vObj.x + 4.0), floor(vObj.z + 4.0), 9.0)); p += id * 23.0; float far = fine(fwidth(vObj.x) * 24.0), v = vein(p, 0.075) * far, v2 = vein(p * 2.6 + 4.0, 0.05) * far, cl = fbm(p * 2.6);
    col = mix(vec3(0.007, 0.028, 0.018), vec3(0.028, 0.082, 0.052), cl); col = mix(col, vec3(0.30, 0.40, 0.32), v * 0.6 + v2 * 0.35); rgh = 0.1 + 0.05 * cl;`,
  cafemarble: `vec3 p = vObj * 0.34 + 2.0; float v = vein(p, 0.1), v2 = vein(p * 2.3 + 5.0, 0.06), cl = fbm(p * 2.0); col = mix(vec3(0.50, 0.49, 0.475), vec3(0.36, 0.355, 0.35), cl); col = mix(col, vec3(0.13, 0.13, 0.135), v * 0.7 + v2 * 0.3); rgh = 0.2 + 0.08 * cl;`,
  slate: `vec3 p = vObj; float n = fbm(p * 0.9), r = fbm(p * vec3(3.2, 3.2, 5.0)), k = fine(fwidth(p.x * 40.0)), s = mix(0.5, vn(p * 40.0), k); col = vec3(0.017, 0.0175, 0.021) * (0.55 + 0.9 * n) * (0.8 + 0.4 * s); rgh = 0.34 + 0.3 * r; hgt = (r * 1.6 + s * 0.16) * 0.028;`,
  oldstone: `vec3 p = vObj; float n = fbm(p * 1.1), r = fbm(p * 5.0 + 2.0), k = fine(fwidth(p.x * 34.0)), s = mix(0.5, vn(p * 34.0), k), pit = smoothstep(0.62, 0.8, vn(p * 9.0)) * 0.6; col = mix(vec3(0.07, 0.056, 0.042), vec3(0.19, 0.155, 0.115), n * 0.6 + r * 0.5) * (0.72 + 0.4 * s) * (1.0 - 0.35 * pit); rgh = 0.78 + 0.16 * r; hgt = (r * 1.3 + s * 0.28 - pit * 0.7) * 0.03;`,
};
// Planar reflection of the pieces in a polished board: filled by the board view before each picture (see Mirror below).
export const mirrorU = { mTex: { value: null }, mMat: { value: new THREE.Matrix4() }, mOn: { value: 0 } };
function hook(mat, recipe, oct, mir) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vObj;\nvarying vec4 vMir; uniform mat4 mMat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;').replace('#include <project_vertex>', '#include <project_vertex>\nvMir = mMat * modelMatrix * vec4(transformed, 1.0);');
    s.uniforms.mMat = mirrorU.mMat;
    let f = s.fragmentShader;
    if (recipe) {
      f = f.replace('#include <color_fragment>', `#include <color_fragment>\nvec3 col = diffuseColor.rgb; float rgh = roughness, met = metalness, hgt = 0.0;\n{ ${RECIPES[recipe]} }\ndiffuseColor.rgb = col * diffuse;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rgh;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = met;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpN(normal, -vViewPosition, hgt);');
      f = NOISE(oct) + f;
    }
    if (mir) {
      Object.assign(s.uniforms, { mTex: mirrorU.mTex, mOn: mirrorU.mOn, mK: { value: mir.k }, mLod: { value: mir.lod } });
      f = 'varying vec4 vMir; uniform sampler2D mTex; uniform float mOn, mK, mLod;\n' + f.replace('#include <opaque_fragment>', `
        if (mOn > 0.5 && inverseTransformDirection(nonPerturbedNormal, viewMatrix).y > 0.7) { vec2 mu = vMir.xy / vMir.w + (normal.xy - nonPerturbedNormal.xy) * 0.05; vec4 mc = textureLod(mTex, mu, mLod); float nv = saturate(dot(normal, normalize(vViewPosition)));
          float fr = (0.045 + 0.955 * pow(1.0 - nv, 5.0)) * mK; vec3 was = reflectedLight.indirectSpecular;
          #ifdef USE_CLEARCOAT
          was += clearcoatSpecularIndirect * material.clearcoat;
          #endif
          outgoingLight = max(vec3(0.0), outgoingLight - was * mc.a * 0.9) + mc.rgb * fr; }
        #include <opaque_fragment>`);
    }
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `photo${recipe || ''}${oct}${mir ? 'm' : ''}`;
  return mat;
}

const V2 = (x) => new THREE.Vector2(x, x);
export function pieceMats(id, tier, nmap) {
  const oct = tier === 'low' ? 2 : 4, P = (o, r) => hook(new THREE.MeshPhysicalMaterial(o), r, oct), n = nmap ? { normalMap: nmap, normalScale: V2(0.18) } : {};
  if (id === 'boxwood') return { w: P({ clearcoat: 0.32, clearcoatRoughness: 0.24, ...n }, 'boxwood'), b: P({ clearcoat: 0.55, clearcoatRoughness: 0.2, ...n }, 'ebony'), wfx: '#ffe0b0', bfx: '#ffb070' };
  if (id === 'steel') return { w: P({ metalness: 1, envMapIntensity: 1.25 }, 'steel'), b: P({ metalness: 0.75, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 1.3 }, 'blacksteel'), wfx: '#eef4ff', bfx: '#ffcf9a' };
  if (id === 'marblegold') return { w: P({ clearcoat: 0.7, clearcoatRoughness: 0.06, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#fff0dc') }, 'marblew'), b: P({ clearcoat: 0.8, clearcoatRoughness: 0.05 }, 'marbleb'), gold: new THREE.MeshPhysicalMaterial({ color: '#efbb62', metalness: 1, roughness: 0.26, envMapIntensity: 1.9 }), wfx: '#ffe9c4', bfx: '#ffc56a' };
  // light goes a little way into bone, jade and alabaster and comes back out: a soft glow of the stone's own colour (sheen), never see-through
  const soft = (c, k, o = {}) => ({ clearcoat: 0.5, clearcoatRoughness: 0.14, sheen: k, sheenRoughness: 0.55, sheenColor: new THREE.Color(c), ...o });
  if (id === 'rosewood') return { w: P({ clearcoat: 0.4, clearcoatRoughness: 0.2 }, 'maple'), b: P({ clearcoat: 0.6, clearcoatRoughness: 0.16 }, 'rosewood'), wfx: '#ffe3b8', bfx: '#ff9a68' };
  if (id === 'redbone') return { w: P(soft('#ffe2b4', 0.15), 'bone'), b: P(soft('#ff6a4c', 0.08), 'redbone'), wfx: '#fff0d2', bfx: '#ff7a5e' };
  if (id === 'jade') return { w: P(soft('#ffd9a4', 0.3, { clearcoat: 0.7, clearcoatRoughness: 0.08 }), 'alabaster'), b: P(soft('#6fd39c', 0.16, { clearcoat: 0.8, clearcoatRoughness: 0.07 }), 'jade'), wfx: '#fff1d8', bfx: '#8dffc0' };
  if (id === 'brass') return { w: P({ metalness: 1, envMapIntensity: 1.25 }, 'brass'), b: P({ metalness: 0.9, clearcoat: 0.3, clearcoatRoughness: 0.28, envMapIntensity: 1.35 }, 'bronze'), wfx: '#ffdf9a', bfx: '#ffb27a' };
  return { w: crystal(), b: edge(new THREE.MeshPhysicalMaterial({ color: '#050308', roughness: 0.06, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7 }), new THREE.Color('#8f4dff'), 2.3, 0.8), wfx: '#efe6ff', bfx: '#b266ff' };
}
// Clear cut crystal, worked out for a turned piece: the ray bends on the way in, crosses the body, and at the far wall either
// leaves (bent again, a little different for red, green and blue) or bounces back inside. What it meets then is the room.
export const crystalU = { cL1: { value: new THREE.Vector3(0, 1, 0) }, cL2: { value: new THREE.Vector3(0, 1, 0) }, cC1: { value: new THREE.Color('#fff') }, cC2: { value: new THREE.Color('#fff') } };
function crystal() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.03, metalness: 0, ior: 1.6, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.2 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, crystalU);
    s.vertexShader = 'varying vec3 vRad;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvRad = mat3(modelMatrix) * transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRad; uniform vec3 cL1, cL2, cC1, cC2;`).replace('void main() {', `
      vec3 roomLight(vec3 d){ vec3 c = vec3(0.0); float down = smoothstep(0.02, -0.06, d.y); d.y = abs(d.y);   // looking down, the polished board shows the same lamps again

        #ifdef ENVMAP_TYPE_CUBE_UV
        c = textureCubeUV(envMap, d, 0.02).rgb * envMapIntensity;
        #endif
        c *= 1.5; float az = atan(d.z, d.x), up = smoothstep(-0.12, 0.05, d.y) * smoothstep(0.98, 0.8, d.y);   // tall soft lamps around the table: long bright streaks in the glass
        float w = smoothstep(0.17, 0.12, abs(az + 0.55)) + smoothstep(0.1, 0.06, abs(az + 1.75)) + smoothstep(0.2, 0.14, abs(az - 0.7)) * 0.8 + smoothstep(0.12, 0.07, abs(az - 1.75)) * 0.9, vi = smoothstep(0.2, 0.12, abs(az - 2.6)) + smoothstep(0.16, 0.1, abs(az + 2.55));
        c += (vec3(0.95, 0.97, 1.0) * w * 1.15 + vec3(0.42, 0.16, 1.0) * vi * 0.9) * up; c += vec3(0.75, 0.78, 0.85) * smoothstep(0.86, 0.97, d.y) * 0.8;
        c = mix(c, c * 0.62 + vec3(0.035, 0.031, 0.048), down);
        return c + cC1 * pow(max(dot(d, cL1), 0.0), 160.0) * 5.0 + cC1 * pow(max(dot(d, cL1), 0.0), 14.0) * 0.16 + cC2 * pow(max(dot(d, cL2), 0.0), 90.0) * 5.0 + cC2 * pow(max(dot(d, cL2), 0.0), 9.0) * 0.22; }
      vec3 through(vec3 v, vec3 n, float eta){ vec3 d = refract(v, n, 1.0 / eta); float R = length(vRad.xz) + 0.012, b = dot(vRad.xz, d.xz), a = max(dot(d.xz, d.xz), 1e-3), t = (-b + sqrt(max(0.0, b * b + a * (R * R - dot(vRad.xz, vRad.xz) + 0.004)))) / a; t = min(t, 0.9);
        vec3 e = vRad + d * t, m = normalize(vec3(e.x, 0.22 * sin(e.y * 21.0), e.z)); vec3 o = refract(d, -m, eta); float loss = exp(-t * 0.35); if (dot(o, o) > 0.01) return roomLight(normalize(o)) * loss; vec3 k = reflect(d, -m); vec3 m2 = normalize(vec3(-m.x, 0.3, -m.z)); vec3 o2 = refract(k, -m2, eta); return roomLight(normalize(dot(o2, o2) > 0.01 ? o2 : reflect(k, m2))) * loss * 0.85; }
      void main() {`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 wn = inverseTransformDirection(normalize(normal), viewMatrix), wv = inverseTransformDirection(-normalize(vViewPosition), viewMatrix); float nv = saturate(-dot(wn, wv)), fr = 0.055 + 0.945 * pow(1.0 - nv, 5.0);
        vec3 c = vec3(through(wv, wn, 1.50).r, through(wv, wn, 1.525).g, through(wv, wn, 1.55).b); float lm = dot(c, vec3(0.33)); c = mix(c, vec3(0.34, 0.33, 0.4), smoothstep(0.35, 1.3, fwidth(lm)) * 0.75); float body = smoothstep(0.16, 0.34, length(vRad.xz)) * 0.06 + 0.3;   // milky inside: about a third of what you would see through it is scattered in the crystal instead (Remy: a little less glassy)
        vec3 lit = vec3(0.21, 0.19, 0.275) * (0.42 + 0.58 * saturate(wn.y * 0.5 + 0.5)) + cC1 * (0.10 + 0.30 * pow(saturate(dot(wn, cL1) * 0.6 + 0.4), 1.5)) + cC2 * (0.06 + 0.22 * pow(saturate(dot(wn, cL2) * 0.6 + 0.4), 1.5));
        c = min(c, vec3(1.6)); totalEmissiveRadiance += mix(c * 0.95 + vec3(0.02, 0.018, 0.026), lit, body) * (1.0 - fr) + vec3(0.62, 0.56, 0.8) * 0.14 * pow(1.0 - nv, 3.0); }`); };
  m.customProgramCacheKey = () => 'crystalroom3'; return m;
}
function edge(m, c, pow, k) {   // light caught in the edges of cut glass
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { eC: { value: c }, eK: { value: k } }); s.fragmentShader = 'uniform vec3 eC; uniform float eK;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += eC * eK * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), ${pow.toFixed(1)});`); };
  m.customProgramCacheKey = () => 'edge' + pow; return m;
}
// The widest point of a turned piece at a height, from its own shape: used to lay gold rings around it.
function radiusAt(geo, y) { const p = geo.attributes.position; let r = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.022) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); return r; }
const RING_Y = { p: [0.135], r: [0.135], n: [0.135], b: [0.135, 0.52], q: [0.135, 0.72], k: [0.135, 0.8] };   // parts of the piece's height for the second one
const rings = new WeakMap();
function goldRings(st, t) {
  const geo = st.parts.w[t][0].geo; if (rings.has(geo)) return rings.get(geo);
  const g = mergeGeometries(RING_Y[t].map((v, i) => { const y = i ? v * st.height[t] : v; return new THREE.TorusGeometry(radiusAt(geo, y) + 0.001, 0.019, 10, 72).rotateX(Math.PI / 2).translate(0, y, 0); })); rings.set(geo, g); return g;
}
export function dressStyle(base, id, tier) {
  const nm = base.parts.w.p[0] && base.parts.w.p[0].mat.normalMap, m = pieceMats(id, tier, nm), st = { ...base, parts: { w: {}, b: {} } };
  for (const c of ['w', 'b']) for (const t in base.parts[c]) { st.parts[c][t] = base.parts[c][t].map((p) => ({ geo: p.geo, mat: p.alt ? m[c === 'w' ? 'b' : 'w'] : m[c], alt: p.alt })); if (m.gold) st.parts[c][t].push({ geo: goldRings(base, t), mat: m.gold }); }
  st.turn = id !== 'crystalnight';   // round pieces are each turned a little, so no two show the same grain
  return { st, m: { own: true, wfx: new THREE.Color(m.wfx), bfx: new THREE.Color(m.bfx), list: [m.w, m.b, m.gold].filter(Boolean) } };
}

// ---------- boards ----------
const tl = new THREE.TextureLoader(), texs = {};
function tex(name, srgb = true) { return (texs[name] = texs[name] || tl.loadAsync(ROOT + name + '.webp').then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })); }
let sd = 1; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
function tiles(light, gap, scale, inlay) {
  const parts = []; sd = light ? 71 : 29;
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    if (((f + r) % 2 === 1) !== light) continue; const g = new RoundedBoxGeometry(1 - gap, 0.16, 1 - gap, 2, 0.007), uv = g.attributes.uv, ou = rnd(), ov = rnd(), sw = inlay && rnd() > 0.5;
    for (let i = 0; i < uv.count; i++) { const x = uv.getX(i) * scale, y = uv.getY(i) * scale; uv.setXY(i, (sw ? 1 - x : x) + ou, (sw ? 1 - y : y) + ov); } g.translate(f - 3.5, -0.08, 3.5 - r); parts.push(g);
  }
  return mergeGeometries(parts);
}
function frameGeo(inner, outer, h, scale) {   // four boards joined at 45 degrees, grain along each one
  const s = new THREE.Shape(), b = 0.05; s.moveTo(-inner, inner); s.lineTo(inner, inner); s.lineTo(outer - b, outer - b); s.lineTo(-outer + b, outer - b); s.closePath();
  const one = new THREE.ExtrudeGeometry(s, { depth: h - b * 2, bevelThickness: b, bevelSize: b, bevelOffset: -0.001, bevelSegments: 4 }), uv = one.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
  one.rotateX(Math.PI / 2).translate(0, -b, 0); return mergeGeometries([0, 1, 2, 3].map((k) => { const g = one.clone(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) + k * 0.37, u.getY(i) + k * 0.23); return g.rotateY(k * Math.PI / 2); }));
}
export async function photoBoard(id, tier) {
  const grp = new THREE.Group(), oct = tier === 'low' ? 2 : 4, M = (o, r, mir) => hook(new THREE.MeshPhysicalMaterial(o), r, oct, mir), add = (geo, mat, cast) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = !!cast; grp.add(m); return m; };
  let half = 4.78, H = 0.42, labelCol = 'rgba(240,224,196,0.34)';
  if (id === 'walnutmaple') {
    const [ma, man, wa, wan] = await Promise.all([tex('maple'), tex('maple_n', false), tex('walnut'), tex('walnut_n', false)]);
    const W = (map, nm, color, k) => M({ map, normalMap: nm, normalScale: V2(0.55), color, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.22 }, null, { k, lod: 3.1 });
    add(tiles(true, 0.004, 0.34, true), W(ma, man, '#dcae6a', 0.85)); add(tiles(false, 0.004, 0.34, true), W(wa, wan, '#8a6b49', 0.85)); add(frameGeo(4.0, half, H, 0.16), W(wa, wan, '#77583a', 0.7), true);
    add(new THREE.BoxGeometry(8.02, 0.1, 8.02).translate(0, -0.1, 0), new THREE.MeshStandardMaterial({ color: '#1a0e07', roughness: 0.8 }));
  } else if (id === 'blackstone') {
    const steel = M({ color: '#c9cbcd', metalness: 1, roughness: 0.3 }, null, { k: 0.5, lod: 3 });
    add(tiles(true, 0.022, 1), M({}, 'honedpale', { k: 0.8, lod: 3.4 })); add(tiles(false, 0.022, 1), M({}, 'honedblack', { k: 0.95, lod: 3 })); add(new THREE.BoxGeometry(8.04, 0.1, 8.04).translate(0, -0.054, 0), steel);
    add(frameGeo(4.02, half - 0.07, H - 0.02, 1), M({}, 'honedblack', { k: 0.9, lod: 3 }), true); add(frameGeo(half - 0.07, half, H, 1), steel, true); labelCol = 'rgba(200,206,212,0.34)';
  } else if (id === 'marblegold') {
    const gold = M({ color: '#f0be68', metalness: 1, roughness: 0.4, envMapIntensity: 2.4, emissive: '#3a2408', emissiveIntensity: 1 }, null, { k: 0.6, lod: 2 }), S = (r) => M({ clearcoat: 0.6, clearcoatRoughness: 0.05 }, r, { k: 1.25, lod: 1.1 });
    add(tiles(true, 0.018, 0.5), S('slabw')); add(tiles(false, 0.018, 0.5), S('slabb')); add(new THREE.BoxGeometry(8.04, 0.1, 8.04).translate(0, -0.053, 0), gold);
    add(frameGeo(4.02, 4.1, H - 0.03, 1), S('slabb'), true); add(frameGeo(4.1, 4.125, H - 0.028, 1), gold); add(frameGeo(4.125, half + 0.05, H, 0.22), S('slabb'), true); half += 0.05; labelCol = 'rgba(244,206,132,0.92)';
  } else if (id === 'rosewoodash' || id === 'mahogany' || id === 'oakbrass') {
    const N = { rosewoodash: ['ash', 'rosewood', '#e0c396', '#a08070', '#6a5548', 0.36, 0.3], mahogany: ['maple', 'mahogany', '#d6ab70', '#5a3a20', '#472c17', 0.34, 0.3], oakbrass: ['oak', 'oak', '#b79a72', '#3b3027', '#2b231d', 0.4, 0.36] }[id];
    const [la, lan, da, dan] = await Promise.all([tex(N[0]), tex(N[0] + '_n', false), tex(N[1]), tex(N[1] + '_n', false)]), W = (map, nm, color, k) => M({ map, normalMap: nm, normalScale: V2(0.5), color, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.18 }, null, { k, lod: 2.8 });
    const metal = id === 'oakbrass', gap = metal ? 0.02 : 0.004; add(tiles(true, gap, N[5], true), W(la, lan, N[2], 0.9)); add(tiles(false, gap, N[6], true), W(da, dan, N[3], 0.9));
    const line = metal ? M({ color: '#d9a550', metalness: 1, roughness: 0.32, envMapIntensity: 1.6 }, null, { k: 0.6, lod: 2 }) : W(la, lan, id === 'mahogany' ? '#e8c48c' : '#ecd7b0', 0.7);
    add(new THREE.BoxGeometry(8.03, 0.1, 8.03).translate(0, -0.054, 0), metal ? line : new THREE.MeshStandardMaterial({ color: '#160a05', roughness: 0.8 }));
    add(frameGeo(4.0, 4.09, H - 0.01, 0.16), W(da, dan, N[4], 0.8), true); add(frameGeo(4.09, 4.125, H - 0.008, 0.2), line); add(frameGeo(4.125, half + 0.04, H, 0.16), W(da, dan, N[4], 0.8), true); half += 0.04;   // a thin line of light wood or brass set into the frame
    if (metal) labelCol = 'rgba(226,178,96,0.8)';
  } else if (id === 'greenmarble') {
    const S = (r) => M({ clearcoat: 0.6, clearcoatRoughness: 0.05 }, r, { k: 1.15, lod: 1.2 }), brass = M({ color: '#d9a550', metalness: 1, roughness: 0.34, envMapIntensity: 1.7 }, null, { k: 0.6, lod: 2 });
    add(tiles(true, 0.012, 0.5), S('slabcream')); add(tiles(false, 0.012, 0.5), S('slabgreen')); add(new THREE.BoxGeometry(8.04, 0.1, 8.04).translate(0, -0.053, 0), brass);
    add(frameGeo(4.02, 4.1, H - 0.02, 0.3), S('slabcream'), true); add(frameGeo(4.1, half + 0.05, H, 0.22), S('slabgreen'), true); half += 0.05; labelCol = 'rgba(236,214,164,0.75)';
  } else {
    const G = (color, rough, k) => M({ color, roughness: rough, metalness: 0.1, clearcoat: rough > 0.2 ? 0.12 : 1, clearcoatRoughness: 0.03, envMapIntensity: 0.8 }, null, { k, lod: rough > 0.2 ? 2.6 : 0.6 });
    add(tiles(true, 0.02, 1), G('#4f4c60', 0.46, 0.8)); add(tiles(false, 0.02, 1), G('#050409', 0.06, 1.7)); add(new THREE.BoxGeometry(8.03, 0.1, 8.03).translate(0, -0.056, 0), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#8f3dff', emissiveIntensity: 2.3 }));
    add(frameGeo(4.015, half, H, 1), M({ color: '#0b0b0e', metalness: 0.7, roughness: 0.42 }, null, { k: 0.6, lod: 3 }), true); labelCol = 'rgba(190,150,255,0.5)';
  }
  return { grp, half, reflect: false, mirror: tier !== 'low', labelCol, labelY: 0.004, bottom: -H };
}
export async function photoTable(kind, y, tier) {
  const oct = tier === 'low' ? 2 : 4; let mat;
  if (kind === 'oak' || kind === 'mahogany') { const [d, n] = await Promise.all([tex(kind), tex(kind + '_n', false)]); const D = d.clone(), N = n.clone(); [D, N].forEach((t) => { t.repeat.set(3.4, 2.6); t.rotation = Math.PI / 2; t.needsUpdate = true; }); mat = hook(new THREE.MeshPhysicalMaterial({ map: D, normalMap: N, normalScale: V2(0.9), color: kind === 'mahogany' ? '#4a2f1b' : '#7f6e58', roughness: kind === 'mahogany' ? 0.4 : 0.55, clearcoat: 0.18, clearcoatRoughness: 0.35 }), null, oct); } else mat = hook(new THREE.MeshPhysicalMaterial({ clearcoat: kind === 'oldstone' ? 0 : 0.12, clearcoatRoughness: 0.4 }), { blackstone: 'honedblack' }[kind] || kind, oct);
  const t = new THREE.Mesh(new RoundedBoxGeometry(26, 0.7, 19, 4, 0.14), mat); t.position.set(0, y - 0.35, -1); t.receiveShadow = true;
  if (kind === 'oldstone') {   // the hall's table: carved vines, mirrored tile by tile so no seam shows
    const [d, n] = await Promise.all([tex('carved'), tex('carved_n', false)]), D = d.clone(), N = n.clone(); [D, N].forEach((x) => { x.wrapS = x.wrapT = THREE.MirroredRepeatWrapping; x.repeat.set(2.5, 3.2); x.offset.set(0.25, 0.4); x.needsUpdate = true; });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(25.7, 18.7), new THREE.MeshStandardMaterial({ map: D, normalMap: N, normalScale: V2(1.5), color: '#c9c8c6', roughness: 0.8 })); top.rotation.x = -Math.PI / 2; top.position.y = 0.352; top.receiveShadow = true; t.add(top);
  }
  return t;
}

// ---------- reflection of the pieces ----------
export class Mirror {
  constructor(size) { this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 4 }); this.cam = new THREE.PerspectiveCamera(); mirrorU.mTex.value = this.rt.texture; }
  render(R, scene, cam, hide) {
    const c = this.cam, v = hide.map((o) => o.visible), bg = scene.background, old = R.getRenderTarget(), auto = R.shadowMap.autoUpdate; cam.updateMatrixWorld();
    const pos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), look = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); if (pos.y < 0.05) return;
    pos.y *= -1; look.y *= -1; up.y *= -1; c.position.copy(pos); c.up.copy(up); c.lookAt(pos.clone().add(look)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    mirrorU.mMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    hide.forEach((o) => { o.visible = false; }); scene.background = null; mirrorU.mOn.value = 0; const cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(); R.setClearColor(0, 0); R.setRenderTarget(this.rt); R.clear(); R.render(scene, c); R.setRenderTarget(old); R.setClearColor(cc, ca);
    hide.forEach((o, i) => { o.visible = v[i]; }); scene.background = bg; mirrorU.mOn.value = 1; R.shadowMap.autoUpdate = auto;
  }
  dispose() { this.rt.dispose(); mirrorU.mTex.value = null; mirrorU.mOn.value = 0; }
}
