// My Chess Mentor: opponent personalities (the Chessmaster idea, rebuilt on a human-like model). A personality is a
// rating for the human-like model (Maia-3), a randomness (how often it plays a less likely move), an attack style
// (leans toward or away from checks and captures) and an opening book: a player's own moves taken from their public
// games, or what real players at a rating play (Lichess database). Kept on this device (localStorage).
const KEY = 'mcm.personas.v1';
export const MIN_GAMES = 20, MIN_SEEN = 2, BOOK_PLIES = 16;

export const BUILT_IN = [
  { id: 'steady', name: 'Steady club player', elo: 1300, randomness: 0, attack: 0, note: 'Always plays the most typical move for its rating.' },
  { id: 'attacker', name: 'The attacker', elo: 1300, randomness: 0.4, attack: 1.5, note: 'Looks for checks and captures first, like a player who loves to attack.' },
  { id: 'defender', name: 'The defender', elo: 1300, randomness: 0.3, attack: -1.5, note: 'Avoids sharp play and keeps things solid.' },
  { id: 'wild', name: 'Wild card', elo: 1200, randomness: 1, attack: 0.5, note: 'Draws its moves from everything players of its rating might try, so no two games are alike.' },
];

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
export const mine = () => read();
export function all() { return [...BUILT_IN.map((p) => ({ ...p, kind: 'style' })), ...read(), ...GREATS]; }

// Famous players (data/greats, built by tools/build_greats.py from public game collections): their own opening moves
// from their games, then the human-like model with a style lean. Index first; each opening book only when picked.
let GREATS = [];
export const greats = () => GREATS;
export async function loadGreats() {
  if (GREATS.length) return GREATS;
  try { const r = await fetch('data/greats/index.json'); GREATS = (await r.json()).map((g) => ({ ...g, elo: 2600, note: `Plays ${g.name}'s own opening moves from ${g.games} games (${g.from} to ${g.to}) while a position came up in ${MIN_SEEN}+ of them, then the human-like model with a lean to this style. A model of the moves, not the real player's thinking.` })); }
  catch (e) { GREATS = []; }
  return GREATS;
}
export async function withBook(p) {
  if (!p || p.kind !== 'great' || p.book) return p;
  const r = await fetch(`data/greats/${p.id}.json`); p.book = await r.json(); return p;
}
export function get(id) { return all().find((p) => p.id === id) || null; }
export function save(p) { const L = read().filter((x) => x.id !== p.id); L.unshift(p); try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { throw new Error('Storage full: remove an old personality first.'); } return p; }
export function remove(id) { try { localStorage.setItem(KEY, JSON.stringify(read().filter((x) => x.id !== id))); } catch (e) { /* ignore */ } }

// Opening book from a player's games: for each sequence of moves they reached, the moves they chose next and how often.
// recs: compact game records (patterns_data.js). Only their own moves are stored; a line needs MIN_SEEN games.
export function bookFrom(recs) {
  const book = {};
  recs.forEach((r) => {
    const sans = r.first.split(' ').filter(Boolean).slice(0, BOOK_PLIES);
    sans.forEach((san, i) => { if ((i % 2 === 0) !== (r.col === 'w')) return; const key = sans.slice(0, i).join(' '); (book[key] = book[key] || {})[san] = (book[key][san] || 0) + 1; });
  });
  Object.keys(book).forEach((k) => { const n = Object.values(book[k]).reduce((a, b) => a + b, 0); if (n < MIN_SEEN) delete book[k]; });
  return book;
}
// A simulation of a player: needs MIN_GAMES games. Rating: their latest rated rating in the time control they play most,
// moved to the model's scale (Lichess blitz) with the usual rule of thumb (+150, the middle of 100 to 200).
export function fromPlayer(user, recs) {
  if (recs.length < MIN_GAMES) throw new Error(`Only ${recs.length} games for ${user}; a simulation needs ${MIN_GAMES} or more.`);
  const rated = recs.filter((r) => r.rated && r.tc !== 'daily').sort((a, b) => b.t - a.t);
  const counts = {}; rated.forEach((r) => { counts[r.tc] = (counts[r.tc] || 0) + 1; });
  const tc = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const last = tc ? rated.find((r) => r.tc === tc[0]).me : (recs[0] || {}).me || 1200;
  const w = recs.filter((r) => r.col === 'w').length, b = recs.length - w;
  const off = /@lichess$/.test(user) ? 0 : 150;   // Lichess ratings are already on the model's scale
  return { id: 'player-' + user, kind: 'player', name: `Simulation of ${user}`, user, elo: Math.max(600, Math.min(2600, last + off)), source: `${tc ? tc[0] : 'all'} rating ${last}${off ? ' + ' + off : ' (Lichess scale)'}`, randomness: 0.5, attack: 0, book: bookFrom(recs), games: recs.length, gamesW: w, gamesB: b, built: Date.now(),
    note: `Plays ${user}'s own opening moves from ${recs.length} games (${w} as White, ${b} as Black) while a position was reached in ${MIN_SEEN}+ of them, then the human-like model at ${Math.max(600, Math.min(2600, last + off))}.` };
}

