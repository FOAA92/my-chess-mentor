// Checks that saved progress cannot be lost: profile switch, restore and delete, replaced opening sets, chapters with one
// line, and a few texts worked out in code. Runs in node with a small fake browser storage. Run: node tools/test_data_safety.mjs
import fs from 'fs'; import vm from 'vm'; import { fileURLToPath } from 'url';
const R = fileURLToPath(new URL('../', import.meta.url));
vm.runInThisContext(fs.readFileSync(R + 'vendor/chess.js', 'utf8') + '\nglobalThis.Chess = Chess;');
let bad = 0, n = 0, LIMIT = 5000; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
class Storage {
  getItem(k) { return Object.prototype.hasOwnProperty.call(this, k) ? this[k] : null; }
  removeItem(k) { delete this[k]; }
  setItem(k, v) { const size = Object.keys(this).reduce((s, x) => s + (x === k ? 0 : x.length + this[x].length), 0) + k.length + String(v).length; if (size > LIMIT) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } this[k] = String(v); }
}
globalThis.Storage = Storage; globalThis.localStorage = new Storage(); globalThis.window = globalThis;
globalThis.CustomEvent = class { constructor(t, o) { this.type = t; Object.assign(this, o); } }; const events = []; globalThis.dispatchEvent = (e) => events.push(e.type);
let reloads = 0; globalThis.location = { reload: () => { reloads++; } }; globalThis.fetch = async (f) => ({ json: async () => JSON.parse(fs.readFileSync(R + f, 'utf8')) });
const reset = (o) => { Object.keys(localStorage).forEach((k) => delete localStorage[k]); Object.entries(o).forEach(([k, v]) => { localStorage[k] = typeof v === 'string' ? v : JSON.stringify(v); }); };
const dump = () => JSON.stringify(Object.entries(localStorage).sort());
const PROF = { active: 'p1', list: [{ id: 'p1', name: 'Me' }, { id: 'p2', name: 'Kid' }] };

