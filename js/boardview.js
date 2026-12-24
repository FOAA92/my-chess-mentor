// My Chess Mentor: one board for the app, drawn in 2D (SVG) or 3D (three.js, loaded only when used).
// Also owns the look-and-feel settings (themes, styles, scenes, motion, sound) and plays move sounds.
import { Board } from './board.js';
import { DEFAULTS, OLD_START, THEMES, THEME_KEYS, freshLook, migrate, themeOf, soundPack } from './board_styles.js';
import { sound } from './sound.js';
import { usedBefore } from './storage_guard.js';
const KEY = 'mcm.board.v1';
const placement = (fen) => (!fen || fen === 'start' ? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR' : fen.split(' ')[0]);
function squares(fen) { const m = {}; placement(fen).split('/').forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; } m['abcdefgh'[f] + (8 - ri)] = ch; f++; } }); return m; }

export const isPhone = () => { try { return Math.min(screen.width, screen.height) <= 820 && matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };

export class BoardView {
  constructor(svg, host, onTap) {
    this.svg = svg; this.host = host; this.onTap = onTap; this.b2 = new Board(svg, onTap); this.b3 = null; this.o = this.b2.o;
    // Your own arrows and rings: right mouse button on a square (ring) or dragged to another one (arrow). They go with the position.
    this.own = { at: '', list: [] }; let from = null; const sq = (e) => (this.is3d ? this.b3.pickSquare(e.clientX, e.clientY) : this.b2.squareAt(e.clientX, e.clientY));
    host.addEventListener('contextmenu', (e) => { if (matchMedia('(pointer: fine)').matches) e.preventDefault(); });
    host.addEventListener('pointerdown', (e) => { if (e.button === 2) from = sq(e); else if (this.own.list.length) { this.own.list = []; this.paint(); } }, true);
    addEventListener('pointerup', (e) => { if (e.button !== 2 || !from) return; const to = sq(e), a = from; from = null; if (!to) return; const u = to === a ? a : a + to, L = this.own.list, i = L.indexOf(u); if (i < 0) L.push(u); else L.splice(i, 1); this.own.at = placement(this.o.fen); this.paint(); });
    this.v = { ...DEFAULTS }; let first = false, moved = false;
    try {
      const saved = localStorage.getItem(KEY); first = !saved;
      if (saved || usedBefore) Object.assign(this.v, OLD_START); const s = JSON.parse(saved || '{}'); Object.assign(this.v, s); if (saved || usedBefore) moved = freshLook(this.v, s.lookV || 1);
    } catch (e) { /* defaults */ }
    migrate(this.v); sound.on = this.v.soundOn; sound.setVolume(this.v.volume); sound.ready(soundPack(this.v));
    // Phones start in 2D (Remy 2026-12-16): clearer to tap and light on memory. 3D stays one tap away under Look and feel,
    // and once someone picks a board mode on this device, that choice wins.
    if (!this.v.modeChosen && isPhone()) this.v.mode = '2d';
    if (first || moved) this.save();   // remember it, or the second visit would count as someone who used the app before
    this.ready = this.v.mode === '3d' ? this.use3d().catch(() => {}) : Promise.resolve();
  }
  get is3d() { return this.v.mode === '3d' && !!this.b3; }
  set(o) {
    const prev = this.o; this.o = Object.assign({ flip: this.o.flip }, o);
    if (this.own.at !== placement(this.o.fen)) this.own.list = [];
    this.paint(); this.sound(prev, this.o);
  }
  paint() { (this.is3d ? this.b3 : this.b2).set(this.own.list.length ? { ...this.o, mine: this.own.list } : this.o); }
  // A sound for a single move: capture, castling, promotion, check or a plain move, timed to land with the piece.
  sound(prev, o) {
    if (!o.last || !prev || placement(prev.fen) === placement(o.fen)) return;
    const a = squares(prev.fen), b = squares(o.fen), from = o.last.slice(0, 2), to = o.last.slice(2, 4);
    const changed = new Set([...Object.keys(a), ...Object.keys(b)].filter((s) => a[s] !== b[s]));
    if (changed.size > 4 || !b[to]) return;
    const mover = a[from] || b[to], kind = o.check ? 'check' : a[to] || (mover.toLowerCase() === 'p' && from[0] !== to[0]) ? 'capture'
      : mover.toLowerCase() === 'k' && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2 ? 'castle' : a[from] && b[to] !== a[from] ? 'promote' : 'move';
    const delay = this.is3d ? this.b3.landing(from, to, !!a[to]) : 0;
    sound.play(kind, soundPack(this.v), delay, { piece: mover.toLowerCase(), taken: this.v.capture });
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.v)); } catch (e) { /* not saved */ } }
  async use3d() {
    try {
      if (!this.b3) { this.host.classList.add('loading3d'); const m = await import('./board3d.js'); this.b3 = new m.Board3D(this.host, this.onTap, this.v); this.b3.onLost = () => this.lost3d(); }
      await this.b3.loaded; this.host.classList.remove('loading3d');
      if (this.v.mode !== '3d') return;
      this.svg.style.display = 'none'; this.b3.show(true); this.b3.set(this.o);
    } catch (e) {
      this.host.classList.remove('loading3d'); console.warn('3D board not available, using 2D', e); this.failed = true; this.v.mode = '2d'; this.use2d(); throw e;
    }
  }
  // The phone dropped the 3D picture: carry on in 2D with the same position. Saved, so the next visit starts in 2D.
  lost3d() { this.failed = true; this.v.mode = '2d'; this.v.quality = 'low'; this.save(); this.use2d(); window.dispatchEvent(new CustomEvent('mcm:3dlost')); }
  use2d() { if (this.b3) this.b3.show(false); this.svg.style.display = ''; this.b2.set(this.o); }
  // Change settings. A theme fills in all its options; changing one of those options by hand makes the theme "Custom".
  async update(ch) {
    if (ch.theme && THEMES[ch.theme]) { const t = THEMES[ch.theme]; ch = { ...ch }; THEME_KEYS.forEach((k) => { ch[k] = t[k]; }); }
    if ('mode' in ch) this.v.modeChosen = true;
    Object.assign(this.v, ch); if (!ch.theme && THEME_KEYS.some((k) => k in ch)) this.v.theme = themeOf(this.v);
    if ('soundOn' in ch) sound.on = ch.soundOn; if ('volume' in ch) sound.setVolume(ch.volume);
    sound.ready(soundPack(this.v)); this.save();
    if ('mode' in ch) { if (ch.mode === '3d') await this.use3d(); else this.use2d(); return; }
    if (!this.b3) return;
    this.host.classList.add('loading3d');
    try { if ((await this.b3.style(ch)) === 'reload') { this.b3.dispose(); this.b3 = null; if (this.v.mode === '3d') await this.use3d(); } }
    finally { this.host.classList.remove('loading3d'); }
  }
  preview(kind) { const on = this.v.soundOn; sound.on = true; sound.ready(soundPack(this.v)); Promise.resolve(sound.play(kind || 'move', soundPack(this.v), 0, { taken: this.v.capture })).finally(() => { sound.on = on; }); }
  resetView() { if (this.b3) this.b3.resetView(); }
}
