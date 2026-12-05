// My Chess Mentor, phase 1: play against the engine, review any game, open your chess.com games.
import { Engine, winPct, scoreText } from './engine.js';
import { Board } from './board.js';
import { review, keyMoments, pvSan, explain, LABELS } from './review.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SHORT = { only: '!', best: '✓', good: '', inacc: '?!', mistake: '?', missed: '×', blunder: '??' };

// ---------- storage (this device only) ----------
const KEY = 'mcm.v1';
let store = { games: [], user: 'foaa' };
try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* full or blocked */ } };

const engine = new Engine();
const board = new Board($('board'), onMove);
let tab = 'play';

// ---------- tabs ----------
function show(t) {
  tab = t;
  ['play', 'review', 'games'].forEach((x) => {
    $('p-' + x).hidden = x !== t;
    $('t-' + x).setAttribute('aria-selected', String(x === t));
  });
  $('nav').hidden = t !== 'review' || !rev.game;
  if (t === 'play') drawPlay();
  if (t === 'review') drawReview();
  if (t === 'games') drawSaved();
}
['play', 'review', 'games'].forEach((x) => $('t-' + x).addEventListener('click', () => show(x)));

// ---------- PLAY ----------
const play = { game: new Chess(), me: 'w', over: true, thinking: false, last: null };
for (let i = 1; i <= 20; i++) {
  const o = document.createElement('option');
  o.value = i;
  o.textContent = 'Engine level ' + i + (i === 1 ? ' (easiest)' : i === 20 ? ' (full strength)' : '');
  if (i === 4) o.selected = true;
  $('level').appendChild(o);
}

function playStatus(t, cls) { $('pmsg').textContent = t; $('pmsg').className = 'msg ' + (cls || ''); }

function drawPlay() {
  board.flip = play.me === 'b' ? !play.userFlip : !!play.userFlip;
  board.marks = {}; board.arrows = [];
  board.locked = play.over || play.thinking || play.game.turn() !== play.me;
  board.set(play.game, play.last);
  const h = play.game.history();
  let html = '';
  for (let i = 0; i < h.length; i += 2) html += '<span class="n">' + (i / 2 + 1) + '.</span><span>' + esc(h[i]) + '</span><span>' + esc(h[i + 1] || '') + '</span>';
  $('pmoves').innerHTML = html;
  $('pmoves').scrollTop = 1e6;
  $('evalbar').hidden = !$('showeval').checked;
  $('toreview').disabled = h.length < 2;
}

function endCheck() {
  const g = play.game;
  let t = null;
  if (g.in_checkmate()) t = (g.turn() === play.me ? 'Checkmate. The engine wins.' : 'Checkmate. You win!');
  else if (g.in_stalemate()) t = 'Stalemate. Draw.';
  else if (g.in_threefold_repetition()) t = 'Draw by repetition.';
  else if (g.insufficient_material()) t = 'Draw: not enough material to mate.';
  else if (g.in_draw()) t = 'Draw (50-move rule).';
  if (t) { play.over = true; playStatus(t, g.in_checkmate() && g.turn() !== play.me ? 'ok' : ''); keepGame(g, 'play'); }
  return !!t;
}

async function engineMove() {
  const g = play.game;
  if (play.over || g.turn() === play.me) return;
  play.thinking = true; drawPlay(); playStatus('Engine is thinking...');
  const lvl = +$('level').value;
  const res = await engine.analyse(g.fen(), { skill: lvl - 1, movetime: 250 + lvl * 40 });
  const u = res.bestmove;
  const m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  play.last = m ? { from: m.from, to: m.to } : null;
  play.thinking = false;
  if (!endCheck()) playStatus('Your move.' + (g.in_check() ? ' You are in check.' : ''));
  drawPlay();
  if ($('showeval').checked) evalNow(g.fen());
}

async function evalNow(fen) {
  const r = await engine.analyse(fen, { depth: 10 });
  setBar(winPct(r.lines[0]), scoreText(r.lines[0]));
}
function setBar(w, label) {
  $('evalfill').style.height = w.toFixed(2) + '%';
  $('evalbar').title = label || '';
}

