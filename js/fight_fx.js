// Fight effects: everything that answers a blow. Each layer tells the player one thing: the burst says it landed, the
// sparks say where and which way, the ring and the camera say how hard, dust ties it to the floor, and the weapon trail
// makes a fast swing readable. All parts come from fixed pools (nothing is created during a fight), so phones keep up.
import * as THREE from 'three';

function dotTex(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const burstTex = () => dotTex(256, (x, n) => {   // a star of uneven rays round a white core
  x.translate(n / 2, n / 2); let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + r() * 0.2, l = n * (0.2 + 0.29 * r() * (i % 3 ? 0.7 : 1)), w = 0.02 + r() * 0.05, g = x.createRadialGradient(0, 0, 0, 0, 0, l); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(Math.cos(a - w * 2) * 6, Math.sin(a - w * 2) * 6); x.lineTo(Math.cos(a) * l, Math.sin(a) * l); x.lineTo(Math.cos(a + w * 2) * 6, Math.sin(a + w * 2) * 6); x.fill(); }
  const g = x.createRadialGradient(0, 0, 0, 0, 0, n * 0.2); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-n / 2, -n / 2, n, n);
});
const softTex = () => dotTex(64, (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
const puffTex = () => dotTex(128, (x, n) => { let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = r() * n * 0.24, q = n * (0.1 + r() * 0.14), px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d, g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); } });

