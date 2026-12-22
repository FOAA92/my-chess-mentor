// My Chess Mentor: opening traps and club mistakes (Train > Openings).
// Traps (data/opening_traps.json, tools/build_traps.py): famous traps, each checked with Stockfish. Three parts: watch how it
// works with a note on every move, set it yourself, then sit on the other side and avoid it.
// Club mistakes (data/opening_mistakes.json, tools/build_club_mistakes.mjs): moves that players rated about 1200 really choose
// in each opening (Maia-3) and that lose material or the game (Stockfish). You find the answer.
// Progress in localStorage mcm.traps.v1: { t: { trapId: { seen, set, avoid } }, m: { "opening|moves|bad": 1 found first try, 0 missed } }.
import * as Drills from './drills.js';

let TRAPS = null, MIST = null;
export async function load() {
  if (!TRAPS) TRAPS = await fetch('data/opening_traps.json').then((r) => r.json()).then((d) => d.traps).catch(() => []);
  if (!MIST) MIST = await fetch('data/opening_mistakes.json').then((r) => r.json()).catch(() => ({ rating: 1200, courses: {} }));
  return TRAPS;
}
export const all = () => TRAPS || [];
export const trapsFor = (name) => all().filter((t) => t.openings.includes(name));
export const mistakesFor = (name) => (MIST && MIST.courses[name]) || [];
export const mistakeCount = () => (MIST ? Object.values(MIST.courses).reduce((a, x) => a + x.length, 0) : 0);
const KEY = 'mcm.traps.v1';
export function progress() { try { return Object.assign({ t: {}, m: {} }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { t: {}, m: {} }; } }
const write = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* storage full */ } };
const mark = (id, k) => { const p = progress(); (p.t[id] ||= {})[k] = 1; write(p); };
const mkey = (name, x) => `${name}|${x.m.join(' ')}|${x.bad}`;
export const mistakeStats = (name) => { const p = progress().m, L = mistakesFor(name); return { total: L.length, found: L.filter((x) => p[mkey(name, x)] === 1).length }; };

