// My Chess Mentor: step-by-step opening tutorials (Remy 2026-12-17: "learn in depth about the opening, every single step").
// One course per opening with written notes (data/opening_tutorials.json, built by tools/build_tutorials.py):
//   Overview (idea, plans, strengths, weaknesses) -> chapters (main line, then the opponent's main sideline).
//   Every ply is a step. Your side's moves: you find the move (hint, then arrow after two misses), then the "why" card.
//   The other side's moves: you see the move coming (arrow), press Next, then read why it was played.
//   Each step shows: the written note when one exists, what the move does and costs (worked out in code), how often
//   masters play it and how it scores, the other moves masters play there and why the most played other move differs.
//   End of chapter: a recall run (no arrows, no notes), then the line can go into the spaced repetition schedule.
// Progress in localStorage mcm.tutorials.v1: { name: { chapterIndex: { done, first, total, recall } } }.
import * as OX from './opening_explain.js';

let DATA = null;
// The file keeps steps short: [move, games, [[move, share, w, d, b]...]], and a sideline only from its branch on.
function unpack(c) {
  const full = (st) => ({ san: st[0], total: st[1], alt: st[2].map(([san, share, w, d, b]) => ({ san, share, w, d, b })) });
  c.chapters.forEach((ch) => { ch.steps = ch.steps.map(full); if (ch.from) ch.steps = c.chapters[0].steps.slice(0, ch.from).concat(ch.steps); });
  return c;
}
export async function courses() {
  if (!DATA) DATA = await fetch('data/opening_tutorials.json').then((r) => r.json()).then((d) => d.courses.map(unpack)).catch(() => []);
  return DATA;
}
export const coursesSync = () => DATA || [];
export const courseFor = (name) => (DATA || []).find((c) => c.name === name) || null;

const KEY = 'mcm.tutorials.v1';
export function progress() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
// Progress of one chapter. When a course gets a new main line ("rev" in the data), progress on the old line is not shown.
const chProg = (P, c, i) => { const p = P[c.name] && P[c.name][i]; return p && (p.rev || 1) === (c.rev || 1) ? p : null; };
function saveProgress(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* storage full */ } }
export function courseStats(c) {
  const P = progress(), L = c.chapters.map((_, i) => chProg(P, c, i) || {});
  return { done: L.filter((p) => p.done).length, total: L.length, recalled: L.filter((p) => p.recall).length };
}

