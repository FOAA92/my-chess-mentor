// My Chess Mentor: endgame drills (Train > Endgames). 23 endings from data/drills.json (every position checked with the
// tablebase). You play it out; he answers with perfect play (tablebase, or the engine without internet). A slip is caught
// at once. Random endings pick a new position each time. Progress in localStorage mcm.endgames.v1.
import { promotes, askPiece } from './play_table.js';
const KEY = 'mcm.endgames.v1', DAY = 86400000, GAPS = [1, 3, 7, 14, 30, 60], TB = 'https://tablebase.lichess.ovh/standard?fen=';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
const memo = new Map(), LV = ['', 'Easy', 'Easy', 'Medium', 'Hard', 'Very hard'];
async function tb(fen) { if (memo.has(fen)) return memo.get(fen); try { const r = await fetch(TB + encodeURIComponent(fen)); if (!r.ok) return null; const d = await r.json(); memo.set(fen, d); return d; } catch (e) { return null; } }
// What perfect play gives `me`: win, draw or loss (null when unknown)
export function verdict(d, fen, me) { const c = d && d.category; if (!c || c === 'unknown' || c.startsWith('maybe') || c.startsWith('syzygy')) return null; if (['draw', 'cursed-win', 'blessed-loss'].includes(c)) return 'draw'; return (c === 'win') === (fen.split(' ')[1] === me) ? 'win' : 'loss'; }
// Is the job done in this position? Returns true when the goal of the drill is reached.
export function reached(dr, g, mine, lastMove) {
  if (g.in_checkmate()) return g.turn() !== dr.me; const has = (t, c) => g.board().flat().some((p) => p && p.type === t && p.color === c), he = dr.me === 'w' ? 'b' : 'w';
  if (dr.goal === 'draw') return g.in_draw() || g.in_stalemate() || g.insufficient_material() || mine >= dr.hold;
  if (dr.until === 'queen') return !!(lastMove && lastMove.promotion && lastMove.color === dr.me); if (dr.until === 'pawn') return !has('p', he) && !has('q', he); if (dr.until === 'rook') return !has('r', he); return false;
}
let DATA = null, loading = null; const P = read();
export const load = () => (loading ||= fetch('data/drills.json').then((r) => r.json()).then((d) => (DATA = d)).catch(() => { loading = null; return null; }));
export const all = () => (DATA ? DATA.drills : []);
export const stateOf = (id) => P[id] || { n: 0, clean: 0, run: 0, due: 0, stars: 0 };
export const mastered = () => all().filter((d) => stateOf(d.id).stars === 3).length;
// The ending to do next: due ones first, then the easiest one that is not mastered yet.
export function next(skip = []) { const L = all().filter((d) => !skip.includes(d.id)), now = Date.now(); return L.filter((d) => stateOf(d.id).n && stateOf(d.id).due <= now).sort((a, b) => stateOf(a.id).due - stateOf(b.id).due)[0] || L.filter((d) => !stateOf(d.id).n).sort((a, b) => a.lv - b.lv)[0] || L.sort((a, b) => stateOf(a.id).due - stateOf(b.id).due)[0] || null; }
function grade(id, clean, quick) { const s = { ...stateOf(id) }; s.n++; if (clean) { s.clean++; s.run++; } else s.run = 0; s.stars = Math.max(s.stars, clean ? (s.run >= 2 && quick ? 3 : 2) : 1); s.due = Date.now() + GAPS[Math.min(s.run, GAPS.length - 1)] * DAY; P[id] = s; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* kept for this visit */ } return s; }

