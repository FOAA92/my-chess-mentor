// Two last passes on the full level, shared by the fights and the minigames.
// One invalid pixel would spread through the glow pass and black out the whole picture: catch it first.
export const SCRUB = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 u; void main(){ vec3 c = texture2D(tDiffuse, u).rgb; if (!(c.r + c.g + c.b < 900.0) || !(c.r + c.g + c.b >= 0.0)) c = vec3(0.0); gl_FragColor = vec4(min(c, vec3(40.0)), 1.0); }' };
// Last touch on the picture (full level): a little more contrast, darker corners, fine film grain, and a short colour
// split plus zoom blur when a heavy blow lands (uniform hit, 0 to 1).
export const GRADE = {
  uniforms: { tDiffuse: { value: null }, hit: { value: 0 }, t: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float hit, t; varying vec2 u; void main(){ vec2 d = u - 0.5; float r = dot(d, d);
    vec3 c = texture2D(tDiffuse, u).rgb; if (hit > 0.01) { vec2 o = d * hit * 0.035; vec3 z = vec3(0.0); for (int i = 0; i < 5; i++) { vec2 q = u - o * float(i) * 0.35; z += vec3(texture2D(tDiffuse, q + o * 0.35).r, texture2D(tDiffuse, q).g, texture2D(tDiffuse, q - o * 0.35).b); } c = mix(c, z / 5.0, min(1.0, r * 7.0)); }
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.35); float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 1.12); c *= 1.0 - 0.42 * smoothstep(0.16, 0.62, r * 1.25);
    c += (fract(sin(dot(gl_FragCoord.xy + t * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.022; gl_FragColor = vec4(c, 1.0); }`,
};
