// My Chess Mentor: board sounds, synthesized live with Web Audio (no sound files, nothing to licence).
// Each pack models a material: wood (warm tock), stone (hard clack), glass (bright ring), synth (soft electronic).
import { createKit } from './fight_sound.js';
let ctx = null, master = null, noiseBuf = null;
const PACKS = {
  wood: { modes: [[180, 0.05, 0.9], [620, 0.045, 0.5], [1450, 0.03, 0.35], [2900, 0.018, 0.2]], click: [2400, 1.2, 0.012], body: 0.9 },
  stone: { modes: [[320, 0.04, 0.5], [1180, 0.06, 0.55], [2650, 0.05, 0.45], [4300, 0.035, 0.3]], click: [5200, 2, 0.008], body: 0.75 },
  glass: { modes: [[1900, 0.22, 0.4], [2950, 0.26, 0.3], [4700, 0.18, 0.22], [6900, 0.12, 0.12]], click: [7000, 3, 0.006], body: 0.6 },
  synth: { modes: [[220, 0.09, 0.6], [440, 0.11, 0.35], [880, 0.08, 0.15]], click: [3200, 1, 0.01], body: 0.7, sweep: true },
};
function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.7;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
// Browsers only start audio after the first tap or key press.
['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }, { passive: true }));

function tone(t, f, dur, gain, type = 'sine', sweep = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (sweep) o.frequency.exponentialRampToValueAtTime(f * sweep, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, f, q, dur, gain) {
  const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(bp).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.02);
}
// One knock of a piece on the board: a short click plus the material's ringing modes, slightly detuned each time.
function knock(pack, t, k = 1) {
  const P = PACKS[pack] || PACKS.wood, det = 0.94 + Math.random() * 0.12;
  noise(t, P.click[0] * det, P.click[1], P.click[2] * 2.5, 0.5 * k);
  P.modes.forEach(([f, d, g]) => tone(t, f * det, d * (0.85 + Math.random() * 0.3), g * P.body * k, 'sine', P.sweep ? 0.6 : 0));
}

let kit = null;
export const sound = {
  on: true,
  // Fight sounds share the volume, the on or off switch and the first-tap rule of the board sounds.
  fight(kind, o = {}) { if (!this.on || !ensure() || ctx.state !== 'running') return null; kit ||= createKit(ctx, master); return kit[kind] ? kit[kind](o) : null; },
  setVolume(v) { ensure(); if (master) master.gain.value = Math.max(0, Math.min(1, v / 100)) * 0.9; },
  play(kind, pack = 'wood', delay = 0) {
    if (!this.on || !ensure() || ctx.state !== 'running') return;
    const t = ctx.currentTime + delay / 1000;
    if (kind === 'move') knock(pack, t);
    else if (kind === 'capture') { knock(pack, t, 1.25); noise(t + 0.004, 900, 0.8, 0.09, 0.25); knock(pack, t + 0.05, 0.55); }
    else if (kind === 'castle') { knock(pack, t, 0.9); knock(pack, t + 0.11, 0.9); }
    else if (kind === 'check') { knock(pack, t); const f = pack === 'synth' ? 660 : pack === 'glass' ? 1320 : 990; tone(t + 0.06, f, 0.35, 0.18, 'triangle'); tone(t + 0.16, f * 1.335, 0.45, 0.16, 'triangle'); }
    else if (kind === 'end') { [523.25, 659.25, 783.99].forEach((f, i) => tone(t + i * 0.09, f, 0.9, 0.12, 'triangle')); }
    // Battle mode
    else if (kind === 'swing') noise(t, 1400 + Math.random() * 600, 0.9, 0.16, 0.22);
    else if (kind === 'hit') { noise(t, 260, 0.8, 0.12, 0.6); tone(t, 110, 0.12, 0.35, 'sine', 0.5); }
    else if (kind === 'block') { noise(t, 3800, 4, 0.09, 0.35); tone(t, 1760, 0.18, 0.08, 'triangle'); tone(t, 2350, 0.14, 0.05, 'triangle'); }
    else if (kind === 'shoot') tone(t, 900, 0.22, 0.12, 'sawtooth', 0.25);
    else if (kind === 'heal') [523.25, 783.99, 1046.5].forEach((f, i) => tone(t + i * 0.07, f, 0.5, 0.08, 'sine'));
    else if (kind === 'ko') { tone(t, 220, 0.7, 0.3, 'sawtooth', 0.3); noise(t, 180, 0.6, 0.4, 0.5); }
    else if (kind === 'coin') { tone(t, 1318.5, 0.09, 0.09, 'square', 0.4); tone(t + 0.06, 1975.5, 0.16, 0.08, 'square', 0.4); }
    else if (kind === 'power') [392, 523.25, 659.25, 1046.5].forEach((f, i) => tone(t + i * 0.05, f, 0.3, 0.09, 'triangle'));
    else if (kind === 'fight') { tone(t, 392, 0.18, 0.14, 'square'); tone(t + 0.12, 587.33, 0.35, 0.14, 'square'); }
    else if (kind === 'promote') { knock(pack, t); [784, 1046.5].forEach((f, i) => tone(t + 0.05 + i * 0.08, f, 0.4, 0.14, 'triangle')); }
  },
};
