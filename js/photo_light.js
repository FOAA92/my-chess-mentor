// My Chess Mentor: photo quality while the board is still. A camera gathers light from wide lamps through a lens; a game draws
// one sharp picture. So as soon as nothing moves, the board draws the same picture many times, each time with the lamps and the
// lens a hair to the side, and shows the average: soft shadows, smooth edges, a little lens blur. Any movement stops it at once.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export class StillPhoto {
  constructor(renderer, max) {
    this.R = renderer; this.max = max; this.n = 0; const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(4, 4, { ...o, type: THREE.FloatType }); this.b = this.a.clone();
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, o: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t, o; uniform float k; varying vec2 u; void main(){ gl_FragColor = mix(texture2D(o, u), texture2D(t, u), k); }', depthTest: false, depthWrite: false }));
    this.show = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb, 1.0); }', depthTest: false, depthWrite: false }));
  }
  reset() { this.n = 0; }
  get done() { return this.n >= this.max; }
  // draw() makes one picture into the composer and returns its texture. lights: [{ light, at, size }]. lens: size of the lens opening.
  step(draw, cam, target, lights, lens, view) {
    const R = this.R, s = R.getDrawingBufferSize(new THREE.Vector2()), i = this.n + 1; if (this.a.width !== s.x || this.a.height !== s.y) { this.a.setSize(s.x, s.y); this.b.setSize(s.x, s.y); this.n = 0; }
    const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), first = this.n === 0, h = (b) => (first ? 0.5 : halton(i, b));
    const u = new THREE.Vector3(1, 0, 0).applyQuaternion(q0), v = new THREE.Vector3(0, 1, 0).applyQuaternion(q0), an = h(2) * Math.PI * 2, ra = first ? 0 : Math.sqrt(h(3)) * lens;
    cam.position.addScaledVector(u, Math.cos(an) * ra).addScaledVector(v, Math.sin(an) * ra);
    if (ra) cam.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(target.clone().sub(p0).normalize(), target.clone().sub(cam.position).normalize()));   // turn just enough to keep the focus point still: no roll, also from straight above
    view((h(5) - 0.5) / s.x, (h(7) - 0.5) / s.y);
    lights.forEach((l, k) => { const a = first ? 0 : ((h(3) + k * 0.31) % 1) * Math.PI * 2, r = first ? 0 : Math.sqrt((h(2) + k * 0.57) % 1) * l.size, side = new THREE.Vector3(0, 1, 0).cross(l.at).normalize(), top = l.at.clone().cross(side).normalize(); l.light.position.copy(l.at).addScaledVector(side, Math.cos(a) * r).addScaledVector(top, Math.sin(a) * r); });
    const t = draw(); cam.position.copy(p0); cam.quaternion.copy(q0); view(0, 0); lights.forEach((l) => l.light.position.copy(l.at));
    const old = R.getRenderTarget(); this.mix.material.uniforms.t.value = t; this.mix.material.uniforms.o.value = this.a.texture; this.mix.material.uniforms.k.value = 1 / (this.n + 1); R.setRenderTarget(this.b); this.mix.render(R); [this.a, this.b] = [this.b, this.a]; this.n++;
    this.show.material.uniforms.t.value = this.a.texture; R.setRenderTarget(null); this.show.render(R); R.setRenderTarget(old);
  }
  dispose() { this.a.dispose(); this.b.dispose(); this.mix.dispose(); this.show.dispose(); }
}
