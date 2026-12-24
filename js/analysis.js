// My Chess Mentor: the analysis board. Both sides move freely, every try is kept as a side line, the engine shows its best
// lines, and a position can be set up by hand. Moves live in js/move_tree.js; everything is saved on this device.
import { makeTree, play, pathOf, label, promote, remove, count, toPgn, fromPgn, problem, NAGS } from './move_tree.js';
import { winPct, scoreText } from './engine.js';
import { playLine, lineText } from './chessutil.js';
import { masters } from './openings.js';
import { promotes, askPiece } from './play_table.js';
const KEY = 'mcm.analysis.v1', START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', TB = 'https://tablebase.lichess.ovh/standard?fen=';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };

export function createAnalysis(x) {
  const { $, esc, icon, board, toast, caption, evalBar, engine, legalTo, ownPiece, kingOf, playFrom, coach, opening, openReview } = x;
  const D = Object.assign({ pgn: '', at: [], on: true, n: 3, saved: [] }, read());
  const S = { T: makeTree(Chess), at: null, flip: false, pick: null, arrow: null, lines: [], depth: 0, busy: false, tok: 0, book: null, tb: null, name: '', edit: null, ideas: null, danger: null };
  S.at = S.T.root;
  try { if (D.pgn) { S.T = fromPgn(Chess, D.pgn); S.at = S.T.root; for (const i of D.at || []) { if (!S.at.kids[i]) break; S.at = S.at.kids[i]; } } } catch (e) { /* start empty */ }
  const el = () => $('#s-analyse'), here = () => !el().hidden;
  function save() { D.pgn = toPgn(S.T); D.at = pathOf(S.at).map((n) => n.up.kids.indexOf(n)); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* kept for this visit */ } }

  // ---------- drawing ----------
  function draw() {
    if (S.edit) return drawEdit();
    el().innerHTML = `
      <div class="card" data-win-title="Moves"><span class="p-micro">Moves</span><p class="small" id="an-open"></p><div class="an-tree" id="an-tree"></div>
        <div class="acts an-tools"><span class="an-nags" role="group" aria-label="Mark this move">${[1, 5, 6, 2].map((k) => `<button data-nag="${k}" aria-label="Mark with ${NAGS[k]}">${NAGS[k]}</button>`).join('')}</span><button class="p-btn ghost" data-a="up">Make main line</button><button class="p-btn ghost" data-a="del">Delete from here</button></div>
        <textarea class="ta" id="an-note" rows="2" aria-label="Note for this move" placeholder="Your note for this move"></textarea></div>
      <div class="card" data-win-title="Theory"><span class="p-micro">What is played here</span><div id="an-book"><p class="small">Looking it up.</p></div></div>
      <div class="card" data-win-title="Engine"><div class="an-h"><span class="p-micro">Engine</span><button class="p-toggle" role="switch" data-a="on" aria-checked="${D.on}" aria-label="Engine on"></button><select class="sel" id="an-n" aria-label="Number of lines">${[1, 2, 3, 5].map((k) => `<option value="${k}" ${D.n === k ? 'selected' : ''}>${k} line${k > 1 ? 's' : ''}</option>`).join('')}</select><span class="small mono" id="an-d"></span></div><div id="an-lines"></div>
        <div class="acts"><button class="p-btn ghost" data-a="ideas">${icon('bulb')}Explain the best moves</button><button class="p-btn ghost" data-a="danger">${icon('eye')}What is threatened?</button></div><div id="an-ideas"></div></div>
      <div class="card" data-win-title="Position and games"><span class="p-micro">Position and games</span>
        <div class="acts"><button class="p-btn accent-outline" data-a="edit">${icon('grid')}Set up a position</button><button class="p-btn" data-a="new">Start over</button></div>
        <div class="acts"><button class="p-btn" data-a="vs" data-v="w">${icon('play')}Play this as White</button><button class="p-btn" data-a="vs" data-v="b">${icon('play')}Play this as Black</button></div>
        <label class="field" style="margin-top:10px"><span class="p-micro">Paste a game (PGN) or a position (FEN)</span><textarea class="ta" id="an-in" rows="3" placeholder="1. e4 e5 2. Nf3 ..."></textarea></label>
        <div class="acts"><button class="p-btn" data-a="load">Open it here</button><button class="p-btn ghost" data-a="cpgn">Copy the game</button><button class="p-btn ghost" data-a="cfen">Copy the position</button></div>
        <div class="fields" style="margin-top:12px"><label class="field"><span class="p-micro">Save this board as</span><input class="sel" id="an-name" maxlength="60" placeholder="Name"></label><button class="p-btn primary" data-a="save">Save</button></div>
        ${D.saved.length ? `<div class="glist" style="margin-top:8px">${D.saved.map((s, i) => `<div class="grow"><button class="an-open" data-a="open" data-v="${i}">${esc(s.name)}</button><button class="p-icon-btn" data-a="drop" data-v="${i}" aria-label="Delete ${esc(s.name)}">${icon('x')}</button></div>`).join('')}</div>` : ''}</div>`;
    $('#an-note').value = S.at.note; $('#an-note').addEventListener('input', (e) => { S.at.note = e.target.value.slice(0, 600); save(); tree(); });
    drawBoard(); tree(); drawLines(); theory(); think();
  }
  function drawBoard() {
    if (!here()) return;
    const n = S.at, g = new Chess(n.fen); x.bars('White', 'Black');
    board.set({ fen: n.fen, flip: S.flip, last: n.uci ? n.uci.slice(0, 4) : null, pick: S.pick, dots: S.pick ? legalTo(n.fen, S.pick) : [], check: g.in_check() ? kingOf(g) : null, arrows: S.arrow ? [S.arrow] : D.on && S.lines[0] && S.lines[0].pv && S.lines[0].pv[0] ? [S.lines[0].pv[0]] : [] });
    caption(g.in_checkmate() ? 'Checkmate.' : g.in_stalemate() ? 'Stalemate: a draw.' : `${n.fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move. Move either side; every try is kept.`);
  }
  const mv = (n, first) => `<button class="an-m${n === S.at ? ' on' : ''}" data-id="${idOf(n)}">${label(n, first) ? `<i>${label(n, first)}</i>` : ''}${esc(n.san)}${n.nag ? `<b class="n${n.nag}">${NAGS[n.nag] || ''}</b>` : ''}</button>${n.note ? `<span class="an-note">${esc(n.note)}</span>` : ''}`;
  let ids = new Map(), byId = []; const idOf = (n) => { if (!ids.has(n)) { ids.set(n, byId.length); byId.push(n); } return ids.get(n); };
  function tree() {
    const t = $('#an-tree'); if (!t) return; ids = new Map(); byId = [];
    const line = (n, first, depth) => { let h = '', f = first; for (;;) { const [a, ...rest] = n.kids; if (!a) return h; h += mv(a, f); f = !!a.note; if (rest.length) { h += rest.map((r) => `<span class="an-var d${Math.min(3, depth + 1)}">${mv(r, true)}${line(r, !!r.note, depth + 1)}</span>`).join(''); f = true; } n = a; } };
    t.innerHTML = S.T.root.kids.length ? line(S.T.root, true, 0) : '<p class="small">Make a move on the board, for either side. Go back and try another one: both stay.</p>';
    const on = t.querySelector('.on'); if (on && on.scrollIntoView && t.scrollHeight > t.clientHeight) t.scrollTop = Math.max(0, on.offsetTop - t.clientHeight / 2);
  }
  function drawLines() {
    const box = $('#an-lines'); if (!box) return; const d = $('#an-d'); if (d) d.textContent = D.on ? (S.lines.length ? `depth ${S.depth}${S.busy ? '...' : ''}` : '') : '';
    if (!D.on) { box.innerHTML = '<p class="small">Off. Look for yourself first, then turn it on and compare.</p>'; evalBar(null); return; }
    const g = new Chess(S.at.fen); if (g.game_over()) { box.innerHTML = `<p class="small">${g.in_checkmate() ? 'Checkmate.' : 'The game is a draw here.'}</p>`; evalBar(g.in_checkmate() ? (g.turn() === 'w' ? 0 : 100) : 50, g.in_checkmate() ? 'Mate' : '0.00'); return; }
    box.innerHTML = S.lines.length ? S.lines.slice(0, D.n).map((l, i) => { const L = playLine(S.at.fen, l.pv, 9); return `<button class="an-l" data-line="${i}"><b class="mono ${l.value > 0 ? 'w' : 'b'}">${scoreText(l)}</b><span>${esc(lineText(S.at.fen, L.map((m) => m.san)))}</span></button>`; }).join('') : '<p class="small">Thinking.</p>';
    if (S.lines[0]) evalBar(winPct(S.lines[0]), scoreText(S.lines[0]));
  }
  // The engine looks deeper in steps, so there is an answer at once and a better one a moment later.
  async function think() {
    const tok = ++S.tok, fen = S.at.fen; if (S.busy) engine.halt('board'); if (!D.on || !here()) { S.busy = false; return; }
    if (S.for !== fen) { S.lines = []; S.depth = 0; } S.for = fen; if (new Chess(fen).game_over()) { S.busy = false; return drawLines(); } S.busy = true; drawLines();
    for (const depth of [8, 12, 15, 18, 20]) { if (depth <= S.depth && S.lines.length >= D.n) continue; const r = await engine.analyse(fen, { depth, multipv: D.n, tag: 'board', stale: () => tok !== S.tok }); if (tok !== S.tok || !here()) return; S.lines = r.lines; S.depth = r.lines[0] ? r.lines[0].depth : depth; if (depth === 20) S.busy = false; drawLines(); if (!S.pick) drawBoard(); }
    S.busy = false; drawLines();
  }
  async function theory() {
    const n = S.at, fen = n.fen, box = () => $('#an-book'), men = (fen.split(' ')[0].match(/[a-z]/gi) || []).length; const nm = await opening(pathOf(n).map((k) => k.fen)); if (S.at !== n || !here()) return; const o = $('#an-open'); if (o) o.textContent = nm || '';
    if (men <= 7 && fen.split(' ')[2] === '-') {   // the tablebase does not know castling
      try { const d = await (await fetch(TB + encodeURIComponent(fen))).json(); if (S.at !== n || !box()) return; const W = { win: 'Won with perfect play', loss: 'Lost with perfect play', draw: 'A draw with perfect play', 'cursed-win': 'A draw: winning, but the 50-move rule comes first', 'blessed-loss': 'A draw: losing, but the 50-move rule comes first' }; const say = { win: 'loses', loss: 'wins', draw: 'draws', 'cursed-win': 'draws (50-move rule)', 'blessed-loss': 'draws (50-move rule)' };
        box().innerHTML = `<p><b>${W[d.category] || 'Unclear: close to the 50-move limit'}</b> for ${fen.split(' ')[1] === 'w' ? 'White' : 'Black'}${d.dtm ? `, mate in ${Math.ceil(Math.abs(d.dtm) / 2)}` : ''}.</p><div class="glist">${d.moves.slice(0, 6).map((m) => `<button class="grow" data-uci="${m.uci}"><span class="mono">${esc(m.san)}</span><span class="s">${say[m.category] || m.category}${m.dtm ? `, mate in ${Math.ceil(Math.abs(m.dtm) / 2)}` : ''}</span></button>`).join('')}</div><p class="small">From the Lichess tablebase: every position with 7 pieces or fewer is solved.</p>`; return; } catch (e) { /* offline */ }
    }
    const b = pathOf(n).length < 40 ? await masters(fen) : null; if (S.at !== n || !box()) return;
    box().innerHTML = b && b.moves.length ? `<div class="glist">${b.moves.map((m) => `<button class="grow" data-san="${esc(m.san)}"><span class="mono">${esc(m.san)}</span><span class="an-wdl" title="White wins, draws, Black wins"><i style="width:${m.white.toFixed(2)}%"></i><i style="width:${m.draws.toFixed(2)}%"></i><i style="width:${m.black.toFixed(2)}%"></i></span><span class="s">${m.share.toFixed(2)}% of ${b.total} games</span></button>`).join('')}</div><p class="small">Masters' games (Lichess). Bars: White wins, draws, Black wins.</p>` : `<p class="small">${b === null && !navigator.onLine ? 'Needs the internet.' : 'No master games here: you are on your own ground.'}</p>`;
  }

  // ---------- moving ----------
  function go(n) { if (!n) return; S.at = n; S.pick = S.arrow = S.ideas = null; S.lines = []; S.depth = 0; const t = $('#an-note'); if (t) t.value = n.note; const i = $('#an-ideas'); if (i) i.innerHTML = ''; save(); drawBoard(); tree(); theory(); think(); }
  const last = (n) => { while (n.kids[0]) n = n.kids[0]; return n; };
  function nav(k) {
    if (S.edit && k !== 'flip') return; const n = S.at; if (k === 'first') return go(S.T.root); if (k === 'last') return go(last(n)); if (k === 'prev') return n.up && go(n.up); if (k === 'next') return n.kids[0] && go(n.kids[0]);
    if (k === 'down' || k === 'up') { const K = n.up && n.up.kids; if (!K || K.length < 2) return; const i = (K.indexOf(n) + (k === 'down' ? 1 : K.length - 1)) % K.length; go(K[i]); }
    if (k === 'flip') { S.flip = !S.flip; if (S.edit) drawEditBoard(); else { drawBoard(); drawLines(); } }
  }
  async function tap(s) {
    if (S.edit) return editTap(s); const n = S.at, g = new Chess(n.fen);
    if (S.pick && s !== S.pick && legalTo(n.fen, S.pick).includes(s)) { const from = S.pick, pr = promotes(g, from, s) ? await askPiece(g.turn()) : 'q'; S.pick = null; if (S.at !== n) return; if (!pr) return drawBoard(); return go(play(Chess, n, { from, to: s, promotion: pr })); }
    S.pick = ownPiece(n.fen, s) && s !== S.pick ? s : null; drawBoard();
  }
  function load(text) {
    const t = text.trim(); if (!t) return toast('Paste a game or a position first.', 'info');
    if (/^[pnbrqk1-8/]+\s+[wb]\b/i.test(t)) { const p = t.split(/\s+/), fen = [p[0], p[1], p[2] || '-', p[3] || '-', p[4] || '0', p[5] || '1'].join(' '), why = problem(Chess, fen); if (why) return toast(why, 'warn'); return start(fen); }
    try { S.T = fromPgn(Chess, t); S.at = S.T.root; S.lines = []; save(); draw(); toast(S.T.stopped ? `Opened, but I stopped at "${S.T.stopped}": that move is not possible.` : `Opened: ${count(S.T.root)} moves.`, S.T.stopped ? 'warn' : 'check'); } catch (e) { toast(e.message, 'warn'); }
  }
  function start(fen) { S.T = makeTree(Chess, fen); S.at = S.T.root; S.lines = []; S.edit = null; S.pick = null; save(); draw(); }

  // ---------- setting up a position ----------
  const PN = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  function toMap(fen) { const m = {}; fen.split(' ')[0].split('/').forEach((r, i) => { let f = 0; for (const c of r) { if (/\d/.test(c)) f += +c; else m['abcdefgh'[f++] + (8 - i)] = c; } }); return m; }
  function editFen() {
    const E = S.edit, rows = []; for (let r = 8; r > 0; r--) { let s = '', e = 0; for (const f of 'abcdefgh') { const c = E.map[f + r]; if (c) { if (e) s += e; e = 0; s += c; } else e++; } rows.push(s + (e || '')); }
    const m = E.map, ok = { K: m.e1 === 'K' && m.h1 === 'R', Q: m.e1 === 'K' && m.a1 === 'R', k: m.e8 === 'k' && m.h8 === 'r', q: m.e8 === 'k' && m.a8 === 'r' }; E.can = ok; return `${rows.join('/')} ${E.turn} ${'KQkq'.split('').filter((c) => ok[c] && E.castle[c]).join('') || '-'} - 0 1`;
  }
  function openEdit(fen) { const f = fen || S.at.fen, c = f.split(' ')[2] || '-'; S.edit = { map: toMap(f), turn: f.split(' ')[1], castle: { K: c.includes('K'), Q: c.includes('Q'), k: c.includes('k'), q: c.includes('q') }, tool: 'P', from: null }; engine.halt('board'); S.tok++; draw(); }
  function drawEditBoard() { const E = S.edit; board.set({ fen: editFen().replace(/ [wb] /, ` ${E.turn} `), flip: S.flip, pick: E.from, plain: true }); evalBar(null); x.bars('', ''); caption(E.tool === 'move' ? (E.from ? 'Tap the square it goes to.' : 'Tap a piece, then its new square.') : E.tool === 'x' ? 'Tap a piece to take it off.' : 'Tap squares to put this piece down. Tap the same piece again to take it off.'); }
  function drawEdit() {
    const E = S.edit, fen = editFen(), why = problem(Chess, fen), t = (c) => `<button class="an-p${E.tool === c ? ' on' : ''}" data-tool="${c}" aria-label="${c === c.toUpperCase() ? 'White' : 'Black'} ${PN[c.toLowerCase()]}"><svg viewBox="0 0 45 45" class="${c === c.toUpperCase() ? 'pw' : 'pb'}"><use href="#pc-${c.toLowerCase()}"/></svg></button>`;
    el().innerHTML = `<div class="card" data-win-title="Set up a position"><span class="p-micro">Set up a position</span><div class="an-pal">${'KQRBNP'.split('').map(t).join('')}${'kqrbnp'.split('').map(t).join('')}</div>
      <div class="acts"><button class="p-btn ${E.tool === 'move' ? 'primary' : ''}" data-tool="move">Move pieces</button><button class="p-btn ${E.tool === 'x' ? 'primary' : ''}" data-tool="x">Take off</button><button class="p-btn ghost" data-a="e-clear">Empty the board</button><button class="p-btn ghost" data-a="e-start">Starting position</button></div>
      <div class="fields" style="margin-top:12px"><label class="field"><span class="p-micro">Who moves</span><select class="sel" id="e-turn"><option value="w" ${E.turn === 'w' ? 'selected' : ''}>White</option><option value="b" ${E.turn === 'b' ? 'selected' : ''}>Black</option></select></label></div>
      ${Object.values(E.can).some(Boolean) ? `<p class="p-micro" style="margin-top:12px">Castling still allowed</p><div class="an-castle">${[['K', 'White, king side'], ['Q', 'White, queen side'], ['k', 'Black, king side'], ['q', 'Black, queen side']].filter(([c]) => E.can[c]).map(([c, n]) => `<label><input type="checkbox" data-castle="${c}" ${E.castle[c] ? 'checked' : ''}> ${n}</label>`).join('')}</div>` : ''}
      <p class="small ${why ? 'warnt' : 'okt'}" role="status">${why ? esc(why) : 'This position is fine.'}</p>
      <div class="acts"><button class="p-btn primary" data-a="e-ok" ${why ? 'disabled' : ''}>${icon('check')}Analyse it</button><button class="p-btn" data-a="e-play" data-v="w" ${why ? 'disabled' : ''}>Play as White</button><button class="p-btn" data-a="e-play" data-v="b" ${why ? 'disabled' : ''}>Play as Black</button><button class="p-btn ghost" data-a="e-no">Cancel</button></div></div>`;
    drawEditBoard();
  }
  function editTap(s) { const E = S.edit; if (E.tool === 'move') { if (E.from) { if (s !== E.from) { E.map[s] = E.map[E.from]; delete E.map[E.from]; } E.from = null; } else if (E.map[s]) E.from = s; } else if (E.tool === 'x' || E.map[s] === E.tool) delete E.map[s]; else { if (E.tool.toLowerCase() === 'k') for (const q in E.map) if (E.map[q] === E.tool) delete E.map[q]; E.map[s] = E.tool; } drawEdit(); }

  // ---------- buttons ----------
  const copy = async (t, what) => { try { await navigator.clipboard.writeText(t); toast(`${what} copied.`, 'check'); } catch (e) { toast('The browser did not allow copying.', 'warn'); } };
  $('#s-analyse').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a, n = S.at;
    if (b.dataset.id) return go(byId[+b.dataset.id]);
    if (b.dataset.line) { const l = S.lines[+b.dataset.line]; return l && go(play(Chess, n, { from: l.pv[0].slice(0, 2), to: l.pv[0].slice(2, 4), promotion: l.pv[0][4] })); }
    if (b.dataset.uci) return go(play(Chess, n, { from: b.dataset.uci.slice(0, 2), to: b.dataset.uci.slice(2, 4), promotion: b.dataset.uci[4] })); if (b.dataset.san) return go(play(Chess, n, b.dataset.san));
    if (b.dataset.nag) { if (!n.up) return toast('Go to a move first.', 'info'); n.nag = n.nag === +b.dataset.nag ? 0 : +b.dataset.nag; save(); return tree(); }
    if (b.dataset.tool) { S.edit.tool = b.dataset.tool; S.edit.from = null; return drawEdit(); }
    if (a === 'on') { D.on = !D.on; save(); b.setAttribute('aria-checked', D.on); if (!D.on) { S.tok++; engine.halt('board'); S.busy = false; } drawLines(); drawBoard(); return think(); }
    if (a === 'up') { if (!n.up) return; promote(n); save(); tree(); return toast('This is now the main line.', 'check'); }
    if (a === 'del') { if (!n.up) return toast('Go to the move you want to delete first.', 'info'); const m = 1 + count(n), old = n, T0 = S.T, up = n.up, i = up.kids.indexOf(n); go(remove(n)); return x.undoToast(`${m} move${m > 1 ? 's' : ''} deleted.`, () => { S.T = T0; const k = up.kids.findIndex((z) => z.uci === old.uci); if (k >= 0) up.kids.splice(k, 1); up.kids.splice(Math.min(i, up.kids.length), 0, old); S.at = old; S.lines = []; save(); if (here()) draw(); }); }
    if (a === 'edit') return openEdit(); if (a === 'new') { const T0 = S.T, A0 = S.at; start(START); return x.undoToast('New board.', () => { S.T = T0; S.at = A0; S.lines = []; save(); if (here()) draw(); }); }
    if (a === 'vs') { const why = new Chess(n.fen).game_over(); return why ? toast('The game is over in this position.', 'warn') : playFrom(n.fen, b.dataset.v, null, 'Started from the analysis board.'); }
    if (a === 'load') return load($('#an-in').value); if (a === 'cpgn') return copy(toPgn(S.T), 'Game'); if (a === 'cfen') return copy(n.fen, 'Position');
    if (a === 'save') { const nm = $('#an-name').value.trim() || $('#an-open').textContent.slice(0, 60) || `Board ${D.saved.length + 1}`; D.saved = [{ name: nm, pgn: toPgn(S.T), t: Date.now() }, ...D.saved.filter((s) => s.name !== nm)].slice(0, 60); save(); draw(); return toast(`Saved as ${nm}.`, 'check'); }
    if (a === 'open') { load(D.saved[+b.dataset.v].pgn); return; } if (a === 'drop') { const s = D.saved.splice(+b.dataset.v, 1)[0]; save(); draw(); return x.undoToast(`${s.name} deleted.`, () => { D.saved.unshift(s); save(); if (here()) draw(); }); }
    if (a === 'ideas' || a === 'danger') { S.tok++; engine.halt('board'); S.busy = false; if (new Chess(n.fen).game_over()) { $('#an-ideas').innerHTML = '<p class="small">The game is over in this position.</p>'; return; } }
    if (a === 'ideas') { const box = $('#an-ideas'); box.innerHTML = '<p class="small">Comparing the best moves.</p>'; const cs = await coach.candidates(n.fen, n.fen.split(' ')[1], 3); if (S.at !== n || !$('#an-ideas')) return; $('#an-ideas').innerHTML = `<div class="cands">${cs.map((c) => `<button class="cand" data-uci="${c.uci}"><span class="hd"><b>${esc(c.san)}</b><span class="tg">${c.kind}</span><span class="mono">${esc(c.eval)}</span></span>${c.pro.length ? `<span class="pc pro">${esc(c.pro.join(' '))}</span>` : ''}${c.con.length ? `<span class="pc con">${esc(c.con.join(' '))}</span>` : ''}</button>`).join('')}</div>`; return think(); }
    if (a === 'danger') {   // let the other side move twice: what would they do?
      const g = new Chess(n.fen), box = $('#an-ideas'); if (g.in_check()) { box.innerHTML = '<p class="small">The king is in check. That comes first.</p>'; return; } const p = n.fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; const f = p.join(' ');
      box.innerHTML = '<p class="small">Looking.</p>'; const r = await engine.analyse(f, { depth: 12 }); if (S.at !== n || !$('#an-ideas')) return; const L = playLine(f, r.lines[0] && r.lines[0].pv, 1)[0]; if (!L) { $('#an-ideas').innerHTML = '<p class="small">Nothing: the other side would have no legal move.</p>'; return think(); } S.arrow = L.uci; drawBoard(); $('#an-ideas').innerHTML = `<p>If ${p[1] === 'w' ? 'White' : 'Black'} could move now: <b>${esc(L.san)}</b>${L.mv.captured ? ', winning or trading a ' + PN[L.mv.captured] : ''}. The arrow shows it.</p>`; return think();
    }
    if (a === 'e-clear') { S.edit.map = { e1: 'K', e8: 'k' }; return drawEdit(); } if (a === 'e-start') { S.edit = { ...S.edit, map: toMap(START), turn: 'w', castle: { K: true, Q: true, k: true, q: true } }; return drawEdit(); }
    if (a === 'e-no') { S.edit = null; return draw(); } if (a === 'e-ok') return start(editFen()); if (a === 'e-play') { const f = editFen(); if (new Chess(f).game_over()) return toast('The game is already over in this position.', 'warn'); start(f); return playFrom(f, b.dataset.v, null, 'Started from a position you set up.'); }
  });
  $('#s-analyse').addEventListener('change', (e) => { if (e.target.id === 'an-n') { D.n = +e.target.value; save(); S.depth = 0; think(); } if (e.target.id === 'e-turn') { S.edit.turn = e.target.value; drawEdit(); } if (e.target.dataset.castle) { S.edit.castle[e.target.dataset.castle] = e.target.checked; drawEdit(); } });
  return {
    draw, tap, nav, edit: () => openEdit(), leave() { S.tok++; if (S.busy) engine.halt('board'); S.busy = false; }, state: () => S, moves: () => count(S.T.root),
    openPgn(pgn, ply, flip) { try { S.T = fromPgn(Chess, pgn); S.at = S.T.root; for (let i = 0; i <= ply && S.at.kids[0]; i++) S.at = S.at.kids[0]; S.flip = !!flip; S.edit = null; S.lines = []; save(); return true; } catch (e) { toast(e.message, 'warn'); return false; } },
    openFen(fen, flip) { S.T = makeTree(Chess, fen); S.at = S.T.root; S.flip = !!flip; S.edit = null; S.lines = []; save(); },
    key(k) { if (S.edit) return false; const M = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last', ArrowDown: 'down', ArrowUp: 'up', f: 'flip' }; if (M[k]) { nav(M[k]); return true; } if (k === 'e') { el().querySelector('[data-a="on"]').click(); return true; } if (k === 't') { el().querySelector('[data-a="danger"]').click(); return true; } if (k === ' ' && D.on && S.lines[0] && el().querySelector('[data-line="0"]')) { el().querySelector('[data-line="0"]').click(); return true; } return false; },
  };
}