export function createTutorial(x) {
  const { T, show, esc, icon, toast, later, plain, sideName, focus } = x;
  const li = (arr) => `<ul class="why">${arr.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
  const pct = (n) => n.toFixed(2) + '%';
  const scoreFor = (a, side) => (side === 'w' ? a.w + a.d / 2 : a.b + a.d / 2);
  const moverOf = (i) => (i % 2 === 0 ? 'w' : 'b');

  function open(name) {
    const c = courseFor(name); if (!c) return toast('No tutorial for this opening yet.', 'warn');
    T.mode = { type: 'tut', c, stage: 'overview', ch: 0 }; T.tab = 'openings'; show(); focus();
  }
  function startChapter(ch, recall) {
    const M = T.mode, C = M.c.chapters[ch];
    Object.assign(M, { run: (M.run || 0) + 1, stage: 'play', ch, C, i: 0, g: new Chess(), me: M.c.side, miss: 0, first: 0, asked: 0, wrong: null, hint: false, recall: !!recall, shown: false, last: null, hist: [] });
    // In a sideline, the shared moves before the branch are played at once (they were taught in the main line).
    if (!recall && C.from > 0) { for (let k = 0; k < C.from; k++) step(true); M.msg = `This chapter branches off after ${C.from} moves of the main line: ${C.moves.slice(0, C.from).join(' ')}.`; }
    show(); focus(); later(300, auto);
  }
  // play the move at M.i on the board
  function step(silent) {
    const M = T.mode, before = M.g.fen(), mv = M.g.move(M.C.moves[M.i], { sloppy: true }); if (!mv) return;
    if (moverOf(M.i) !== M.me) M.msg = ''; M.hist.push({ fen: before, san: mv.san, i: M.i }); M.last = mv.from + mv.to; M.i++; M.shown = !silent; M.wrong = null; M.hint = false; M.miss = 0;
    if (!silent && M.recall && M.i >= M.C.moves.length) later(700, endChapter);   // in the lesson you read the last note first, then press Finish
  }
  const yourTurn = (M) => M.stage === 'play' && M.i < M.C.moves.length && moverOf(M.i) === M.me;
  // in a recall run the other side moves by itself; in the lesson you press Next to see each of his moves
  function auto() { const M = T.mode; if (!M || M.type !== 'tut' || M.stage !== 'play' || !M.recall) return; if (M.i < M.C.moves.length && !yourTurn(M)) { step(); show(); later(500, auto); } }
  function back() {
    const M = T.mode; if (!M.hist.length) return; const h = M.hist.pop();
    M.g = new Chess(h.fen); M.i = h.i; const p = M.hist[M.hist.length - 1]; M.last = p ? (() => { const t = new Chess(p.fen).move(p.san); return t.from + t.to; })() : null; M.shown = false; M.wrong = null; show();
  }
  function move(from, to) {
    const M = T.mode, want = M.C.moves[M.i], g2 = new Chess(M.g.fen()), mv = g2.move({ from, to, promotion: 'q' });
    if (!mv) return show();
    if (plain(mv.san) !== plain(want)) {
      M.miss++; M.wrong = { san: mv.san, fen: M.g.fen() };
      M.msg = M.miss >= 2 ? `Not the book move. The arrow shows it: ${want}. Play it to go on.` : 'Not the book move. Read what your move does below, then try again (Hint gives a clue).';
      return show();
    }
    M.asked++; if (M.miss === 0 && !M.hint) M.first++;
    M.msg = M.miss === 0 && !M.hint ? 'Right: that is the book move.' : 'Book move found.';
    step(); show();
    if (M.recall) later(450, auto);
  }
  function endChapter() {
    const M = T.mode; if (!M || M.type !== 'tut' || M.stage !== 'play') return;
    M.stage = 'end';
    const P = progress(), p = (P[M.c.name] ||= {}); if (!chProg(P, M.c, M.ch)) p[M.ch] = {};
    const cur = p[M.ch]; if (M.c.rev) cur.rev = M.c.rev;
    if (M.recall) { cur.recall = M.first === M.asked; cur.recallScore = [M.first, M.asked]; }
    else { cur.done = true; cur.first = M.first; cur.total = M.asked; }
    saveProgress(P);
    if (!M.recall || M.first === M.asked) window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'line' } }));
    show();
  }

  // ---------- the why card for a move already played ----------
  function whyCard(h, M) {
    const k = h.i, side = moverOf(k), st = M.C.steps[k], upto = M.C.moves.slice(0, k + 1);
    const e = OX.explain(h.fen, h.san) || { pros: [], cons: [] }, kn = OX.keyNote(upto.map(plain));
    const alts = (st && st.alt) || [], me = alts.find((a) => plain(a.san) === plain(h.san)), other = alts.find((a) => plain(a.san) !== plain(h.san));
    let alt = '';
    if (alts.length) {
      alt = `<span class="p-micro">What masters play here (${st.total} games)</span><div class="glist" style="margin-top:6px">${alts.slice(0, 4).map((a) => `<div class="tut-alt ${plain(a.san) === plain(h.san) ? 'is' : ''}"><b>${esc(a.san)}</b><span class="bar"><i style="width:${a.share.toFixed(2)}%"></i></span><span class="mono">${pct(a.share)}</span><span class="small sc">${sideName(side)} scores ${pct(scoreFor(a, side))}</span></div>`).join('')}</div>`;
      if (other && other.share >= 5) {
        const oe = OX.explain(h.fen, other.san);
        if (oe) alt += `<p class="small" style="margin-top:8px"><b>And ${esc(other.san)}?</b> The other serious choice (${pct(other.share)} of master games, ${sideName(side)} scores ${pct(scoreFor(other, side))} against ${me ? pct(scoreFor(me, side)) : 'no data'} for ${esc(h.san)}).</p>${oe.pros.length ? li(oe.pros.slice(0, 2)) : ''}`;
      }
    }
    const num = `${Math.floor(k / 2) + 1}${side === 'w' ? '.' : '...'}${h.san}`;
    return `<div class="card why-card tut-why" data-win-title="Why this move"><span class="p-micro">${sideName(side)}${side === M.me ? ' (you)' : ''} · move ${num}</span>
      ${kn ? `<p class="lead" style="margin:6px 0">${esc(kn)}</p>` : ''}
      ${e.pros.length ? `<span class="p-micro" style="color:var(--ui-ok)">What it does</span>${li(e.pros)}` : ''}
      ${e.cons.length ? `<span class="p-micro" style="color:var(--ui-warn)">What it costs</span>${li(e.cons)}` : ''}
      ${alt}</div>`;
  }
  function wrongCard(M) {
    const w = M.wrong; if (!w) return '';
    const e = OX.explain(w.fen, w.san) || { pros: [], cons: [] }, st = M.C.steps[M.i], a = st && st.alt.find((z) => plain(z.san) === plain(w.san));
    return `<div class="card why-card" data-win-title="Your try"><span class="p-micro" style="color:var(--ui-warn)">Your move ${esc(w.san)}</span>
      <p class="small">${a ? `Masters play it in ${pct(a.share)} of games here and ${sideName(M.me)} scores ${pct(scoreFor(a, M.me))}. It is playable, but this tutorial teaches the main line.` : 'Masters (almost) never play it here.'}</p>
      ${e.pros.length ? `<span class="p-micro">What it does</span>${li(e.pros.slice(0, 3))}` : ''}${e.cons.length ? `<span class="p-micro">What it costs</span>${li(e.cons.slice(0, 3))}` : ''}</div>`;
  }
  function hintText(M) {
    const want = M.C.moves[M.i], t = new Chess(M.g.fen()).move(want, { sloppy: true }); if (!t) return '';
    const kinds = { p: 'a pawn', n: 'a knight', b: 'a bishop', r: 'a rook', q: 'the queen', k: 'the king' };
    return `Move ${kinds[t.piece]}${t.captured ? ', and it captures' : ''}${t.flags.includes('k') || t.flags.includes('q') ? ' (castling)' : ''}.`;
  }

  // ---------- views ----------
  function overview(M) {
    const c = M.c, n = OX.noteFor(c.name) || {}, P = progress();
    return `<div class="card"><span class="p-micro">Tutorial · you play ${sideName(c.side)}</span><h2>${esc(c.name)}</h2>
      <p class="lead">${esc(n.idea || '')}</p>
      <span class="p-micro">Plans for White</span><p class="small">${esc(n.white || '')}</p>
      <span class="p-micro">Plans for Black</span><p class="small">${esc(n.black || '')}</p>
      <span class="p-micro" style="color:var(--ui-ok)">Strengths</span>${li(n.pros || [])}
      <span class="p-micro" style="color:var(--ui-warn)">Weaknesses</span>${li(n.cons || [])}
      <p class="small">How it works: you find every ${sideName(c.side)} move yourself (Hint gives a clue, the arrow comes after two misses). For each ${c.side === 'w' ? 'Black' : 'White'} move you see it coming, then press Next. Every move is explained: the idea, what it does, what it costs, what masters play there and how it scores.</p></div>
      <div class="card"><span class="p-micro">Chapters</span><div class="glist" style="margin-top:8px">${c.chapters.map((ch, i) => { const p = chProg(P, c, i) || {};
        return `<div class="grow" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:180px"><b>${i + 1}. ${esc(ch.name)}</b><br><span class="s mono">${esc(ch.moves.slice(ch.from, ch.from + 10).join(' '))}${ch.moves.length > ch.from + 10 ? ' ...' : ''}</span></span>
          <span class="small" style="color:${p.recall ? 'var(--ui-ok)' : p.done ? 'var(--ui-t2)' : 'var(--ui-t3)'}">${i && ch.p ? `<span title="How often the main line reaches this reply in master games">${pct(ch.p)} of games · </span>` : ''}${p.recall ? 'recalled clean' : p.done ? `done · ${p.first} of ${p.total} first try` : 'new'}</span>
          <button class="p-btn ${p.done ? 'ghost' : 'primary'}" data-a="tut-ch" data-v="${i}">${p.done ? 'Again' : 'Start'}</button>${p.done ? `<button class="p-btn accent-outline" data-a="tut-recall" data-v="${i}">Recall run</button>` : ''}</div>`; }).join('')}</div>
      ${n.traps && n.traps.length ? `<span class="p-micro" style="display:block;margin-top:10px">Know this</span>${li(n.traps)}` : ''}
      <div class="acts"><button class="p-btn ghost" data-a="tut-lib">All library lines of this opening</button><button class="p-btn ghost" data-a="tut-quit">Back</button></div></div>${x.extras(c.name)}`;
  }
  function playView(M) {
    const total = M.C.moves.length, mine = yourTurn(M), last = M.hist[M.hist.length - 1];
    const list = M.C.moves.slice(0, M.i).map((m, k) => (k % 2 === 0 ? `<span class="n">${k / 2 + 1}.</span>` : '') + `<span>${esc(m)}</span>`).join(' ');
    let prompt;
    if (M.i >= total) prompt = 'Last move of the chapter. Read why, then finish.';
    else if (mine) prompt = `Your move as ${sideName(M.me)}. ${M.recall ? 'Recall run: no arrows, no notes.' : 'What would you play?'}`;
    else prompt = `${sideName(moverOf(M.i))} plays ${M.C.moves[M.i]} (the arrow). Press Next to see it played.`;
    return `<div class="card"><span class="p-micro">${esc(M.c.name)} · chapter ${M.ch + 1}: ${esc(M.C.name)}${M.recall ? ' · recall run' : ''} · move ${Math.min(Math.floor(M.i / 2) + 1, Math.ceil(total / 2))} of ${Math.ceil(total / 2)}</span>
      <h2>${esc(prompt)}</h2>
      <div class="oline">${list || '<span class="small">Start position</span>'}</div>
      ${M.msg ? `<div class="fb ${M.wrong ? 'warn' : ''}">${esc(M.msg)}</div>` : ''}
      ${mine && M.hint && !M.recall ? `<div class="hintbox"><span class="p-micro">${icon('bulb')} Hint</span><div style="margin-top:4px">${esc(hintText(M))}</div></div>` : ''}
      <div class="acts">${M.i >= total && !M.recall ? `<button class="p-btn primary" data-a="tut-end">Finish the chapter ${icon('chev')}</button>` : ''}${!mine && M.i < total && !M.recall ? `<button class="p-btn primary" data-a="tut-next">Next ${icon('chev')}</button>` : ''}${mine && !M.recall ? `<button class="p-btn accent-outline" data-a="tut-hint">${icon('bulb')}Hint</button><button class="p-btn ghost" data-a="tut-show">Show the move</button>` : ''}${M.hist.length && !M.recall ? '<button class="p-btn ghost" data-a="tut-back">Back one move</button>' : ''}<button class="p-btn ghost" data-a="tut-over">Chapters</button></div></div>
      ${M.recall ? '' : wrongCard(M)}${!M.recall && last && M.shown ? whyCard(last, M) : ''}`;
  }
  function endView(M) {
    const next = M.ch + 1 < M.c.chapters.length;
    const clean = M.first === M.asked;
    return `<div class="card mg-result ${clean ? 'win' : ''}"><span class="p-micro">${esc(M.c.name)} · chapter ${M.ch + 1}: ${esc(M.C.name)}</span>
      <h2>${M.recall ? (clean ? 'Recall run: clean' : 'Recall run: not yet') : 'Chapter done'}</h2>
      <p class="lead">You found ${M.first} of ${M.asked} of your moves on the first try${M.asked ? ` (${(M.first / M.asked * 100).toFixed(2)}%)` : ''}.</p>
      <p class="small">${M.recall ? (clean ? 'The line is in your head. Put it in your schedule so it comes back at growing gaps.' : 'Do the chapter again or another recall run; a clean recall shows it stuck.') : 'Next: a recall run, the same line without arrows or notes.'}</p>
      <div class="acts">${M.recall ? '' : `<button class="p-btn primary" data-a="tut-recall" data-v="${M.ch}">Recall run</button>`}${M.recall && !clean ? `<button class="p-btn primary" data-a="tut-recall" data-v="${M.ch}">Try the recall again</button>` : ''}
        <button class="p-btn accent-outline" data-a="tut-sched">Add this line to my schedule</button><button class="p-btn accent-outline" data-a="tut-book">Add to a playbook</button><button class="p-btn accent-outline" data-a="tut-play">${icon('play')}Play on from here</button>
        ${next ? `<button class="p-btn ${M.recall && clean ? 'primary' : 'ghost'}" data-a="tut-ch" data-v="${M.ch + 1}">Next chapter: ${esc(M.c.chapters[M.ch + 1].name)} ${icon('chev')}</button>` : ''}
        <button class="p-btn ghost" data-a="tut-over">Chapters</button></div></div>`;
  }
  function view() {
    const M = T.mode;
    if (M.stage === 'overview') return { body: overview(M), bd: { fen: 'start', flip: M.c.side === 'b' }, cap: '' };
    const g = M.g, mine = yourTurn(M), arrows = [];
    if (M.i < M.C.moves.length && ((!mine && !M.recall) || (mine && M.miss >= 2))) { const t = new Chess(g.fen()).move(M.C.moves[M.i], { sloppy: true }); if (t) arrows.push(t.from + t.to); }
    const bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: T.pick, dots: T.pick && mine ? x.legalTo(g.fen(), T.pick) : [], arrows, check: g.in_check() ? x.kingOf(g) : null };
    const cap = M.stage === 'play' && mine ? `<span class="k">Tutorial</span>Your move as ${sideName(M.me)}.` : '';
    return { body: M.stage === 'end' ? endView(M) : playView(M), bd, cap };
  }
  function click(a, v) {
    const M = T.mode;
    if (a === 'tut-open') { open(v); return true; }
    if (!M || M.type !== 'tut') return false;
    if (a === 'tut-ch') { startChapter(+v, false); return true; }
    if (a === 'tut-recall') { startChapter(+v, true); return true; }
    if (a === 'tut-next') { step(); show(); return true; }
    if (a === 'tut-end') { endChapter(); return true; }
    if (a === 'tut-back') { back(); return true; }
    if (a === 'tut-book') { x.addToBook({ name: `${M.c.name}: ${M.C.name}`, moves: M.C.moves, color: M.c.side }); return true; }
    if (a === 'tut-play') { x.playFrom(M.g.fen(), M.me, `${M.c.name}: ${M.C.name}`); return true; }
    if (a === 'tut-hint') { M.hint = true; show(); return true; }
    if (a === 'tut-show') { M.miss = 2; M.hint = true; M.msg = `The book move is ${M.C.moves[M.i]}: follow the arrow.`; show(); return true; }
    if (a === 'tut-over') { M.stage = 'overview'; show(); return true; }
    if (a === 'tut-quit') { T.mode = null; show(); return true; }
    if (a === 'tut-lib') { T.mode = null; T.opts.src = 'library'; T.q = M.c.name; show(); return true; }
    if (a === 'tut-sched') { x.schedule(M.c, M.ch); return true; }
    return false;
  }
  function tap(s) { const M = T.mode; if (M.stage === 'play' && yourTurn(M)) x.tapMove(M.g.fen(), s, move); }
  return { open, view, click, tap };
}
