// My Chess Mentor: game review. Analyses every position, labels every move, finds key moments.
// Labels and thresholds are our own (based on Lichess's public win-chance method).
import { winPct } from './engine.js';

export const LABELS = {
  only: { name: 'Only move', note: 'The one move that kept your position together', cls: 'k-only', col: '#2a7fb8' },
  best: { name: 'Best', note: "The engine's first choice", cls: 'k-best', col: '#2f7d5b' },
  good: { name: 'Good', note: 'Kept almost all of your chances', cls: 'k-good', col: '#8aa58f' },
  inacc: { name: 'Inaccuracy', note: 'Gave away a little (5 to 10 points of win chance)', cls: 'k-inacc', col: '#d1a02a' },
  mistake: { name: 'Mistake', note: 'Gave away a lot (10 to 20 points)', cls: 'k-mistake', col: '#d0702c' },
  missed: { name: 'Missed chance', note: 'Your opponent slipped and you did not take it', cls: 'k-missed', col: '#8a5cb8' },
  blunder: { name: 'Blunder', note: 'Gave away the game (20 points or more)', cls: 'k-blunder', col: '#b8432f' },
};

// Positions from a finished chess.js game: [{fen, san, uci, color}] per move, plus the start fen.
export function positions(game) {
  const hist = game.history({ verbose: true });
  const g = new Chess();
  const start = g.fen();
  const moves = hist.map((m) => {
    const fenBefore = g.fen();
    g.move(m.san);
    return { fenBefore, fenAfter: g.fen(), san: m.san, uci: m.from + m.to + (m.promotion || ''), color: m.color, from: m.from, to: m.to };
  });
  return { start, moves, end: g };
}

function finalLine(g) {
  if (g.in_checkmate()) return { kind: 'mate', value: g.turn() === 'w' ? -1 : 1, pv: [] , mated: true };
  if (g.in_draw() || g.in_stalemate()) return { kind: 'cp', value: 0, pv: [] };
  return null;
}

// Run the review. onProgress(done, total). Returns a review object you can store.
export async function review(engine, game, depth, onProgress) {
  const { start, moves, end } = positions(game);
  const fens = [start, ...moves.map((m) => m.fenAfter)];
  const evals = [];
  for (let i = 0; i < fens.length; i++) {
    const last = i === fens.length - 1 ? finalLine(end) : null;
    if (last) evals.push({ lines: [last] });
    else evals.push(await engine.analyse(fens[i], { depth, multipv: 2 }));
    if (onProgress) onProgress(i + 1, fens.length);
  }
  const rows = moves.map((m, i) => {
    const sign = m.color === 'w' ? 1 : -1;
    const side = (w) => (sign > 0 ? w : 100 - w);
    const b = evals[i].lines, a = evals[i + 1].lines;
    const before = side(winPct(b[0]));
    const after = side(winPct(a[0]));
    const loss = Math.max(0, before - after);
    const isBest = b[0] && b[0].pv[0] === m.uci;
    const gap = b[1] ? side(winPct(b[0])) - side(winPct(b[1])) : 0;
    let key;
    if (loss >= 20) key = 'blunder';
    else if (loss >= 10) key = 'mistake';
    else if (loss >= 5) key = 'inacc';
    else if (isBest && gap >= 20 && before < 97) key = 'only';
    else if (isBest || loss < 1) key = 'best';
    else key = 'good';
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
    return { ...m, i, before, after, loss, key, acc, bestUci: b[0] ? b[0].pv[0] : null, bestPv: b[0] ? b[0].pv : [], evalBefore: b[0], evalAfter: a[0] };
  });
  // Missed chance: the opponent's previous move was a mistake or blunder, and this move gave 10+ back.
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    if (prev && (prev.key === 'mistake' || prev.key === 'blunder') && r.loss >= 10 && r.before >= 60) r.key = 'missed';
  });
  const accuracy = (c) => {
    const xs = rows.filter((r) => r.color === c).map((r) => r.acc);
    return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
  };
  const counts = (c) => {
    const o = {};
    Object.keys(LABELS).forEach((k) => (o[k] = 0));
    rows.filter((r) => r.color === c).forEach((r) => o[r.key]++);
    return o;
  };
  const curve = evals.map((e) => winPct(e.lines[0]));
  return { depth, rows, curve, evals: evals.map((e) => e.lines[0] || null), acc: { w: accuracy('w'), b: accuracy('b') }, counts: { w: counts('w'), b: counts('b') } };
}

export function keyMoments(rv, color) {
  return rv.rows.filter((r) => r.color === color && ['blunder', 'mistake', 'missed', 'only'].includes(r.key));
}

// Turn a uci line into SAN from a fen. Stops at the first move it cannot play.
export function pvSan(fen, pv, n = 6) {
  const g = new Chess(fen);
  const out = [];
  for (const u of pv.slice(0, n)) {
    const m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    if (!m) break;
    out.push(m.san);
  }
  return out;
}

// Plain-words note for one move (P1 version; the full coach comes in P3).
export function explain(r) {
  const parts = [];
  const pct = (x) => x.toFixed(2) + '%';
  const L = LABELS[r.key];
  parts.push(L.name + ': ' + L.note + '.');
  parts.push('Your winning chances went from ' + pct(r.before) + ' to ' + pct(r.after) + '.');
  if (r.evalAfter && r.evalAfter.kind === 'mate') {
    const forYou = (r.evalAfter.value > 0) === (r.color === 'w');
    if (!forYou && !r.evalAfter.mated) parts.push('This allows mate in ' + Math.abs(r.evalAfter.value) + '.');
  }
  if (r.evalBefore && r.evalBefore.kind === 'mate' && (r.evalBefore.value > 0) === (r.color === 'w') && r.key !== 'best' && r.key !== 'only') {
    parts.push('You had mate in ' + Math.abs(r.evalBefore.value) + '.');
  }
  return parts.join(' ');
}