export function createTraps(x) {
  const { T, show, esc, icon, toast, later, sideName, focus, engine, legalTo, kingOf, tapMove } = x;
  const pawns = (cp) => (cp / 100).toFixed(2), opp = (c) => (c === 'w' ? 'b' : 'w');
  const evalWords = (cp) => (cp >= 9000 ? 'mate' : cp <= -9000 ? 'you get mated' : `${cp >= 0 ? '+' : ''}${pawns(cp)}`);
  const num = (i, san) => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}${san}`;
  const xp = () => window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'task' } }));
  const uciOf = (fen, san) => { const m = new Chess(fen).move(san, { sloppy: true }); return m ? m.from + m.to : null; };

  // ================= traps =================
  // stage: watch (Next for every move), set (the opponent plays by itself, you find your side's moves), avoid (one question)
  function open(id, stage = 'watch', back) {
    const t = all().find((z) => z.id === id); if (!t) return;
    const prev = T.mode && T.mode.type === 'trap' ? T.mode.back : null;
    T.mode = { type: 'trap', t, stage, g: new Chess(), i: 0, me: stage === 'avoid' ? opp(t.side) : t.side, miss: 0, misses: 0, last: null, msg: '', done: false, back: back || prev || null };
    const M = T.mode; T.tab = 'openings'; T.pick = null;
    if (stage === 'avoid') while (M.i < t.slip) push();
    show(); focus(); if (stage === 'set') later(400, auto);
  }
  function push() { const M = T.mode, mv = M.g.move(M.t.moves[M.i], { sloppy: true }); M.last = mv.from + mv.to; M.i++; M.miss = 0; M.hint = false; }
  function finish() { const M = T.mode; M.done = true; mark(M.t.id, M.stage === 'watch' ? 'seen' : M.stage); if (M.stage !== 'watch') xp(); }
  function next() { const M = T.mode; if (M.i < M.t.moves.length) push(); if (M.i >= M.t.moves.length) finish(); show(); }
  function auto() { const M = T.mode; if (!M || M.type !== 'trap' || M.stage !== 'set' || M.done) return; if (M.i >= M.t.moves.length) { finish(); return show(); } if (M.g.turn() !== M.me) { push(); show(); later(M.i > M.t.slip ? 750 : 450, auto); } else show(); }
  async function move(from, to) {
    const M = T.mode, fen = M.g.fen(), want = uciOf(fen, M.t.moves[M.i]);
    if (M.stage === 'avoid') return avoidMove(from, to);
    const mated = (() => { const g = new Chess(fen); return g.move({ from, to, promotion: 'q' }) && g.in_checkmate(); })();
    if (from + to !== want && !(mated && M.i === M.t.moves.length - 1)) { M.miss++; M.misses++; M.msg = M.miss >= 2 ? `The move is ${M.t.moves[M.i]}: follow the arrow.` : 'Not that one. What does the last move leave open?'; return show(); }
    M.msg = M.i > M.t.slip ? 'Yes.' : ''; push(); if (M.i >= M.t.moves.length) finish(); show(); later(450, auto);
  }
  async function avoidMove(from, to) {
    const M = T.mode, t = M.t, fen = M.g.fen(), g = new Chess(fen), mv = g.move({ from, to, promotion: 'q' }); if (!mv) return show();
    const plain = (s) => s.replace(/[+#]/g, '');
    if (plain(mv.san) === plain(t.moves[t.slip])) { M.misses++; M.msg = `${mv.san} is the mistake: ${t.after <= -9000 ? 'you get mated' : `it leaves you at ${evalWords(t.after)}`} after best play. Look at his checks and captures, then try another move.`; return show(); }
    let ok = plain(mv.san) === plain(t.better), cp = t.before;
    if (!ok) {
      M.busy = true; M.msg = 'The engine is checking your move...'; show();
      const r = await engine.analyse(g.fen(), { depth: 14 }); if (T.mode !== M) return; M.busy = false;
      const l = r.lines && r.lines[0], w = l ? (l.kind === 'mate' ? (l.value > 0 ? 9999 : -9999) : l.value) : 0; cp = M.me === 'w' ? w : -w; ok = cp >= t.before - 80;
    }
    if (!ok) { M.misses++; M.msg = `${mv.san} avoids this trap, but it costs you something else (${evalWords(cp)} for you; the best move keeps ${evalWords(t.before)}). Try again.`; return show(); }
    M.g.move(mv); M.last = from + to; M.chosen = mv.san; M.msg = ''; finish(); show();
  }
  function trapView(M) {
    const t = M.t, total = t.moves.length, at = M.i - 1, isSlip = at === t.slip, mine = !M.done && !M.busy && M.stage !== 'watch' && M.g.turn() === M.me;
    const g = M.g, arrows = [];
    if (M.stage === 'watch' && M.i < total) { const u = uciOf(g.fen(), t.moves[M.i]); if (u) arrows.push(u); }
    if (M.stage === 'set' && mine && M.miss >= 2) { const u = uciOf(g.fen(), t.moves[M.i]); if (u) arrows.push(u); }
    const hintSq = mine && M.hint ? [uciOf(g.fen(), M.stage === 'avoid' ? t.better : t.moves[M.i]).slice(0, 2)] : [];
    const bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: T.pick, dots: T.pick && mine ? legalTo(g.fen(), T.pick) : [], arrows, hl: hintSq, check: g.in_check() ? kingOf(g) : null, badge: isSlip && M.stage === 'watch' && M.last ? { sq: M.last.slice(2, 4), key: 'blunder' } : undefined };
    const list = t.moves.slice(0, M.i).map((m, k) => (k % 2 === 0 ? `<span class="n">${k / 2 + 1}.</span>` : '') + `<span${k === t.slip ? ' style="color:var(--ui-bad)"' : ''}>${esc(m)}${k === t.slip ? '??' : ''}</span>`).join(' ');
    const stageName = { watch: 'how it works', set: 'set the trap', avoid: 'avoid the trap' }[M.stage];
    let head, body = '', btns = '';
    if (M.done) {
      head = M.stage === 'watch' ? (t.end === 'mate' ? 'Checkmate' : 'The trap has worked') : M.stage === 'set' ? (M.misses ? `Done, with ${M.misses} miss${M.misses === 1 ? '' : 'es'}` : 'Clean: you can set it') : `${M.chosen} is safe`;
      const other = M.stage === 'watch' ? ['set', 'Now set it yourself'] : M.stage === 'set' ? ['avoid', 'Now avoid it'] : null;
      if (M.stage === 'avoid') body = `<p class="lead">${esc(t.avoid)}</p><p class="small">Engine: ${esc(t.moves[t.slip])} ${t.after <= -9000 ? 'gets you mated' : `leaves you at ${evalWords(t.after)}`}; ${esc(t.better)} keeps ${evalWords(t.before)}.</p>`;
      else body = `<p class="lead">${esc(t.idea)}</p>`;
      btns = `${other ? `<button class="p-btn primary" data-a="tr-stage" data-v="${other[0]}">${other[1]} ${icon('chev')}</button>` : ''}<button class="p-btn ${other ? 'ghost' : 'accent-outline'}" data-a="tr-stage" data-v="${M.stage}">Again</button>`;
    } else if (M.stage === 'watch') {
      head = M.i === 0 ? `${sideName(t.side)} sets this trap` : isSlip ? `${num(at, t.moves[at])} is the mistake` : num(at, t.moves[at]);
      body = M.i === 0 ? `<p class="lead">${esc(t.idea)}</p>` : `<p class="lead">${esc(t.notes[at] || (at < t.slip ? 'A normal move of this opening.' : at === t.slip ? 'This is the move that loses. The next moves show why.' : 'Follows from the move before.'))}</p>${isSlip ? `<p class="small">Engine, for ${sideName(opp(t.side))}: ${evalWords(t.before)} with ${esc(t.better)}, ${t.after <= -9000 ? 'mated' : evalWords(t.after)} after this move.</p>` : ''}`;
      btns = `<button class="p-btn primary" data-a="tr-next">Next ${icon('chev')}</button>${M.i ? '<button class="p-btn ghost" data-a="tr-back">Back one move</button>' : ''}`;
    } else if (M.stage === 'set') {
      head = mine ? `Your move as ${sideName(M.me)}` : `${sideName(opp(M.me))} is thinking`;
      body = `${at >= 0 && isSlip ? '<p class="lead">He took the bait. Punish it.</p>' : at > t.slip ? '<p class="lead">Finish it.</p>' : '<p class="lead">Play the moves that set the trap.</p>'}`;
      btns = mine ? `<button class="p-btn accent-outline" data-a="tr-hint">${icon('bulb')}Hint</button>` : '';
    } else {
      head = `You are ${sideName(M.me)}. Find a safe move`;
      body = `<p class="lead">${sideName(t.side)} has set a trap. One natural move here loses. Which move keeps you out of it?</p><p class="small">Any move the engine agrees with is accepted.</p>`;
      btns = `<button class="p-btn accent-outline" data-a="tr-hint">${icon('bulb')}Hint</button>`;
    }
    return { bd, cap: mine ? `<span class="k">Trap</span>Your move as ${sideName(M.me)}.` : '', body: `<div class="card ${M.done && M.stage !== 'watch' ? 'mg-result win' : ''}" data-win-title="${esc(t.name)}"><span class="p-micro">${esc(t.name)} · ${stageName}</span>
      <h2>${esc(head)}</h2>${body}<div class="oline">${list || '<span class="small">Start position</span>'}</div>${M.msg ? `<div class="fb ${M.miss || (M.stage === 'avoid' && !M.done) ? 'warn' : ''}">${esc(M.msg)}</div>` : ''}
      <div class="acts">${btns}<button class="p-btn ghost" data-a="tr-quit">${M.back ? 'Back to the tutorial' : 'All traps'}</button></div></div>` };
  }

  // ================= club mistakes =================
  function drill(name) {
    const L = mistakesFor(name); if (!L.length) return; const p = progress().m;
    const order = L.map((z, i) => i).sort((a, b) => (p[mkey(name, L[a])] === 1) - (p[mkey(name, L[b])] === 1) || a - b);
    T.mode = { type: 'club', name, L, order, n: 0, right: 0, side: null }; T.tab = 'openings'; start();
  }
  function start() {
    const M = T.mode, q = M.L[M.order[M.n]], g = new Chess(); q.m.forEach((m) => g.move(m, { sloppy: true }));
    Object.assign(M, { q, g, fen0: g.fen(), last: null, miss: 0, done: false, msg: '', hint: false, played: false }); M.me = opp(g.turn()); T.pick = null; show(); focus();
    later(900, () => { if (T.mode !== M || M.q !== q || M.played) return; const m = g.move(q.bad, { sloppy: true }); M.last = m.from + m.to; M.played = true; M.fen = g.fen(); show(); });
  }
  function clubMove(from, to) {
    const M = T.mode, q = M.q, g = new Chess(M.fen), mv = g.move({ from, to, promotion: 'q' }); if (!mv) return show();
    if (!q.ok.some((u) => u.slice(0, 4) === from + to) && !g.in_checkmate()) { M.miss++; M.msg = `${mv.san} lets him off. ${M.miss === 1 ? 'Ask what his last move left undefended.' : 'The arrow shows the answer.'}`; return show(); }
    M.g = g; M.last = from + to; M.chosen = mv.san; solved();
  }
  function solved() {
    const M = T.mode, q = M.q, clean = !M.miss && !M.hint, p = progress(); M.done = true; M.msg = ''; if (clean) { M.right++; xp(); }
    p.m[mkey(M.name, q)] = clean ? 1 : 0; write(p);
    if (!clean) Drills.add({ id: 'cm:' + mkey(M.name, q), fen: M.fen, color: M.me, accepted: q.ok, best: q.line[0], mv: `${M.name}: after ${num(q.m.length, q.bad)}`, rule: 'His move looks normal and leaves something undefended. Find it before you follow your plan.', motif: 'Opening mistake', hint: { text: `Look at the piece on ${q.ok[0].slice(0, 2)}.`, sq: [q.ok[0].slice(0, 2)] }, game: 'openings' });
    show();
  }
  function clubView(M) {
    if (M.over) return { bd: { fen: M.g.fen(), flip: M.me === 'b', last: M.last }, cap: '', body: `<div class="card mg-result ${M.right === M.L.length ? 'win' : ''}" data-win-title="Club mistakes"><span class="p-micro">${esc(M.name)} · club mistakes</span><h2>${M.right} of ${M.L.length} on the first try</h2>
      <p class="lead">${M.right === M.L.length ? 'You punish every one of them.' : 'The ones you missed are in your Mistakes deck and come back at growing gaps.'}</p><div class="acts"><button class="p-btn primary" data-a="cm-again">Go again</button><button class="p-btn ghost" data-a="cm-quit">Back to the tutorial</button></div></div>` };
    const q = M.q, g = M.g, mine = M.played && !M.done, best = q.ok[0], arrows = mine && M.miss >= 2 ? [best.slice(0, 4)] : [];
    const bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: T.pick, dots: T.pick && mine ? legalTo(g.fen(), T.pick) : [], arrows, hl: mine && M.hint ? [best.slice(0, 2)] : [], check: g.in_check() ? kingOf(g) : null };
    const line = q.line.map((s, k) => { const i = q.m.length + 1 + k; return `${i % 2 === 0 ? `${i / 2 + 1}.` : k === 0 ? `${Math.floor(i / 2) + 1}...` : ''}${s}`; }).join(' ');
    return { bd, cap: mine ? `<span class="k">Punish it</span>Your move as ${sideName(M.me)}.` : '', body: `<div class="card" data-win-title="Club mistakes"><span class="p-micro">${esc(M.name)} · club mistakes · ${M.n + 1} of ${M.L.length}</span>
      <h2>${M.done ? (M.miss || M.hint ? `The answer: ${esc(q.line[0])}` : `${esc(M.chosen)}: right`) : M.played ? `${sideName(opp(M.me))} played ${num(q.m.length, esc(q.bad))}. Punish it` : 'Watch his move...'}</h2>
      <div class="oline">${q.m.map((m, k) => (k % 2 === 0 ? `<span class="n">${k / 2 + 1}.</span>` : '') + `<span>${esc(m)}</span>`).join(' ')}${M.played ? ` <span style="color:var(--ui-bad)">${q.m.length % 2 === 0 ? `<span class="n">${q.m.length / 2 + 1}.</span>` : ''}${esc(q.bad)}</span>` : ''}</div>
      ${M.msg ? `<div class="fb warn">${esc(M.msg)}</div>` : ''}
      ${M.done ? `<p class="lead" style="margin-top:8px">Best line: ${esc(line)}</p><p class="small">Engine, for you: ${evalWords(q.before)} before his move, ${evalWords(q.after)} after it. He should have played ${esc(q.should)}. A player rated about ${MIST.rating} is expected to play ${esc(q.bad)} in ${q.p.toFixed(2)}% of games from here (human-like model, Lichess blitz scale).</p>` : ''}
      <div class="acts">${M.done ? `<button class="p-btn primary" data-a="cm-next">${M.n + 1 < M.L.length ? 'Next' : 'Result'} ${icon('chev')}</button>` : mine ? `<button class="p-btn accent-outline" data-a="cm-hint">${icon('bulb')}Hint</button><button class="p-btn ghost" data-a="cm-show">Show the answer</button>` : ''}<button class="p-btn ghost" data-a="cm-quit">Back to the tutorial</button></div></div>` };
  }

  // ================= the list in Train > Openings =================
  function listHtml() {
    const o = T.opts, q = T.q.trim().toLowerCase(), P = progress().t;
    const L = all().filter((t) => (o.side === 'any' || t.side === o.side) && (o.first === 'any' || t.moves[0] === o.first || (o.first === 'other' && !['e4', 'd4', 'c4', 'Nf3'].includes(t.moves[0]))) && (!q || t.name.toLowerCase().includes(q) || t.openings.some((n) => n.toLowerCase().includes(q))));
    if (!L.length) return '<div class="card"><p class="small">No trap matches these filters.</p></div>';
    const done = L.filter((t) => P[t.id] && P[t.id].set && P[t.id].avoid).length;
    return `<div class="card" data-win-title="Opening traps"><span class="p-micro">Opening traps · ${done} of ${L.length} mastered</span><p class="small">Learn each one from both sides: see how it works, set it, then avoid it. Every trap is checked with the engine. Do not play for traps alone: the best ones come from normal moves.</p>
      <div class="glist" style="margin-top:8px">${L.map((t) => { const p = P[t.id] || {}, st = [p.seen && 'seen', p.set && 'can set', p.avoid && 'can avoid'].filter(Boolean).join(' · ');
        return `<button class="grow" data-a="tr-open" data-v="${esc(t.id)}"><span><b>${esc(t.name)}</b> <span class="small">${sideName(t.side)} sets it</span><br><span class="small">${esc(t.openings[0] || 'Any opening')}${t.end === 'mate' ? ' · ends in mate' : ''}</span></span><span class="s" style="margin-left:auto;color:${p.set && p.avoid ? 'var(--ui-ok)' : 'var(--ui-t3)'}">${st || 'new'}</span></button>`; }).join('')}</div></div>`;
  }
  // the card inside a tutorial's overview
  function forCourse(name) {
    const L = trapsFor(name), s = mistakeStats(name), P = progress().t;
    return (s.total ? `<div class="card"><span class="p-micro">Punish the club mistakes · ${s.found} of ${s.total}</span><p class="small">Moves a model of players rated about ${MIST.rating} expects in this opening, and that lose something. You find the answer.</p><div class="acts"><button class="p-btn ${s.found < s.total ? 'primary' : 'ghost'}" data-a="cm-open" data-v="${esc(name)}">${s.found ? 'Continue' : 'Start'} (${s.total})</button></div></div>` : '')
      + (L.length ? `<div class="card"><span class="p-micro">Traps in this opening</span><div class="glist" style="margin-top:8px">${L.map((t) => `<button class="grow" data-a="tr-open" data-v="${esc(t.id)}" data-back="${esc(name)}"><span><b>${esc(t.name)}</b><br><span class="small">${sideName(t.side)} sets it</span></span><span class="s" style="margin-left:auto">${P[t.id] && P[t.id].set && P[t.id].avoid ? 'mastered' : P[t.id] ? 'started' : 'new'}</span></button>`).join('')}</div></div>` : '');
  }
  function click(a, v, b) {
    const M = T.mode;
    if (a === 'tr-open') { open(v, 'watch', b && b.dataset.back); return true; }
    if (a === 'cm-open') { drill(v); return true; }
    if (M && M.type === 'trap') {
      if (a === 'tr-next') { next(); return true; }
      if (a === 'tr-back') { const n = M.i - 1; M.g = new Chess(); M.i = 0; M.last = null; while (M.i < n) push(); show(); return true; }
      if (a === 'tr-hint') { M.hint = true; M.misses++; show(); return true; }
      if (a === 'tr-stage') { open(M.t.id, v); return true; }
      if (a === 'tr-quit') { const bk = M.back; T.mode = null; if (bk) x.openTutorial(bk); else show(); return true; }
    }
    if (M && M.type === 'club') {
      if (a === 'cm-next') { if (M.n + 1 < M.L.length) { M.n++; start(); } else { M.over = true; show(); } return true; }
      if (a === 'cm-hint') { M.hint = true; show(); return true; }
      if (a === 'cm-show') { M.miss = 2; const m = M.g.move({ from: M.q.ok[0].slice(0, 2), to: M.q.ok[0].slice(2, 4), promotion: M.q.ok[0][4] || 'q' }); M.last = m.from + m.to; M.chosen = m.san; solved(); return true; }
      if (a === 'cm-again') { drill(M.name); return true; }
      if (a === 'cm-quit') { x.openTutorial(M.name); return true; }
    }
    return false;
  }
  return {
    click, listHtml, forCourse,
    view: () => (T.mode.type === 'trap' ? trapView(T.mode) : clubView(T.mode)),
    tap(s) { const M = T.mode; if (M.done || M.busy) return; if (M.type === 'trap') { if (M.stage !== 'watch' && M.g.turn() === M.me) tapMove(M.g.fen(), s, move); } else if (M.played && !M.over) tapMove(M.fen, s, clubMove); },
  };
}
