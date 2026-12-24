// My Chess Mentor: what belongs to the table: the chess clock, the choice of piece when a pawn reaches the last row,
// and when a computer opponent agrees to a draw.
export const TIMES = [['none', 'No clock'], ['60+0', '1 minute'], ['180+2', '3 minutes, +2 seconds a move'], ['300+0', '5 minutes'], ['300+3', '5 minutes, +3 seconds a move'], ['600+0', '10 minutes'], ['600+5', '10 minutes, +5 seconds a move'], ['900+10', '15 minutes, +10 seconds a move'], ['1800+0', '30 minutes']];
export const parseTime = (s) => { const m = /^(\d+)\+(\d+)$/.exec(s || ''); return m ? { base: +m[1], inc: +m[2] } : null; };
export function clockText(ms) { if (ms < 0) ms = 0; const s = ms / 1000; if (s < 20) return `0:${s.toFixed(1).padStart(4, '0')}`; const t = Math.ceil(s), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), x = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; }
// %clk as chess sites write it, so the review can show time per move.
export const clkTag = (ms) => { const s = Math.max(0, ms) / 1000, h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return `[%clk ${h}:${String(m).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}]`; };

// Two clocks, one running. now() can be replaced in tests. The increment is added when a move is pressed.
export class Clock {
  constructor(tc, now = () => performance.now()) { this.now = now; this.base = tc.base; this.inc = tc.inc; this.left = { w: tc.base * 1000, b: tc.base * 1000 }; this.run = null; this.at = 0; this.log = []; }
  time(c) { return this.left[c] - (this.run === c ? this.now() - this.at : 0); }
  pause() { if (this.run) { this.left[this.run] = this.time(this.run); this.held = this.run; this.run = null; } }
  start(c) { this.pause(); this.run = c; this.held = null; this.at = this.now(); }
  resume() { if (!this.run && this.held) this.start(this.held); }
  // c has moved. The first move of each side is free: nobody loses time while the board loads.
  press(c) { this.pause(); if (this.left[c] <= 0) return; this.left[c] += this.inc * 1000; this.log.push(this.left[c]); this.start(c === 'w' ? 'b' : 'w'); }
  back(n) { this.log.length = Math.max(0, this.log.length - n); }
  flag() { return ['w', 'b'].find((c) => this.time(c) <= 0) || null; }
  save() { return { base: this.base, inc: this.inc, left: { w: this.time('w'), b: this.time('b') }, log: this.log, turn: this.run || this.held }; }
  static load(d, now) { const c = new Clock(d, now); c.left = d.left; c.log = d.log || []; c.held = d.turn || null; return c; }
}
// Can this side still give mate at all? (a lone king, or king and one minor piece, cannot win on time)
export function canMate(fen, c) { const s = (fen.split(' ')[0].match(/[a-z]/gi) || []).filter((x) => (x === x.toUpperCase() ? 'w' : 'b') === c).map((x) => x.toLowerCase()).filter((x) => x !== 'k'); return s.length > 1 || (s.length === 1 && !'nb'.includes(s[0])); }

// ---------- the piece a pawn turns into ----------
export const promotes = (g, from, to) => { const p = g.get(from); return !!p && p.type === 'p' && (to[1] === '8' || to[1] === '1') && g.moves({ square: from, verbose: true }).some((m) => m.to === to); };
const PN = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' };
export function askPiece(color, host = document.querySelector('.bbox')) {
  return new Promise((res) => {
    const old = host.querySelector('.promo'); if (old) old.remove();
    const el = document.createElement('div'); el.className = 'promo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Choose the new piece');
    el.innerHTML = `<div class="promo-in"><span class="p-micro">Your pawn becomes a</span><div class="promo-row">${'qrbn'.split('').map((t) => `<button data-p="${t}" aria-label="${PN[t]}"><svg viewBox="0 0 45 45" class="${color === 'w' ? 'pw' : 'pb'}"><use href="#pc-${t}"/></svg><span>${PN[t]}</span></button>`).join('')}</div></div>`;
    const end = (v) => { el.remove(); removeEventListener('keydown', kd, true); res(v); };
    const kd = (e) => { const k = e.key.toLowerCase(); if (k === 'escape') { e.stopImmediatePropagation(); end(null); } else if ('qrbn'.includes(k) && k.length === 1) { e.stopImmediatePropagation(); end(k); } };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) end(b.dataset.p); else if (!e.target.closest('.promo-in')) end(null); });
    addEventListener('keydown', kd, true); host.appendChild(el); el.querySelector('button').focus({ preventScroll: true });
  });
}

// ---------- a draw offer to the computer ----------
// winForIt: its winning chance (0 to 100). It keeps playing when it stands better, or when the game has hardly begun.
export function acceptsDraw(winForIt, halfMoves, fen) {
  const few = (fen.split(' ')[0].match(/[a-z]/gi) || []).length <= 8;
  if (halfMoves < 30 && !few) return { yes: false, why: 'He declines: the game has hardly begun.' };
  if (winForIt > 54) return { yes: false, why: 'He declines: he likes his position.' };
  return { yes: true, why: 'He accepts. Draw agreed.' };
}
