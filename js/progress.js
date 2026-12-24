// My Chess Mentor: progress for each profile. Points for real practice, a daily goal, a streak with freezes, and badges.
// Research (2026-12-16): streaks keep people practising better than badges do; a streak freeze removes the "all is
// lost" moment that makes people quit; milestone celebrations help. So: points only for real work (no points for
// opening a page), a small daily goal, freezes earned by practising, and badges as a bonus, not the core.
// Stored in localStorage mcm.progress.v1 (per profile, like every mcm. key).
const KEY = 'mcm.progress.v1', DAY = 86400000;
export const POINTS = { task: 3, lesson: 10, puzzle: 2, line: 2, game: 5, win: 3, review: 10, mini: 1 };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '') || null; } catch (e) { return null; } };
let P = read() || { goal: 20, days: {}, freezes: 0, used: [], c: {}, badges: {}, best: {}, kids: false };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* not saved */ } };
export const reload = () => { P = read() || { goal: 20, days: {}, freezes: 0, used: [], c: {}, badges: {}, best: {}, kids: false }; };
const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const state = () => P;
export const today = () => P.days[dayKey()] || 0;
export function setGoal(n) { P.goal = n; save(); }
export function setKids(on) { P.kids = !!on; save(); }

// The streak: days in a row that met the goal. A missed day is covered by a freeze if one is banked (max 2);
// a freeze is earned at every 7 days of streak. Today counts once the goal is met; until then the streak is
// still alive from yesterday.
export function streak() {
  let n = 0, t = Date.now();
  const met = (k) => (P.days[k] || 0) >= P.goal || P.used.includes(k);
  if (met(dayKey(t))) n++;
  for (let i = 1; i < 3650; i++) { const k = dayKey(t - i * DAY); if (met(k)) n++; else break; }
  return n;
}
function useFreezes() {   // cover yesterday (and the day before) with banked freezes, once, when the app opens
  for (let i = 2; i >= 1; i--) {
    const k = dayKey(Date.now() - i * DAY), prev = dayKey(Date.now() - (i + 1) * DAY);
    const missed = (P.days[k] || 0) < P.goal && !P.used.includes(k), alive = (P.days[prev] || 0) >= P.goal || P.used.includes(prev);
    if (missed && alive && P.freezes > 0) { P.freezes--; P.used.push(k); }
  }
  P.used = P.used.slice(-30); save();
}
useFreezes();

// Every practice event comes through here: add(kind, n, extra). Returns what happened so the app can celebrate.
export function add(kind, n = 1, extra = {}) {
  const pts = (POINTS[kind] || 0) * n, k = dayKey(), before = P.days[k] || 0, sBefore = streak();
  P.days[k] = before + pts; P.c[kind] = (P.c[kind] || 0) + n;
  Object.entries(extra).forEach(([a, b]) => { if (typeof b === 'number') P.c[a] = (P.c[a] || 0) + b; else if (b === true) P.c[a] = (P.c[a] || 0) + 1; });
  const out = { pts, goalMet: before < P.goal && P.days[k] >= P.goal, streak: streak(), badges: [] };
  if (out.goalMet && out.streak > sBefore && out.streak % 7 === 0 && P.freezes < 2) { P.freezes++; out.freeze = true; }
  BADGES.forEach((b) => { if (!P.badges[b.id] && b.test(P, out.streak)) { P.badges[b.id] = Date.now(); out.badges.push(b); } });
  const ks = Object.keys(P.days).sort(); if (ks.length > 400) ks.slice(0, ks.length - 400).forEach((x) => delete P.days[x]);
  save(); return out;
}
export function best(game, score) { const b = P.best[game] || 0; if (score > b) { P.best[game] = score; save(); return true; } return false; }
export const bestOf = (game) => P.best[game] || 0;
export function week() { const out = []; for (let i = 6; i >= 0; i--) { const t = Date.now() - i * DAY, k = dayKey(t); out.push({ k, d: new Date(t).toLocaleDateString(undefined, { weekday: 'short' }), pts: P.days[k] || 0, frozen: P.used.includes(k) }); } return out; }

