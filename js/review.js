// My Chess Mentor: game review. Checks every position with Stockfish (3 lines), labels every move,
// reads the clock from the PGN, and picks the key moments. Labels and thresholds are our own,
// built on the public Lichess win-chance formula. Thresholds: 5 inaccuracy, 10 mistake, 20 blunder
// (points of win chance; more lenient than Lichess's 15, closer to how big sites treat lower ratings).
import { winPct } from './engine.js';

export const VERSION = 2;
export const LABELS = {
  best: { name: 'Best', note: "The engine's first choice" },
  only: { name: 'Only move', note: 'The one move that kept your position together' },
  good: { name: 'Good', note: 'Kept almost all of your chances' },
  inacc: { name: 'Inaccuracy', note: 'Gave away a little (5 to 10 points of win chance)' },
  mistake: { name: 'Mistake', note: 'Gave away a lot (10 to 20 points)' },
  blunder: { name: 'Blunder', note: 'Gave away the game (20 points or more)' },
  missed: { name: 'Missed chance', note: 'You were winning and let it go, or did not punish a mistake' },
};

// Time spent per half-move from chess.com style [%clk h:mm:ss] comments. Returns [] if the PGN has no clocks.
export function clocks(pgn) {
  const tc = (pgn.match(/\[TimeControl "(\d+)(?:\+(\d+))?"\]/) || []);
  const base = +tc[1] || 0, inc = +tc[2] || 0;
  const cl = [...pgn.matchAll(/\[%clk (\d+):(\d+):([\d.]+)\]/g)].map((m) => +m[1] * 3600 + +m[2] * 60 + +m[3]);
  if (!cl.length || !base) return [];
  const prev = { 0: base, 1: base };
  return cl.map((t, i) => { const s = Math.max(0, prev[i % 2] - t + (i > 1 ? inc : 0)); prev[i % 2] = t; return +s.toFixed(1); });
}

function finalLine(g) {
  if (g.in_checkmate()) return { kind: 'mate', value: g.turn() === 'w' ? -1 : 1, pv: [], mated: true };
  if (g.in_draw() || g.in_stalemate()) return { kind: 'cp', value: 0, pv: [] };
  return null;
}
const short = (l) => (l ? { kind: l.kind, value: l.value, pv: (l.pv || []).slice(0, 8), mated: l.mated } : null);
export function scoreText(l) {
  if (!l) return '';
  if (l.mated) return 'Mate';
  if (l.kind === 'mate') return (l.value > 0 ? '#' : '#-') + Math.abs(l.value);
  const p = l.value / 100; return (p > 0 ? '+' : '') + p.toFixed(2);
}

function walk(game) {
  const hist = game.history({ verbose: true });
  const from = game.header().FEN, g = from ? new Chess(from) : new Chess(), fens = [g.fen()], moves = [];
  hist.forEach((m) => { const fb = g.fen(); g.move(m.san); moves.push({ fenBefore: fb, fenAfter: g.fen(), san: m.san, uci: m.from + m.to + (m.promotion || ''), color: m.color, from: m.from, to: m.to }); fens.push(g.fen()); });
  return { g, fens, moves };
}
export async function review(engine, game, pgn, depth, onProgress) {
  const { g, fens } = walk(game), evals = [];
  for (let i = 0; i < fens.length; i++) {
    const last = i === fens.length - 1 ? finalLine(g) : null;
    evals.push(last ? { lines: [last] } : await engine.analyse(fens[i], { depth, multipv: 3 }));
    if (onProgress) onProgress(i + 1, fens.length);
  }
  return build(game, pgn, evals, depth);
}
// Labels and rows from a list of engine results (one per position). Separate so it can be tested without an engine.
export function build(game, pgn, evals, depth) {
  const { moves } = walk(game);
  const spent = clocks(pgn);
  const rows = moves.map((m, i) => {
    const side = (w) => (m.color === 'w' ? w : 100 - w);
    const b = evals[i].lines, a = evals[i + 1].lines;
    const before = side(winPct(b[0])), after = side(winPct(a[0])), loss = Math.max(0, before - after);
    const isBest = b[0] && b[0].pv[0] === m.uci;
    const gap = b[1] ? before - side(winPct(b[1])) : 0;
    const mateAgainst = a[0] && a[0].kind === 'mate' && !a[0].mated && (a[0].value > 0) !== (m.color === 'w');
    let key;
    if (loss >= 20) key = 'blunder';
    else if (loss >= 10) key = 'mistake';
    else if (loss >= 5) key = 'inacc';
    else if (isBest && gap >= 20 && before < 97) key = 'only';
    else if (isBest || loss < 1) key = 'best';
    else key = 'good';
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
    return { ...m, i, before, after, loss, key, acc, mateAgainst, spent: spent[i] ?? null,
      wb: winPct(b[0]), wa: winPct(a[0]), eb: scoreText(b[0]), ea: scoreText(a[0]),
      lines: b.map(short), reply: short(a[0]) };
  });
  // Missed chance: you were winning (70%+) and gave 20+ points back soon after the opponent handed it to you,
  // or the opponent's last move was a mistake and you gave 10+ back.
  rows.forEach((r, i) => {
    if (r.loss >= 20 && !r.mateAgainst && r.before >= 70 && i >= 4 && rows[i - 4].before < 50) r.key = 'missed';
    else if (rows[i - 1] && ['mistake', 'blunder'].includes(rows[i - 1].key) && r.loss >= 10 && r.before >= 60 && r.key !== 'blunder') r.key = 'missed';
  });
  const curve = evals.map((e) => winPct(e.lines[0]));
  return { v: VERSION, depth, rows, curve, hasClock: spent.length > 0 };
}

export function accuracy(rv, c, from = 0, to = 1e9) {
  const xs = rv.rows.filter((r) => r.color === c && r.i >= from && r.i < to).map((r) => r.acc);
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
}

// Your key moments: errors first by size (up to 8), inaccuracies to reach at least 4, plus up to 3 only-moves; game order.
// (Remy 2026-12-15: more moments.) Every other move is still explained in the move panel of Review.
export function keyMoments(rv, c) {
  const mine = rv.rows.filter((r) => r.color === c);
  const errs = mine.filter((r) => ['blunder', 'mistake', 'missed'].includes(r.key)).sort((a, b) => b.loss - a.loss).slice(0, 8);
  const extra = errs.length < 4 ? mine.filter((r) => r.key === 'inacc').sort((a, b) => b.loss - a.loss).slice(0, 4 - errs.length) : [];
  const good = mine.filter((r) => r.key === 'only').slice(0, 3);
  return [...errs, ...extra, ...good].sort((a, b) => a.i - b.i).map((r) => r.i);
}
export const isError = (r) => ['blunder', 'mistake', 'missed', 'inacc'].includes(r.key);