const O = await import('../js/openings.js'), PB = await import('../js/playbooks.js'), PS = await import('../js/patterns_stats.js'), OX = await import('../js/opening_explain.js');
// ---- opening sets: progress follows the moves ----
const line = (name, m) => ({ name, moves: m.split(' ') }), set = (lines) => JSON.stringify([{ id: 'x', name: 'X', color: 'w', lines }]);
const A = line('a', 'e4 e5 Nf3'), B = line('b', 'e4 c5 Nf3'), C = line('c', 'e4 e6 d4');
reset({}); O.importText(set([A, B])); O.grade('my-x:0', true); O.grade('my-x:1', true); O.grade('my-x:1', true);
O.importText(set([C, B, A])); let P = O.progress();
ok(!P['my-x:0'] && P['my-x:1'].streak === 2 && P['my-x:2'].streak === 1, 'replaced set: progress must follow the moves');
O.removeSet('my-x'); ok(!Object.keys(O.progress()).length, 'removed set leaves progress behind');
// ---- chapters ----
const one = [A.moves.concat(['Nc6', 'c3', 'Nf6', 'd4'])], asked = [], masters = async (f) => { asked.push(f); return { total: 1000, moves: [{ san: 'd5', share: 40, games: 400 }] }; };
ok(PB.rootOf(one).length === 5, 'one-line chapter: start after 5 half-moves'); const H = await PB.findHoles(one, 'w', masters); ok(H.looked === 1 && H.holes.length === 1, 'one-line chapter: holes are looked for');
const games = [{ col: 'w', res: 'W', first: 'e4 e5 Nf3 Nc6 c3 d5' }, { col: 'w', res: 'L', first: 'd4 d5 c4' }];
ok(PB.checkGames(one, 'w', games).games === 1 && PB.checkGames(one, 'w', games).theirs.length === 1, 'one-line chapter: a game that left the book is counted');
ok(PB.checkGames([['e4', 'e5', 'Nf3'], ['d4', 'd5', 'c4']], 'w', games).games === 2, 'chapter with two first moves: all games count'); ok(PB.rootOf([]).length === 0, 'empty chapter');
ok(PB.rootOf([['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'd5'], ['e4', 'e5', 'Nf3', 'Nc6', 'c3', 'Nf6']]).length === 5, 'chapter start: shared moves');
// ---- patterns: an opening leak is about one colour ----
const fam = Object.keys(PS.DIMS).includes('family'); ok(fam, 'patterns: family'); const g1 = { col: 'w', eco: 'C44', op: 'x', fam: 'Ponziani Opening', opening: 'Ponziani Opening' }; const key = PS.DIMS.family.key(g1);
ok(PS.matchDrill(g1, { dim: 'family', col: 'w', value: key }) && !PS.matchDrill(g1, { dim: 'family', col: 'b', value: key }) && PS.matchDrill(g1, { dim: 'family', value: key }), 'patterns: colour of a leak');
// ---- move explanations ----
const cons = (ms) => { const c = new Chess(), L = ms.split(' '); L.slice(0, -1).forEach((m) => c.move(m)); return OX.explain(c.fen(), L[L.length - 1]).cons.join(' '); };
ok(!/castling/.test(cons('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1')), 'Re1 after castling: no castling warning'); ok(/castling on that side/.test(cons('e4 e5 Nf3 Nc6 h4 a6 Rh3')), 'Rh3: castling warning'); ok(/castling is no longer/.test(cons('e4 e5 Ke2')), 'Ke2: castling warning');
ok(/often e2/.test(cons('d4 d5 f3')) && /often d2/.test(cons('e4 e5 c3')) && /often e7/.test(cons('e4 f6')), 'f3, c3, f6: where the knight goes');

// ---- profiles (last: a switch freezes the storage until the reload) ----
const D = await import('../js/data_panel.js'); const v1 = (user, x = '') => JSON.stringify({ games: [], user, x });
reset({ 'mcm.profiles.v1': PROF, 'mcm.v1': v1('foaa'), 'mcm.bundle.p2': { 'mcm.v1': v1('foaa'), 'mcm.opponent.v1': JSON.stringify({ recent: ['rival'] }) } });
ok(D.onlyUsedBy('p2').join() === 'rival', 'deleting a profile keeps games another profile uses'); ok(!D.onlyUsedBy('p1').length, 'resetting too');
reset({ 'mcm.profiles.v1': PROF, 'mcm.bundle.p2': { 'mcm.v1': v1('foaa') } }); ok(!D.onlyUsedBy('p2').length, 'first profile that never saved: its games are kept');
reset({ 'mcm.profiles.v1': { active: 'p2', list: PROF.list }, 'mcm.v1': v1('kid'), 'mcm.bundle.p1': '{broken' }); ok(!D.onlyUsedBy('p2').length, 'unreadable profile: no games are removed');
let said = ''; reset({ 'mcm.profiles.v1': PROF, 'mcm.drills.v1': '"'.repeat(900), 'mcm.bundle.p2': { 'mcm.academy.v1': 'A'.repeat(3700) } }); let was = dump();
ok(D.switchTo('p2', (t) => { said = t; }) === false && dump() === was && said && !reloads, 'switch that does not fit: nothing may change');
reset({ 'mcm.profiles.v1': PROF, 'mcm.drills.v1': 'x', 'mcm.bundle.p2': '{broken' }); was = dump(); ok(D.switchTo('p2') === false && dump() === was, 'switch to an unreadable profile: nothing may change');
events.length = 0; try { localStorage.setItem('mcm.x', 'y'.repeat(6000)); } catch (e) { /* expected */ } ok(events.includes('mcm:storagefull'), 'a failed save must be announced');
const kid = 'k'.repeat(3000);   // two copies of this would not fit: the old way of switching erased it
reset({ 'mcm.profiles.v1': PROF, 'mcm.drills.v1': 'mine', 'mcm.bundle.p2': { 'mcm.academy.v1': kid } });
ok(D.switchTo('p2') === true && reloads === 1 && localStorage['mcm.academy.v1'] === kid && !localStorage['mcm.drills.v1'] && JSON.parse(localStorage['mcm.bundle.p1'])['mcm.drills.v1'] === 'mine' && !localStorage['mcm.bundle.p2'] && JSON.parse(localStorage['mcm.profiles.v1']).active === 'p2', 'normal switch');
localStorage.setItem('mcm.academy.v1', 'old page'); ok(localStorage['mcm.academy.v1'] === kid, 'after a switch the old page cannot write');
console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