$('newgame').addEventListener('click', async () => {
  const c = $('color').value;
  play.game = new Chess();
  play.me = c === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : c;
  play.over = false; play.last = null; play.userFlip = false;
  await engine.newGame();
  playStatus(play.me === 'w' ? 'You are White. Your move.' : 'You are Black. The engine starts.');
  drawPlay();
  engineMove();
});
$('undo').addEventListener('click', () => {
  if (play.thinking) return;
  const g = play.game;
  if (!g.history().length) return;
  g.undo();
  if (g.turn() !== play.me && g.history().length) g.undo();
  play.over = false; play.last = null;
  playStatus('Move taken back. Your move.');
  drawPlay();
});
$('flip').addEventListener('click', () => { play.userFlip = !play.userFlip; drawPlay(); });
$('resign').addEventListener('click', () => {
  if (play.over || !play.game.history().length) return;
  play.over = true; playStatus('You resigned. Review it to see where it turned.');
  keepGame(play.game, 'play', play.me === 'w' ? '0-1' : '1-0'); drawPlay();
});
$('showeval').addEventListener('change', () => { drawPlay(); if ($('showeval').checked) evalNow(play.game.fen()); });
$('toreview').addEventListener('click', () => {
  const g = play.game;
  const pgn = pgnOf(g, { White: play.me === 'w' ? 'Me' : 'Engine level ' + $('level').value, Black: play.me === 'b' ? 'Me' : 'Engine level ' + $('level').value });
  openReview(pgn, play.me);
});