const weighted = (pairs) => { const n = pairs.reduce((s, p) => s + p[1], 0); let r = Math.random() * n; for (const [m, c] of pairs) { r -= c; if (r <= 0) return m; } return pairs[0][0]; };
export function bookMove(persona, history) {
  if (!persona.book) return null;
  const e = persona.book[history.join(' ')]; if (!e) return null;
  return weighted(Object.entries(e));
}
// What real players at a rating play here (Lichess database explorer). Returns a SAN or null.
export async function explorerMove(fen, elo) {
  const bands = [400, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500], b = bands.reduce((p, x) => (x <= elo ? x : p), 400);
  try {
    const r = await fetch(`https://explorer.lichess.ovh/lichess?variant=standard&speeds=blitz,rapid,classical&ratings=${b}&moves=12&topGames=0&recentGames=0&fen=${encodeURIComponent(fen)}`);
    if (!r.ok) return null; const d = await r.json();
    const pairs = d.moves.map((m) => [m.san, m.white + m.draws + m.black]).filter((p) => p[1] > 0);
    if (pairs.reduce((s, p) => s + p[1], 0) < 20) return null;
    return weighted(pairs);
  } catch (e) { return null; }
}
// Style on top of the model's prediction: attack leans toward checks and captures, randomness flattens the choice.
export function styled(pred, persona) {
  const a = persona.attack || 0, T = persona.randomness || 0;
  const scored = pred.moves.map((m) => ({ ...m, w: m.p * Math.exp(a * ((/\+|#/.test(m.san) ? 1 : 0) + (/x/.test(m.san) ? 0.7 : 0))) }));
  if (T <= 0) return scored.sort((x, y) => y.w - x.w)[0];
  const pw = scored.map((m) => [m, Math.pow(m.w, 1 / Math.max(0.15, T))]);
  return weighted(pw);
}

// Openings to practise against: the defining moves of each (standard theory). Built list, grouped by first move.
export const GYM = [
  ['Sicilian Defense', 'e4 c5'], ['French Defense', 'e4 e6'], ['Caro-Kann Defense', 'e4 c6'], ['Scandinavian Defense', 'e4 d5'],
  ['Pirc Defense', 'e4 d6 d4 Nf6'], ['Modern Defense', 'e4 g6'], ["Alekhine's Defense", 'e4 Nf6'], ['Petrov Defense', 'e4 e5 Nf3 Nf6'],
  ['Philidor Defense', 'e4 e5 Nf3 d6'], ['Italian Game', 'e4 e5 Nf3 Nc6 Bc4'], ['Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5'], ['Scotch Game', 'e4 e5 Nf3 Nc6 d4'],
  ['Ponziani Opening', 'e4 e5 Nf3 Nc6 c3'], ["King's Gambit", 'e4 e5 f4'], ['Vienna Game', 'e4 e5 Nc3'], ['Four Knights Game', 'e4 e5 Nf3 Nc6 Nc3 Nf6'],
  ["Queen's Gambit", 'd4 d5 c4'], ['Slav Defense', 'd4 d5 c4 c6'], ['London System', 'd4 d5 Bf4'], ["King's Indian Defense", 'd4 Nf6 c4 g6 Nc3 Bg7'],
  ['Nimzo-Indian Defense', 'd4 Nf6 c4 e6 Nc3 Bb4'], ['Grunfeld Defense', 'd4 Nf6 c4 g6 Nc3 d5'], ['Dutch Defense', 'd4 f5'], ['Benoni Defense', 'd4 Nf6 c4 c5'],
  ['English Opening', 'c4'], ['Reti Opening', 'Nf3 d5 c4'], ["Bird's Opening", 'f4'], ['Englund Gambit', 'd4 e5'],
];
