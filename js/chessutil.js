// My Chess Mentor: small chess helpers on top of chess.js 0.10.3 (global Chess).
// Attack maps, material, loose pieces and line playback. Every fact the coach states is computed here.
export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const SIDE = { w: 'White', b: 'Black' };
const F = 'abcdefgh';
const at = (f, r) => (f >= 0 && f < 8 && r >= 1 && r <= 8 ? F[f] + r : null);

export function boardMap(fen) {
  const m = {};
  fen.split(' ')[0].split('/').forEach((row, ri) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += +ch;
      else { m[F[f] + (8 - ri)] = { t: ch.toLowerCase(), c: ch === ch.toUpperCase() ? 'w' : 'b' }; f++; }
    }
  });
  return m;
}

// Squares the piece on s attacks (a sliding piece stops on the first occupied square, which it attacks or defends).
export function attacksFrom(m, s) {
  const p = m[s]; if (!p) return [];
  const f = F.indexOf(s[0]), r = +s[1], out = [];
  const ray = (df, dr) => { let x = f + df, y = r + dr; for (;;) { const t = at(x, y); if (!t) break; out.push(t); if (m[t]) break; x += df; y += dr; } };
  const steps = (list) => list.forEach(([a, b]) => { const t = at(f + a, r + b); if (t) out.push(t); });
  if (p.t === 'p') { const d = p.c === 'w' ? 1 : -1; steps([[-1, d], [1, d]]); }
  else if (p.t === 'n') steps([[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]);
  else if (p.t === 'k') steps([[1, 1], [1, 0], [1, -1], [0, 1], [0, -1], [-1, 1], [-1, 0], [-1, -1]]);
  else {
    const diag = [[1, 1], [1, -1], [-1, 1], [-1, -1]], line = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    (p.t === 'b' ? diag : p.t === 'r' ? line : diag.concat(line)).forEach(([a, b]) => ray(a, b));
  }
  return out;
}
export const attackers = (m, target, color) => Object.keys(m).filter((s) => m[s].c === color && attacksFrom(m, s).includes(target));
export const opp = (c) => (c === 'w' ? 'b' : 'w');
export const material = (m, c) => Object.values(m).filter((p) => p.c === c).reduce((a, p) => a + VAL[p.t], 0);
export const balance = (fen, c) => { const m = boardMap(fen); return material(m, c) - material(m, opp(c)); };

// Pieces of colour c that are attacked and either have no defender or are attacked by a cheaper piece.
export function loose(m, c) {
  return Object.keys(m).filter((s) => m[s].c === c && m[s].t !== 'k').filter((s) => {
    const a = attackers(m, s, opp(c)); if (!a.length) return false;
    const d = attackers(m, s, c);
    return !d.length || a.some((x) => VAL[m[x].t] < VAL[m[s].t]);
  });
}

// Play a list of UCI moves from a FEN. Returns [{fen, san, uci, mv}] and stops at the first illegal move.
export function playLine(fen, pv, n = 8) {
  const g = new Chess(fen), out = [];
  for (const u of (pv || []).slice(0, n)) {
    const mv = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    if (!mv) break;
    out.push({ fen: g.fen(), san: mv.san, uci: u, mv });
  }
  return out;
}

// "7... Nf6 8. d3 Be7" from a FEN and SAN list.
export function lineText(fen, sans) {
  const parts = fen.split(' '); let n = +parts[5], white = parts[1] === 'w';
  return sans.map((s, i) => { const t = (white ? n + '. ' : i === 0 ? n + '... ' : '') + s; if (!white) n++; white = !white; return t; }).join(' ');
}
export const moveNo = (i) => Math.floor(i / 2) + 1 + (i % 2 ? '...' : '.');
export const kingSq = (m, c) => Object.keys(m).find((s) => m[s].t === 'k' && m[s].c === c);
export const castled = (m, c) => { const k = kingSq(m, c); return !!k && ['g', 'c', 'b', 'h'].includes(k[0]) && k[1] === (c === 'w' ? '1' : '8'); };
export const fsq = (c) => (c === 'w' ? 'f2' : 'f7');