function pgnOf(g, tags) {
  const c = new Chess();
  g.history().forEach((s) => c.move(s));
  const d = new Date();
  c.header('Event', 'My Chess Mentor', 'Date', d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'), 'White', tags.White, 'Black', tags.Black);
  return c.pgn();
}

// ---------- shared move handler ----------
function onMove(from, to, promotion) {
  if (tab === 'play') {
    const g = play.game;
    if (play.over || play.thinking || g.turn() !== play.me) return;
    const m = g.move({ from, to, promotion });
    if (!m) return;
    play.last = { from, to };
    drawPlay();
    if (!endCheck()) engineMove();
    else if ($('showeval').checked) evalNow(g.fen());
    return;
  }
  if (tab === 'review' && rev.retry) tryRetry(from, to, promotion);
}

// ---------- REVIEW ----------
const rev = { game: null, pgn: '', rv: null, ply: 0, my: 'w', retry: null, id: null, fens: [] };

// chess.js 0.10.3 needs a blank line between the tags and the moves.
const tidy = (p) => p.replace(/\r\n?/g, '\n').trim().replace(/(\][ \t]*)\n(?!\s*\[)(?!\n)/, '$1\n\n');

function openReview(pgn, my, id) {
  pgn = tidy(pgn);
  const g = new Chess();
  if (!g.load_pgn(pgn, { sloppy: true })) { $('gmsg').textContent = 'That game text could not be read. Check that it is a full PGN.'; show('games'); return; }
  rev.game = g; rev.pgn = pgn; rev.retry = null;
  const saved = id ? store.games.find((x) => x.id === id) : null;
  rev.id = id || keepGame(g, 'import', null, pgn);
  rev.rv = saved && saved.rv ? saved.rv : (store.games.find((x) => x.id === rev.id) || {}).rv || null;
  const hdr = g.header();
  rev.my = my || (saved && saved.my) || guessSide(hdr);
  $('mycolor').value = rev.my;
  $('r-title').textContent = (hdr.White || 'White') + ' vs ' + (hdr.Black || 'Black') + (hdr.Date ? ', ' + hdr.Date : '') + (hdr.Result ? ', ' + hdr.Result : '');
  const c = new Chess();
  rev.fens = [c.fen()];
  rev.moves = g.history({ verbose: true });
  rev.moves.forEach((m) => { c.move(m.san); rev.fens.push(c.fen()); });
  rev.ply = rev.rv ? 0 : rev.moves.length;
  show('review');
}

function guessSide(h) {
  const u = (store.user || '').toLowerCase();
  if (u && (h.Black || '').toLowerCase() === u) return 'b';
  if ((h.Black || '') === 'Me') return 'b';
  return 'w';
}

$('mycolor').addEventListener('change', () => { rev.my = $('mycolor').value; persistRev(); drawReview(); });
$('run').addEventListener('click', async () => {
  $('run').disabled = true; $('rbar').hidden = false;
  const t0 = Date.now();
  rev.rv = await review(engine, rev.game, +$('depth').value, (d, n) => {
    $('rbar').firstElementChild.style.width = (d / n * 100).toFixed(2) + '%';
    $('rprog').textContent = 'Checked ' + d + ' of ' + n + ' positions';
  });
  $('rprog').textContent = 'Done in ' + ((Date.now() - t0) / 1000).toFixed(2) + ' seconds.';
  $('run').disabled = false; $('rbar').hidden = true;
  rev.ply = 0;
  persistRev();
  const k = keyMoments(rev.rv, rev.my).find((r) => r.key !== 'only');
  if (k) rev.ply = k.i + 1;
  drawReview();
});

function persistRev() {
  const g = store.games.find((x) => x.id === rev.id);
  if (g) { g.rv = rev.rv; g.my = rev.my; save(); }
}

function drawReview() {
  const has = !!rev.game;
  $('r-empty').hidden = has; $('r-setup').hidden = !has; $('r-out').hidden = !rev.rv;
  $('nav').hidden = !has || tab !== 'review';
  if (!has) { board.set(new Chess()); return; }
  const ply = rev.ply;
  const g = new Chess(rev.fens[ply]);
  const r = rev.rv && ply > 0 ? rev.rv.rows[ply - 1] : null;
  board.flip = rev.my === 'b';
  board.marks = {}; board.arrows = [];
  if (r && SHORT[r.key]) board.marks[r.to] = { cls: LABELS[r.key].cls, label: SHORT[r.key] };
  if (r && !['best', 'good', 'only'].includes(r.key) && r.bestUci) {
    board.arrows.push({ from: r.bestUci.slice(0, 2), to: r.bestUci.slice(2, 4), cls: 'best' });
  }
  board.locked = !rev.retry;
  if (!rev.retry) board.set(g, ply > 0 ? { from: rev.moves[ply - 1].from, to: rev.moves[ply - 1].to } : null);
  $('evalbar').hidden = !rev.rv;
  if (rev.rv) setBar(rev.rv.curve[ply], scoreText(rev.rv.evals[ply]));
  if (!rev.rv) return;
  const me = rev.my, op = me === 'w' ? 'b' : 'w';
  $('acc-me').textContent = rev.rv.acc[me].toFixed(2) + '%';
  $('acc-opp').textContent = rev.rv.acc[op].toFixed(2) + '%';
  drawGraph();
  const cnt = rev.rv.counts[me];
  $('counts').innerHTML = Object.keys(LABELS).map((k) => '<div class="cr"><span><i class="kd ' + LABELS[k].cls + '"></i>' + LABELS[k].name + '</span><b>' + cnt[k] + '</b><small>' + esc(LABELS[k].note) + '</small></div>').join('');
  const keys = keyMoments(rev.rv, me);
  $('keys').innerHTML = keys.length ? keys.map((k) => '<button data-p="' + (k.i + 1) + '"><i class="kd ' + LABELS[k.key].cls + '"></i>' + moveNo(k) + ' ' + esc(k.san) + ': ' + LABELS[k.key].name + '</button>').join('') : '<p class="muted">No big swings for you. Clean game.</p>';
  let html = '';
  rev.rv.rows.forEach((x, i) => {
    if (i % 2 === 0) html += '<span class="n">' + (i / 2 + 1) + '.</span>';
    html += '<button data-p="' + (i + 1) + '" class="' + (i + 1 === ply ? 'on' : '') + '"><i class="kd ' + LABELS[x.key].cls + '"></i>' + esc(x.san) + '</button>';
  });
  $('rmoves').innerHTML = html;
  const on = $('rmoves').querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  if (!rev.retry) noteFor(r);
}

function moveNo(r) { return Math.floor(r.i / 2) + 1 + (r.color === 'w' ? '.' : '...'); }

function noteFor(r) {
  $('retry').hidden = true; $('showbest').hidden = true;
  if (!r) { $('rnote').textContent = 'Start position. Use the arrows or tap a move.'; $('rbest').textContent = ''; return; }
  const who = r.color === rev.my ? 'Your move ' : "Opponent's move ";
  $('rnote').textContent = who + moveNo(r) + ' ' + r.san + '. ' + explain(r);
  $('rnote').className = 'msg';
  const line = pvSan(r.fenBefore, r.bestPv, 6);
  $('rbest').textContent = r.key === 'best' || r.key === 'only' ? (line.length > 1 ? 'Engine line after it: ' + line.slice(1).join(' ') : '') : (line.length ? 'Best was ' + line[0] + '. Line: ' + line.join(' ') : '');
  if (r.color === rev.my && ['inacc', 'mistake', 'missed', 'blunder'].includes(r.key)) $('retry').hidden = false;
}

function drawGraph() {
  const c = rev.rv.curve, n = c.length - 1 || 1;
  const pts = c.map((w, i) => (i / n * 100).toFixed(2) + ',' + (40 - w / 100 * 40).toFixed(2));
  const dots = keyMoments(rev.rv, rev.my).map((k) => {
    const x = ((k.i + 1) / n * 100).toFixed(2), y = (40 - c[k.i + 1] / 100 * 40).toFixed(2);
    return '<circle cx="' + x + '" cy="' + y + '" r="1.4" fill="' + LABELS[k.key].col + '"/>';
  }).join('');
  const x = (rev.ply / n * 100).toFixed(2);
  $('graph').innerHTML = '<rect x="0" y="0" width="100" height="40" class="bk"/><polygon class="w" points="0,40 ' + pts.join(' ') + ' 100,40"/>' +
    '<line x1="0" y1="20" x2="100" y2="20" class="mid" vector-effect="non-scaling-stroke"/>' +
    '<line x1="' + x + '" y1="0" x2="' + x + '" y2="40" class="cur" vector-effect="non-scaling-stroke"/>' + dots;
}
$('graph').addEventListener('click', (e) => {
  if (!rev.rv) return;
  const b = $('graph').getBoundingClientRect();
  rev.ply = Math.round((e.clientX - b.left) / b.width * (rev.rv.curve.length - 1));
  rev.retry = null; drawReview();
});
['keys', 'rmoves'].forEach((id) => $(id).addEventListener('click', (e) => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  rev.ply = +b.dataset.p; rev.retry = null; drawReview();
}));
const go = (p) => { if (!rev.game) return; rev.ply = Math.max(0, Math.min(rev.moves.length, p)); rev.retry = null; drawReview(); };
$('n-start').addEventListener('click', () => go(0));
$('n-prev').addEventListener('click', () => go(rev.ply - 1));
$('n-next').addEventListener('click', () => go(rev.ply + 1));
$('n-end').addEventListener('click', () => go(rev.moves.length));
$('flip2').addEventListener('click', () => { board.flip = !board.flip; board.draw(); });
document.addEventListener('keydown', (e) => {
  if (tab !== 'review' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.key === 'ArrowLeft') go(rev.ply - 1);
  if (e.key === 'ArrowRight') go(rev.ply + 1);
});