export function createFx(scene, { full = true, dust = 0x9a8878 } = {}) {
  const G = new THREE.Group(); scene.add(G);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false };
  const soft = softTex(), all = [soft];

  // ----- sparks: short streaks that point along their own path -----
  const N = full ? 170 : 80, sparkM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ ...add, map: soft }), N), sp = Array.from({ length: N }, () => ({ life: 0 })); let si = 0;
  sparkM.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); sparkM.frustumCulled = false; sparkM.renderOrder = 8; G.add(sparkM);
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  function sparks(x, y, z, dir, n, speed, color, spread = 1, grav = 11, size = 1) {
    for (let i = 0; i < n; i++) { const s = sp[si++ % N], a = (Math.random() - 0.5) * 2.4 * spread, v = speed * (0.35 + Math.random() * 0.85); s.x = x; s.y = y; s.z = z + (Math.random() - 0.5) * 0.2; s.vx = Math.cos(a) * v * (dir || (Math.random() < 0.5 ? -1 : 1)); s.vy = Math.sin(a) * v + 1.6; s.vz = (Math.random() - 0.3) * 1.6; s.max = s.life = 0.22 + Math.random() * 0.4; s.g = grav; s.c = color; s.w = (0.02 + Math.random() * 0.03) * size; }
  }

  // ----- burst, ring and flare -----
  const bTex = burstTex(), pTex = puffTex(); all.push(bTex, pTex);
  const pool = (n, make) => { const a = Array.from({ length: n }, () => { const o = make(); o.visible = false; G.add(o); return o; }); let i = 0; return { a, next: () => a[i++ % n] }; };
  const sprite = (map, o = {}) => () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ ...add, map, ...o })); s.renderOrder = 9; return s; };
  const bursts = pool(4, sprite(bTex)), flares = pool(5, sprite(soft)), live = [];
  const ringG = new THREE.PlaneGeometry(2, 2), rings = pool(4, () => { const m = new THREE.Mesh(ringG, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float k; uniform vec3 c; varying vec2 u; void main(){ float r = length(u), w = mix(0.3, 0.05, k); float a = smoothstep(w, 0.0, abs(r - (0.96 - w))) * (1.0 - k) * step(r, 1.0); gl_FragColor = vec4(c * a, a); }' })); m.renderOrder = 7; return m; });
  const dusts = pool(full ? 22 : 10, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pTex, color: dust, transparent: true, depthWrite: false, opacity: 0.4 })); s.renderOrder = 3; return s; });
  const go = (o, dur, f) => { o.visible = true; for (let i = live.length - 1; i >= 0; i--) if (live[i].o === o) live.splice(i, 1); live.push({ o, t: 0, dur, f }); f(o, 0); };
  function burst(x, y, z, size, color, dur = 0.16) { const b = bursts.next(); b.position.set(x, y, z); b.material.rotation = Math.random() * 6.283; b.material.color.set(color).multiplyScalar(1.7); go(b, dur, (o, k) => { const e = 1 - (1 - k) * (1 - k); o.scale.setScalar(size * (0.45 + 0.75 * e)); o.material.opacity = 1 - k * k; }); }
  function flare(x, y, z, size, color, dur = 0.24) { const b = flares.next(); b.position.set(x, y, z); b.material.color.set(color); go(b, dur, (o, k) => { o.scale.setScalar(size * (1 + k * 0.5)); o.material.opacity = 0.75 * (1 - k); }); }
  function ring(x, y, z, size, color, dur = 0.3, flat = false) { const r = rings.next(); r.position.set(x, y, z); r.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0); r.material.uniforms.c.value.set(color); go(r, dur, (o, k) => { const e = 1 - Math.pow(1 - k, 3); o.scale.setScalar(size * (0.15 + 0.85 * e)); o.material.uniforms.k.value = k; }); }
  function puff(x, z, vx, size = 0.8, op = 0.4) { const d = dusts.next(), v = { x: vx * (0.6 + Math.random() * 0.6), y: 0.25 + Math.random() * 0.4 }, x0 = x + (Math.random() - 0.5) * 0.3, dur = 0.55 + Math.random() * 0.35; d.position.set(x0, 0.12, z + (Math.random() - 0.3) * 0.5); d.material.rotation = Math.random() * 6.283; go(d, dur, (o, k) => { const e = 1 - (1 - k) * (1 - k); o.position.x = x0 + v.x * e * 0.7; o.position.y = 0.12 + v.y * e; o.scale.setScalar(size * (0.45 + 0.9 * e)); o.material.opacity = op * (1 - k); }); }

  // ----- weapon trails: a ribbon between the hand and the tip of the weapon, fading behind the swing -----
  const L = full ? 22 : 14, trails = [0, 1].map(() => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(L * 6), a = new Float32Array(L * 2), side = new Float32Array(L * 2), idx = []; for (let i = 0; i < L; i++) { side[i * 2 + 1] = 1; if (i < L - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(a, 1)); g.setAttribute('sd', new THREE.BufferAttribute(side, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'attribute float al, sd; varying float a, s; void main(){ a = al; s = sd; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; varying float a, s; void main(){ float k = a * pow(clamp(s, 0.0, 1.0), 2.2) * (0.9 + 1.6 * smoothstep(0.84, 1.0, s)); gl_FragColor = vec4(mix(c, vec3(1.0), 0.45 * s * a) * k, k); }' }));
    m.frustumCulled = false; m.renderOrder = 7; G.add(m); return { m, pts: [], on: 0 };
  });
  // Call every frame with the hand and tip in world space; on (0 to 1) is how strongly this moment of the swing shows.
  function trail(i, base, tip, on, color) {
    const T = trails[i]; if (color !== undefined) T.m.material.uniforms.c.value.set(color);
    const last = T.pts[0]; if (last && last.t.distanceToSquared(tip) > 4) T.pts.length = 0;   // a jump cut: start again
    if (last && on > 0.02 && last.t.distanceToSquared(tip) > 0.02 && T.pts.length) { const mid = { b: last.b.clone().lerp(base, 0.5), t: last.t.clone().lerp(tip, 0.5), a: (last.a + on) / 2 }; const c = mid.b.clone().lerp(mid.t, 0); mid.t.sub(c).setLength((last.t.distanceTo(last.b) + tip.distanceTo(base)) / 2).add(c); T.pts.unshift(mid); }   // round off fast arcs
    T.pts.unshift({ b: base.clone(), t: tip.clone(), a: on }); if (T.pts.length > L) T.pts.length = L;
  }
  function drawTrails(dt) {
    trails.forEach((T) => { const g = T.m.geometry, p = g.attributes.position.array, a = g.attributes.al.array, n = T.pts.length; let any = 0;
      T.pts.forEach((q) => { q.a *= Math.exp(-dt * 13); }); for (let i = 0; i < L; i++) { const q = T.pts[Math.min(i, n - 1)]; if (!q) { a[i * 2] = a[i * 2 + 1] = 0; continue; } q.b.toArray(p, i * 6); q.t.toArray(p, i * 6 + 3); const v = i < n - 1 ? q.a * (1 - i / L) : 0; a[i * 2] = a[i * 2 + 1] = v; any = Math.max(any, v); }
      T.m.visible = any > 0.01; if (T.m.visible) { g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true; } });
  }

  // ----- shots: a magic bolt or a thrown blade of light -----
  const bolts = [0, 1, 2].map(() => { const g = new THREE.Group(), core = new THREE.Sprite(new THREE.SpriteMaterial({ ...add, map: soft })), halo = new THREE.Sprite(new THREE.SpriteMaterial({ ...add, map: soft, opacity: 0.6 })), star = new THREE.Sprite(new THREE.SpriteMaterial({ ...add, map: bTex, opacity: 0.8 })); core.scale.setScalar(0.42); halo.scale.setScalar(1.5); star.scale.setScalar(0.9); [core, halo, star].forEach((s) => { s.renderOrder = 9; }); g.add(halo, star, core); g.visible = false; g.userData = { core, halo, star }; G.add(g); return g; });
  const boltL = full ? new THREE.PointLight(0xffffff, 0, 7, 2) : null; if (boltL) G.add(boltL);
  function shots(list, colorOf, t) {
    if (boltL) boltL.intensity = 0;
    bolts.forEach((b, i) => { const s = list[i]; b.visible = !!s; if (!s) return; const c = colorOf(s), u = b.userData, y = 1.28 + Math.sin(t * 9 + i) * 0.03; b.position.set(s.x, y, 0.1); const thin = s.kind === 'shot'; u.core.material.color.set(0xffffff); u.halo.material.color.set(c); u.star.material.color.set(c); u.star.material.rotation = t * 7 * s.dir; u.core.scale.set(thin ? 1.1 : 0.42, thin ? 0.12 : 0.42, 1); u.halo.scale.set(thin ? 2.2 : 1.5, thin ? 0.55 : 1.5, 1); u.star.visible = !thin;
      sparks(s.x - s.dir * 0.2, y, 0.05, -s.dir, full ? 3 : 1, thin ? 1.6 : 2.4, c, 0.8, 1.5, 1.4); if (boltL && i === 0) { boltL.color.set(c); boltL.intensity = 14; boltL.position.set(s.x, y, 0.8); } });
  }

  // ----- the answers to fight events -----
  const api = {
    // dir: the way the blow travels. Steel throws hot sparks; bones and plate throw the armour's own colour as chips.
    hit(x, y, dir, heavy, color = 0xffb060, chips = 0xfff0d8) {
      burst(x, y, 0.45, heavy ? 1.8 : 1.1, 0xfff2dc, heavy ? 0.2 : 0.14); flare(x, y, 0.4, heavy ? 2.3 : 1.4, color, heavy ? 0.3 : 0.2); if (heavy) ring(x, y, 0.42, 1.5, color, 0.32);
      sparks(x, y, 0.4, dir, heavy ? (full ? 34 : 18) : (full ? 16 : 9), heavy ? 9 : 6.2, color, 0.75); sparks(x, y, 0.4, dir, heavy ? 10 : 4, heavy ? 5 : 3.6, chips, 1.1, 14, 1.8);
      if (heavy) for (let i = 0; i < (full ? 5 : 3); i++) puff(x + dir * 0.3, 0.1, dir * 1.6, 1);
    },
    block(x, y, dir, color = 0xa9ccff) { flare(x, y, 0.45, 1.7, color, 0.18); ring(x, y, 0.45, 0.85, color, 0.24); sparks(x, y, 0.42, -dir, full ? 16 : 8, 6, 0xfff3cf, 0.95); },
    heal(x, color = 0x7dffb4) { ring(x, 0.05, 0, 1.5, color, 0.7, true); flare(x, 1.1, -0.7, 3.2, color, 0.6); for (let i = 0; i < (full ? 26 : 12); i++) sparks(x + (Math.random() - 0.5) * 1.1, 0.2 + Math.random() * 0.9, 0.2, 0, 1, 0.7, color, 1, -5, 1.5); },
    cast(x, y, color) { flare(x, y, 0.35, 1.7, color, 0.22); sparks(x, y, 0.3, 0, full ? 10 : 5, 3, color, 1.4, 2, 1.3); },
    slam(x, color = 0xffd9a8) { ring(x, 0.04, 0.1, 2.1, color, 0.42, true); for (let i = 0; i < (full ? 9 : 5); i++) puff(x, 0.2, (i % 2 ? 1 : -1) * (1 + Math.random() * 1.6), 1.25, 0.5); },
    burn(x, y, color) { sparks(x + (Math.random() - 0.5) * 0.7, y, 0.15, 0, full ? 3 : 1, 0.9, color, 1.3, -3.2, 1.5); },
    puff, trail, shots, sparks, flare,
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.t += dt; const k = e.t / e.dur; if (k >= 1) { e.o.visible = false; live.splice(i, 1); } else e.f(e.o, k); }
      for (let i = 0; i < N; i++) { const s = sp[i]; if (s.life <= 0) { m4.makeScale(0, 0, 0); sparkM.setMatrixAt(i, m4); continue; } s.life -= dt; s.vy -= s.g * dt; const dr = Math.exp(-dt * 1.6); s.vx *= dr; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < 0.03 && s.g > 0) { s.y = 0.03; s.vy *= -0.35; s.vx *= 0.6; }
        const k = Math.max(0, s.life / s.max), v = Math.hypot(s.vx, s.vy); Q.setFromAxisAngle(Z, Math.atan2(s.vy, s.vx)); m4.compose(P.set(s.x, s.y, s.z), Q, S3.set(Math.max(s.w * 2.4, Math.min(0.55, v * 0.045)) * (0.4 + 0.6 * k), s.w * 2.4 * (0.4 + 0.6 * k), 1)); sparkM.setMatrixAt(i, m4); sparkM.setColorAt(i, col.set(s.c).multiplyScalar(2.4 * Math.min(1, k * 1.8))); }
      sparkM.instanceMatrix.needsUpdate = true; sparkM.instanceColor.needsUpdate = true; drawTrails(dt);
    },
    dispose() { scene.remove(G); G.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) o.material.dispose(); }); all.forEach((t) => t.dispose()); },
  };
  return api;
}

