// Checks every piece of teaching data the app ships: legal moves, answers, links between files, and house rules for text.
// Run: node tools/test_content.mjs   (no internet needed)
import fs from 'fs'; import vm from 'vm'; import { fileURLToPath } from 'url';
const R = fileURLToPath(new URL('../', import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(R + 'data/' + f));
vm.runInThisContext(fs.readFileSync(R + 'vendor/chess.js', 'utf8') + '\nglobalThis.Chess = Chess;');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const plain = (s) => s.replace(/[+#]/g, '');
const run = (moves, tag) => { const g = new Chess(); moves.forEach((m, i) => ok(!!g.move(m, { sloppy: true }), `${tag}: move ${i + 1} ${m} is not legal`)); return g; };
const uci = (g, u) => g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const sqOk = (s) => /^[a-h][1-8]$/.test(s);
// ---- Academy ----
const ac = J('academy.json'), ids = new Set(), units = new Set(ac.units.map((u) => u.id)), types = {};
for (const l of ac.lessons) {
  ok(!ids.has(l.id), `lesson id twice: ${l.id}`); ids.add(l.id); ok(units.has(l.unit), `${l.id}: unit ${l.unit}`); ok(l.tasks.length > 0 && l.text.length > 0 && l.sources.length > 0, `${l.id}: empty`);
  l.tasks.forEach((t, k) => {
    const tag = `${l.id} task ${k + 1} (${t.type})`; types[t.type] = (types[t.type] || 0) + 1;
    if (t.type === 'puzzle') { const g = new Chess(t.fen); t.moves.forEach((u) => ok(!!uci(g, u), `${tag}: ${u}`)); }
    if (t.type === 'line') run(t.moves, tag);
    if (t.type === 'quiz') { ok(t.options[t.answer] !== undefined && new Set(t.options).size === t.options.length && t.why, `${tag}: options`); }
    if (t.type === 'find') { ok(new Chess(t.fen).turn() === t.me, `${tag}: side`); t.ok.forEach((u) => ok(!!uci(new Chess(t.fen), u), `${tag}: ${u}`)); const m = new Chess(t.fen).move(t.best, { sloppy: true }); ok(m && t.ok.some((u) => u.slice(0, 4) === m.from + m.to), `${tag}: best ${t.best} not accepted`); }
    if (t.type === 'tapset') ok(t.squares.length && t.squares.every(sqOk), `${tag}: squares`);
    if (t.type === 'tb') ok(new Chess(t.fen).fen().split(' ')[0] === t.fen.split(' ')[0] && t.fen.split(' ')[0].replace(/[^a-z]/gi, '').length <= 7, `${tag}: fen`);
    if (t.type === 'show') t.pages.forEach((p, i) => { ok(p.text, `${tag} page ${i + 1}: no text`); [...(p.hl || []), ...(p.dots || [])].forEach((s) => ok(sqOk(s), `${tag} page ${i + 1}: square ${s}`)); });
  });
}
// ---- openings ----
const notes = { ...J('opening_notes_e4.json'), ...J('opening_notes_d4.json') }; delete notes._about;
for (const [k, v] of Object.entries(notes)) { ['idea', 'white', 'black'].forEach((f) => ok(v[f], `notes ${k}: ${f}`)); Object.keys(v.keys || {}).forEach((m) => run(m.split(' '), `notes ${k}`)); }
const tut = J('opening_tutorials.json').courses, names = new Set(tut.map((c) => c.name)); let ch = 0;
for (const c of tut) { ok(notes[c.name], `tutorial ${c.name}: no notes`); c.chapters.forEach((x, i) => { ch++; run(x.moves, `tutorial ${c.name} ch ${i + 1}`); ok(x.steps.length === x.moves.length - x.from, `tutorial ${c.name} ch ${i + 1}: steps`); x.steps.forEach((s, j) => ok(plain(s[0]) === plain(x.moves[x.from + j]), `tutorial ${c.name} ch ${i + 1} step ${j + 1}`)); if (x.from) ok(x.moves.slice(0, x.from).join() === c.chapters[0].moves.slice(0, x.from).join(), `tutorial ${c.name} ch ${i + 1}: branch`); }); }
Object.keys(notes).forEach((k) => ok(names.has(k), `no tutorial for ${k}`));
const traps = J('opening_traps.json').traps;
for (const t of traps) { const g = run(t.moves, `trap ${t.id}`); ok(t.end !== 'mate' || g.in_checkmate(), `trap ${t.id}: not mate`); ok((t.slip % 2 === 0 ? 'w' : 'b') !== t.side, `trap ${t.id}: slip side`); ok(t.before - t.after >= 90, `trap ${t.id}: small`); const h = new Chess(); t.moves.slice(0, t.slip).forEach((m) => h.move(m)); ok(!!h.move(t.better, { sloppy: true }), `trap ${t.id}: better`); t.openings.forEach((o) => ok(notes[o], `trap ${t.id}: opening ${o}`)); }
const mis = J('opening_mistakes.json').courses; let mc = 0;
for (const [k, L] of Object.entries(mis)) { ok(names.has(k), `mistakes: ${k}`); L.forEach((x) => { mc++; const g = run([...x.m, x.bad], `mistake ${k}`), side = tut.find((c) => c.name === k); ok(side && g.turn() === side.side, `mistake ${k}: side`); x.ok.forEach((u) => ok(!!uci(new Chess(g.fen()), u), `mistake ${k}: ${u}`)); x.line.forEach((m) => ok(!!g.move(m, { sloppy: true }), `mistake ${k}: line ${m}`)); }); }
const sets = J('openings_builtin.json').sets, sid = new Set(sets.map((s) => s.id));
for (const s of sets) { ok(s.lines.length >= 4, `set ${s.id}: ${s.lines.length} lines`); s.lines.forEach((l) => { run(l.moves, `set ${s.id} ${l.name}`); ok((l.moves.length % 2 === 1) === (s.color === 'w'), `set ${s.id} ${l.name}: ends on the wrong side`); }); }
J('playbook_templates.json').forEach((p) => p.chapters.forEach((c) => ok(sid.has(c.set) && sets.find((s) => s.id === c.set).color === c.color, `template ${p.id}: ${c.set}`)));
// ---- glossary ----
const gl = J('glossary.json').terms; gl.forEach((t) => { ok(t.text, `glossary ${t.term}`); if (t.lesson) ok(ids.has(t.lesson), `glossary ${t.term}: lesson ${t.lesson}`); });
// ---- lesson links used by My patterns ----
const ps = fs.readFileSync(R + 'js/patterns_stats.js', 'utf8'), links = [...ps.matchAll(/kind: 'lesson', id: '([^']+)'/g)].map((x) => x[1]);
ok(links.length > 0, 'patterns: no lesson links found'); links.forEach((l) => ok(ids.has(l), `patterns_stats: lesson ${l}`));
// ---- house rule: no long dashes in anything a person reads ----
const walk = (d) => fs.readdirSync(R + d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'puzzles' || e.name === 'greats' ? [] : walk(d + '/' + e.name)) : [d + '/' + e.name]));
[...walk('data'), ...walk('js'), 'index.html', 'README.md'].forEach((f) => ok(!/[\u2013\u2014]/.test(fs.readFileSync(R + f, 'utf8')), `long dash in ${f}`));
console.log(`${ac.lessons.length} lessons in ${ac.units.length} units ${JSON.stringify(types)}; ${tut.length} tutorials, ${ch} chapters; ${traps.length} traps; ${mc} club mistakes in ${Object.keys(mis).length} openings; ${sets.length} sets, ${sets.reduce((a, s) => a + s.lines.length, 0)} lines; ${gl.length} glossary words`);
console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
