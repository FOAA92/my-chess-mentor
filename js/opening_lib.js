// My Chess Mentor: the opening library (every named line in the Lichess chess-openings list, CC0, 3,865 lines in
// data/opening_library.json from tools/build_opening_library.py) and the filters shared by every source in
// Train > Openings: side, first move, the reply, ECO group and a text search.
import { noteFor } from './opening_explain.js';

let LIB = null;
export async function library() {
  if (!LIB) {
    const raw = await fetch('data/opening_library.json').then((r) => r.json()).catch(() => []);
    LIB = raw.map(([eco, name, moves], i) => ({ i, eco, name, family: name.split(':')[0].split(',')[0], moves: moves.split(' ') }));
  }
  return LIB;
}
// Whose opening it usually is: the written note says so when there is one, otherwise the name does
// (Defence, Defense and Countergambit are Black's choices).
export function sideOf(e) { const n = noteFor(e.name); if (n && n.side) return n.side; return /Defen[cs]e|Countergambit|Refused|Declined/.test(e.name) ? 'b' : 'w'; }

export const FIRST = { any: 'Any first move', e4: '1.e4', d4: '1.d4', c4: '1.c4', Nf3: '1.Nf3', other: 'Other first moves' };
export const REPLIES = {
  e4: { any: 'Any reply', e5: '1...e5', c5: '1...c5 Sicilian', e6: '1...e6 French', c6: '1...c6 Caro-Kann', d5: '1...d5 Scandinavian', d6: '1...d6 Pirc', other: 'Other replies' },
  d4: { any: 'Any reply', d5: '1...d5', Nf6: '1...Nf6 Indian', f5: '1...f5 Dutch', e6: '1...e6', other: 'Other replies' },
  c4: { any: 'Any reply', e5: '1...e5', c5: '1...c5', Nf6: '1...Nf6', other: 'Other replies' },
  Nf3: { any: 'Any reply', d5: '1...d5', Nf6: '1...Nf6', other: 'Other replies' },
};
export const ECO = { any: 'All ECO groups', A: 'A: flank openings', B: 'B: semi-open (1.e4, not 1...e5)', C: 'C: 1.e4 e5 and the French', D: 'D: 1.d4 d5 (Queen\'s Gambit)', E: 'E: Indian defences' };

const firstOk = (m, f) => f === 'any' || (f === 'other' ? !['e4', 'd4', 'c4', 'Nf3'].includes(m[0]) : m[0] === f);
const replyOk = (m, f, r) => {
  if (!r || r === 'any' || !REPLIES[f]) return true;
  const known = Object.keys(REPLIES[f]).filter((k) => k !== 'any' && k !== 'other');
  return r === 'other' ? !known.includes(m[1]) : m[1] === r;
};
// Filter library entries. o: { side, first, reply, eco, q }
export function filterLib(list, o) {
  const q = (o.q || '').trim().toLowerCase();
  return list.filter((e) => firstOk(e.moves, o.first) && replyOk(e.moves, o.first, o.reply) && (!o.eco || o.eco === 'any' || e.eco[0] === o.eco)
    && (!o.side || o.side === 'any' || sideOf(e) === o.side) && (!q || e.name.toLowerCase().includes(q) || e.eco.toLowerCase() === q || e.moves.join(' ').toLowerCase().startsWith(q)));
}
// Filter training sets (playbook chapters, imports, built-in sets) by side, first move and search.
export function filterSets(sets, o) {
  const q = (o.q || '').trim().toLowerCase();
  return sets.filter((s) => {
    const m = (s.lines[0] && s.lines[0].moves) || [];
    return (!o.side || o.side === 'any' || s.color === o.side) && firstOk(m, o.first) && replyOk(m, o.first, o.reply) && (!q || s.name.toLowerCase().includes(q) || s.lines.some((l) => (l.name || '').toLowerCase().includes(q)));
  });
}
// Move list as text: 1.e4 e5 2.Nf3
export const movesText = (m, n = m.length) => m.slice(0, n).map((x, k) => (k % 2 === 0 ? `${k / 2 + 1}.` : '') + x).join(' ');
