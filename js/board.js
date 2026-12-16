// My Chess Mentor: 2D board (SVG). Draws a position with highlights, arrows and a move label; reports taps.
// Renderer only: rules live in chess.js and the app, so a 3D board can replace this file later.
const F = 'abcdefgh', S = 40;
export const GLYPH = { best: '★', only: '!', good: '✓', inacc: '?!', mistake: '?', blunder: '??', missed: '×' };

export class Board {
  constructor(svg, onTap) {
    this.svg = svg; this.onTap = onTap; this.o = { fen: 'start', flip: false };
    svg.addEventListener('click', (e) => {
      const b = svg.getBoundingClientRect();
      const cx = Math.floor((e.clientX - b.left) / b.width * 8), cy = Math.floor((e.clientY - b.top) / b.height * 8);
      if (cx < 0 || cx > 7 || cy < 0 || cy > 7) return;
      const s = this.o.flip ? F[7 - cx] + (cy + 1) : F[cx] + (8 - cy);
      if (this.onTap) this.onTap(s);
    });
  }
  xy(s) { const f = F.indexOf(s[0]), r = +s[1] - 1; return this.o.flip ? [(7 - f) * S, r * S] : [f * S, (7 - r) * S]; }
  // o: {fen, flip, last: 'e2e4', wrong: ['d5'] (red squares), badge: {sq, key}, arrows: ['e2e4'], hl: ['f7'], pick: 'e2', dots: ['e4'], check: 'e8'}
  set(o) { this.o = Object.assign({ flip: this.o.flip }, o); this.draw(); }
  draw() {
    const o = this.o, fen = (o.fen === 'start' ? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR' : o.fen).split(' ')[0];
    let h = '';
    for (let f = 0; f < 8; f++) for (let k = 1; k <= 8; k++) {
      const s = F[f] + k, [x, y] = this.xy(s);
      h += `<rect class="${(f + k) % 2 ? 'sqd' : 'sql'}" x="${x}" y="${y}" width="40" height="40"/>`;
      if (o.last && (s === o.last.slice(0, 2) || s === o.last.slice(2, 4))) h += `<rect class="last" x="${x}" y="${y}" width="40" height="40"/>`;
      if (o.check === s) h += `<rect class="chk" x="${x}" y="${y}" width="40" height="40"/>`;
    }
    (o.wrong || []).forEach((s) => { const [x, y] = this.xy(s); h += `<rect class="wrong" x="${x}" y="${y}" width="40" height="40"/>`; });
    (o.hl || []).forEach((s) => { const [x, y] = this.xy(s); h += `<rect class="hint" x="${x + 2}" y="${y + 2}" width="36" height="36" rx="3"/>`; });
    (o.marks || []).forEach((m) => { const [x, y] = this.xy(m.sq);
      if (m.kind === 'power') h += `<circle class="mk-power" cx="${x + 20}" cy="${y + 20}" r="15"/>`;
      else if (m.kind === 'trap') h += `<g class="mk-trap"><path d="M${x + 4} ${y + 36} l4 -7 l4 7 l4 -7 l4 7 l4 -7 l4 7 l4 -7 l4 7"/></g>`;
      else if (m.kind === 'shield') h += `<rect class="mk-shield" x="${x + 3}" y="${y + 3}" width="34" height="34" rx="8"/>`; });
    if (o.pick) { const [x, y] = this.xy(o.pick); h += `<rect class="pick" x="${x + 1.5}" y="${y + 1.5}" width="37" height="37" rx="3"/>`; }
    for (let i = 0; i < 8; i++) {
      const fl = o.flip ? F[7 - i] : F[i], rk = o.flip ? i + 1 : 8 - i;
      h += `<text class="coord" x="${i * S + 36.5}" y="317.5" text-anchor="end">${fl}</text><text class="coord" x="2.5" y="${i * S + 9.5}">${rk}</text>`;
    }
    fen.split('/').forEach((row, ri) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) { f += +ch; continue; }
        const [x, y] = this.xy(F[f] + (8 - ri)), w = ch === ch.toUpperCase();
        h += `<use href="#pc-${ch.toLowerCase()}" class="${w ? 'pw' : 'pb'}" x="${x + 1.5}" y="${y + 1.5}" width="37" height="37" stroke-linejoin="round"/>`;
        f++;
      }
    });
    (o.dots || []).forEach((s) => { const [x, y] = this.xy(s); h += `<circle class="dot" cx="${x + 20}" cy="${y + 20}" r="5.5"/>`; });
    (o.arrows || []).forEach((u) => { h += this.arrow(u); });
    if (o.badge) {
      const [x, y] = this.xy(o.badge.sq);
      h += `<g class="badge"><circle cx="${x + 33}" cy="${y + 7}" r="7.5" style="fill:var(--lb-${o.badge.key})"/><text x="${x + 33}" y="${y + 10}" text-anchor="middle">${GLYPH[o.badge.key]}</text></g>`;
    }
    this.svg.innerHTML = h;
  }
  arrow(u) {
    const [x1, y1] = this.xy(u.slice(0, 2)), [x2, y2] = this.xy(u.slice(2, 4));
    const ax = x1 + 20, ay = y1 + 20, bx = x2 + 20, by = y2 + 20, d = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / d, uy = (by - ay) / d, ex = bx - ux * 13, ey = by - uy * 13, hx = bx - ux * 3, hy = by - uy * 3, px = -uy * 8, py = ux * 8;
    return `<line class="arrow" x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}"/><path class="arrowhead" d="M${hx} ${hy} L${ex + px} ${ey + py} L${ex - px} ${ey - py}Z"/>`;
  }
}