// Retry: put the position back before the move and let Remy find a better one.
$('retry').addEventListener('click', () => {
  const r = rev.rv.rows[rev.ply - 1];
  rev.retry = r;
  board.marks = {}; board.arrows = [];
  board.locked = false;
  board.set(new Chess(r.fenBefore), r.i > 0 ? { from: rev.moves[r.i - 1].from, to: rev.moves[r.i - 1].to } : null);
  $('rnote').textContent = 'Find a better move than ' + r.san + '. Your move.';
  $('rbest').textContent = '';
  $('retry').hidden = true; $('showbest').hidden = false;
});
$('showbest').addEventListener('click', () => {
  const r = rev.retry || rev.rv.rows[rev.ply - 1];
  rev.retry = null;
  drawReview();
  const line = pvSan(r.fenBefore, r.bestPv, 6);
  $('rnote').textContent = 'Best was ' + (line[0] || '?') + '.';
  $('rbest').textContent = 'Line: ' + line.join(' ');
});

async function tryRetry(from, to, promotion) {
  const r = rev.retry;
  const g = new Chess(r.fenBefore);
  const m = g.move({ from, to, promotion });
  if (!m) return;
  board.locked = true;
  board.set(g, { from, to });
  $('rnote').textContent = 'Checking ' + m.san + '...';
  const uci = from + to + (promotion || '');
  let after;
  if (uci === r.bestUci) after = r.before;
  else {
    const res = await engine.analyse(g.fen(), { depth: +(rev.rv.depth || 12) });
    const w = winPct(res.lines[0]);
    after = r.color === 'w' ? w : 100 - w;
    if (g.in_checkmate()) after = 100;
  }
  const loss = Math.max(0, r.before - after);
  if (loss < 5) {
    $('rnote').textContent = m.san + ' works. Your chances stay at ' + after.toFixed(2) + '% (game move ' + r.san + ' left ' + r.after.toFixed(2) + '%).';
    $('rnote').className = 'msg ok';
    $('showbest').hidden = false; $('retry').hidden = true;
  } else {
    $('rnote').textContent = m.san + ' still drops your chances to ' + after.toFixed(2) + '%. Try again.';
    $('rnote').className = 'msg bad';
    setTimeout(() => { if (rev.retry === r) { board.locked = false; board.set(new Chess(r.fenBefore)); } }, 900);
  }
}

