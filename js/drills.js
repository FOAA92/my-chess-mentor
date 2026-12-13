// My Chess Mentor: drills. Your own key positions come back at growing gaps (1, 3, 7, 14, 30 days).
// Solve it: the gap grows. Miss it: back to tomorrow. Stored only in this browser.
const KEY = 'mcm.drills.v1', GAPS = [1, 3, 7, 14, 30];
const DAY = 86400000;
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
let list = [];
try { list = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { list = []; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* storage blocked: kept for this visit */ } };

export const all = () => list.slice();
export const has = (id) => list.some((d) => d.id === id);
// d: {id, fen, color, accepted:[uci], best:'Nf6', mv:'7...Be7', rule, motif, game}
export function add(d) { if (has(d.id)) return; list.push({ ...d, box: 0, due: today() + DAY, added: today(), tries: 0, solved: 0 }); save(); }
export function remove(id) { list = list.filter((d) => d.id !== id); save(); }
export const due = () => list.filter((d) => d.due <= today()).sort((a, b) => a.due - b.due);
export const upcoming = () => list.filter((d) => d.due > today()).sort((a, b) => a.due - b.due);
export function grade(id, ok) {
  const d = list.find((x) => x.id === id); if (!d) return null;
  d.tries++; if (ok) { d.solved++; d.box = Math.min(d.box + 1, GAPS.length - 1); } else d.box = 0;
  d.due = today() + GAPS[ok ? d.box : 0] * DAY; save(); return d;
}
export const gapDays = (d) => GAPS[d.box];
export const dueText = (d) => new Date(d.due).toLocaleDateString('en-CA', { weekday: 'short', day: 'numeric', month: 'short' });
