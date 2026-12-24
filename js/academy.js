// My Chess Mentor: Academy. Lessons in data/academy.json (built by tools/build_academy.py), in Waitzkin's order, each with
// tasks on the board: teaching pages, tap the squares, reach a square, find the move (answers checked with the engine),
// questions, puzzles, opening lines, and endings against perfect play (Lichess tablebase). Finished lessons come back for
// review at growing gaps. Units fold; a unit you already know can be tested out. Glossary: data/glossary.json.
// Progress stays on this device (localStorage mcm.academy.v1).
import { promotes, askPiece } from './play_table.js';
import * as Drills from './drills.js';
const KEY = 'mcm.academy.v1', DAY = 86400000, GAPS = [1, 3, 7, 14, 30, 60];
const TB = 'https://tablebase.lichess.ovh/standard?fen=';

const load = () => { try { return Object.assign({ l: {}, last: null }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { l: {}, last: null }; } };
const P = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* storage full */ } };
let DATA = null, GLOSS = null;
export async function data() { if (!DATA) DATA = await (await fetch('data/academy.json')).json(); return DATA; }
const isDue = (st) => !!(st && st.done && st.due && st.due <= Date.now());
export function dueList() { return DATA ? DATA.lessons.filter((l) => isDue(P.l[l.id])) : []; }
export function nextLesson() { return DATA ? DATA.lessons.find((l) => !(P.l[l.id] && P.l[l.id].done)) : null; }
export function summary() {
  if (!DATA) return { done: 0, total: 0, due: 0, next: null };
  return { done: DATA.lessons.filter((l) => P.l[l.id] && P.l[l.id].done).length, total: DATA.lessons.length, due: dueList().length, next: nextLesson() };
}
function gapText(st) {
  if (!st || !st.done) return 'new';
  const d = Math.round((st.due - Date.now()) / DAY);
  return d <= 0 ? 'review due' : d === 1 ? 'review tomorrow' : `review in ${d} days`;
}

// Tablebase: result for the side "me", and the best moves for the side to move. null when offline.
const tbCache = new Map();
async function tb(fen) {
  if (tbCache.has(fen)) return tbCache.get(fen);
  try {
    const r = await fetch(TB + encodeURIComponent(fen)); if (!r.ok) throw new Error(r.status);
    const d = await r.json(); tbCache.set(fen, d); return d;
  } catch (e) { return null; }
}
function resultFor(d, fen, me) {
  const c = d.category, stm = fen.split(' ')[1];
  if (c === 'draw' || c === 'cursed-win' || c === 'blessed-loss') return 'draw';
  if (c === 'unknown') return null;
  return (c === 'win') === (stm === me) ? 'win' : 'loss';
}

