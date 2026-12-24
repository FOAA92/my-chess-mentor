// My Chess Mentor: board sounds. Real recordings of pieces being put down (assets/sounds, made by tools/build_piece_sounds.py;
// all public domain, listed in ASSETS.md). Remy 2026-12-23: "realism is my thing", so: no bells, no beeps, no made-up tones.
// Each material has 8 placements, 3 light touches and a king laid on its side. No placement plays twice in a row, and every one
// changes a little in pitch and strength, the way a hand does. Heavier pieces land lower and firmer than pawns.
import { createKit } from './fight_sound.js';
const ROOT = new URL('../assets/sounds/', import.meta.url).href, SLOT = 0.5, TOUCH = 8, LAY = 11;
export const MATERIALS = ['wood', 'stone', 'glass', 'metal'];
const WEIGHT = { p: [0.84, 1.07], n: [0.95, 1.02], b: [0.95, 1.02], r: [1, 0.98], q: [1.06, 0.95], k: [1.1, 0.93] };   // strength, pitch
let ctx = null, master = null, kit = null; const files = {}, bufs = {}, last = {};

function fetchPack(p) { return (files[p] ||= fetch(ROOT + p + '.wav').then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => { files[p] = null; return null; })); }
// The files are plain 16 bit WAV, read here directly: no decoder differences between browsers.
function toBuffer(a) { const d = new DataView(a), sr = d.getUint32(24, true), n = (a.byteLength - 44) >> 1, b = ctx.createBuffer(1, n, sr), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = d.getInt16(44 + i * 2, true) / 32768; return b; }
async function pack(p) { if (bufs[p]) return bufs[p]; const a = await fetchPack(p); if (a && ctx && !bufs[p]) bufs[p] = toBuffer(a); return bufs[p]; }
function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = sound.vol;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -8; comp.ratio.value = 3; master.connect(comp).connect(ctx.destination);
  return ctx;
}
// Browsers only start audio after the first tap or key press.
['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { const c = ensure(); if (c && c.state === 'suspended') c.resume(); if (c) pack(sound.pack); }, { passive: true }));

function slot(b, i, t, gain, rate) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(master); s.start(Math.max(ctx.currentTime, t), i * SLOT, SLOT - 0.01); }
const vary = (k) => 1 + (Math.random() * 2 - 1) * k;
function pick(p, from, n) { let i; do i = from + Math.floor(Math.random() * n); while (n > 1 && i === last[p + from]); last[p + from] = i; return i; }
const place = (p, b, t, piece = 'n', k = 1) => { const [g, r] = WEIGHT[piece] || WEIGHT.n; slot(b, pick(p, 0, 8), t, 0.62 * g * k * vary(0.1), r * vary(0.025)); };
const touch = (p, b, t, k = 1, r = 1) => slot(b, pick(p, TOUCH, 3), t, 0.3 * k * vary(0.15), r * vary(0.04));

// Fights and minigames share one kit (js/fight_sound.js); these are the names the minigames use for it.
const KIT = { swing: ['swing', { type: 'b' }], hit: ['hit', { on: 'plate' }], block: ['block', { type: 'b' }], shoot: ['shoot', {}], heal: ['heal', {}], ko: ['ko', {}], power: ['heal', {}], fight: ['ready', {}], win: ['win', {}] };
export const sound = {
  on: true, vol: 0.63, pack: 'wood',
  // Fight sounds share the volume, the on or off switch and the first-tap rule of the board sounds.
  fight(kind, o = {}) { if (!this.on || !ensure() || ctx.state !== 'running') return null; kit ||= createKit(ctx, master); return kit[kind] ? kit[kind](o) : null; },
  setVolume(v) { this.vol = Math.max(0, Math.min(1, v / 100)) * 0.9; if (master) master.gain.value = this.vol; },
  ready(p) { this.pack = MATERIALS.includes(p) ? p : 'wood'; if (this.on) fetchPack(this.pack); if (ctx) pack(this.pack); },
  // piece: what lands (p n b r q k). taken: how the captured piece leaves ('fade' knocked over, 'sparks' broken, 'none').
  async play(kind, p = 'wood', delay = 0, { piece, taken } = {}) {
    if (KIT[kind]) return this.fight(...KIT[kind]);
    if (!this.on || !ensure() || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + delay / 1000; if (kind === 'coin') p = 'glass'; if (!MATERIALS.includes(p)) p = 'wood';
    const b = bufs[p] || await pack(p); if (!b || ctx.currentTime > t0 + 0.4) return; const t = Math.max(t0, ctx.currentTime + 0.002);
    if (kind === 'coin') return touch(p, b, t, 0.7, 1.35);
    if (kind === 'end') return slot(b, LAY, t + 0.25, 0.5, 0.96);           // the king is laid down
    if (kind === 'castle') { place(p, b, t, 'k'); place(p, b, t + 0.24, 'r', 0.9); return; }
    if (kind === 'promote') { touch(p, b, t, 0.8); place(p, b, t + 0.2, 'q'); return; }
    if (kind === 'capture') {                                               // the two pieces meet, yours takes the square, his goes
      touch(p, b, Math.max(ctx.currentTime, t - 0.05), 1.15); place(p, b, t + 0.03, piece, 1.05);
      if (taken === 'sparks') [0.09, 0.15, 0.24].forEach((o, i) => touch(p, b, t + o, 0.6 - i * 0.15, 1.1 + i * 0.12)); else if (taken !== 'none') slot(b, LAY, t + 0.16, 0.24, 1.06 * vary(0.03));
      return;
    }
    place(p, b, t, piece, kind === 'check' ? 1.22 : 1);                     // a check is simply put down more firmly
  },
};
