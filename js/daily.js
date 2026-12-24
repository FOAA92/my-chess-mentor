// My Chess Mentor: today's session. One button, a mixed set made for you: old mistakes, puzzles on your weakest skill, an
// opening line and an ending. Research (Make It Stick; Lichess study-plan posts): recall, spaced and mixed practice in a short
// daily session beats long blocks of one thing. plan() is pure, so tools/test_daily.mjs can check it.
const KEY = 'mcm.daily.v1';
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const read = () => { try { return Object.assign({ min: 10, cur: null, hist: [] }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { min: 10, cur: null, hist: [] }; } };
export const D = read(); export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* kept for this visit */ } };
export const SIZES = { 5: { warm: 1, weak: 1, level: 1, mistakes: 2, lines: 0, ends: 0 }, 10: { warm: 1, weak: 2, level: 2, mistakes: 3, lines: 1, ends: 1 }, 15: { warm: 2, weak: 3, level: 3, mistakes: 5, lines: 1, ends: 1 }, 25: { warm: 2, weak: 5, level: 5, mistakes: 8, lines: 2, ends: 2 } };
export const NAMES = { warm: 'Warm-up puzzle', weak: 'Puzzle on your weak spot', level: 'Puzzle', mistake: 'Your own mistake', line: 'Opening line', end: 'Endgame' };
// have: { mistakes: [ids due], lines: [[setId, lineId, kind]], ends: [ids] }. What is missing is replaced by puzzles, so the session keeps its size.
export function plan(min, have) {
  const S = SIZES[min] || SIZES[10], m = have.mistakes.slice(0, S.mistakes), l = have.lines.slice(0, S.lines), e = have.ends.slice(0, S.ends);
  const gap = S.mistakes - m.length + (S.lines - l.length), rep = (t, n) => Array.from({ length: n }, () => ({ t }));
  const warm = rep('warm', S.warm), lanes = [m.map((id) => ({ t: 'mistake', id })), rep('weak', S.weak + Math.floor(gap / 2)), rep('level', S.level + Math.ceil(gap / 2)), l.map(([set, line, kind]) => ({ t: 'line', set, line, kind }))].filter((a) => a.length);
  // mix: always take from the lane with the largest part still to do, never the same kind twice in a row if it can be helped
  const total = lanes.map((a) => a.length), mid = []; let last = '';
  while (lanes.some((a) => a.length)) { const c = lanes.map((a, i) => [a.length / total[i], i]).filter(([, i]) => lanes[i].length).sort((a, b) => b[0] - a[0]); const p = c.find(([, i]) => lanes[i][0].t !== last) || c[0]; const s = lanes[p[1]].shift(); last = s.t; mid.push(s); }
  return [...warm, ...mid, ...e.map((id) => ({ t: 'end', id }))];
}
export const current = () => (D.cur && D.cur.day === dayKey() && D.cur.i < D.cur.steps.length ? D.cur : null);
export const doneToday = () => D.hist.filter((h) => h.day === dayKey());
export function start(min, have) { D.min = min; D.cur = { day: dayKey(), min, steps: plan(min, have), i: 0, res: [], ms: 0 }; save(); return D.cur; }
export function result(ok) { const c = D.cur; if (!c || c.res[c.i] != null) return; c.res[c.i] = !!ok; save(); }
export function advance() { const c = D.cur; c.i++; if (c.i >= c.steps.length) { D.hist.push({ day: c.day, min: c.min, right: c.res.filter(Boolean).length, total: c.steps.length }); D.hist = D.hist.slice(-400); } save(); return c.i < c.steps.length; }
export function drop() { D.cur = null; save(); }
