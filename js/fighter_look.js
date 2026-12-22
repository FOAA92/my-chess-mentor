// How a Champions fighter's surface reacts to light. The models ship with one painted picture each; here that picture is
// read once and sorted by colour into gold, plate, dark steel, bone, leather, cloth and glowing gems, which gives each
// spot its own metal and shine, fine relief from the paint, and light in the eyes. Nothing extra is downloaded.
// The same material also carries the fight effects: a flash along the edges when hit, and burning away at the end.
import * as THREE from 'three';

const store = new Map();   // picture -> ready canvases, so a second fight starts at once
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// army: 'w' (ivory, gold, violet) or 'b' (steel, bone, crimson); type: chess piece letter
function sortPaint(img, size, army, type, weapon) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, size, size);
  const im = x.getImageData(0, 0, size, size), d = im.data, n = size * size, lum = new Float32Array(n);
  const orm = new Uint8ClampedArray(n * 4), glow = new Uint8ClampedArray(n * 4); let anyGlow = false;
  const clothBody = army === 'w' && type === 'p' && !weapon;   // the scout wears quilted cloth, not plate
  for (let i = 0; i < n; i++) {
    const k = i * 4; let r = d[k] / 255, g = d[k + 1] / 255, b = d[k + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn, s = mx ? df / mx : 0;
    let h = df < 0.004 ? 0 : mx === r ? ((g - b) / df + 6) % 6 : mx === g ? (b - r) / df + 2 : (r - g) / df + 4; h *= 60;
    let metal = 0, rough = 0.6, gain = 1, gl = 0; lum[i] = r * 0.3 + g * 0.59 + b * 0.11;
    const warm = smooth(14, 26, h) * smooth(62, 50, h), gold = warm * smooth(0.4, 0.56, s) * smooth(0.3, 0.5, mx);
    if (army === 'w') {
      const violet = smooth(238, 256, h) * smooth(335, 316, h) * smooth(0.14, 0.28, s), leather = warm * smooth(0.3, 0.45, s) * smooth(0.5, 0.34, mx), plate = smooth(0.32, 0.16, s) * smooth(0.22, 0.42, mx);
      metal = clothBody ? 0 : 0.16 * plate; rough = clothBody ? 0.86 : 0.68 - 0.24 * plate; gain = 1;
      metal += (1 - metal) * gold * (clothBody ? 0.75 : 0.95); rough += (0.38 - rough) * gold; gain += gold * 0.25;
      metal *= 1 - Math.max(violet, leather); rough += (0.88 - rough) * violet; rough += (0.58 - rough) * leather * (1 - violet); gain += violet * 0.04;
      if (type === 'q' && !weapon) gl = violet * smooth(0.8, 0.94, mx) * smooth(0.42, 0.6, s);
    } else {
      const red = Math.max(smooth(18, 6, h), smooth(328, 344, h)) * smooth(0.3, 0.45, s) * smooth(0.08, 0.16, mx), steel = smooth(0.3, 0.14, s) * smooth(0.72, 0.5, mx), bone = smooth(12, 24, h) * smooth(70, 56, h) * smooth(0.1, 0.18, s) * smooth(0.34, 0.5, mx);
      const chalk = smooth(0.7, 0.86, mx) * smooth(0.15, 0.08, s) * (weapon ? 0 : 1);   // white specks where the paint missed the cloth edges
      if (chalk > 0) { r += (0.15 - r) * chalk; g += (0.075 - g) * chalk; b += (0.08 - b) * chalk; lum[i] = r * 0.3 + g * 0.59 + b * 0.11; }
      metal = 0.72 * steel * (1 - chalk); rough = 0.64 - 0.22 * steel; gain = 1 + 0.3 * steel; rough += (0.55 - rough) * bone; metal *= 1 - bone; rough += (0.9 - rough) * Math.max(red, chalk); metal *= 1 - red; gain += red * 0.06;
      gl = smooth(78, 95, h) * smooth(178, 160, h) * smooth(0.3, 0.5, s) * smooth(0.22, 0.45, mx);
    }
    rough += (0.5 - mx) * 0.12;   // dirt in the dark corners is duller
    d[k] = r * gain * 255; d[k + 1] = g * gain * 255; d[k + 2] = b * gain * 255;
    orm[k] = 255; orm[k + 1] = Math.max(0.16, Math.min(1, rough)) * 255; orm[k + 2] = Math.min(1, metal) * 255; orm[k + 3] = 255;
    if (gl > 0.02) { anyGlow = true; glow[k] = r * gl * 255; glow[k + 1] = g * gl * 255; glow[k + 2] = b * gl * 255; } glow[k + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const put = (data) => { const q = document.createElement('canvas'); q.width = q.height = size; const y = q.getContext('2d'), o = y.createImageData(size, size); o.data.set(data); y.putImageData(o, 0, 0); return q; };
  // calm the paint first (small blur, both ways), or every brush speck would become a bump
  for (let pass = 0; pass < 2; pass++) { for (let y = 0; y < size; y++) { let p = lum[y * size]; for (let u = 1; u < size - 1; u++) { const k = y * size + u, v = lum[k]; lum[k] = (p + 2 * v + lum[k + 1]) * 0.25; p = v; } }
    for (let u = 0; u < size; u++) { let p = lum[u]; for (let y = 1; y < size - 1; y++) { const k = y * size + u, v = lum[k]; lum[k] = (p + 2 * v + lum[k + size]) * 0.25; p = v; } } }
  // fine relief: brighter paint stands a little proud of darker paint; wide changes (light and shade) are ignored
  const nor = new Uint8ClampedArray(n * 4), at = (px, py) => lum[(py < 0 ? 0 : py >= size ? size - 1 : py) * size + (px < 0 ? 0 : px >= size ? size - 1 : px)], q = size / 512;
  for (let y = 0; y < size; y++) for (let u = 0; u < size; u++) {
    let gx = (at(u - 1, y) - at(u + 1, y)) * 1.5 + (at(u - 3, y) - at(u + 3, y)) * 0.5, gy = (at(u, y - 1) - at(u, y + 1)) * 1.5 + (at(u, y - 3) - at(u, y + 3)) * 0.5; const e = Math.hypot(gx, gy); if (e > 0.35) { gx *= 0.35 / e; gy *= 0.35 / e; }
    gx *= 1.1 * q; gy *= 1.1 * q; const m = 1 / Math.hypot(gx, gy, 1), k = (y * size + u) * 4; nor[k] = (gx * m * 0.5 + 0.5) * 255; nor[k + 1] = (-gy * m * 0.5 + 0.5) * 255; nor[k + 2] = (m * 0.5 + 0.5) * 255; nor[k + 3] = 255;
  }
  return { col: c, orm: put(orm), nor: put(nor), glow: anyGlow ? put(glow) : null };
}

// Gives every part of a fighter its new material. Returns { flash(v, color), burn(v, color), dispose() }.
export function dress(root, { army, type, full = true }) {
  const U = { fFlash: { value: 0 }, fFlashC: { value: new THREE.Color(1, 0.5, 0.25) }, fBurn: { value: 0 }, fBurnC: { value: new THREE.Color(army === 'w' ? 0xb46cff : 0x4dff7a) } }, made = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return; const src = o.material, weapon = !o.isSkinnedMesh; let mt;
    if (src.map && src.map.image) {
      const size = Math.min(src.map.image.width || 1024, full ? 1024 : 512), id = src.map.source.uuid + size; let P = store.get(id); if (!P) store.set(id, P = sortPaint(src.map.image, size, army, type, weapon));
      const tx = (cv, srgb) => { const t = src.map.clone(); t.source = new THREE.TextureSource(cv); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = full ? 8 : 2; t.needsUpdate = true; made.push(t); return t; };
      const orm = tx(P.orm, false);
      mt = new THREE.MeshStandardMaterial({ map: tx(P.col, true), roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, normalMap: tx(P.nor, false), normalScale: new THREE.Vector2(0.8, 0.8), side: src.side, envMapIntensity: 1.0 });
      if (P.glow) { mt.emissiveMap = tx(P.glow, true); mt.emissive = new THREE.Color(0xffffff); mt.emissiveIntensity = 3.2; }
    } else {   // the Undead knight's shield is plain metal built in code: old dark steel with rust instead of light grey
      mt = src.clone(); const rim = mt.color.r > 0.5; if (army === 'b') { mt.color.set(rim ? 0x6d655c : 0x34333a); mt.metalness = 0.85; mt.roughness = rim ? 0.42 : 0.55; mt.userData.rust = true; }
    }
    mt.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'varying vec3 fPos;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfPos = position;');
      s.fragmentShader = `uniform float fFlash, fBurn; uniform vec3 fFlashC, fBurnC; varying vec3 fPos;
        float fh(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float fn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y), mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }
        ` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { FRUST float fe = 1.0 - saturate(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += fFlashC * fFlash * fFlash * (0.05 + 1.1 * pow(clamp(fe, 0.0, 1.0), 2.4));
            if (fBurn > 0.0) { vec3 q = fPos / FSCALE; float bn = fn(q * 9.0) * 0.6 + fn(q * 23.0) * 0.4; float e = bn - fBurn * 1.12 + 0.06; if (e < 0.0) discard; totalEmissiveRadiance += fBurnC * smoothstep(0.1, 0.0, e) * 5.0; diffuseColor.rgb *= 0.35 + 0.65 * smoothstep(0.0, 0.25, e); } }`.replace('FSCALE', scaleOf(o)).replace('FRUST', mt.userData.rust ? 'float rs = fn(fPos / ' + scaleOf(o) + ' * 14.0) * 0.6 + fn(fPos / ' + scaleOf(o) + ' * 41.0) * 0.4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.055, 0.035), 0.8 * smoothstep(0.5, 0.8, rs)); diffuseColor.rgb *= 0.6 + 0.8 * rs;' : ''))
        // a triangle with no picture area gives an invalid normal, and one invalid pixel would spread through the glow pass
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (!(dot(normal, normal) > 0.5)) normal = nonPerturbedNormal;\nif (!(dot(normal, normal) > 0.5)) normal = vec3(0.0, 0.0, 1.0);')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (!(gl_FragColor.r + gl_FragColor.g + gl_FragColor.b < 400.0)) gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);');
    };
    mt.customProgramCacheKey = () => 'fighter' + scaleOf(o) + (mt.userData.rust ? 'r' : ''); o.material = mt; made.push(mt);
  });
  return {
    flash(v, color) { U.fFlash.value = v; if (color !== undefined) U.fFlashC.value.set(color); },
    burn(v, color) { U.fBurn.value = v; if (color !== undefined) U.fBurnC.value.set(color); },
    dispose() { made.forEach((m) => m.dispose()); },
  };
}
// Models are stored at different sizes (some 100 times larger inside): express positions in fighter heights.
function scaleOf(o) { const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; return Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, 1e-6).toExponential(4); }