export function createAcademy(x) {
  const { board, $, esc, icon, caption, toast, legalTo, ownPiece, kingOf, boardIntoView, engine } = x;
  const el = () => $('#s-academy');
  const A = { lesson: null, t: 0, M: null, pick: null, review: false, misses: 0, tab: 'lessons', q: '', open: null, gq: '' };
  const side = (c) => (c === 'w' ? 'White' : 'Black');
  const later = (ms, f) => { const M = A.M; setTimeout(() => { if (A.M === M) f(); }, ms); };   // a delayed step belongs to the task that started it
  const focus = () => setTimeout(() => boardIntoView && boardIntoView(), 50);
  const uci = (g, u) => g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
  const plain = (s) => s.replace(/[+#!?]/g, '');
  const movesLeft = (dtm) => Math.ceil(Math.abs(dtm) / 2);

  function badge() { const n = dueList().length, b = $('#acBadge'); if (b) { b.hidden = !n; b.textContent = n; } }

  // ---------------- lessons ----------------
  function openLesson(id, review = false) {
    const l = DATA.lessons.find((y) => y.id === id); if (!l) return;
    A.lesson = l; A.t = 0; A.review = review; A.misses = 0; A.pick = null; P.last = id; save();
    startTask(); focus();
  }
  function startTask() {
    const task = A.lesson.tasks[A.t]; A.pick = null;
    if (task.type === 'tb') { A.M = { type: 'tb', task, g: new Chess(task.fen), mine: 0, done: false, msg: '', slip: false, hist: [], last: null, info: null }; show(); refreshInfo(); if (A.M.g.turn() !== task.me) later(500, oppTb); }
    else if (task.type === 'puzzle') { A.M = { type: 'puzzle', task, g: new Chess(task.fen), me: task.fen.split(' ')[1] === 'w' ? 'b' : 'w', step: 0, done: false, failed: false, msg: '', last: null, hint: false }; show(); later(550, oppPuzzle); }
    else if (task.type === 'quiz') { A.M = { type: 'quiz', task, chosen: null, order: quizOrder(task) }; show(); }
    else if (task.type === 'find') { A.M = { type: 'find', task, g: new Chess(task.fen), done: false, msg: '', tries: 0, last: task.last || null }; show(); }
    else if (task.type === 'line') { A.M = { type: 'line', task, g: new Chess(), i: 0, done: false, msg: '', arrow: false, last: null }; show(); later(400, advLine); }
    else if (task.type === 'show') { A.M = { type: 'show', task, i: 0, done: task.pages.length < 2 }; show(); }
    else if (task.type === 'tapset') { A.M = { type: 'tapset', task, marks: new Set(), checked: false, done: false, msg: '' }; show(); }
    else if (task.type === 'reach') { A.M = { type: 'reach', task, fen: task.fen, sq: task.from, n: 0, done: false, msg: '', last: null }; show(); }
  }
  // The answers appear in a new order each time, so the place of the right one says nothing. Fixed scales stay as written.
  function quizOrder(task) {
    const idx = task.options.map((_, i) => i); if (/^(Yes|White wins)/.test(task.options[0])) return idx;
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx;
  }
  // ---------------- find the move ----------------
  async function myFind(from, to) {
    const M = A.M, t = M.task, g = new Chess(t.fen), pr = promotes(g, from, to) ? await askPiece(g.turn()) : 'q'; if (A.M !== M || !pr) return show(); const mv = g.move({ from, to, promotion: pr }); if (!mv) return show();
    if (!t.ok.some((u) => u.slice(0, 4) === from + to && (!u[4] || u[4] === mv.promotion))) { M.tries++; miss(`${mv.san} is not it. ${M.tries === 1 && t.hint ? t.hint : M.tries > 1 ? 'Show the answer if you are stuck.' : 'Look again.'}`); return show(); }
    M.g = g; M.last = from + to; M.msg = `${mv.san}${plain(mv.san) === plain(t.best) ? '' : ` is as good as ${t.best}`}. ${t.why}`; M.right = true; taskDone(!M.miss);
  }
  function showFind() {
    const M = A.M, t = M.task, mv = M.g.move(t.best, { sloppy: true }); M.miss = true; M.last = mv.from + mv.to; M.msg = `The move is ${t.best}. ${t.why}`;
    Drills.add({ id: 'ac:' + A.lesson.id + ':' + t.fen, fen: t.fen, color: t.me, accepted: t.ok, best: t.best, mv: A.lesson.title, rule: A.lesson.idea, motif: 'Academy', hint: { text: t.hint || `Look at the piece on ${mv.from}.`, sq: [mv.from] }, game: 'academy' });
    taskDone(false);
  }
  // ---------------- test out of a unit you already know ----------------
  function startTest(unit) {
    const u = DATA.units.find((x) => x.id === unit), pool = DATA.lessons.filter((l) => l.unit === unit).flatMap((l) => l.tasks.filter((t) => ['quiz', 'puzzle', 'find', 'tapset', 'line'].includes(t.type)));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const tasks = pool.slice(0, 6); if (tasks.length < 3) return;
    A.lesson = { id: 'test:' + unit, unit, test: true, title: 'Test out', idea: `${tasks.length} tasks from this unit. One miss is allowed.`, text: ['Pass, and every lesson of the unit counts as done. The reviews still come back, so nothing gets lost.', 'If you miss more, no harm done: the lessons are there.'], tasks, sources: ['The lessons of this unit'] };
    A.t = 0; A.review = false; A.misses = 0; A.pick = null; startTask(); focus();
  }
  function finishTest() {
    const u = A.lesson.unit, pass = A.misses <= 1;
    if (pass) DATA.lessons.filter((l) => l.unit === u).forEach((l) => { const st = P.l[l.id] || {}; if (!st.done) P.l[l.id] = { done: Date.now(), n: 1, gap: 7, due: Date.now() + 7 * DAY, clean: true, stars: 1, tested: true }; });
    save(); A.M = { type: 'end', test: true, pass }; badge(); show();
  }
  // ---------------- teaching boards: pages, tap the squares, reach a square ----------------
  const FILES = 'abcdefgh';
  const pmap = (fen) => { const m = {}; fen.split(' ')[0].split('/').forEach((row, ri) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; } m[FILES[f] + (8 - ri)] = ch; f++; } }); return m; };
  function pieceSteps(fen, sq, avoid) {   // where one piece can go on this board: blocked by every piece, no captures
    const m = pmap(fen), p = (m[sq] || '').toLowerCase(), f0 = FILES.indexOf(sq[0]), r0 = +sq[1], out = [];
    const ok = (f, r) => f >= 0 && f < 8 && r >= 1 && r <= 8, name = (f, r) => FILES[f] + r;
    const slide = (dirs) => dirs.forEach(([df, dr]) => { let f = f0 + df, r = r0 + dr; while (ok(f, r) && !m[name(f, r)]) { out.push(name(f, r)); f += df; r += dr; } });
    const jump = (ds) => ds.forEach(([df, dr]) => { const f = f0 + df, r = r0 + dr; if (ok(f, r) && !m[name(f, r)]) out.push(name(f, r)); });
    const R = [[1, 0], [-1, 0], [0, 1], [0, -1]], B = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (p === 'r') slide(R); else if (p === 'b') slide(B); else if (p === 'q') slide([...R, ...B]); else if (p === 'k') jump([...R, ...B]);
    else if (p === 'n') jump([[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]);
    return out.filter((x) => !(avoid || []).includes(x));
  }
  function moveOne(fen, from, to) { const m = pmap(fen); m[to] = m[from]; delete m[from]; let rows = []; for (let r = 8; r >= 1; r--) { let row = '', e = 0; for (let f = 0; f < 8; f++) { const ch = m[FILES[f] + r]; if (ch) { if (e) row += e; e = 0; row += ch; } else e++; } if (e) row += e; rows.push(row); } return rows.join('/') + ' w - - 0 1'; }
  function checkTapset() {
    const M = A.M, want = new Set(M.task.squares), got = M.marks, miss = [...want].filter((x) => !got.has(x)), extra = [...got].filter((x) => !want.has(x));
    M.checked = true; M.missing = miss; M.extra = extra;
    if (!miss.length && !extra.length) { M.msg = `All ${want.size} squares. ${M.task.why}`; return taskDone(!M.miss); }
    M.miss = true; M.msg = `${miss.length ? `Missing ${miss.length}` : ''}${miss.length && extra.length ? ', ' : ''}${extra.length ? `${extra.length} not right (marked red)` : ''}. Fix them and check again.`; show();
  }
  function taskDone(clean) {
    A.M.done = true; if (!clean) A.misses++;
    window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'task' } }));
    show();
  }
  function nextTask() {
    if (A.t < A.lesson.tasks.length - 1) { A.t++; startTask(); focus(); return; }
    finishLesson();
  }
  function finishLesson() {
    if (A.lesson.test) return finishTest();
    const l = A.lesson, st = P.l[l.id] || {}, clean = A.misses === 0, was = !!st.done;
    if (!was) { st.done = Date.now(); st.n = 0; st.gap = 1; }
    else if (A.review || isDue(st)) { st.n = clean ? (st.n || 0) + 1 : 0; st.gap = clean ? GAPS[Math.min(st.n, GAPS.length - 1)] : 1; }
    if (!was || A.review || isDue(st)) st.due = Date.now() + st.gap * DAY;
    st.clean = clean; st.stars = Math.max(st.stars || 0, A.misses === 0 ? 3 : A.misses === 1 ? 2 : 1); P.l[l.id] = st; save();
    window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'lesson', extra: { clean: clean ? 1 : 0 } } }));
    A.M = { type: 'end', clean, was, gap: st.gap }; badge(); show();
  }
  function miss(msg) { A.M.miss = true; A.M.msg = msg; }

  // ---------------- tablebase task ----------------
  async function refreshInfo() {
    const M = A.M; if (!M || M.type !== 'tb') return;
    const fen = M.g.fen(), d = await tb(fen); if (A.M !== M || M.g.fen() !== fen) return;
    if (!d) { M.info = 'Offline: perfect play needs the internet, so the engine answers instead and slips are not checked.'; return show(); }
    const r = resultFor(d, fen, M.task.me);
    M.info = r === 'win' ? `Perfect play: you win${d.dtm != null ? `, mate in ${movesLeft(d.dtm)} moves at best` : ''}.` : r === 'draw' ? 'Perfect play: draw.' : 'Perfect play: you lose.';
    show();
  }
  async function myTb(from, to) {
    const M = A.M, g2 = new Chess(M.g.fen()), pr = promotes(g2, from, to) ? await askPiece(g2.turn()) : 'q'; if (A.M !== M || !pr) return show(); let mv = g2.move({ from, to, promotion: pr }); if (!mv) return show();
    M.hl = null; M.hist.push(M.g.fen()); M.g.move({ from, to, promotion: pr }); M.last = from + to; M.msg = ''; M.mine++; M.busy = true; show();
    const g = M.g, task = M.task;
    if (g.in_checkmate()) { M.busy = false; M.msg = `Checkmate in ${M.mine} move${M.mine === 1 ? '' : 's'}.`; return taskDone(!M.miss); }
    if (task.goal === 'draw' && g.in_draw()) { M.busy = false; M.msg = 'Draw: ' + (g.in_stalemate() ? 'stalemate.' : 'not enough material to mate.'); return taskDone(!M.miss); }
    if (g.in_stalemate()) { M.busy = false; miss('Stalemate: he has no legal move and is not in check, so it is a draw. Take it back.'); M.slip = true; return show(); }
    const fen = g.fen(), d = await tb(fen); if (A.M !== M) return;
    M.busy = false;
    if (d) {
      const r = resultFor(d, fen, task.me);
      if (r && r !== task.goal && !(task.goal === 'draw' && r === 'win')) {
        M.slip = true;
        miss(task.goal === 'win' ? `${mv.san} lets the win go: with perfect play it is now a ${r}. Take it back and try another move.` : `${mv.san} loses: with perfect play he now wins. Take it back and try another move.`);
        return show();
      }
      if (task.until === 'promote' && mv.promotion) { M.msg = `Queened, and still winning with perfect play. From here it is the queen mate you know.`; return taskDone(!M.miss); }
      if (task.until === 'hold' && M.mine >= task.hold) { M.msg = `Held for ${task.hold} moves, still a draw with perfect play.`; return taskDone(!M.miss); }
      const best = d.moves && d.moves[0]; if (!best) return show();
      show(); later(450, () => replyTb(M, best.uci));
    } else {
      if (task.until === 'promote' && mv.promotion) { M.msg = 'Queened.'; return taskDone(!M.miss); }
      if (task.until === 'hold' && M.mine >= task.hold) { M.msg = `Held for ${task.hold} moves.`; return taskDone(!M.miss); }
      const r = await engine.analyse(fen, { depth: 12 }); if (A.M !== M) return;
      if (r.bestmove && r.bestmove !== '(none)') later(200, () => replyTb(M, r.bestmove));
    }
  }
  function replyTb(M, u) {
    if (A.M !== M || M.slip) return;
    const mv = uci(M.g, u); if (!mv) return; M.last = mv.from + mv.to;
    if (M.task.goal === 'draw' && M.g.in_draw()) { M.msg = 'Draw: ' + (M.g.in_stalemate() ? 'stalemate.' : 'not enough material to mate.'); return taskDone(!M.miss); }
    if (M.g.game_over()) { M.slip = true; miss(M.g.in_checkmate() ? 'Checkmate against you. Take back and try another way.' : 'That is a draw, and this one can be won. Take back and try another way.'); return show(); }
    show(); refreshInfo();
  }
  async function oppTb() {
    const M = A.M, fen = M.g.fen(), d = await tb(fen); if (A.M !== M) return;
    let u = d && d.moves && d.moves[0] && d.moves[0].uci;
    if (!u) { const r = await engine.analyse(fen, { depth: 12 }); u = r.bestmove; }
    replyTb(M, u);
  }
  function takeBack() {
    const M = A.M; if (!M.hist.length) return;
    M.g.load(M.hist.pop()); M.mine--; M.slip = false; M.msg = 'Taken back. Try another move.'; M.last = null; show(); refreshInfo(); focus();
  }
  async function hintTb() {
    const M = A.M, d = await tb(M.g.fen());
    if (!d || !d.moves || !d.moves[0]) return toast('The hint needs the internet (perfect play).', 'warn');
    M.miss = true; M.hl = [d.moves[0].uci.slice(0, 2)]; M.msg = 'Hint: move the highlighted piece. (A hint counts as a miss for the review schedule.)'; show(); focus();
  }

  // ---------------- puzzle task ----------------
  function oppPuzzle() {
    const M = A.M; if (!M || M.type !== 'puzzle' || M.done) return;
    const u = M.task.moves[M.step]; if (!u) return; const mv = uci(M.g, u); M.last = mv.from + mv.to; M.step++; show();
  }
  function myPuzzle(from, to) {
    const M = A.M, want = M.task.moves[M.step], g2 = new Chess(M.g.fen()), mv = g2.move({ from, to, promotion: want && want.slice(0, 4) === from + to ? want[4] || 'q' : 'q' });
    if (!mv) return show();
    const ok = want && (from + to === want.slice(0, 4) || (g2.in_checkmate() && M.step === M.task.moves.length - 1));
    if (!ok) { M.failed = true; miss('Not that one. Look again: checks, captures, threats.'); return show(); }
    uci(M.g, from + to + (want[4] || '')); M.last = from + to; M.step++; M.hl = null;
    if (M.step >= M.task.moves.length) { M.msg = M.failed ? 'Solved after a miss.' : 'Solved.'; return taskDone(!M.miss); }
    M.msg = 'Good. Keep going.'; show(); later(380, oppPuzzle);
  }
  function solvePuzzle() {
    const M = A.M; M.miss = true; M.failed = true;
    const go = () => { if (M.step >= M.task.moves.length) { M.msg = 'That was the solution.'; return taskDone(false); } const mv = uci(M.g, M.task.moves[M.step]); M.last = mv.from + mv.to; M.step++; show(); later(650, go); };
    go();
  }

  // ---------------- line task ----------------
  function advLine() {
    const M = A.M; if (!M || M.type !== 'line' || M.done) return;
    if (M.i >= M.task.moves.length) { M.msg = M.miss ? 'Line finished, with a miss.' : 'Line played cleanly.'; return taskDone(!M.miss); }
    if (M.g.turn() !== M.task.me) { const mv = M.g.move(M.task.moves[M.i], { sloppy: true }); M.last = mv.from + mv.to; M.i++; show(); return later(450, advLine); }
    show();
  }
  function myLine(from, to) {
    const M = A.M, want = M.task.moves[M.i], g2 = new Chess(M.g.fen()), mv = g2.move({ from, to, promotion: 'q' });
    if (!mv) return show();
    if (plain(mv.san) !== plain(want)) { M.arrow = true; miss(`The line plays ${want} here: follow the arrow.`); return show(); }
    const real = M.g.move(want, { sloppy: true }); M.last = real.from + real.to; M.i++; M.arrow = false; M.msg = ''; show(); later(350, advLine);
  }

  // ---------------- drawing ----------------
  async function show() {
    await data();
    const M = A.M, l = A.lesson;
    let body, bd = { fen: 'start' }, cap = '';
    if (!l) { body = homeHtml(); const gt = A.tab === 'glossary' && A.g && GLOSS && GLOSS.find((t) => t.term === A.g); if (gt && gt.fen) { bd = { fen: gt.fen, hl: gt.hl || [], arrows: gt.arrows || [], flip: !!gt.flip }; cap = `<span class="k">${esc(gt.term)}</span>${esc(gt.text)}`; } }
    else {
      const unit = DATA.units.find((u) => u.id === l.unit), task = l.tasks[A.t];
      const chips = l.tasks.map((t, i) => `<span class="ac-chip ${i < A.t || (i === A.t && M && M.done) ? 'ok' : i === A.t ? 'on' : ''}">${i + 1}</span>`).join('');
      const head = `<div class="card ac-lesson" data-win-title="Lesson"><span class="p-micro">${esc(unit.name)}${A.review ? ' · review' : ''}</span><h2>${esc(l.title)}</h2>
        <div class="ac-idea">${icon('bulb')}<span>${esc(l.idea)}</span></div>
        ${A.t === 0 && !(M && M.type === 'end') ? `<div class="ac-text">${l.text.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : `<details class="ac-more"><summary>Read the lesson again</summary><div class="ac-text">${l.text.map((p) => `<p>${esc(p)}</p>`).join('')}</div></details>`}
        <p class="small ac-src">Sources: ${esc(l.sources.join(' · '))}</p></div>`;
      let tcard = '';
      if (M && M.type === 'end' && M.test) {
        tcard = `<div class="card"><span class="p-micro">Test finished</span><h2>${M.pass ? 'Passed: the unit counts as done' : `${A.misses} misses: not yet`}</h2><p class="lead">${M.pass ? 'The first reviews come in 7 days.' : 'Start with the lessons that felt new.'}</p><div class="acts"><button class="p-btn primary" data-a="home">All lessons</button></div></div>`;
      } else if (M && M.type === 'end') {
        const n = nextLesson();
        tcard = `<div class="card"><span class="p-micro">Lesson finished</span><h2>${M.clean ? 'Clean: no misses' : `Finished with ${A.misses} miss${A.misses === 1 ? '' : 'es'}`}</h2>
          <p class="lead">${M.clean ? '' : 'Misses bring the review back sooner. '}Next review ${M.gap === 1 ? 'tomorrow' : `in ${M.gap} days`}.</p>
          <div class="acts">${n ? `<button class="p-btn primary" data-a="open" data-v="${esc(n.id)}">Next lesson: ${esc(n.title)} ${icon('chevron')}</button>` : ''}${dueList().length ? `<button class="p-btn accent-outline" data-a="review">Review due (${dueList().length})</button>` : ''}<button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        bd = { fen: l.tasks[l.tasks.length - 1].fen || 'start' };
      } else if (M) {
        const tnum = `<div class="ac-chips">${chips}<span class="small">Task ${A.t + 1} of ${l.tasks.length}</span></div>`;
        const next = M.done ? `<button class="p-btn primary" data-a="next">${A.t < l.tasks.length - 1 ? 'Next task' : 'Finish lesson'} ${icon('chevron')}</button>` : '';
        const fb = M.msg ? `<div class="fb ${M.miss && !M.done ? 'warn' : ''}">${esc(M.msg)}</div>` : '';
        if (M.type === 'tb') {
          const g = M.g, mine = !M.done && !M.slip && !M.busy && g.turn() === task.me;
          bd = { fen: g.fen(), flip: task.me === 'b', last: M.last, pick: A.pick, dots: A.pick ? legalTo(g.fen(), A.pick) : [], check: g.in_check() ? kingOf(g) : null, hl: mine && M.hl ? M.hl : [] };
          cap = mine ? `<span class="k">${task.goal === 'win' ? 'Win it' : 'Hold the draw'}</span>You are ${side(task.me)}. ${task.hold ? `Move ${M.mine + 1} of ${task.hold}.` : ''}` : '';
          tcard = `<div class="card" data-win-title="Task">${tnum}<h3>${task.goal === 'win' ? (task.until === 'mate' ? 'Play it out: checkmate' : 'Play it out: queen the pawn') : `Defend: hold ${task.hold} moves`}</h3>
            <p class="lead">${esc(task.note)}</p><p class="small">${esc(M.info || 'Checking perfect play...')} He answers with perfect play from the Lichess tablebase.</p>${fb}
            <div class="acts">${next}${!M.done ? `${M.slip || M.hist.length ? '<button class="p-btn accent-outline" data-a="takeback">Take back</button>' : ''}<button class="p-btn ghost" data-a="hint">Hint</button><button class="p-btn ghost" data-a="restart">Start over</button>` : ''}<button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        } else if (M.type === 'puzzle') {
          const g = M.g, mine = !M.done && g.turn() === M.me;
          bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: A.pick, dots: A.pick ? legalTo(g.fen(), A.pick) : [], check: g.in_check() ? kingOf(g) : null };
          cap = mine ? `<span class="k">Puzzle</span>Find the best move for ${side(M.me)}.` : '';
          tcard = `<div class="card" data-win-title="Task">${tnum}<h3>${M.done ? (M.failed ? 'Missed' : 'Solved') : `Your move as ${side(M.me)}`}</h3>${fb}
            ${M.done ? `<p class="small">Lichess puzzle ${esc(task.id)}, rated ${task.rating}. <a href="https://lichess.org/training/${esc(task.id)}" target="_blank" rel="noopener">Open on Lichess</a></p>` : ''}
            <div class="acts">${next}${!M.done ? '<button class="p-btn ghost" data-a="solve">Show solution</button>' : ''}<button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        } else if (M.type === 'quiz') {
          bd = { fen: task.fen || 'start', flip: !!task.flip }; cap = M.done ? '' : `<span class="k">Question</span>${esc(task.q)}`;
          tcard = `<div class="card" data-win-title="Task">${tnum}<h3>${esc(task.q)}</h3><div class="ac-opts">${M.order.map((i) => [task.options[i], i]).map(([o, i]) => `<button class="ac-opt ${M.chosen == null ? '' : i === task.answer ? 'right' : i === M.chosen ? 'wrong' : ''}" data-a="opt" data-v="${i}" ${M.done ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
            ${M.done ? `<div class="fb">${esc((M.chosen === task.answer ? 'Right. ' : 'Not quite. ') + task.why)}</div>` : M.chosen != null ? `<div class="fb warn">Not that one. Try again.</div>` : ''}
            ${task.checked ? '<p class="small">Answer checked with perfect play (Lichess tablebase).</p>' : ''}
            <div class="acts">${next}<button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        } else if (M.type === 'find') {
          const g = M.g, mine = !M.done;
          bd = { fen: g.fen(), flip: task.me === 'b', last: M.last, pick: A.pick, dots: A.pick && mine ? legalTo(g.fen(), A.pick) : [], hl: mine && M.hint ? [task.ok[0].slice(0, 2)] : [], check: g.in_check() ? kingOf(g) : null };
          cap = mine ? `<span class="k">You are ${side(task.me)}</span>${esc(task.q)}` : '';
          tcard = `<div class="card" data-win-title="Task">${tnum}<h3>${esc(task.q)}</h3>${task.source ? `<p class="small">${esc(task.source)}</p>` : ''}${fb}
            <div class="acts">${next}${!M.done ? `<button class="p-btn accent-outline" data-a="fhint">${icon('bulb')}Hint</button><button class="p-btn ghost" data-a="fshow">Show the answer</button>` : ''}<button class="p-btn ghost" data-a="home">All lessons</button></div>${M.done ? '<p class="small">Checked with Stockfish: every move about as good as the best one is accepted.</p>' : ''}</div>`;
        } else if (M.type === 'line') {
          const g = M.g, mine = !M.done && g.turn() === task.me && M.i < task.moves.length, want = task.moves[M.i];
          let arrows = []; if (mine && M.arrow) { const t = new Chess(g.fen()).move(want, { sloppy: true }); if (t) arrows = [t.from + t.to]; }
          bd = { fen: g.fen(), flip: task.me === 'b', last: M.last, pick: A.pick, dots: A.pick ? legalTo(g.fen(), A.pick) : [], arrows, check: g.in_check() ? kingOf(g) : null };
          cap = mine ? `<span class="k">Line</span>Your move as ${side(task.me)}.` : '';
          const list = task.moves.map((m, k) => `${k % 2 === 0 ? `<span class="n">${k / 2 + 1}.</span>` : ''}<span class="${k < M.i ? '' : 'dim'}">${esc(m)}</span>`).join(' ');
          tcard = `<div class="card" data-win-title="Task">${tnum}<h3>Play the line</h3><p class="lead">${esc(task.note)}</p><div class="oline">${list}</div>${fb}
            <div class="acts">${next}<button class="p-btn ghost" data-a="restart">Start over</button><button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        }
        if (M && M.type === 'show') {
          const P = task.pages, pg = P[M.i];
          bd = { fen: pg.fen, flip: !!pg.flip, hl: pg.hl || [], arrows: pg.arrows || [], dots: pg.dots || [], last: pg.last || null };
          cap = task.replay ? `<span class="k">${esc(task.title)} · ${M.i} of ${P.length - 1}</span>${esc(pg.text)}` : `<span class="k">${esc(task.title)} · ${M.i + 1} of ${P.length}</span>${esc(pg.text)}`;
          tcard = `<div class="card" data-win-title="Task">${tnum}<h3>${esc(task.title)}</h3><div class="ac-page">${esc(pg.text)}</div>
            <div class="p-meter" style="margin:10px 0"><i style="width:${(M.i / Math.max(1, P.length - 1) * 100).toFixed(2)}%"></i></div>
            <div class="acts"><button class="p-btn" data-a="pg" data-v="-1" ${M.i ? '' : 'disabled'}>Previous</button><button class="p-btn primary" data-a="pg" data-v="1" ${M.i < P.length - 1 ? '' : 'disabled'}>Next ${icon('chevron')}</button>${task.replay ? `<button class="p-btn ghost" data-a="pgnote" ${M.i < P.length - 1 ? '' : 'disabled'}>Next note</button>` : ''}${M.done ? next : ''}<button class="p-btn ghost" data-a="home">All lessons</button></div>
            <p class="small">Left and right arrow keys turn the pages.</p></div>`;
        } else if (M && M.type === 'tapset') {
          const red = M.checked ? M.extra || [] : [], miss = M.done ? [] : [];
          bd = { fen: task.fen, flip: !!task.flip, hl: [...M.marks].filter((x) => !red.includes(x)), dots: M.done ? task.squares : miss, wrong: red };
          cap = M.done ? '' : `<span class="k">Tap the squares</span>${esc(task.q)} Tap again to unmark.`;
          tcard = `<div class="card" data-win-title="Task">${tnum}<h3>${esc(task.q)}</h3><p class="small">Marked: ${M.marks.size}. Tap a square to mark it, tap again to unmark, then check.</p>${M.msg ? `<div class="fb ${M.done ? '' : 'warn'}">${esc(M.msg)}</div>` : ''}
            <div class="acts">${M.done ? next : `<button class="p-btn primary" data-a="tcheck" ${M.marks.size ? '' : 'disabled'}>Check</button><button class="p-btn ghost" data-a="tclear">Clear</button>`}<button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        } else if (M && M.type === 'reach') {
          const steps = !M.done && A.pick ? pieceSteps(M.fen, M.sq, task.avoid) : [];
          bd = { fen: M.fen, last: M.last, pick: A.pick, dots: steps, hl: [task.to], wrong: task.avoid || [] };
          cap = M.done ? '' : `<span class="k">Reach ${task.to}</span>Tap the piece on ${M.sq}, then a square. Moves so far: ${M.n}.`;
          tcard = `<div class="card" data-win-title="Task">${tnum}<h3>Reach ${esc(task.to)}</h3><p class="lead">${esc(task.note)}</p><p class="small">Target: ${esc(task.to)} (outlined). ${task.avoid && task.avoid.length ? `Forbidden: ${task.avoid.map(esc).join(', ')} (red).` : ''} Moves: ${M.n}.</p>${M.msg ? `<div class="fb ${M.done && !M.miss ? '' : 'warn'}">${esc(M.msg)}</div>` : ''}
            <div class="acts">${M.done ? next : ''}<button class="p-btn ghost" data-a="restart">Start over</button><button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        }
      }
      body = head + tcard;
    }
    el().innerHTML = body; el().classList.toggle('task-first', !!l && (A.t > 0 || (M && M.type === 'end')));   // phones: after the first task the lesson text moves below
    board.set(bd); caption(cap, !!cap); badge();
  }
  const lessonRow = (l) => { const st = P.l[l.id]; return `<button class="grow" data-a="open" data-v="${esc(l.id)}"><span><b>${esc(l.title)}</b><span class="small ac-sub">${esc(l.idea)}</span></span><span class="s ac-st" style="color:${isDue(st) ? 'var(--ui-warn)' : st && st.done ? 'var(--ui-ok)' : 'var(--ui-t3)'}">${st && st.done ? `<span class="stars" aria-label="${st.stars || 1} of 3 stars">${'&#9733;'.repeat(st.stars || 1)}${'&#9734;'.repeat(3 - (st.stars || 1))}</span><br>` : ''}${gapText(st)}</span></button>`; };
  const TABS = () => `<div class="steps"><div class="p-tabs" role="tablist" aria-label="Academy">${[['lessons', 'Lessons'], ['glossary', 'Glossary']].map(([k, t]) => `<button role="tab" data-a="atab" data-v="${k}" aria-selected="${A.tab === k}">${t}</button>`).join('')}</div></div>`;
  function homeHtml() {
    if (A.tab === 'glossary') return TABS() + glossaryHtml();
    const s = summary(), due = dueList(), n = s.next, q = A.q.trim().toLowerCase();
    // the unit you are in is open; the others fold. A tap opens one.
    const cur = A.open === null ? (n ? n.unit : DATA.units[0].id) : A.open;
    const hits = q ? DATA.lessons.filter((l) => (l.title + ' ' + l.idea + ' ' + l.text.join(' ')).toLowerCase().includes(q)) : [];
    return TABS() + `<div class="card" data-win-title="Academy"><h2>${s.done} of ${s.total} lessons done</h2>
      <div class="p-meter"><i style="width:${s.total ? (s.done / s.total * 100).toFixed(2) : 0}%"></i></div>
      <p class="small">In Waitzkin's order: the pieces, opening principles, endgames, tactics and mates, calculation, strategy and pawn structures, attack, defence, the mind, classic games, and your openings. Each lesson is short and ends with tasks on the board. Finished lessons come back at 1, 3, 7, 14, 30 and 60 days.</p>
      <div class="acts">${n ? `<button class="p-btn primary" data-a="open" data-v="${esc(n.id)}">${icon('play')}${s.done ? 'Continue' : 'Start'}: ${esc(n.title)}</button>` : ''}<button class="p-btn ${due.length ? 'accent-outline' : 'ghost'}" data-a="review" ${due.length ? '' : 'disabled'}>Review due (${due.length})</button></div>
      <label class="p-input" style="margin-top:12px">${icon('search')}<input data-acq value="${esc(A.q)}" placeholder="Find a lesson: rook ending, fork, French" aria-label="Find a lesson"></label>
      ${q ? `<div class="glist" style="margin-top:8px">${hits.slice(0, 20).map(lessonRow).join('') || '<p class="small">No lesson matches.</p>'}</div>` : ''}</div>
      <div class="card ac-unit" data-win-title="Units">${DATA.units.map((u) => {
        const ls = DATA.lessons.filter((l) => l.unit === u.id), d = ls.filter((l) => P.l[l.id] && P.l[l.id].done).length, on = cur === u.id;
        return `<button class="grow ac-uh ${on ? 'on' : ''}" data-a="unit" data-v="${esc(u.id)}" aria-expanded="${on}"><span><b>${esc(u.name)}</b><span class="p-meter"><i style="width:${(d / ls.length * 100).toFixed(2)}%"></i></span></span><span class="s">${d} of ${ls.length}</span></button>
          ${on ? `<div class="ac-ub"><p class="small">${esc(u.why)}</p><div class="glist">${ls.map(lessonRow).join('')}</div>${d < ls.length && ls.flatMap((l) => l.tasks).filter((t) => ['quiz', 'puzzle', 'find', 'tapset', 'line'].includes(t.type)).length >= 3 ? `<div class="acts"><button class="p-btn ghost" data-a="test" data-v="${esc(u.id)}">I know this: test out</button></div>` : ''}</div>` : ''}`;
      }).join('')}</div>`;
  }
  function glossaryHtml() {
    if (!GLOSS) { fetch('data/glossary.json').then((r) => r.json()).then((g) => { GLOSS = g.terms; show(); }).catch(() => { GLOSS = []; show(); }); return '<div class="card"><p class="small">Loading the glossary...</p></div>'; }
    const q = A.gq.trim().toLowerCase(), L = GLOSS.filter((t) => !q || t.term.toLowerCase().includes(q) || (t.also || '').toLowerCase().includes(q) || (q.length > 3 && t.text.toLowerCase().includes(q)));
    return `<div class="card" data-win-title="Glossary"><span class="p-micro">Glossary · ${L.length} of ${GLOSS.length} words</span><label class="p-input" style="margin-top:8px">${icon('search')}<input data-gq value="${esc(A.gq)}" placeholder="Search a chess word" aria-label="Search the glossary"></label>
      <div class="glist" style="margin-top:8px">${L.map((t) => `<div class="gl"><button class="grow" data-a="gshow" data-v="${esc(t.term)}" aria-expanded="${A.g === t.term}"><span><b>${esc(t.term)}</b>${t.also ? ` <span class="small">${esc(t.also)}</span>` : ''}</span>${t.fen ? '<span class="s">board</span>' : ''}</button>${A.g === t.term ? `<div class="ac-ub"><p>${esc(t.text)}</p>${t.lesson && DATA.lessons.some((l) => l.id === t.lesson) ? `<div class="acts"><button class="p-btn accent-outline" data-a="open" data-v="${esc(t.lesson)}">Lesson: ${esc(DATA.lessons.find((l) => l.id === t.lesson).title)}</button></div>` : ''}</div>` : ''}</div>`).join('') || '<p class="small">Nothing found.</p>'}</div></div>`;
  }
  let qT = null;
  el().addEventListener('input', (e) => {
    const k = e.target.hasAttribute('data-acq') ? 'q' : e.target.hasAttribute('data-gq') ? 'gq' : null; if (!k) return; A[k] = e.target.value; const sel = k === 'q' ? '[data-acq]' : '[data-gq]';
    clearTimeout(qT); qT = setTimeout(async () => { await show(); const i = el().querySelector(sel); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200);
  });

  el().addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, M = A.M;
    if (a === 'open') return openLesson(b.dataset.v);
    if (a === 'review') { const d = dueList()[0]; if (d) openLesson(d.id, true); return; }
    if (a === 'home') { A.lesson = null; A.M = null; return show(); }
    if (a === 'next') return nextTask();
    if (a === 'restart') { if (M && M.type !== 'quiz') { A.misses += M.miss ? 1 : 0; startTask(); focus(); } return; }
    if (a === 'takeback') return takeBack();
    if (a === 'hint') return hintTb();
    if (a === 'solve') return solvePuzzle();
    if (a === 'fhint') { M.hint = true; M.miss = true; M.msg = M.task.hint || 'Move the highlighted piece.'; return show(); }
    if (a === 'fshow') return showFind();
    if (a === 'test') return startTest(b.dataset.v);
    if (a === 'unit') { A.open = A.open === b.dataset.v ? '' : b.dataset.v; return show(); }
    if (a === 'atab') { A.tab = b.dataset.v; return show(); }
    if (a === 'gshow') { A.g = A.g === b.dataset.v ? null : b.dataset.v; return show(); }
    if (a === 'pg') { const n = M.task.pages.length; M.i = Math.max(0, Math.min(n - 1, M.i + +b.dataset.v)); if (M.i === n - 1 && !M.done) { M.done = true; } return show(); }
    if (a === 'pgnote') { const P = M.task.pages; let k = M.i + 1; while (k < P.length - 1 && !P[k].key) k++; M.i = Math.min(k, P.length - 1); if (M.i === P.length - 1) M.done = true; return show(); }
    if (a === 'tcheck') return checkTapset();
    if (a === 'tclear') { M.marks.clear(); M.checked = false; M.msg = ''; return show(); }
    if (a === 'opt') { const i = +b.dataset.v; if (M.done) return; if (i === M.task.answer) { M.chosen = i; taskDone(M.miss !== true); } else { M.chosen = i; M.miss = true; show(); } }
  });

  return {
    async draw() { await data(); show(); },
    tap(s) {
      const M = A.M; if (!M || M.done) return;
      const pickMove = (fen, f) => {
        if (!A.pick || s === A.pick) { A.pick = s === A.pick ? null : ownPiece(fen, s) ? s : null; return show(); }
        if (!legalTo(fen, A.pick).includes(s)) { A.pick = ownPiece(fen, s) ? s : null; return show(); }
        const from = A.pick; A.pick = null; f(from, s);
      };
      if (M.type === 'tb' && !M.slip && !M.busy && M.g.turn() === M.task.me) pickMove(M.g.fen(), myTb);
      else if (M.type === 'puzzle' && M.g.turn() === M.me) pickMove(M.g.fen(), myPuzzle);
      else if (M.type === 'find') pickMove(M.g.fen(), myFind);
      else if (M.type === 'line' && M.g.turn() === M.task.me) pickMove(M.g.fen(), myLine);
      else if (M.type === 'tapset') { M.marks.has(s) ? M.marks.delete(s) : M.marks.add(s); M.checked = false; M.msg = ''; show(); }
      else if (M.type === 'reach') {
        if (s === M.sq) { A.pick = A.pick ? null : s; return show(); }
        if (!A.pick) { if (pmap(M.fen)[s]) { M.msg = 'Move the piece on ' + M.sq + '.'; return show(); } A.pick = M.sq; }
        const steps = pieceSteps(M.fen, M.sq, M.task.avoid);
        if (!steps.includes(s)) { M.msg = (M.task.avoid || []).includes(s) ? `${s} is forbidden: a black pawn attacks it.` : `It cannot go to ${s} from ${M.sq}.`; return show(); }
        M.fen = moveOne(M.fen, M.sq, s); M.last = M.sq + s; M.sq = s; M.n++; A.pick = null; M.msg = '';
        if (s === M.task.to) { const par = M.task.par; if (M.n > par) M.miss = true; M.msg = M.n <= par ? `Reached in ${M.n} move${M.n === 1 ? '' : 's'}: the fewest possible.` : `Reached in ${M.n} moves. The fewest possible is ${par}. Start over to find it.`; return taskDone(M.n <= par); }
        show();
      }
    },
    badge: () => data().then(badge),
    summary, open: openLesson,
    state: () => A,   // for browser tests
  };
}
