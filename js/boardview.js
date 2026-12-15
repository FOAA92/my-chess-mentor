// My Chess Mentor: one board for the app, drawn in 2D (SVG) or 3D (three.js, loaded only when used).
import { Board } from './board.js';
const KEY = 'mcm.board.v1';
export const VIEW_DEFAULT = { mode: '3d', set: 'neon', board: 'neon', cam: 'player', anim: 'normal', quality: 'auto' };

export class BoardView {
  constructor(svg, host, onTap) {
    this.svg = svg; this.host = host; this.onTap = onTap; this.b2 = new Board(svg, onTap); this.b3 = null; this.o = this.b2.o;
    this.v = { ...VIEW_DEFAULT };
    try { Object.assign(this.v, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* defaults */ }
    if (this.v.board === 'slate') this.v.board = 'marble';
    this.ready = this.v.mode === '3d' ? this.use3d().catch(() => {}) : Promise.resolve();
  }
  get is3d() { return this.v.mode === '3d' && !!this.b3; }
  set(o) { this.o = Object.assign({ flip: this.o.flip }, o); (this.is3d ? this.b3 : this.b2).set(this.o); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.v)); } catch (e) { /* not saved */ } }
  async use3d() {
    try {
      if (!this.b3) { this.host.classList.add('loading3d'); const m = await import('./board3d.js'); this.b3 = new m.Board3D(this.host, this.onTap, this.v); }
      await this.b3.loaded; this.host.classList.remove('loading3d');
      if (this.v.mode !== '3d') return;
      this.svg.style.display = 'none'; this.b3.show(true); this.b3.set(this.o);
    } catch (e) {
      this.host.classList.remove('loading3d'); console.warn('3D board not available, using 2D', e); this.failed = true; this.v.mode = '2d'; this.use2d(); throw e;
    }
  }
  use2d() { if (this.b3) this.b3.show(false); this.svg.style.display = ''; this.b2.set(this.o); }
  async update(ch) {
    Object.assign(this.v, ch); this.save();
    if ('mode' in ch) { if (ch.mode === '3d') await this.use3d(); else this.use2d(); return; }
    if (this.b3 && this.b3.style(ch) === 'reload') { this.b3.dispose(); this.b3 = null; if (this.v.mode === '3d') await this.use3d(); }
  }
  resetView() { if (this.b3) this.b3.resetView(); }
}