// ---------- MY GAMES ----------
function keepGame(g, source, result, pgnText) {
  const pgn = pgnText || pgnOf(g, { White: play.me === 'w' ? 'Me' : 'Engine level ' + $('level').value, Black: play.me === 'b' ? 'Me' : 'Engine level ' + $('level').value });
  const id = 'g' + hash(pgn);
  if (!store.games.find((x) => x.id === id)) {
    const h = new Chess(); h.load_pgn(pgn, { sloppy: true });
    const hd = h.header();
    store.games.unshift({ id, pgn, source, title: (hd.White || 'White') + ' vs ' + (hd.Black || 'Black') + (hd.Date ? ', ' + hd.Date : '') + (result || hd.Result ? ', ' + (result || hd.Result) : '') });
    store.games = store.games.slice(0, 60);
    save();
  }
  return id;
}
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

function drawSaved() {
  $('saved').innerHTML = store.games.length ? store.games.map((g) => '<button data-id="' + g.id + '">' + esc(g.title) + (g.rv ? ' (reviewed)' : '') + '</button>').join('') : '<p class="muted">Nothing yet.</p>';
}
$('saved').addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (!b) return;
  const g = store.games.find((x) => x.id === b.dataset.id);
  if (g) openReview(g.pgn, g.my, g.id);
});
$('loadpgn').addEventListener('click', () => { const t = $('pgn').value.trim(); if (t) openReview(t); });

let cgames = [];
const RESULT = { win: 'won', checkmated: 'lost (checkmated)', resigned: 'lost (resigned)', timeout: 'lost on time', abandoned: 'lost (left the game)', lose: 'lost', agreed: 'draw (agreed)', repetition: 'draw (repetition)', stalemate: 'draw (stalemate)', insufficient: 'draw (not enough material)', '50move': 'draw (50-move rule)', timevsinsufficient: 'draw (time vs not enough material)' };
$('fetch').addEventListener('click', async () => {
  const u = $('user').value.trim().toLowerCase();
  if (!u) return;
  store.user = u; save();
  $('gmsg').textContent = 'Loading...';
  try {
    const a = await (await fetch('https://api.chess.com/pub/player/' + encodeURIComponent(u) + '/games/archives')).json();
    const months = (a.archives || []).slice(-2).reverse();
    cgames = [];
    for (const m of months) {
      const d = await (await fetch(m)).json();
      cgames.push(...(d.games || []).filter((x) => x.rules === 'chess' && x.pgn));
      if (cgames.length >= 20) break;
    }
    cgames.sort((x, y) => y.end_time - x.end_time);
    cgames = cgames.slice(0, 20);
    $('gmsg').textContent = cgames.length ? 'Your latest ' + cgames.length + ' games. Tap one to review it.' : 'No games found in the last two months.';
    $('cgames').innerHTML = cgames.map((x, i) => {
      const meW = x.white.username.toLowerCase() === u;
      const me = meW ? x.white : x.black, op = meW ? x.black : x.white;
      const d = new Date(x.end_time * 1000).toISOString().slice(0, 10);
      return '<button data-i="' + i + '">' + d + ', ' + esc(x.time_class) + ', ' + (meW ? 'White' : 'Black') + ' vs ' + esc(op.username) + ' (' + op.rating + '): ' + esc(RESULT[me.result] || me.result) + '</button>';
    }).join('');
  } catch (e) {
    $('gmsg').textContent = 'chess.com did not answer this browser. Paste the game instead (on chess.com: the game, then Share, then PGN).';
  }
});
$('cgames').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  const x = cgames[+b.dataset.i];
  const u = store.user;
  openReview(x.pgn, x.white.username.toLowerCase() === u ? 'w' : 'b');
});
$('user').value = store.user || 'foaa';

// ---------- start ----------
drawPlay();
engine.ready.then(() => playStatus('Engine ready. Press New game.')).catch(() => playStatus('The engine could not start in this browser.', 'bad'));
