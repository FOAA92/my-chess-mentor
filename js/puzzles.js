// My Chess Mentor: puzzles. 9,177 puzzles from the Lichess puzzle database (CC0) ship with the app in 200-point
// rating bands, loaded only when needed. Your puzzle rating moves like Elo. Puzzle of the day comes from Lichess.
const KEY = 'mcm.puzzles.v1', BAND = 200;
let index = null; const bands = {};
const read = () => { try { return Object.assign({ rating: 1200, played: 0, won: 0, seen: {}, recent: [], rush: { best3: 0, best5: 0 } }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { rating: 1200, played: 0, won: 0, seen: {}, recent: [], rush: { best3: 0, best5: 0 } }; } };
export const state = read();
export function save() { const k = Object.keys(state.seen); if (k.length > 6000) k.slice(0, k.length - 6000).forEach((x) => delete state.seen[x]); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full */ } }

export async function loadIndex() { if (!index) index = await (await fetch('data/puzzles/index.json')).json(); return index; }
async function band(b) { if (!bands[b]) bands[b] = fetch(`data/puzzles/band_${b}.json`).then((r) => r.json()).catch((e) => { delete bands[b]; throw e; }); return bands[b]; }
export const THEME_NAMES = { mix: 'Mixed', mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', fork: 'Fork', pin: 'Pin', skewer: 'Skewer', hangingPiece: 'Hanging piece', discoveredAttack: 'Discovered attack', doubleCheck: 'Double check', sacrifice: 'Sacrifice', deflection: 'Deflection', attraction: 'Attraction', backRankMate: 'Back rank mate', smotheredMate: 'Smothered mate', trappedPiece: 'Trapped piece', xRayAttack: 'X-ray attack', intermezzo: 'In-between move', capturingDefender: 'Remove the defender', zugzwang: 'Zugzwang', promotion: 'Promotion', defensiveMove: 'Defend', quietMove: 'Quiet move', endgame: 'Endgame', rookEndgame: 'Rook endgame', pawnEndgame: 'Pawn endgame', opening: 'Opening', middlegame: 'Middlegame', kingsideAttack: 'Kingside attack', exposedKing: 'Exposed king', advancedPawn: 'Advanced pawn', crushing: 'Crushing', advantage: 'Advantage', mate: 'Checkmate', short: 'Short', long: 'Long', veryLong: 'Very long', oneMove: 'One move' };
export const THEME_MENU = ['mix', 'mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'hangingPiece', 'discoveredAttack', 'sacrifice', 'deflection', 'attraction', 'backRankMate', 'trappedPiece', 'capturingDefender', 'intermezzo', 'defensiveMove', 'quietMove', 'promotion', 'endgame', 'rookEndgame', 'pawnEndgame', 'zugzwang', 'opening'];
const toObj = (r) => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].map((i) => index.themes[i]) });

// A puzzle near a target rating, not seen before, optionally of one theme. Looks in nearby bands if needed.
export async function pick(target, theme = 'mix', avoid = state.seen) {
  await loadIndex();
  const keys = Object.keys(index.bands).map(Number).sort((a, b) => Math.abs(a + 100 - target) - Math.abs(b + 100 - target));
  const ti = theme === 'mix' ? -1 : index.themes.indexOf(theme); if (theme !== 'mix' && ti < 0) return null;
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
export const target = (level) => (level === 'easy' ? state.rating - 200 : level === 'hard' ? state.rating + 200 : /^\d+$/.test(level) ? +level : state.rating);
export function solvedToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return state.recent.filter((x) => x.t >= d.getTime()); }

// Skills: a rating of its own for each kind of tactic, moved by the first try at every puzzle, so weak spots show.
export const SKILLS = {
  mate: ['Checkmates', ['mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'smotheredMate', 'mate']], double: ['Forks and double attacks', ['fork', 'discoveredAttack', 'doubleCheck']],
  lines: ['Pins and skewers', ['pin', 'skewer', 'xRayAttack']], loose: ['Loose and trapped pieces', ['hangingPiece', 'trappedPiece', 'capturingDefender']],
  deep: ['Sacrifices and quiet ideas', ['sacrifice', 'deflection', 'attraction', 'interference', 'intermezzo', 'clearance', 'quietMove']], guard: ['Defending', ['defensiveMove', 'equality']],
  ends: ['Endings and promotion', ['endgame', 'rookEndgame', 'pawnEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame', 'zugzwang', 'promotion', 'advancedPawn']] };
export const skillsOf = (p) => Object.keys(SKILLS).filter((k) => SKILLS[k][1].some((t) => p.themes.includes(t)));
export function skill(p, won) {
  const S = (state.skills ||= {}), d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  skillsOf(p).forEach((k) => { const s = (S[k] ||= { r: state.rating, s: state.rating, n: 0, h: [] }), K = s.n < 15 ? 40 : 24, E = 1 / (1 + 10 ** ((p.rating - s.r) / 400)); s.r += K * ((won ? 1 : 0) - E); s.n++; const l = s.h[s.h.length - 1]; if (l && l[0] === day) l[1] = +s.r.toFixed(2); else s.h.push([day, +s.r.toFixed(2)]); s.h = s.h.slice(-120); }); save();
}
// The skill to work on: the lowest one with at least 6 tries; before that, the one with the fewest tries.
export function weakest() { const S = state.skills || {}, K = Object.keys(SKILLS), un = K.filter((k) => !S[k] || S[k].n < 6).sort((a, b) => ((S[a] || {}).n || 0) - ((S[b] || {}).n || 0)); const seen = K.filter((k) => S[k] && S[k].n >= 6).sort((a, b) => S[a].r - S[b].r); return seen.length >= 3 ? seen[0] : un[0] || seen[0]; }
export async function pickSkill(k, target) { const L = SKILLS[k][1].filter((t) => THEME_NAMES[t] || t === 'equality').sort(() => Math.random() - 0.5); for (const t of L) { const p = await pick(target, t); if (p && Math.abs(p.rating - target) < 350) return p; } return pick(target); }
// Sets you repeat until you know them by heart (the same puzzles, round after round, faster every time).
export async function makeSet(n, theme, target) { const out = [], av = { ...state.seen }; for (let i = 0; i < n; i++) { const p = await pick(target, theme, av); if (!p) break; av[p.id] = 1; out.push(p); } if (!out.length) return null; const s = { id: 's' + Date.now().toString(36), name: `${THEME_NAMES[theme]}, level ${target.toFixed(2)}`, p: out, rounds: [], cur: null }; (state.sets ||= []).unshift(s); state.sets = state.sets.slice(0, 12); save(); return s; }

// Lichess puzzle of the day, turned into the same shape: fen before the opponent's move, then the moves.
export async function daily() {
  const d = await (await fetch('https://lichess.org/api/puzzle/daily', { headers: { Accept: 'application/json' } })).json();
  const g = new Chess(); g.load_pgn(d.game.pgn, { sloppy: true });
  const h = g.history({ verbose: true }), last = h[h.length - 1]; g.undo();
  return { id: d.puzzle.id, fen: g.fen(), moves: [last.from + last.to + (last.promotion || ''), ...d.puzzle.solution], rating: d.puzzle.rating, themes: d.puzzle.themes, daily: true };
}
