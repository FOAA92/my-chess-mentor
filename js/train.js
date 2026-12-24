// My Chess Mentor: Train. Four tabs: Today (what is due), Puzzles (rated, by theme, Rush, puzzle of the day),
// Openings (Learn and Drill your lines with spaced repetition, Import your own), Mistakes (positions from reviews).
import * as Drills from './drills.js';
import * as P from './puzzles.js';
import * as O from './openings.js';
import * as OX from './opening_explain.js';
import * as OL from './opening_lib.js';
import * as TU from './opening_tutorial.js';
import * as TR from './opening_traps.js';
import * as PB from './playbooks.js';

export function createTrain(x) {
  const { board, $, esc, icon, caption, toast, evalBar, legalTo, ownPiece, kingOf, boardIntoView, academy, engine, playFrom } = x;
  const focus = () => setTimeout(() => boardIntoView && boardIntoView(), 50);
  const el = () => $('#s-train');
  const T = { tab: 'today', sets: null, mode: null, pick: null, lib: null, q: '', libN: 40, famOpen: null, opts: { theme: 'mix', masters: true, src: '', side: 'any', first: 'any', reply: 'any', eco: 'any' } };
  OX.load().then(() => OL.library()).then((l) => { T.lib = l; return Promise.all([TU.courses(), TR.load()]); }).then(() => { if ((T.tab === 'openings' || T.tab === 'today') && !T.mode && !el().hidden) show(); });
  try { Object.assign(T.opts, JSON.parse(localStorage.getItem('mcm.train.v1') || '{}')); } catch (e) { /* defaults */ }
  const saveOpts = () => { try { localStorage.setItem('mcm.train.v1', JSON.stringify(T.opts)); } catch (e) { /* ignore */ } };
  const r2 = (n) => n.toFixed(2), sign = (n) => (n >= 0 ? '+' : '') + r2(n);
  const sideName = (c) => (c === 'w' ? 'White' : 'Black');
  const plain = (s) => s.replace(/[+#!?]/g, '');
  function badge() { const n = Drills.due().length + (T.sets ? O.dueAll(T.sets) : 0), b = $('#dueBadge'); b.hidden = !n; b.textContent = n; }
  async function ensureSets() { if (!T.sets) T.sets = await O.sets(); return T.sets; }

  // ---------- shared board input: tap a piece, then its square ----------
  function tapMove(fen, s, onMove) {
    if (!T.pick || s === T.pick) { T.pick = s === T.pick ? null : ownPiece(fen, s) ? s : null; return show(); }
    if (!legalTo(fen, T.pick).includes(s)) { T.pick = ownPiece(fen, s) ? s : null; return show(); }
    const from = T.pick; T.pick = null; onMove(from, s);
  }
  // A delayed step belongs to the task that started it: if you have moved on to another line, chapter or tab, it does nothing.
  const later = (ms, f) => { const M = T.mode, run = M && M.run; setTimeout(() => { if (T.mode === M && (M && M.run) === run) f(); }, ms); };
  let TUT = null, TRP = null;   // made below, once show() exists

  // ================= PUZZLES =================
  async function startPuzzle(kind, opts = {}) {
    let p;
    if (kind === 'daily') { try { p = await P.daily(); } catch (e) { return toast('Lichess did not answer. Puzzle of the day needs the internet.', 'warn'); } }
    else if (kind === 'rush') p = await P.pick(600 + T.mode.rush.solved * 65, 'mix', T.mode.rush.seen);
    else p = await P.pick(P.state.rating, T.opts.theme);
    if (!p) return toast('No more puzzles for that choice. Try Mixed.', 'warn');
    const g = new Chess(p.fen); const me = g.turn() === 'w' ? 'b' : 'w';
    const rush = kind === 'rush' ? T.mode.rush : null;
    T.mode = { type: 'puzzle', kind, p, g, me, step: 0, failed: false, hint: false, done: false, msg: '', last: null, rush, rated: kind === 'rated' };
    if (rush) rush.seen[p.id] = 1;
    T.tab = 'puzzles'; show(); focus();
    later(550, () => playOpp());
  }
  function uciMove(g, u) { return g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); }
  function playOpp() {
    const M = T.mode; if (!M || M.type !== 'puzzle' || M.done) return;
    const u = M.p.moves[M.step]; if (!u) return;
    const mv = uciMove(M.g, u); M.last = mv.from + mv.to; M.step++; show();
  }
  function puzzleMove(from, to) {
    const M = T.mode, want = M.p.moves[M.step];
    const g2 = new Chess(M.g.fen()), mv = g2.move({ from, to, promotion: want && want.slice(0, 4) === from + to ? want[4] || 'q' : 'q' });
    if (!mv) return show();
    const ok = want && (from + to === want.slice(0, 4) || (g2.in_checkmate() && M.step === M.p.moves.length - 1));
    if (!ok) {
      if (!M.failed) { M.failed = true; finishPuzzle(false); }
      M.msg = M.rush ? 'Not that one.' : 'Not that one. This counts as a miss; you can still find the move or show the solution.'; M.wrong = from + to; return show();
    }
    M.wrong = null; uciMove(M.g, from + to + (want[4] || '')); M.last = from + to; M.step++;
    if (M.step >= M.p.moves.length) { if (!M.failed) finishPuzzle(true); M.done = true; M.msg = M.failed ? 'Solved after a miss.' : 'Solved.'; return show(); }
    M.msg = 'Good. Keep going.'; show(); later(380, playOpp);
  }
  function finishPuzzle(won) {
    const M = T.mode; won = won && !M.hint;
    if (won) window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'puzzle' } }));
    if (M.rush) { if (won) M.rush.solved++; else M.rush.strikes++; M.done = true; show(); return later(700, nextRush); }
    if (M.rated) { M.delta = P.rate(M.p, won); }
    if (!won) {   // a missed puzzle goes to your Mistakes deck
      const g = new Chess(M.p.fen); uciMove(g, M.p.moves[0]); const best = new Chess(g.fen()).move({ from: M.p.moves[1].slice(0, 2), to: M.p.moves[1].slice(2, 4), promotion: M.p.moves[1][4] || 'q' });
      Drills.add({ id: 'pz:' + M.p.id, fen: g.fen(), color: M.me, accepted: [M.p.moves[1]], best: best ? best.san : M.p.moves[1], mv: 'Puzzle ' + M.p.id, rule: 'Themes: ' + M.p.themes.map((t) => P.THEME_NAMES[t] || t).join(', '), motif: P.THEME_NAMES[M.p.themes[0]] || '', hint: { text: 'Look at the piece on ' + M.p.moves[1].slice(0, 2) + '.', sq: [M.p.moves[1].slice(0, 2)] }, game: 'puzzles' });
      badge();
    }
  }
  function showSolution() {
    const M = T.mode; if (!M.failed) { M.failed = true; finishPuzzle(false); }
    M.wrong = null; const go = () => { if (M.step >= M.p.moves.length) { M.done = true; M.msg = 'That was the solution.'; return show(); } const mv = uciMove(M.g, M.p.moves[M.step]); M.last = mv.from + mv.to; M.step++; show(); later(650, go); };
    go();
  }
  // Rush: puzzles get harder each time you solve one; three misses or the clock ends it.
  function startRush(min) {
    const rush = { min, solved: 0, strikes: 0, seen: {}, end: Date.now() + min * 60000 }; T.mode = { rush }; startPuzzle('rush');
    const tick = () => { if (rush.over) return; if (!T.mode || T.mode.rush !== rush) { rush.over = true; return; } if ($('#s-train').hidden) { rush.over = true; T.mode = null; return; } const left = rush.end - Date.now(), t = $('#rushclock'); if (t) t.textContent = left > 0 ? `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}` : '0:00'; if (left <= 0) return endRush(); setTimeout(tick, 250); };
    tick();
  }
  function nextRush() { const M = T.mode; if (!M || !M.rush) return; if (M.rush.strikes >= 3 || Date.now() >= M.rush.end) return endRush(); T.mode = { rush: M.rush }; startPuzzle('rush'); }
  function endRush() { const R = T.mode && T.mode.rush; if (!R || R.over) return; R.over = true; const k = 'best' + R.min; const best = P.state.rush[k] || 0; if (R.solved > best) { P.state.rush[k] = R.solved; P.save(); } T.mode = { type: 'rushend', R, best, record: R.solved > best }; show(); }

  // ================= OPENINGS =================
  async function startLine(setId, lineId, kind) {
    const sets = await ensureSets(), set = sets.find((s) => s.id === setId); if (!set) return;
    const line = lineId ? set.lines.find((l) => l.id === lineId) : kind === 'learn' ? set.lines.find((l) => !l.avoid && !O.lineState(l.id)) : O.nextDue(set);
    if (!line) return toast(kind === 'learn' ? 'Every line in this set is learned. Drill them.' : 'Nothing due in this set. Well done.', 'check');
    T.mode = { type: 'line', kind, set, line, g: new Chess(), i: 0, clean: true, me: set.color, last: null, msg: '', done: false, hist: [] };
    T.tab = 'openings'; show(); focus(); later(400, advanceLine);
  }
  // After a line ends: continue with the moves masters play most (Lichess masters database), explained the same way.
  // The extra moves are for practice only; the saved line does not change.
  async function extendLine(n) {
    const M = T.mode; if (!M || M.type !== 'line') return; const g = new Chess(M.g.fen()), add = [];
    for (let k = 0; k < n; k++) { const d = await O.masters(g.fen()); if (!d || !d.moves.length || d.total < 20) break; const m = g.move(d.moves[0].san, { sloppy: true }); if (!m) break; add.push(m.san); }
    if (T.mode !== M) return;
    if (!add.length) return toast('No master games continue from here (or no internet).', 'warn');
    M.line = { ...M.line, moves: [...M.line.moves, ...add] }; M.done = false; M.kind = M.kind === 'drill' ? 'drill' : 'learn'; M.extended = true; M.msg = '';
    toast(`${add.length} more master move${add.length === 1 ? '' : 's'}: ${add.join(' ')}.`, 'check'); show(); later(300, advanceLine);
  }
  // A line from the opening library, practised from either side. Its progress uses the same schedule (id lib:<n>).
  function startLib(i, color, kind) {
    const e = T.lib && T.lib[i]; if (!e) return;
    const line = { id: 'lib:' + i, name: `${e.name} (${e.eco})`, moves: e.moves, note: '' };
    const set = { id: 'lib', name: 'Opening library', color, lines: [line] };
    T.mode = { type: 'line', kind: kind || (O.lineState(line.id) ? 'drill' : 'learn'), set, line, g: new Chess(), i: 0, clean: true, me: color, last: null, msg: '', done: false, hist: [], lib: i };
    T.tab = 'openings'; show(); focus(); later(400, advanceLine);
  }
  function advanceLine() {   // play the other side's moves until it is your turn or the line ends
    const M = T.mode; if (!M || M.type !== 'line' || M.done) return;
    if (M.i >= M.line.moves.length) return endLine();
    if (M.kind === 'watch' || M.g.turn() !== M.me) { const before = M.g.fen(), mv = M.g.move(M.line.moves[M.i], { sloppy: true }); M.hist.push({ fen: before, san: mv.san }); M.last = mv.from + mv.to; M.i++; show(); return later(M.kind === 'watch' ? 900 : 450, advanceLine); }
    show(); mastersFor(); fillWhy();
  }
  function lineMove(from, to) {
    const M = T.mode, want = M.line.moves[M.i], g2 = new Chess(M.g.fen()), mv = g2.move({ from, to, promotion: 'q' });
    if (!mv) return show();
    if (plain(mv.san) !== plain(want)) {
      M.clean = false; M.msg = `Your line plays ${want} here.`; M.showArrow = true; return show();
    }
    const before = M.g.fen(), real = M.g.move(want, { sloppy: true }); M.hist.push({ fen: before, san: real.san }); M.last = real.from + real.to; M.i++; M.msg = ''; M.showArrow = false;
    show(); fillWhy(); later(350, advanceLine);
  }
  function endLine() {
    const M = T.mode; M.done = true;
    if (M.kind !== 'watch' && M.clean !== false) window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'line' } }));
    if (M.kind === 'watch') M.msg = 'Read only: this line shows a move to avoid, so it is never drilled.';
    else if (M.extended) M.msg = M.clean ? 'Clean run through the masters\' moves too (practice: the schedule did not change).' : 'Finished the masters\' moves with a miss (practice).';
    else if (M.kind === 'learn') { O.learned(M.line.id); M.msg = 'Line learned. It comes back tomorrow for its first drill.'; }
    else if (O.isDue(O.lineState(M.line.id))) { const st = O.grade(M.line.id, M.clean); M.msg = (M.clean ? 'Clean run. ' : 'Finished with a miss, so it comes back tomorrow. ') + `Next review ${O.gapText(st)}.` + (O.isMastered(st) ? ' Mastered.' : ''); }
    else M.msg = M.clean ? 'Clean run (practice: the schedule did not change).' : 'Finished with a miss (practice: the schedule did not change).';
    badge(); show(); mastersFor(); fillWhy();
  }
  // ---------- why each move is played (js/opening_explain.js) ----------
  const li = (arr) => `<ul class="why">${arr.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  function moveCard(title, fen, san, upto, extraId) {
    const e = OX.explain(fen, san); if (!e) return '';
    const kn = OX.keyNote(upto);
    return `<div class="card why-card" style="margin:10px 0 0;padding:12px"><span class="p-micro">${esc(title)}</span>
      ${kn ? `<p class="lead" style="margin:6px 0">${esc(kn)}</p>` : ''}
      ${e.pros.length ? `<span class="p-micro" style="color:var(--ui-ok)">What it does</span>${li(e.pros)}` : ''}
      ${e.cons.length ? `<span class="p-micro" style="color:var(--ui-warn)">What it costs</span>${li(e.cons)}` : '<p class="small">No clear cost found by the checks (tempo, early queen, blocked pieces, king safety, pawn structure, material).</p>'}
      ${extraId ? `<div class="small" id="${extraId}"></div>` : ''}</div>`;
  }
  function whyHtml(M, mine, want) {
    const upto = M.line.moves.slice(0, M.i), nm = OX.nameOf(upto), last = M.hist[M.hist.length - 1];
    let h = nm ? `<p class="small" style="margin-top:8px">Position: <b>${esc(nm[1])}</b> (${esc(nm[0])})</p>` : '';
    if (last) { const k = M.hist.length - 1; h += moveCard(`Why ${k % 2 === 0 ? `${k / 2 + 1}.` : `${Math.floor(k / 2) + 1}...`}${last.san} (${sideName(k % 2 === 0 ? 'w' : 'b')}${(k % 2 === 0 ? 'w' : 'b') === M.me ? ', you' : ''})`, last.fen, last.san, upto, 'why-num'); }
    if (mine && M.kind === 'learn') h += moveCard(`Your next move: ${want}. Why to play it`, M.g.fen(), want, [...upto, plain(want)], '');
    return h;
  }
  function aboutHtml(M) {
    const nm = OX.nameOf(M.line.moves) || OX.nameOf(M.line.moves.slice(0, M.i)), n = OX.noteFor(nm && nm[1]) || OX.noteFor(M.line.name);
    if (!n) return '';
    return `<div class="card"><details ${M.kind === 'learn' ? 'open' : ''}><summary><span class="p-micro">About the ${esc(n.key)}</span></summary>
      <p class="lead" style="margin-top:6px">${esc(n.idea)}</p>
      <span class="p-micro">Plans for White</span><p class="small">${esc(n.white)}</p>
      <span class="p-micro">Plans for Black</span><p class="small">${esc(n.black)}</p>
      <span class="p-micro" style="color:var(--ui-ok)">Strengths</span>${li(n.pros || [])}
      <span class="p-micro" style="color:var(--ui-warn)">Weaknesses</span>${li(n.cons || [])}
      ${n.traps && n.traps.length ? `<span class="p-micro">Traps to know</span>${li(n.traps)}` : ''}
      <p class="small">Written for this app from standard opening theory. The move-by-move points above are worked out from the position itself.</p>
      ${TU.courseFor(n.key) ? `<div class="acts"><button class="p-btn accent-outline" data-a="tut-open" data-v="${esc(n.key)}">Step-by-step tutorial of the ${esc(n.key)}</button></div>` : ''}</details></div>`;
  }
  // Numbers for the move just played: how often masters chose it and how it scored, and the engine before and after.
  async function fillWhy() {
    const M = T.mode; if (!M || M.type !== 'line') return; const last = M.hist[M.hist.length - 1]; if (!last) return;
    const after = M.g.fen(), [ms, e0, e1] = await Promise.all([O.masters(last.fen), OX.cloudEval(last.fen), OX.cloudEval(after)]);
    if (T.mode !== M || M.g.fen() !== after) return;
    const box = document.getElementById('why-num'); if (!box) return;
    const out = [], side = new Chess(last.fen).turn();
    if (ms && ms.total) {
      const m = ms.moves.find((x) => plain(x.san) === plain(last.san)), top = ms.moves[0];
      if (m) out.push(`Masters: played in ${m.share.toFixed(2)}% of ${ms.total} games from here. Results after it: White ${m.white.toFixed(2)}%, draw ${m.draws.toFixed(2)}%, Black ${m.black.toFixed(2)}% (${sideName(side)} scores ${(side === 'w' ? m.white + m.draws / 2 : m.black + m.draws / 2).toFixed(2)}%).`);
      else out.push(`Masters almost never play this here (not in the top moves of ${ms.total} games). Their favourite: ${top ? top.san + ` (${top.share.toFixed(2)}%)` : 'none'}.`);
      if (m && top && plain(top.san) !== plain(last.san)) out.push(`The masters' favourite here is ${top.san} (${top.share.toFixed(2)}%).`);
    }
    if (e0 && e1) out.push(`Engine (Lichess cloud, White's view, in pawns): ${OX.evText(e0)} before, ${OX.evText(e1)} after.`);
    else if (e1) out.push(`Engine (Lichess cloud, White's view, in pawns): ${OX.evText(e1)} after this move.`);
    box.innerHTML = out.length ? out.map((t) => `<p class="small" style="margin:4px 0 0">${esc(t)}</p>`).join('') : '<p class="small">Master statistics and the engine need the internet.</p>';
  }
  async function mastersFor() {
    const M = T.mode; if (!T.opts.masters || !M || M.type !== 'line') return;
    const fen = M.g.fen(), d = await O.masters(fen);
    if (T.mode !== M || M.g.fen() !== fen) return;
    M.masters = d; const box = $('#masters'); if (box) box.innerHTML = mastersHtml(d);
  }
  const mastersHtml = (d) => !d ? '<span class="small">Masters\' moves need the internet.</span>' : !d.moves.length ? '<span class="small">No master games from here.</span>'
    : `<span class="p-micro">Masters here (${d.total} games)</span>${d.moves.slice(0, 4).map((m) => `<div class="mrow"><b>${esc(m.san)}</b><span class="p-meter"><i style="width:${m.share.toFixed(2)}%"></i></span><span class="mono">${m.share.toFixed(2)}%</span><span class="small">W ${m.white.toFixed(2)} D ${m.draws.toFixed(2)} B ${m.black.toFixed(2)}</span></div>`).join('')}`;

  // ================= MISTAKES =================
  function startMistake(d) { T.mode = { type: 'mistake', d, tries: 0, done: '' }; T.tab = 'mistakes'; show(); focus(); }
  function mistakeMove(from, to) {
    const M = T.mode, d = M.d, u = from + to;
    if (d.accepted.some((a) => a.slice(0, 4) === u)) { const xx = Drills.grade(d.id, M.tries === 0); M.done = M.tries === 0 ? `Solved. Next time: ${Drills.dueText(xx)} (${Drills.gapDays(xx)} day${Drills.gapDays(xx) === 1 ? '' : 's'}).` : 'Solved with a hint. It comes back tomorrow.'; toast('Correct.', 'check'); }
    else { M.tries++; if (M.tries >= 3) { Drills.grade(d.id, false); M.done = `The move was ${d.best}. It comes back tomorrow.`; } }
    badge(); show();
  }

  // ================= DRAW =================
  const TABS = [['today', 'Today'], ['puzzles', 'Puzzles'], ['openings', 'Openings'], ['mistakes', 'Mistakes']];
  async function show() {
    const sets = await ensureSets(), M = T.mode;
    let body = '', bd = { fen: 'start', flip: false }, cap = '';
    if (T.tab === 'today') body = todayHtml(sets);
    if (T.tab === 'puzzles') {
      if (M && M.type === 'puzzle') {
        const p = M.p, g = M.g, yourTurn = !M.done && g.turn() === M.me;
        bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: T.pick, dots: T.pick ? legalTo(g.fen(), T.pick) : [], check: g.in_check() ? kingOf(g) : null, hl: M.hint && yourTurn ? [p.moves[M.step].slice(0, 2)] : [], arrows: M.wrong ? [] : [] };
        cap = yourTurn ? `<span class="k">${M.rush ? 'Rush' : M.kind === 'daily' ? 'Puzzle of the day' : 'Puzzle'}</span>Find the best move for ${sideName(M.me)}.` : '';
        body = `<div class="card"><div class="pz-head"><span class="p-micro">${M.rush ? `Rush · ${M.rush.min} min · solved ${M.rush.solved} · misses ${M.rush.strikes} of 3` : M.kind === 'daily' ? 'Puzzle of the day (Lichess)' : M.rated ? `Rated · ${T.opts.theme === 'mix' ? 'Mixed' : P.THEME_NAMES[T.opts.theme]}` : 'Practice'}</span>${M.rush ? '<b class="mono" id="rushclock"></b>' : ''}</div>
          <h2>${M.done ? (M.failed ? 'Missed' : 'Solved') : `Your move as ${sideName(M.me)}`}</h2>
          <p class="lead">${esc(M.msg || (yourTurn ? 'One move at a time. A wrong move ends it as a miss.' : ''))}</p>
          ${M.done && M.rated ? `<p class="pz-rate">Puzzle rating <b>${r2(P.state.rating)}</b> <span class="${M.delta >= 0 ? 'up' : 'down'}">${sign(M.delta)}</span></p>` : ''}
          ${M.done || M.failed ? `<p class="small">This puzzle: ${p.rating}. Themes: ${esc(p.themes.map((t) => P.THEME_NAMES[t] || t).join(', '))}. <a href="https://lichess.org/training/${esc(p.id)}" target="_blank" rel="noopener">Open on Lichess</a></p>` : ''}
          <div class="acts">${M.rush ? '' : M.done ? `<button class="p-btn primary" data-a="pz-next">Next puzzle ${icon('chev')}</button>` : `<button class="p-btn accent-outline" data-a="pz-hint">${icon('bulb')}Hint${M.rated ? ' (counts as a miss)' : ''}</button><button class="p-btn ghost" data-a="pz-solve">${icon('eye')}Show the solution</button>`}${M.rush ? '<button class="p-btn ghost" data-a="rush-stop">Stop Rush</button>' : ''}
          ${M.rush ? '' : '<button class="p-btn ghost" data-a="pz-quit">Back</button>'}</div></div>`;
      } else if (M && M.type === 'rushend') {
        body = `<div class="card"><span class="p-micro">Rush · ${M.R.min} min</span><h2>${M.R.solved} solved${M.record ? ' · new best' : ''}</h2><p class="lead">Best before: ${M.best}. Misses: ${M.R.strikes} of 3.</p>
          <div class="acts"><button class="p-btn primary" data-a="rush" data-v="${M.R.min}">Again</button><button class="p-btn ghost" data-a="pz-quit">Back</button></div></div>`;
      } else body = puzzlesHome();
    }
    if (T.tab === 'openings') {
      if (M && ['tut', 'trap', 'club'].includes(M.type)) { const r = M.type === 'tut' ? TUT.view() : TRP.view(); body = r.body; bd = r.bd; cap = r.cap; }
      else if (M && M.type === 'line') {
        const g = M.g, mine = !M.done && g.turn() === M.me && M.i < M.line.moves.length, want = M.line.moves[M.i];
        let arrow = [];
        if (mine && (M.kind === 'learn' || M.showArrow)) { const t = new Chess(g.fen()).move(want, { sloppy: true }); if (t) arrow = [t.from + t.to]; }
        bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: T.pick, dots: T.pick ? legalTo(g.fen(), T.pick) : [], arrows: arrow, check: g.in_check() ? kingOf(g) : null };
        cap = mine ? `<span class="k">${M.kind === 'learn' ? 'Learn' : 'Drill'}</span>${M.kind === 'learn' || M.showArrow ? `Play ${esc(want)}: follow the arrow.` : 'Your move in this line.'}` : '';
        const moveList = M.line.moves.slice(0, M.i).map((m, k) => (k % 2 === 0 ? `<span class="n">${k / 2 + 1}.</span>` : '') + `<span>${esc(m)}</span>`).join(' ');
        body = `<div class="card"><span class="p-micro">${esc(M.set.name)} · ${{ learn: 'Learn', drill: 'Drill', watch: 'Watch' }[M.kind]} · move ${Math.min(Math.ceil((M.i + 1) / 2), Math.ceil(M.line.moves.length / 2))} of ${Math.ceil(M.line.moves.length / 2)}</span>
          <h2>${esc(M.line.name)}</h2>${M.line.note && (M.kind === 'learn' || M.done) ? `<p class="lead">${esc(M.line.note)}</p>` : ''}
          <div class="oline">${moveList || '<span class="small">Start position</span>'}</div>
          ${M.msg ? `<div class="fb ${M.done ? '' : 'warn'}">${esc(M.msg)}</div>` : ''}
          ${whyHtml(M, mine, want)}
          <div class="masters" id="masters">${T.opts.masters && M.masters ? mastersHtml(M.masters) : ''}</div>
          <div class="acts">${M.done && M.set.id === 'lib' ? `<button class="p-btn primary" data-a="lib" data-i="${M.lib}" data-c="${M.me}" data-k="drill">Drill it again</button><button class="p-btn ghost" data-a="lib" data-i="${M.lib}" data-c="${M.me === 'w' ? 'b' : 'w'}" data-k="learn">Learn the other side</button>` : ''}${M.done && M.kind !== 'watch' && M.set.id !== 'lib' ? `<button class="p-btn primary" data-a="ln-next" data-v="${esc(M.set.id)}" data-k="${M.kind}">${M.kind === 'learn' ? 'Learn the next line' : 'Next due line'} ${icon('chev')}</button>${M.kind === 'learn' ? `<button class="p-btn accent-outline" data-a="ln-drillthis">Drill it now</button>` : ''}` : ''}${M.done && M.kind !== 'watch' ? `<button class="p-btn accent-outline" data-a="ln-extend">Keep going: the masters' main line (up to 6 more moves)</button><button class="p-btn accent-outline" data-a="ln-play">${icon('play')}Play on from here</button>${M.set.playbook ? '' : '<button class="p-btn ghost" data-a="ln-book">Add to a playbook</button>'}` : ''}<button class="p-btn ghost" data-a="ln-quit">Back to ${M.set.id === 'lib' ? 'the library' : 'sets'}</button></div></div>${aboutHtml(M)}`;
      } else body = openingsHome(sets);
    }
    if (T.tab === 'mistakes') {
      if (M && M.type === 'mistake') {
        const d = M.d; bd = { fen: d.fen, flip: d.color === 'b', pick: T.pick, dots: T.pick ? legalTo(d.fen, T.pick) : [], hl: M.tries && !M.done ? (d.hint.sq || []) : [] };
        cap = M.done ? '' : `<span class="k">Mistake</span>${esc(d.motif ? 'Pattern: ' + d.motif + '. ' : '')}Find the move.`;
        body = `<div class="card"><span class="p-micro">Mistakes · ${Drills.due().length} due</span><h2>${esc(d.mv)}: find the better move</h2><p class="lead">From ${esc(d.game)}. ${M.done ? '' : `You are ${sideName(d.color)}.`}</p>
          ${M.tries && !M.done ? `<div class="hintbox"><span class="p-micro">${icon('bulb')} Hint</span><div style="margin-top:4px">${esc(M.tries === 1 ? d.hint.text : d.rule)}</div></div>` : ''}
          <div class="fb">${M.done ? esc(M.done) : ''}</div>
          <div class="acts">${M.done ? `<button class="p-btn primary" data-a="mk-next">Next ${icon('chev')}</button>` : M.tries ? '<button class="p-btn accent-outline" data-a="mk-show">Show me</button>' : ''}<button class="p-btn ghost" data-a="mk-del">Remove</button><button class="p-btn ghost" data-a="mk-quit">Back</button></div></div>`;
      } else body = mistakesHome();
    }
    el().innerHTML = `<div class="steps"><div class="p-tabs" role="tablist" aria-label="Train">${TABS.map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${T.tab === k}">${t}</button>`).join('')}</div></div>${body}`;
    board.set(bd); caption(cap, !!cap); evalBar(null); badge();
  }
  function todayHtml(sets) {
    const md = Drills.due().length, od = O.dueAll(sets), st = P.state, td = P.solvedToday(), firstDue = sets.find((s) => O.stats(s).due);
    return `<div class="card"><span class="p-micro">Today</span><h2>${md + od ? `${md + od} to review` : 'Nothing due. Time for puzzles.'}</h2>
      <div class="today">
        <div class="trow"><span class="ic">${icon('target')}</span><div><b>Mistakes</b><span class="small">${md} due · ${Drills.all().length} in your deck</span></div><button class="p-btn ${md ? 'primary' : 'ghost'}" data-a="mk-start" ${md ? '' : 'disabled'}>Start</button></div>
        <div class="trow"><span class="ic">${icon('knight')}</span><div><b>Opening lines</b><span class="small">${od} due${firstDue ? ' · first: ' + esc(firstDue.name) : ''}</span></div><button class="p-btn ${od ? 'primary' : 'ghost'}" data-a="ln-start" data-v="${firstDue ? esc(firstDue.id) : ''}" data-k="drill" ${od ? '' : 'disabled'}>Start</button></div>
        ${academy ? (() => { const a = academy.summary(); return `<div class="trow"><span class="ic">${icon('book')}</span><div><b>Academy</b><span class="small">${a.due} review${a.due === 1 ? '' : 's'} due · ${a.done} of ${a.total} lessons${a.next ? ' · next: ' + esc(a.next.title) : ''}</span></div><button class="p-btn ${a.due ? 'primary' : 'ghost'}" data-a="ac-open">Open</button></div>`; })() : ''}
        ${(() => { const all = TU.coursesSync(), go = all.find((c) => { const s = TU.courseStats(c); return s.done && s.done < s.total; }) || all.find((c) => c.name === 'Ponziani Opening' && !TU.courseStats(c).done); if (!go) return ''; const s = TU.courseStats(go); return `<div class="trow"><span class="ic">${icon('flag')}</span><div><b>Opening tutorial</b><span class="small">${esc(go.name)} · ${s.done} of ${s.total} chapters</span></div><button class="p-btn ghost" data-a="tut-open" data-v="${esc(go.name)}">${s.done ? 'Continue' : 'Start'}</button></div>`; })()}
        <div class="trow"><span class="ic">${icon('bulb')}</span><div><b>Puzzles</b><span class="small">Rating ${r2(st.rating)} · ${td.length} today (${td.filter((x) => x.won).length} solved)</span></div><button class="p-btn primary" data-a="pz-rated">Start</button></div>
        <div class="trow"><span class="ic">${icon('eye')}</span><div><b>Puzzle of the day</b><span class="small">From Lichess (needs the internet)</span></div><button class="p-btn ghost" data-a="pz-daily">Open</button></div>
      </div></div>`;
  }
  function puzzlesHome() {
    const st = P.state, rec = st.recent.slice(0, 10);
    return `<div class="card"><span class="p-micro">Your puzzle rating</span><div class="pz-big">${r2(st.rating)}</div><p class="small">${st.played} played · ${st.played ? (st.won / st.played * 100).toFixed(2) : '0.00'}% solved. 9,177 puzzles from the Lichess database (CC0) ship with the app and work offline.</p>
      <label class="field" style="margin-top:10px"><span class="p-micro">Theme</span><select class="sel" data-theme>${P.THEME_MENU.map((t) => `<option value="${t}" ${T.opts.theme === t ? 'selected' : ''}>${P.THEME_NAMES[t]}</option>`).join('')}</select></label>
      <div class="acts"><button class="p-btn primary" data-a="pz-rated">${icon('play')}Rated puzzle</button><button class="p-btn ghost" data-a="pz-daily">Puzzle of the day</button></div></div>
      <div class="card"><span class="p-micro">Rush</span><p class="small">Puzzles get harder as you go. Three misses or the clock ends it.</p><div class="acts"><button class="p-btn accent-outline" data-a="rush" data-v="3">3 minutes · best ${st.rush.best3 || 0}</button><button class="p-btn accent-outline" data-a="rush" data-v="5">5 minutes · best ${st.rush.best5 || 0}</button></div></div>
      ${rec.length ? `<div class="card"><span class="p-micro">Recent</span><div class="glist" style="margin-top:8px">${rec.map((r) => `<div class="grow"><span>Puzzle ${esc(r.id)} · ${r.r}</span><span class="res" style="color:${r.won ? 'var(--ui-ok)' : 'var(--ui-bad)'}">${r.won ? 'solved' : 'missed'}</span><span class="s mono">${sign(r.d)}</span></div>`).join('')}</div></div>` : ''}`;
  }
  // ---------- Openings home (Remy 2026-12-17): choose what to practise first, then filter ----------
  const SRC = [['tutorial', 'Tutorials'], ['traps', 'Traps'], ['playbook', 'My playbooks'], ['import', 'My imports'], ['builtin', 'Built-in sets'], ['library', 'Opening library']];
  const srcOf = (s) => (s.playbook ? 'playbook' : s.source === 'import' ? 'import' : 'builtin');
  function pickerHtml(sets) {
    const o = T.opts, n = { playbook: 0, import: 0, builtin: 0 }; sets.forEach((s) => { n[srcOf(s)]++; });
    if (!o.src) o.src = n.playbook ? 'playbook' : 'builtin';
    const sel = (k, obj) => `<select class="sel" data-of="${k}" aria-label="${k}">${Object.entries(obj).map(([v, t]) => `<option value="${v}" ${o[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    return `<div class="card"><span class="p-micro">What do you want to practise?</span>
      <div class="p-tabs" role="tablist" aria-label="Source" style="margin-top:8px;flex-wrap:wrap">${SRC.map(([k, t]) => `<button role="tab" data-src="${k}" aria-selected="${o.src === k}">${t} (${k === 'library' ? (T.lib ? T.lib.length : '...') : k === 'tutorial' ? TU.coursesSync().length : k === 'traps' ? TR.all().length : n[k]})</button>`).join('')}</div>
      <div class="fields" style="margin-top:10px;flex-wrap:wrap;gap:8px">${sel('side', { any: 'White and Black', w: 'I play White', b: 'I play Black' })}${sel('first', OL.FIRST)}${OL.REPLIES[o.first] ? sel('reply', OL.REPLIES[o.first]) : ''}${o.src === 'library' ? sel('eco', OL.ECO) : ''}
        <label class="p-input" style="flex:1 1 100%">${icon('search')}<input data-oq value="${esc(T.q)}" placeholder="Search: name, ECO code or moves (e4 e5 Nf3)" aria-label="Search openings"></label></div></div>`;
  }
  function setCard(s, Pg) {
    const st = O.stats(s, Pg);
    return `<div class="card oset" data-nowin><div class="oset-h"><div><span class="p-micro">${sideName(s.color)} · ${s.playbook ? 'your playbook' : s.source === 'import' ? 'your import' : 'master moves'}</span><h3>${esc(s.name)}</h3></div>
      <div class="oset-n"><b>${st.mastered} of ${st.total}</b><span class="small">mastered</span></div></div>
      <div class="p-meter"><i style="width:${st.total ? (st.mastered / st.total * 100).toFixed(2) : 0}%"></i></div>
      <p class="small">${st.learned} learned · ${st.mastered} mastered (two clean runs in a row) · ${st.total - st.mastered} still to master · ${st.due} due</p>
      <div class="acts"><button class="p-btn ${st.learned < st.total ? 'primary' : 'ghost'}" data-a="ln-start" data-v="${esc(s.id)}" data-k="learn" ${st.learned < st.total ? '' : 'disabled'}>Learn next line</button><button class="p-btn ${st.due ? 'primary' : 'ghost'}" data-a="ln-start" data-v="${esc(s.id)}" data-k="drill" ${st.due ? '' : 'disabled'}>Drill due (${st.due})</button><button class="p-btn ghost" data-a="ln-list" data-v="${esc(s.id)}">Lines</button>${s.source === 'import' && !s.playbook ? `<button class="p-btn ghost" data-a="set-del" data-v="${esc(s.id)}">Remove</button>` : ''}</div>
      ${T.listOpen === s.id ? `<div class="glist" style="margin-top:8px">${s.lines.map((l) => { const ls = Pg[l.id]; return `<button class="grow" data-a="ln-one" data-v="${esc(s.id)}" data-l="${esc(l.id)}" ${l.avoid ? 'data-avoid="1"' : ''}><span>${esc(l.name)}</span><span class="res small" style="color:${l.avoid ? 'var(--ui-warn)' : O.isMastered(ls) ? 'var(--ui-ok)' : 'var(--ui-t3)'}">${l.avoid ? 'avoid: read only' : O.isMastered(ls) ? 'mastered' : ls ? 'learned' : 'new'}</span><span class="s">${l.avoid ? '' : O.gapText(ls)}</span></button>`; }).join('')}</div>` : ''}</div>`;
  }
  function libraryHtml() {
    if (!T.lib) return '<div class="card"><p class="small">Loading the opening library...</p></div>';
    const o = { ...T.opts, q: T.q }, L = OL.filterLib(T.lib, o), Pg = O.progress();
    const row = (e) => { const side = o.side !== 'any' ? o.side : OL.sideOf(e), st = Pg['lib:' + e.i];
      return `<div class="grow" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:200px"><b>${esc(e.name)}</b> <span class="small">${esc(e.eco)}</span><br><span class="s mono">${esc(OL.movesText(e.moves))}</span></span>
        <span class="small" style="color:${O.isMastered(st) ? 'var(--ui-ok)' : 'var(--ui-t3)'}">${O.isMastered(st) ? 'mastered' : st ? 'learned, ' + O.gapText(st) : ''}</span>
        <button class="p-btn ${side === 'w' ? 'primary' : 'ghost'}" data-a="lib" data-i="${e.i}" data-c="w">As White</button><button class="p-btn ${side === 'b' ? 'primary' : 'ghost'}" data-a="lib" data-i="${e.i}" data-c="b">As Black</button></div>`; };
    let body;
    if (T.q.trim() || L.length <= 60) body = `<div class="glist">${L.slice(0, T.libN).map(row).join('')}</div>${L.length > T.libN ? `<div class="acts"><button class="p-btn ghost" data-a="lib-more">Show 40 more (${L.length - T.libN} left)</button></div>` : ''}`;
    else {
      const fam = new Map(); L.forEach((e) => { if (!fam.has(e.family)) fam.set(e.family, []); fam.get(e.family).push(e); });
      body = `<div class="glist">${[...fam.entries()].sort((x, y) => y[1].length - x[1].length).map(([f, list]) => `<button class="grow" data-a="lib-fam" data-v="${esc(f)}"><span><b>${esc(f)}</b></span><span class="res small">${list.length} line${list.length === 1 ? '' : 's'}</span><span class="s">${OX.noteFor(f) ? 'with notes' : ''}</span></button>${T.famOpen === f ? `<div style="padding-left:12px">${list.slice(0, 80).map(row).join('')}${list.length > 80 ? `<p class="small">${list.length - 80} more: use the search to narrow down.</p>` : ''}</div>` : ''}`).join('')}</div>`;
    }
    return `<div class="card"><span class="p-micro">Opening library · ${L.length} of ${T.lib.length} lines</span><p class="small">Every named opening line (Lichess opening list). Pick a side to practise it: you play your side's moves, the app plays the others and explains every move. Openings marked "with notes" also have a written guide: idea, plans, strengths, weaknesses and traps.</p>${body}</div>`;
  }
  function openingsHome(sets) {
    if (!T.opts.src) T.opts.src = sets.some((s) => s.playbook) ? 'playbook' : 'builtin';
    const Pg = O.progress(), o = { ...T.opts, q: T.q };
    let body = '';
    if (T.opts.src === 'library') body = libraryHtml();
    else if (T.opts.src === 'tutorial') body = tutorialsHtml();
    else if (T.opts.src === 'traps') body = TRP.listHtml();
    else {
      const mine = OL.filterSets(sets.filter((s) => srcOf(s) === T.opts.src), o);
      body = mine.length ? mine.map((s) => setCard(s, Pg)).join('') : `<div class="card"><p class="small">${T.opts.src === 'playbook' ? 'No playbook chapters match. Make or import a playbook in Playbooks, or change the filters.' : T.opts.src === 'import' ? 'No imported lines match. Import a PGN below, or change the filters.' : 'No built-in set matches these filters.'}</p></div>`;
    }
    return pickerHtml(sets) + body
      + `<div class="card"><span class="p-micro">Import your own lines</span><p class="small">A PGN file (one game per line, like your Ponziani.pgn) or your old Chess-Trainer.html. They stay on this device only.</p>
      <div class="acts"><label class="p-btn accent-outline" style="cursor:pointer">${icon('download')}Choose a file<input type="file" accept=".pgn,.html,.htm,.json,.txt" data-import hidden></label></div>
      <textarea class="ta" data-paste placeholder="Or paste PGN here" style="margin-top:8px"></textarea><div class="acts"><button class="p-btn ghost" data-a="paste">Import pasted text</button></div>
      <div class="togrow" style="margin-top:10px"><button class="p-toggle" role="switch" data-masters aria-checked="${T.opts.masters}" aria-label="Show masters' moves"></button><span>Show what masters played at each move (Lichess explorer, needs the internet)</span></div></div>`;
  }
  function mistakesHome() {
    const due = Drills.due(), up = Drills.upcoming();
    return `<div class="card"><span class="p-micro">Mistakes · ${due.length} due today · ${Drills.all().length} in total</span><h2>${due.length ? 'Ready when you are' : Drills.all().length ? 'All done for today' : 'No mistakes saved yet'}</h2>
      <p class="small">Key mistakes from your reviews and puzzles you missed come back at growing gaps (1, 3, 7, 14, 30 days).</p>
      <div class="acts"><button class="p-btn primary" data-a="mk-start" ${due.length ? '' : 'disabled'}>Start (${due.length})</button></div></div>
      ${up.length ? `<div class="card"><span class="p-micro">Coming up</span><div class="glist" style="margin-top:8px">${up.slice(0, 12).map((d) => `<div class="grow"><span>${esc(d.mv)}</span><span class="res small">${esc(d.motif)}</span><span class="s">${Drills.dueText(d)}</span></div>`).join('')}</div></div>` : ''}`;
  }

  // ================= ADD A LINE TO A PLAYBOOK =================
  // Asks which chapter (same colour), or makes a new chapter or playbook. The line then drills with the rest of the book.
  function addToBook(line) {
    const books = PB.all(), opts = books.flatMap((p) => p.chapters.filter((c) => c.color === line.color).map((c) => ({ v: `${p.id}|${c.id}`, t: `${p.name}: ${c.name}` })));
    T.book = line; const d = $('#bookpop') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'bookpop', className: 'kpop' }));
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Add to a playbook');
    d.innerHTML = `<div class="kp-h"><b>Add to a playbook</b><button class="p-icon-btn" data-a="bk-x" aria-label="Close">${icon('x')}</button></div><p class="small">${esc(line.name)} (${line.moves.length} half-moves)</p>
      <div class="glist">${opts.map((o) => `<button class="grow" data-a="bk-in" data-v="${esc(o.v)}">${esc(o.t)}</button>`).join('')}${books.map((p) => `<button class="grow" data-a="bk-new" data-v="${esc(p.id)}">New chapter in ${esc(p.name)}</button>`).join('')}<button class="grow" data-a="bk-new" data-v="">New playbook with this line</button></div>`;
    d.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) bookPick(b.dataset.a, b.dataset.v); }; d.classList.add('on');
  }
  function bookPick(a, v) {
    const L = T.book; $('#bookpop').classList.remove('on'); if (a === 'bk-x' || !L) return;
    const ln = { name: L.name, moves: L.moves, note: '' }, chName = L.name.split(/[:(]/)[0].trim();
    if (a === 'bk-in') { const [p, c] = v.split('|'); toast(PB.addLine(p, c, ln) ? 'Line added to your playbook.' : 'That line is already in this chapter.', 'check'); }
    else { const p = v ? PB.get(v) : PB.create(L.color === 'w' ? 'My White openings' : 'My Black openings'); PB.addChapter(p.id, { name: chName, color: L.color, lines: [ln] }); toast(`Added to ${p.name}, new chapter ${chName}.`, 'check'); }
    T.sets = null;
  }

  // ================= TUTORIALS (js/opening_tutorial.js) =================
  async function scheduleTut(c, ch) {   // the chapter's line goes into a set under My imports, so it is drilled at growing gaps
    const C = c.chapters[ch], id = 'tut-' + c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const old = (await O.sets()).find((s) => s.id === 'my-' + id), lines = old ? old.lines.map((l) => ({ name: l.name, moves: l.moves, note: l.note || '' })) : [];
    const name = `${c.name}: ${C.name}`;
    if (lines.some((l) => l.name === name)) return toast('This line is already in your schedule (My imports).', 'check');
    lines.push({ name, moves: C.moves, note: 'From the step-by-step tutorial.' });
    O.importText(JSON.stringify([{ id, name: 'Tutorial: ' + c.name, color: c.side, lines }]), 'tutorial'); T.sets = null;
    toast(`Added to My imports: Tutorial: ${c.name}. Learn and drill it there.`, 'check'); ensureSets().then(badge);
  }
  function tutorialsHtml() {
    const all = TU.coursesSync ? TU.coursesSync() : [], q = T.q.trim().toLowerCase(), o = T.opts;
    const L = all.filter((c) => (o.side === 'any' || c.side === o.side) && (!q || c.name.toLowerCase().includes(q)) && (o.first === 'any' || (c.chapters[0].moves[0] || '') === o.first));
    if (!L.length) return '<div class="card"><p class="small">No tutorial matches these filters.</p></div>';
    return `<div class="card"><span class="p-micro">Step-by-step tutorials · ${L.length} of ${all.length}</span><p class="small">The main line plus the most common other replies, one chapter each. Every move is explained: the idea, what it does, what it costs, what masters play there and how it scores. You find your own moves.</p>
      <div class="glist" style="margin-top:8px">${L.map((c) => { const st = TU.courseStats(c);
        return `<div class="grow" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:200px"><b>${esc(c.name)}</b> <span class="small">you play ${sideName(c.side)}</span><br><span class="s mono">${esc(c.chapters[0].moves.slice(0, 8).join(' '))} ...</span></span>
          <span class="small" style="color:${st.done === st.total ? 'var(--ui-ok)' : 'var(--ui-t3)'}">${st.done} of ${st.total} chapters</span><button class="p-btn ${st.done ? 'ghost' : 'primary'}" data-a="tut-open" data-v="${esc(c.name)}">${st.done ? 'Continue' : 'Start'}</button></div>`; }).join('')}</div></div>`;
  }

  // ================= EVENTS =================
  el().addEventListener('click', async (e) => {
    const sb = e.target.closest('[data-src]'); if (sb) { T.opts.src = sb.dataset.src; T.libN = 40; T.famOpen = null; saveOpts(); return show(); }
    const b = e.target.closest('[data-a],[data-tab],[data-masters]'); if (!b) return;
    if (b.dataset.tab) { T.tab = b.dataset.tab; T.pick = null; if (T.mode && !(T.mode.type === 'puzzle' && T.tab === 'puzzles') && !(['line', 'tut', 'trap', 'club'].includes(T.mode.type) && T.tab === 'openings') && !(T.mode.type === 'mistake' && T.tab === 'mistakes')) T.mode = null; return show(); }
    if (b.hasAttribute('data-masters')) { T.opts.masters = !T.opts.masters; saveOpts(); return show(); }
    const a = b.dataset.a, v = b.dataset.v;
    if (a && a.startsWith('tut-') && TUT.click(a, v)) return;
    if (a && /^(tr|cm)-/.test(a) && TRP.click(a, v, b)) return;
    if (a === 'ln-book') { const M = T.mode; return addToBook({ name: M.line.name, moves: M.line.moves, color: M.me }); }
    if (a === 'ln-play') { const M = T.mode; return playFrom(M.g.fen(), M.me, M.line.name); }
    if (a === 'bk-new' || a === 'bk-in' || a === 'bk-x') return bookPick(a, v);
    if (a === 'ac-open') return academy && academy.open();
    if (a === 'pz-rated') return startPuzzle('rated');
    if (a === 'pz-daily') return startPuzzle('daily');
    if (a === 'pz-next') return startPuzzle(T.mode && T.mode.kind === 'daily' ? 'rated' : T.mode.kind);
    if (a === 'pz-hint') { T.mode.hint = true; if (T.mode.rated && !T.mode.failed) { T.mode.failed = true; finishPuzzle(false); } return show(); }
    if (a === 'pz-solve') return showSolution();
    if (a === 'pz-quit') { T.mode = null; return show(); }
    if (a === 'rush') return startRush(+v);
    if (a === 'rush-stop') return endRush();
    if (a === 'lib') return startLib(+b.dataset.i, b.dataset.c, b.dataset.k);
    if (a === 'ln-extend') return extendLine(6);
    if (a === 'lib-fam') { T.famOpen = T.famOpen === v ? null : v; return show(); }
    if (a === 'lib-more') { T.libN += 40; return show(); }
    if (a === 'ln-start') return startLine(v, null, b.dataset.k);
    if (a === 'ln-next') return startLine(v, null, b.dataset.k);
    if (a === 'ln-drillthis') { const M = T.mode; T.mode = null; return startLine(M.set.id, M.line.id, 'drill'); }
    if (a === 'ln-one') { const sets = await ensureSets(), set = sets.find((s) => s.id === v), l = set.lines.find((x) => x.id === b.dataset.l); return startLine(v, l.id, l.avoid ? 'watch' : O.lineState(l.id) ? 'drill' : 'learn'); }
    if (a === 'ln-list') { T.listOpen = T.listOpen === v ? null : v; return show(); }
    if (a === 'ln-quit') { T.mode = null; return show(); }
    if (a === 'set-del') { O.removeSet(v); T.sets = null; toast('Set removed from this device.', 'trash'); return show(); }
    if (a === 'paste') { const t = el().querySelector('[data-paste]').value; if (t.trim()) doImport(t, 'Pasted'); return; }
    if (a === 'mk-start') { const d = Drills.due()[0]; if (d) startMistake(d); return; }
    if (a === 'mk-next') { const d = Drills.due()[0]; if (d) return startMistake(d); T.mode = null; return show(); }
    if (a === 'mk-show') { Drills.grade(T.mode.d.id, false); T.mode.done = `The move was ${T.mode.d.best}. It comes back tomorrow.`; return show(); }
    if (a === 'mk-del') { Drills.remove(T.mode.d.id); T.mode = null; toast('Removed.', 'trash'); return show(); }
    if (a === 'mk-quit') { T.mode = null; return show(); }
  });
  let qT = null;
  el().addEventListener('input', (e) => {
    if (!e.target.hasAttribute('data-oq')) return; T.q = e.target.value; T.libN = 40; clearTimeout(qT);
    qT = setTimeout(async () => { await show(); const i = el().querySelector('[data-oq]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250);
  });
  el().addEventListener('change', (e) => {
    const of = e.target.dataset && e.target.dataset.of; if (of) { T.opts[of] = e.target.value; if (of === 'first') T.opts.reply = 'any'; T.libN = 40; T.famOpen = null; saveOpts(); return show(); }
    if (e.target.hasAttribute('data-theme')) { T.opts.theme = e.target.value; saveOpts(); }
    if (e.target.hasAttribute('data-import')) { const f = e.target.files[0]; if (!f) return; f.text().then((t) => doImport(t, f.name)); }
  });
  function doImport(text, name) {
    try { const added = O.importText(text, name); T.sets = null; toast(`Imported ${added.length} set${added.length === 1 ? '' : 's'}: ${added.map((s) => s.name).join(', ')}.`, 'check'); show(); }
    catch (err) { toast('Could not read that: ' + err.message, 'warn'); }
  }

  TUT = TU.createTutorial({ T, show, esc, icon, toast, later, plain, sideName, focus, legalTo, kingOf, tapMove, schedule: scheduleTut, extras: (name) => TRP.forCourse(name), addToBook, playFrom });
  TRP = TR.createTraps({ T, show, esc, icon, toast, later, sideName, focus, legalTo, kingOf, tapMove, engine, openTutorial: (n) => TUT.open(n) });
  return {
    draw: () => show(),
    tap(s) {
      const M = T.mode; if (!M) return;
      if (M.type === 'puzzle' && !M.done && M.g.turn() === M.me) tapMove(M.g.fen(), s, puzzleMove);
      else if (M.type === 'line' && !M.done && M.g.turn() === M.me) tapMove(M.g.fen(), s, lineMove);
      else if (M.type === 'mistake' && !M.done) tapMove(M.d.fen, s, mistakeMove);
      else if (M.type === 'tut') TUT.tap(s);
      else if (M.type === 'trap' || M.type === 'club') TRP.tap(s);
    },
    badge: () => { ensureSets().then(badge); },
    open(tab) { T.tab = tab; T.mode = null; T.pick = null; T.sets = null; show(); },
    openSet(id) { T.tab = 'openings'; T.mode = null; T.pick = null; T.sets = null; T.listOpen = id; show(); setTimeout(() => { const b = document.querySelector(`[data-a="ln-list"][data-v="${id}"]`); if (b) b.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300); },
    state: () => T,   // for browser tests
  };
}
