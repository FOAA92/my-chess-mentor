// My Chess Mentor: Academy (P4). 29 short lessons in data/academy.json, endgame first (Capablanca and Waitzkin
// order), each with tasks on the board: play against perfect play (Lichess tablebase), puzzles from the bundled
// Lichess set, quick questions, and opening lines. Finished lessons come back for review at growing gaps.
// Progress stays on this device (localStorage mcm.academy.v1).
const KEY = 'mcm.academy.v1', DAY = 86400000, GAPS = [1, 3, 7, 14, 30, 60];
const TB = 'https://tablebase.lichess.ovh/standard?fen=';

const load = () => { try { return Object.assign({ l: {}, last: null }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { l: {}, last: null }; } };
const P = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* storage full */ } };
let DATA = null;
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
  const A = { lesson: null, t: 0, M: null, pick: null, review: false, misses: 0 };
  const side = (c) => (c === 'w' ? 'White' : 'Black');
  const later = (ms, f) => setTimeout(f, ms);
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
    else if (task.type === 'quiz') { A.M = { type: 'quiz', task, chosen: null }; show(); }
    else if (task.type === 'line') { A.M = { type: 'line', task, g: new Chess(), i: 0, done: false, msg: '', arrow: false, last: null }; show(); later(400, advLine); }
  }
  function taskDone(clean) {
    A.M.done = true; if (!clean) A.misses++;
    show();
  }
  function nextTask() {
    if (A.t < A.lesson.tasks.length - 1) { A.t++; startTask(); focus(); return; }
    finishLesson();
  }
  function finishLesson() {
    const l = A.lesson, st = P.l[l.id] || {}, clean = A.misses === 0, was = !!st.done;
    if (!was) { st.done = Date.now(); st.n = 0; st.gap = 1; }
    else if (A.review || isDue(st)) { st.n = clean ? (st.n || 0) + 1 : 0; st.gap = clean ? GAPS[Math.min(st.n, GAPS.length - 1)] : 1; }
    if (!was || A.review || isDue(st)) st.due = Date.now() + st.gap * DAY;
    st.clean = clean; P.l[l.id] = st; save();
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
    const M = A.M, g2 = new Chess(M.g.fen()); let mv = g2.move({ from, to, promotion: 'q' }); if (!mv) return show();
    M.hl = null; M.hist.push(M.g.fen()); M.g.move({ from, to, promotion: 'q' }); M.last = from + to; M.msg = ''; M.mine++; M.busy = true; show();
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
    if (!l) body = homeHtml();
    else {
      const unit = DATA.units.find((u) => u.id === l.unit), task = l.tasks[A.t];
      const chips = l.tasks.map((t, i) => `<span class="ac-chip ${i < A.t || (i === A.t && M && M.done) ? 'ok' : i === A.t ? 'on' : ''}">${i + 1}</span>`).join('');
      const head = `<div class="card ac-lesson"><span class="p-micro">${esc(unit.name)}${A.review ? ' · review' : ''}</span><h2>${esc(l.title)}</h2>
        <div class="ac-idea">${icon('bulb')}<span>${esc(l.idea)}</span></div>
        ${A.t === 0 && !(M && M.type === 'end') ? `<div class="ac-text">${l.text.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : `<details class="ac-more"><summary>Read the lesson again</summary><div class="ac-text">${l.text.map((p) => `<p>${esc(p)}</p>`).join('')}</div></details>`}
        <p class="small ac-src">Sources: ${esc(l.sources.join(' · '))}</p></div>`;
      let tcard = '';
      if (M && M.type === 'end') {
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
          tcard = `<div class="card">${tnum}<h3>${task.goal === 'win' ? (task.until === 'mate' ? 'Play it out: checkmate' : 'Play it out: queen the pawn') : `Defend: hold ${task.hold} moves`}</h3>
            <p class="lead">${esc(task.note)}</p><p class="small">${esc(M.info || 'Checking perfect play...')} He answers with perfect play from the Lichess tablebase.</p>${fb}
            <div class="acts">${next}${!M.done ? `${M.slip || M.hist.length ? '<button class="p-btn accent-outline" data-a="takeback">Take back</button>' : ''}<button class="p-btn ghost" data-a="hint">Hint</button><button class="p-btn ghost" data-a="restart">Start over</button>` : ''}<button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        } else if (M.type === 'puzzle') {
          const g = M.g, mine = !M.done && g.turn() === M.me;
          bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: A.pick, dots: A.pick ? legalTo(g.fen(), A.pick) : [], check: g.in_check() ? kingOf(g) : null };
          cap = mine ? `<span class="k">Puzzle</span>Find the best move for ${side(M.me)}.` : '';
          tcard = `<div class="card">${tnum}<h3>${M.done ? (M.failed ? 'Missed' : 'Solved') : `Your move as ${side(M.me)}`}</h3>${fb}
            ${M.done ? `<p class="small">Lichess puzzle ${esc(task.id)}, rated ${task.rating}. <a href="https://lichess.org/training/${esc(task.id)}" target="_blank" rel="noopener">Open on Lichess</a></p>` : ''}
            <div class="acts">${next}${!M.done ? '<button class="p-btn ghost" data-a="solve">Show solution</button>' : ''}<button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        } else if (M.type === 'quiz') {
          bd = { fen: task.fen || 'start', flip: !!task.flip };
          tcard = `<div class="card">${tnum}<h3>${esc(task.q)}</h3><div class="ac-opts">${task.options.map((o, i) => `<button class="ac-opt ${M.chosen == null ? '' : i === task.answer ? 'right' : i === M.chosen ? 'wrong' : ''}" data-a="opt" data-v="${i}" ${M.done ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
            ${M.done ? `<div class="fb">${esc((M.chosen === task.answer ? 'Right. ' : 'Not quite. ') + task.why)}</div>` : M.chosen != null ? `<div class="fb warn">Not that one. Try again.</div>` : ''}
            ${task.checked ? '<p class="small">Answer checked with perfect play (Lichess tablebase).</p>' : ''}
            <div class="acts">${next}<button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        } else if (M.type === 'line') {
          const g = M.g, mine = !M.done && g.turn() === task.me && M.i < task.moves.length, want = task.moves[M.i];
          let arrows = []; if (mine && M.arrow) { const t = new Chess(g.fen()).move(want, { sloppy: true }); if (t) arrows = [t.from + t.to]; }
          bd = { fen: g.fen(), flip: task.me === 'b', last: M.last, pick: A.pick, dots: A.pick ? legalTo(g.fen(), A.pick) : [], arrows, check: g.in_check() ? kingOf(g) : null };
          cap = mine ? `<span class="k">Line</span>Your move as ${side(task.me)}.` : '';
          const list = task.moves.map((m, k) => `${k % 2 === 0 ? `<span class="n">${k / 2 + 1}.</span>` : ''}<span class="${k < M.i ? '' : 'dim'}">${esc(m)}</span>`).join(' ');
          tcard = `<div class="card">${tnum}<h3>Play the line</h3><p class="lead">${esc(task.note)}</p><div class="oline">${list}</div>${fb}
            <div class="acts">${next}<button class="p-btn ghost" data-a="restart">Start over</button><button class="p-btn ghost" data-a="home">All lessons</button></div></div>`;
        }
      }
      body = head + tcard;
    }
    el().innerHTML = body;
    board.set(bd); caption(cap, !!cap); badge();
  }
  function homeHtml() {
    const s = summary(), due = dueList(), n = s.next;
    return `<div class="card"><span class="p-micro">Academy</span><h2>${s.done} of ${s.total} lessons done</h2>
      <div class="p-meter"><i style="width:${s.total ? (s.done / s.total * 100).toFixed(2) : 0}%"></i></div>
      <p class="small">Endgame first, then tactics, mates, rook endings, defence and your opening. Each lesson is short and ends with tasks on the board. Finished lessons come back for review at 1, 3, 7, 14, 30 and 60 days.</p>
      <div class="acts">${n ? `<button class="p-btn primary" data-a="open" data-v="${esc(n.id)}">${icon('play')}${s.done ? 'Continue' : 'Start'}: ${esc(n.title)}</button>` : ''}<button class="p-btn ${due.length ? 'accent-outline' : 'ghost'}" data-a="review" ${due.length ? '' : 'disabled'}>Review due (${due.length})</button></div></div>`
      + DATA.units.map((u) => {
        const ls = DATA.lessons.filter((l) => l.unit === u.id), d = ls.filter((l) => P.l[l.id] && P.l[l.id].done).length;
        return `<div class="card ac-unit"><div class="oset-h"><div><span class="p-micro">${d} of ${ls.length} done</span><h3>${esc(u.name)}</h3></div></div>
          <p class="small">${esc(u.why)}</p><div class="glist" style="margin-top:8px">${ls.map((l) => { const st = P.l[l.id]; return `<button class="grow" data-a="open" data-v="${esc(l.id)}"><span><b>${esc(l.title)}</b><span class="small ac-sub">${esc(l.idea)}</span></span><span class="res small" style="color:${isDue(st) ? 'var(--ui-warn)' : st && st.done ? 'var(--ui-ok)' : 'var(--ui-t3)'}">${st && st.done ? (st.clean ? 'done' : 'done, with misses') : 'new'}</span><span class="s">${gapText(st)}</span></button>`; }).join('')}</div></div>`;
      }).join('');
  }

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
      else if (M.type === 'line' && M.g.turn() === M.task.me) pickMove(M.g.fen(), myLine);
    },
    badge: () => data().then(badge),
    summary, open: openLesson,
    state: () => A,   // for browser tests
  };
}
