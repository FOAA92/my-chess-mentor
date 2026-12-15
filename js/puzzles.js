// My Chess Mentor: puzzles. 9,177 puzzles from the Lichess puzzle database (CC0) ship with the app in 200-point
// rating bands, loaded only when needed. Your puzzle rating moves like Elo. Puzzle of the day comes from Lichess.
const KEY = 'mcm.puzzles.v1', BAND = 200;
let index = null; const bands = {};
const read = () => { try { return Object.assign({ rating: 1200, played: 0, won: 0, seen: {}, recent: [], rush: { best3: 0, best5: 0 } }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { rating: 1200, played: 0, won: 0, seen: {}, recent: [], rush: { best3: 0, best5: 0 } }; } };
export const state = read();
export function save() { const k = Object.keys(state.seen); if (k.length > 6000) k.slice(0, k.length - 6000).forEach((x) => delete state.seen[x]); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full */ } }

export async function loadIndex() { if (!index) index = await (await fetch('data/puzzles/index.json')).json(); return index; }
async function band(b) { if (!bands[b]) bands[b] = fetch(`data/puzzles/band_${b}.json`).then((r) => r.json()); return bands[b]; }
export const THEME_NAMES = { mix: 'Mixed', mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', fork: 'Fork', pin: 'Pin', skewer: 'Skewer', hangingPiece: 'Hanging piece', discoveredAttack: 'Discovered attack', doubleCheck: 'Double check', sacrifice: 'Sacrifice', deflection: 'Deflection', attraction: 'Attraction', backRankMate: 'Back rank mate', smotheredMate: 'Smothered mate', trappedPiece: 'Trapped piece', xRayAttack: 'X-ray attack', intermezzo: 'In-between move', capturingDefender: 'Remove the defender', zugzwang: 'Zugzwang', promotion: 'Promotion', defensiveMove: 'Defend', quietMove: 'Quiet move', endgame: 'Endgame', rookEndgame: 'Rook endgame', pawnEndgame: 'Pawn endgame', opening: 'Opening', middlegame: 'Middlegame', kingsideAttack: 'Kingside attack', exposedKing: 'Exposed king', advancedPawn: 'Advanced pawn', crushing: 'Crushing', advantage: 'Advantage', mate: 'Checkmate', short: 'Short', long: 'Long', veryLong: 'Very long', oneMove: 'One move' };
export const THEME_MENU = ['mix', 'mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'hangingPiece', 'discoveredAttack', 'sacrifice', 'deflection', 'attraction', 'backRankMate', 'trappedPiece', 'capturingDefender', 'intermezzo', 'defensiveMove', 'quietMove', 'promotion', 'endgame', 'rookEndgame', 'pawnEndgame', 'zugzwang', 'opening'];
const toObj = (r) => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].map((i) => index.themes[i]) });

// A puzzle near a target rating, not seen before, optionally of one theme. Looks in nearby bands if needed.
export async function pick(target, theme = 'mix', avoid = state.seen) {
  await loadIndex();
  const keys = Object.keys(index.bands).map(Number).sort((a, b) => Math.abs(a + 100 - target) - Math.abs(b + 100 - target));
  const ti = theme === 'mix' ? -1 : index.themes.indexOf(theme);
  for (let spread = 1; spread <= keys.length; spread++) {
    for (const b of keys.slice(0, spread)) {
      const list = (await band(b)).filter((r) => !avoid[r[0]] && (ti < 0 || r[4].includes(ti)) && Math.abs(r[3] - target) <= 150 * spread);
      if (list.length) return toObj(list[Math.floor(Math.random() * list.length)]);
    }
  }
  return null;
}
// Elo-style update. New players move faster (K 40), settling to K 20 after 100 puzzles.
export function rate(p, won) {
  const K = state.played < 30 ? 40 : state.played < 100 ? 28 : 20, E = 1 / (1 + 10 ** ((p.rating - state.rating) / 400));
  const delta = K * ((won ? 1 : 0) - E); state.rating += delta; state.played++; if (won) state.won++;
  state.seen[p.id] = won ? 1 : -1; state.recent.unshift({ id: p.id, r: p.rating, won, d: delta, t: Date.now() }); state.recent = state.recent.slice(0, 50); save();
  return delta;
}
export function solvedToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return state.recent.filter((x) => x.t >= d.getTime()); }

// Lichess puzzle of the day, turned into the same shape: fen before the opponent's move, then the moves.
export async function daily() {
  const d = await (await fetch('https://lichess.org/api/puzzle/daily', { headers: { Accept: 'application/json' } })).json();
  const g = new Chess(); g.load_pgn(d.game.pgn, { sloppy: true });
  const h = g.history({ verbose: true }), last = h[h.length - 1]; g.undo();
  return { id: d.puzzle.id, fen: g.fen(), moves: [last.from + last.to + (last.promotion || ''), ...d.puzzle.solution], rating: d.puzzle.rating, themes: d.puzzle.themes, daily: true };
}