// Badges: milestones for real practice. Plain names (Remy's rule).
export const BADGES = [
  { id: 'first-lesson', name: 'First lesson', why: 'Finish one Academy lesson.', test: (p) => (p.c.lesson || 0) >= 1 },
  { id: 'lessons-10', name: 'Ten lessons', why: 'Finish 10 Academy lessons.', test: (p) => (p.c.lesson || 0) >= 10 },
  { id: 'lessons-30', name: 'Thirty lessons', why: 'Finish 30 Academy lessons.', test: (p) => (p.c.lesson || 0) >= 30 },
  { id: 'clean-5', name: 'Clean five', why: 'Finish 5 lessons without a miss.', test: (p) => (p.c.clean || 0) >= 5 },
  { id: 'session-1', name: 'First session', why: 'Finish one daily session.', test: (p) => (p.c.sessions || 0) >= 1 },
  { id: 'session-20', name: 'Twenty sessions', why: 'Finish 20 daily sessions.', test: (p) => (p.c.sessions || 0) >= 20 },
  { id: 'endings-10', name: 'Ten endings', why: 'Finish 10 endgame drills.', test: (p) => (p.c.endgames || 0) >= 10 },
  { id: 'ladder-3', name: 'Three rungs up', why: 'Beat 3 opponents on the ladder.', test: (p) => (p.c.climb || 0) >= 3 },
  { id: 'ladder-8', name: 'Eight rungs up', why: 'Beat 8 opponents on the ladder.', test: (p) => (p.c.climb || 0) >= 8 },
  { id: 'puzzles-25', name: '25 puzzles', why: 'Solve 25 puzzles.', test: (p) => (p.c.puzzle || 0) >= 25 },
  { id: 'puzzles-100', name: '100 puzzles', why: 'Solve 100 puzzles.', test: (p) => (p.c.puzzle || 0) >= 100 },
  { id: 'lines-25', name: 'Opening memory', why: 'Play 25 opening lines cleanly in drills.', test: (p) => (p.c.line || 0) >= 25 },
  { id: 'games-10', name: 'Ten games', why: 'Finish 10 games in Play.', test: (p) => (p.c.game || 0) >= 10 },
  { id: 'beat-great', name: 'Giant killer', why: 'Beat a famous player at any strength.', test: (p) => (p.c.beatGreat || 0) >= 1 },
  { id: 'reviews-5', name: 'Learn from games', why: 'Review 5 games.', test: (p) => (p.c.review || 0) >= 5 },
  { id: 'coords-20', name: 'Board sight', why: 'Score 20 or more in Coordinates.', test: (p) => (p.best.coords || 0) >= 20 },
  { id: 'knight-10', name: 'Knight rider', why: 'Score 10 or more in Knight route.', test: (p) => (p.best.knight || 0) >= 10 },
  { id: 'forks-10', name: 'Fork finder', why: 'Score 10 or more in Find the fork.', test: (p) => (p.best.forks || 0) >= 10 },
  { id: 'streak-3', name: 'Three days', why: 'Meet your daily goal 3 days in a row.', test: (p, s) => s >= 3 },
  { id: 'streak-7', name: 'One week', why: 'Meet your daily goal 7 days in a row.', test: (p, s) => s >= 7 },
  { id: 'streak-30', name: 'One month', why: 'Meet your daily goal 30 days in a row.', test: (p, s) => s >= 30 },
  { id: 'ranked-1', name: 'On the ladder', why: 'Play a ranked game.', test: (p) => (p.c.ranked || 0) >= 1 },
  { id: 'tourney', name: 'Organiser', why: 'Run a tournament between computer players.', test: (p) => (p.c.tourney || 0) >= 1 },
];