export function createEndgames(x) {
  const { T, show, esc, icon, toast, later, sideName, focus, legalTo, kingOf, tapMove, engine } = x;
  const stars = (n) => `<span class="eg-stars" aria-label="${n} of 3 stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
  const job = (d) => (d.goal === 'draw' ? `Hold the draw for ${d.hold} moves` : { mate: 'Give checkmate', queen: 'Get a new queen', pawn: 'Win the pawn', rook: 'Win the rook, or mate' }[d.until]);
  async function open(id, sess) {
    await load(); const d = all().find((z) => z.id === id); if (!d) return toast('The endings could not be loaded.', 'warn');
    const s = stateOf(id), k = d.pos.length > 1 ? (T.lastEg === id ? 1 + Math.floor(Math.random() * (d.pos.length - 1)) : s.n) % d.pos.length : 0; T.lastEg = id; begin(d, d.pos[k], sess);
  }
  function begin(d, pos, sess) { T.mode = { type: 'eg', d, pos, g: new Chess(pos[0]), me: d.me, mine: 0, hist: [], last: null, msg: '', info: '', slip: false, busy: false, done: false, clean: true, sess }; T.tab = 'endgames'; show(); focus(); info(); if (T.mode.g.turn() !== d.me) reply(); }
  async function info() { const M = T.mode, fen = M.g.fen(), r = await tb(fen); if (T.mode !== M || M.g.fen() !== fen || M.done) return; M.off = !r; const v = verdict(r, fen, M.me), n = r && r.dtm != null ? Math.ceil(Math.abs(r.dtm) / 2) : null; M.info = !r ? 'No internet: the engine answers, and slips are judged by the engine.' : v === 'win' ? `Won${n ? `: mate in ${n} with perfect play` : ' with perfect play'}.` : v === 'draw' ? 'A draw with perfect play.' : ''; show(); }
  async function move(from, to) {
    const M = T.mode, g = M.g, pr = promotes(g, from, to) ? await askPiece(g.turn()) : 'q'; if (T.mode !== M) return; if (!pr) return show();
    const before = g.fen(), mv = g.move({ from, to, promotion: pr }); if (!mv) return show();
    M.hist.push(before); M.last = from + to; M.mine++; M.msg = ''; M.hl = null; M.lastMv = mv; M.busy = true; M.tok = (M.tok || 0) + 1; show();
    const after = g.fen(), tok = M.tok, dead = g.game_over() && !reached(M.d, g, M.mine, mv), r = dead ? null : await tb(after); if (T.mode !== M || M.tok !== tok) return;
    let bad = dead, how = dead ? (g.in_stalemate() ? 'Stalemate: he has no move, so it is only a draw.' : 'That lets the win go: the game is drawn.') : '';
    if (!dead && r) { const v = verdict(r, after, M.me); if (v && v !== M.d.goal && !(M.d.goal === 'draw' && v === 'win')) { bad = true; how = M.d.goal === 'draw' ? 'After that he wins with perfect play.' : v === 'draw' ? 'After that it is only a draw.' : 'After that you even lose.'; } }
    else if (!dead && !g.game_over()) { const e = (await engine.analyse(after, { depth: 14 })).lines[0]; if (T.mode !== M || M.tok !== tok) return; const w = e ? (M.me === 'w' ? 1 : -1) * (e.kind === 'mate' ? Math.sign(e.value) * 9999 : e.value) : 0; if (M.d.goal === 'win' ? w < 120 : w < -350) { bad = true; how = 'The engine says that lets it go.'; } }
    M.busy = false; if (bad) { M.slip = true; M.clean = false; M.msg = how + ' Take it back and look again.'; return show(); }
    if (reached(M.d, g, M.mine, mv)) return finish(); reply(); info();
  }
  async function reply() {
    const M = T.mode, g = M.g, fen = g.fen(), t0 = Date.now(), tok = M.tok; M.busy = true; const r = await tb(fen); let u = r && r.moves && r.moves[0] && r.moves[0].uci; if (!u) u = (await engine.analyse(fen, { depth: 14 })).bestmove; if (T.mode !== M || M.tok !== tok || g.fen() !== fen) return;
    setTimeout(() => { if (T.mode !== M || M.tok !== tok || g.fen() !== fen || !u) return; const mv = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); M.last = mv.from + mv.to; M.busy = false; if (reached(M.d, g, M.mine, null)) return finish(); if (g.game_over()) { M.slip = true; M.clean = false; M.msg = g.in_checkmate() ? 'Checkmate, but for him. Take it back.' : 'The game is drawn. Take it back.'; } show(); info(); }, Math.max(0, 420 - (Date.now() - t0)));
  }
  function finish() { const M = T.mode, best = M.pos[1]; M.done = true; M.busy = false; M.st = grade(M.d.id, M.clean, M.d.goal === 'draw' || M.d.until !== 'mate' || !best || M.mine <= best * 1.5 + 3); window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'task', n: 2, extra: { endgames: 1 } } })); show(); }
  function view() {
    const M = T.mode, d = M.d, g = M.g, mine = !M.done && !M.slip && !M.busy && g.turn() === M.me, best = M.pos[1];
    const bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: T.pick, dots: T.pick ? legalTo(g.fen(), T.pick) : [], check: g.in_check() ? kingOf(g) : null, hl: M.hl || [] };
    const cap = mine ? `<span class="k">${d.goal === 'draw' ? 'Hold it' : 'Win it'}</span>You are ${sideName(M.me)}. ${d.goal === 'draw' ? `Move ${Math.min(M.mine + 1, d.hold)} of ${d.hold}.` : ''}` : '';
    const body = `<div class="card" data-win-title="Endgame"><span class="p-micro">${esc(DATA.groups.find((z) => z.id === d.g).name)} · ${LV[d.lv]}</span><h2>${M.done ? (M.clean ? 'Done, without a slip' : 'Done') : esc(d.name)}</h2>
      <p class="lead">${M.done ? `${M.mine} moves${d.until === 'mate' && best ? `; perfect play needs ${best}` : ''}. ${M.st.stars === 3 ? 'Mastered.' : M.clean ? (d.until === 'mate' && best && M.mine > best * 1.5 + 3 ? 'For three stars, do it twice in a row and faster.' : 'Do it clean twice in a row for three stars.') : 'Next time without a slip or a hint for two stars.'}` : `<b>${job(d)}.</b> ${esc(d.how)}`}</p>
      ${M.done ? stars(M.st.stars) : `<p class="small">${esc(M.info || 'Checking with perfect play.')}</p>`}${M.msg ? `<div class="fb warn">${esc(M.msg)}</div>` : ''}
      <div class="acts">${M.done ? `${M.sess ? '' : `<button class="p-btn primary" data-a="eg-again">${d.pos.length > 1 ? 'Another position' : 'Once more'} ${icon('chev')}</button>`}` : `${M.hist.length ? `<button class="p-btn ${M.slip ? 'primary' : 'ghost'}" data-a="eg-back">Take back</button>` : ''}<button class="p-btn ghost" data-a="eg-hint" ${mine ? '' : 'disabled'}>${icon('bulb')}Hint</button><button class="p-btn ghost" data-a="eg-restart">Start over</button>`}${M.sess ? '' : '<button class="p-btn ghost" data-a="eg-quit">All endings</button>'}</div></div>`;
    return { body, bd, cap };
  }
  function home() {
    if (!DATA) { load().then(() => { if (T.tab === 'endgames' && !T.mode) show(); }); return '<div class="card"><p class="small">Loading the endings.</p></div>'; }
    const n = next(), row = (d) => { const s = stateOf(d.id); return `<button class="grow" data-a="eg" data-v="${d.id}"><span>${esc(d.name)}<br><span class="small">${job(d)} · ${LV[d.lv]}${d.pos.length > 1 ? ` · ${d.pos.length} positions` : ''}</span></span>${stars(s.stars)}<span class="s">${s.n ? (s.due <= Date.now() ? 'due' : '') : 'new'}</span></button>`; };
    return `<div class="card" data-win-title="Endgames"><span class="p-micro">Endgames</span><h2>${mastered()} of ${all().length} mastered</h2><p class="lead">Play the ending out against perfect defence. A slip is caught at once, so you learn the moment it goes wrong. Three stars: twice in a row without a slip.</p>${n ? `<div class="acts"><button class="p-btn primary" data-a="eg" data-v="${n.id}">${icon('play')}${esc(n.name)}</button></div>` : ''}</div>
      ${DATA.groups.map((G) => `<div class="card" data-win-title="${esc(G.name)}"><span class="p-micro">${esc(G.name)}</span><div class="glist" style="margin-top:8px">${all().filter((d) => d.g === G.id).map(row).join('')}</div></div>`).join('')}`;
  }
  async function click(a, v) {
    const M = T.mode; if (a === 'eg') return open(v); if (a === 'eg-again') return open(M.d.id); if (a === 'eg-quit') { T.mode = null; return show(); }
    if (a === 'eg-restart') { const c = M.hist.length ? false : M.clean; begin(M.d, M.pos, M.sess); T.mode.clean = c; return; }
    if (a === 'eg-back') { let f = M.hist.pop(); if (!f) return; M.tok = (M.tok || 0) + 1; M.g.load(f); M.mine = Math.max(0, M.mine - 1); M.slip = false; M.clean = false; M.busy = false; M.msg = ''; M.last = null; show(); return info(); }
    if (a === 'eg-hint') { const fen = M.g.fen(), r = await tb(fen), u = r && r.moves[0] ? r.moves[0].uci : (await engine.analyse(fen, { depth: 14 })).bestmove; if (T.mode !== M || M.g.fen() !== fen) return; M.clean = false; if (M.hl && M.hl[0] === u.slice(0, 2)) M.hl = [u.slice(0, 2), u.slice(2, 4)]; else M.hl = [u.slice(0, 2)]; M.msg = M.hl.length > 1 ? 'From there to there.' : 'Move this piece. Press Hint again to see where.'; return show(); }
  }
  return { open, view, home, click, tap: (s) => { const M = T.mode; if (!M.done && !M.slip && !M.busy && M.g.turn() === M.me) tapMove(M.g.fen(), s, move); } };
}
