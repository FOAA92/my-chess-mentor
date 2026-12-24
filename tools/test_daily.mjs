// The daily session plan and the endgame drills. Run: node tools/test_daily.mjs
import assert from 'node:assert'; import fs from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const Chess = (globalThis.Chess = new Function(fs.readFileSync(new URL('../vendor/chess.js', import.meta.url), 'utf8') + ';return Chess')());
const D = await import('../js/daily.js'), E = await import('../js/endgames.js');
const full = { mistakes: 'abcdefghij'.split(''), lines: [['s', 'l1', 'drill'], ['s', 'l2', 'learn'], ['s', 'l3', 'learn']], ends: ['kq', 'kr'] }, none = { mistakes: [], lines: [], ends: [] };
for (const m of Object.keys(D.SIZES)) { const S = D.SIZES[m], n = S.warm + S.weak + S.level + S.mistakes + S.lines, A = D.plan(+m, full), B = D.plan(+m, none);
  assert.equal(A.length, n + S.ends); assert.equal(B.length, n); assert.equal(A[0].t, 'warm'); let same = 0; const mid = A.slice(S.warm, n); mid.forEach((s, i) => { if (i && mid[i - 1].t === s.t) same++; }); assert.ok(same <= 1, `${m}: ${mid.map((s) => s.t)}`); assert.equal(A.filter((s) => s.t === 'mistake').length, S.mistakes); }
D.start(5, none); let k = 0; while (D.current()) { D.result(k++ % 2 === 0); D.advance(); } assert.equal(D.D.hist[0].total, 5); assert.equal(D.D.hist[0].right, 3);
const { drills, groups } = JSON.parse(fs.readFileSync(new URL('../data/drills.json', import.meta.url))); const ids = new Set();
for (const d of drills) { assert.ok(!ids.has(d.id)); ids.add(d.id); assert.ok(groups.some((g) => g.id === d.g)); assert.ok(d.pos.length && d.how && d.name && 'wb'.includes(d.me)); assert.ok(d.goal === 'draw' ? d.hold >= 8 : ['mate', 'queen', 'pawn', 'rook'].includes(d.until));
  for (const [f] of d.pos) { assert.ok(new Chess().validate_fen(f).valid, f); const g = new Chess(f); assert.ok(!g.game_over(), f); assert.ok(!E.reached(d, g, 0, null), `${d.id} is done before it starts: ${f}`); assert.ok(f.split(' ')[0].replace(/[\d/]/g, '').length <= 7); } }
const mate = new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'); assert.ok(E.reached({ me: 'w', goal: 'win', until: 'mate' }, mate, 1, null)); assert.ok(!E.reached({ me: 'b', goal: 'draw', hold: 9 }, mate, 1, null));
assert.equal(E.verdict({ category: 'win' }, '8/8/8/8/8/8/8/8 w', 'b'), 'loss'); assert.equal(E.verdict({ category: 'cursed-win' }, 'x w', 'w'), 'draw');
console.log(`daily session and ${drills.length} endgame drills: all passed`);
