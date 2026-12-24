// My Chess Mentor: 2D board (SVG). Draws a position with highlights, arrows and a move label; reports taps.
// Renderer only: rules live in chess.js and the app, so a 3D board can replace this file later.
const F = 'abcdefgh', S = 40;
export const GLYPH = { best: '★', only: '!', good: '✓', inacc: '?!', mistake: '?', blunder: '??', missed: '×' };

// Which piece stands on a square, and is it that side's turn?
const pieceOn = (o, s) => { const fen = o.fen === 'start' ? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w' : o.fen || ''; const [pl, turn] = fen.split(' '), row = (pl.split('/')[8 - +s[1]] || ''); let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; } if (F[f] === s[0]) return { ch, turn: (ch === ch.toUpperCase() ? 'w' : 'b') === (turn || 'w') }; f++; } return null; };
// Dragging is two taps in one: pick the piece up, tap the square where it is let go. Pages keep their own rules:
// if the page does not accept the piece (it is not your move, or there is nothing to play), nothing is dragged.
function dragPieces(svg, B, { squareAt }) {
  let d = null; const ghost = () => { const p = pieceOn(B.o, d.sq), w = svg.getBoundingClientRect().width / 8, g = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); g.setAttribute('viewBox', '0 0 45 45'); g.setAttribute('class', `dragghost ${p.ch === p.ch.toUpperCase() ? 'pw' : 'pb'}`); g.innerHTML = `<use href="#pc-${p.ch.toLowerCase()}"/>`; const k = d.touch ? 1.7 : 1.12; g.style.width = g.style.height = w * k + 'px'; d.off = d.touch ? w * 0.75 : 0; document.body.appendChild(g); return g; };
  const move = (x, y) => { d.g.style.left = x + 'px'; d.g.style.top = y - d.off + 'px'; const s = squareAt(x, y); if (s !== d.over) { d.over = s; svg.querySelectorAll('.dropsq').forEach((e) => e.remove()); if (s && (B.o.dots || []).includes(s)) { const [a, b] = B.xy(s), r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('class', 'dropsq'); r.setAttribute('x', a + 1); r.setAttribute('y', b + 1); r.setAttribute('width', 38); r.setAttribute('height', 38); svg.appendChild(r); } } };
  const end = () => { if (!d) return; if (d.g) d.g.remove(); svg.querySelectorAll('.dropsq').forEach((e) => e.remove()); const u = svg.querySelector(`use[data-sq="${d.sq}"]`); if (u) u.style.opacity = ''; d = null; };
  svg.addEventListener('pointerdown', (e) => { if (e.button) return; const sq = squareAt(e.clientX, e.clientY), p = sq && pieceOn(B.o, sq); B.dragged = false; d = p && p.turn ? { sq, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType !== 'mouse' } : null; });
  svg.addEventListener('touchmove', (e) => { if (d && e.cancelable) e.preventDefault(); }, { passive: false });   // the page does not scroll while a piece is held
  addEventListener('pointermove', (e) => {
    if (!d || e.pointerId !== d.id) return;
    if (!d.g) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; if (B.o.pick !== d.sq && B.onTap) B.onTap(d.sq); if (B.o.pick !== d.sq) { d = null; return; } B.dragged = true; d.g = ghost(); const u = svg.querySelector(`use[data-sq="${d.sq}"]`); if (u) u.style.opacity = 0.25; }
    move(e.clientX, e.clientY);
  });
  addEventListener('pointerup', (e) => { if (!d || e.pointerId !== d.id) return; const { g, sq } = d, s = g && squareAt(e.clientX, e.clientY); end(); if (g) { if (s && s !== sq && B.onTap) B.onTap(s); setTimeout(() => { B.dragged = false; }, 60); } });
  addEventListener('pointercancel', end);
}

export class Board {
  constructor(svg, onTap) {
    this.svg = svg; this.onTap = onTap; this.o = { fen: 'start', flip: false };
    dragPieces(svg, this, { squareAt: (x, y) => this.squareAt(x, y) });
    svg.addEventListener('click', (e) => {
      if (this.dragged) { this.dragged = false; return; }
      const s = this.squareAt(e.clientX, e.clientY); if (s && this.onTap) this.onTap(s);
    });
  }
  squareAt(x, y) { const b = this.svg.getBoundingClientRect(), cx = Math.floor((x - b.left) / b.width * 8), cy = Math.floor((y - b.top) / b.height * 8); return cx < 0 || cx > 7 || cy < 0 || cy > 7 ? null : this.o.flip ? F[7 - cx] + (cy + 1) : F[cx] + (8 - cy); }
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
        h += `<use data-sq="${F[f] + (8 - ri)}" href="#pc-${ch.toLowerCase()}" class="${w ? 'pw' : 'pb'}" x="${x + 1.5}" y="${y + 1.5}" width="37" height="37" stroke-linejoin="round"/>`;
        f++;
      }
    });
    (o.dots || []).forEach((s) => { const [x, y] = this.xy(s); h += `<circle class="dot" cx="${x + 20}" cy="${y + 20}" r="5.5"/>`; });
    (o.arrows || []).forEach((u) => { h += this.arrow(u); });
    (o.mine || []).forEach((u) => { if (u.length > 2) h += this.arrow(u, ' mine'); else { const [x, y] = this.xy(u); h += `<circle class="myring" cx="${x + 20}" cy="${y + 20}" r="17"/>`; } });
    if (o.badge) {
      const [x, y] = this.xy(o.badge.sq);
      h += `<g class="badge"><circle cx="${x + 33}" cy="${y + 7}" r="7.5" style="fill:var(--lb-${o.badge.key})"/><text x="${x + 33}" y="${y + 10}" text-anchor="middle">${GLYPH[o.badge.key]}</text></g>`;
    }
    this.svg.innerHTML = h;
  }
  arrow(u, cls = '') {
    const [x1, y1] = this.xy(u.slice(0, 2)), [x2, y2] = this.xy(u.slice(2, 4));
    const ax = x1 + 20, ay = y1 + 20, bx = x2 + 20, by = y2 + 20, d = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / d, uy = (by - ay) / d, ex = bx - ux * 13, ey = by - uy * 13, hx = bx - ux * 3, hy = by - uy * 3, px = -uy * 8, py = ux * 8;
    return `<line class="arrow${cls}" x1="${ax}" y1="${ay}" x2="${ex}" y2="${ey}"/><path class="arrowhead${cls}" d="M${hx} ${hy} L${ex + px} ${ey + py} L${ex - px} ${ey - py}Z"/>`;
  }
}
