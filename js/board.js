// My Chess Mentor: board drawing and tap-to-move. Uses the global Chess from vendor/chess.js.
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const FILES = 'abcdefgh';

export class Board {
  // el: container element; onMove(from, to, promotion) returns true if the move was played
  constructor(el, onMove) {
    this.el = el;
    this.onMove = onMove;
    this.flip = false;
    this.pick = null;
    this.game = null;
    this.last = null;
    this.marks = {};     // square -> {cls, label}
    this.arrows = [];    // [{from, to, cls}]
    this.locked = false;
    el.addEventListener('click', (e) => this.tap(e));
  }

  squares() {
    const r = [];
    for (let rk = 8; rk >= 1; rk--) for (let f = 0; f < 8; f++) r.push(FILES[f] + rk);
    return this.flip ? r.reverse() : r;
  }

  set(game, last) {
    this.game = game;
    this.last = last || null;
    this.pick = null;
    this.draw();
  }

  tap(e) {
    const b = e.target.closest('[data-s]');
    if (!b || this.locked || !this.game) return;
    const s = b.dataset.s;
    const p = this.game.get(s);
    if (this.pick) {
      const mv = this.game.moves({ square: this.pick, verbose: true }).find((m) => m.to === s);
      if (mv) {
        const from = this.pick;
        this.pick = null;
        const promo = mv.flags.includes('p') ? 'q' : undefined;
        this.onMove(from, s, promo);
        return;
      }
    }
    this.pick = p && p.color === this.game.turn() ? (this.pick === s ? null : s) : null;
    this.draw();
  }

  xy(s) {
    let f = s.charCodeAt(0) - 97, r = 8 - +s[1];
    if (this.flip) { f = 7 - f; r = 7 - r; }
    return [f * 12.5 + 6.25, r * 12.5 + 6.25];
  }

  draw() {
    const g = this.game;
    if (!g) return;
    const targets = this.pick ? g.moves({ square: this.pick, verbose: true }).map((m) => m.to) : [];
    let chk = null;
    if (g.in_check()) chk = this.squares().find((s) => { const p = g.get(s); return p && p.type === 'k' && p.color === g.turn(); });
    const html = this.squares().map((s, i) => {
      const f = s.charCodeAt(0) - 97, rk = +s[1], light = (f + rk) % 2 === 1, p = g.get(s);
      const cls = ['sq', light ? 'l' : 'd'];
      if (this.last && (s === this.last.from || s === this.last.to)) cls.push('last');
      if (s === this.pick) cls.push('pick');
      if (s === chk) cls.push('chk');
      const m = this.marks[s];
      let h = p ? '<span class="' + (p.color === 'w' ? 'pw' : 'pb') + '">' + GLYPH[p.type] + '︎</span>' : '';
      if (targets.includes(s)) h += p ? '<i class="ring"></i>' : '<i class="dot"></i>';
      if (m && m.label) h += '<b class="tag ' + (m.cls || '') + '">' + m.label + '</b>';
      if (Math.floor(i / 8) === 7) h += '<i class="c f">' + s[0] + '</i>';
      if (i % 8 === 0) h += '<i class="c r">' + s[1] + '</i>';
      return '<button class="' + cls.join(' ') + '" data-s="' + s + '" aria-label="' + s + (p ? ' ' + (p.color === 'w' ? 'white ' : 'black ') + p.type : '') + '">' + h + '</button>';
    }).join('');
    const arrows = this.arrows.map((a) => {
      const [x1, y1] = this.xy(a.from), [x2, y2] = this.xy(a.to);
      return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + (a.cls || 'best') + '" marker-end="url(#ah-' + (a.cls || 'best') + ')"/>';
    }).join('');
    this.el.innerHTML = html + '<svg class="arrows" viewBox="0 0 100 100" aria-hidden="true"><defs>' +
      ['best', 'played'].map((c) => '<marker id="ah-' + c + '" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto"><path d="M0 0L10 5L0 10z" class="' + c + '"/></marker>').join('') +
      '</defs>' + arrows + '</svg>';
  }
}