// Where the tip of a fighter's weapon is, in the space of the hand bone that holds it. Works for a separate weapon and
// for one that is part of the body mesh (then: the farthest point that moves only with that hand).
export function weaponTip(root, side = 'Right') {
  let hand = null, skin = null; root.traverse((o) => { if (o.isBone && !hand && (o.name.endsWith(side + 'Hand') || o.name === (side === 'Right' ? 'handslotr' : 'handslotl'))) hand = o; if (o.isSkinnedMesh && !skin) skin = o; }); if (!hand) return null;
  root.updateMatrixWorld(true); const inv = hand.matrixWorld.clone().invert(), v = new THREE.Vector3(), best = new THREE.Vector3(); let far = 0; const pts = [];
  const scale = new THREE.Vector3().setFromMatrixScale(hand.matrixWorld).x; const test = () => { pts.push(v.clone()); const d = v.lengthSq(); if (d > far) { far = d; best.copy(v); } };
  hand.children.forEach((c) => c.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh) return; const p = o.geometry.attributes.position, m = inv.clone().multiply(o.matrixWorld); for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(m); test(); } }));
  if (!far && skin && hand.name.endsWith('Hand')) { const bi = skin.skeleton.bones.indexOf(hand), g = skin.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; for (let i = 0; i < p.count; i += 2) { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === bi) w += sw.getComponent(i, k); if (w < 0.98) continue; v.fromBufferAttribute(p, i); skin.applyBoneTransform(i, v); v.applyMatrix4(skin.matrixWorld).applyMatrix4(inv); test(); } }
  // held in the middle (spear, long hammer): the head is the end with more to it, not simply the longer end
  const ax = best.clone().normalize(); let back = 0; pts.forEach((p) => { back = Math.max(back, -p.dot(ax)); });
  if (back * back > far * 0.16) { const F = Math.sqrt(far), bulk = (sg, L) => { let n = 0; pts.forEach((p) => { const d = p.dot(ax) * sg; if (d > L * 0.72) n += p.clone().addScaledVector(ax, -p.dot(ax)).length(); }); return n; }; if (bulk(-1, back) > bulk(1, F) * 1.5) { best.copy(ax).multiplyScalar(-back); far = back * back; } }
  const len = Math.sqrt(far) * scale; if (len < 0.05) return null;
  return { hand, local: best, length: len };
}
