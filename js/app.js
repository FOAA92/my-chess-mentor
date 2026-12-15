// My Chess Mentor: app shell. Play, Review (your take, key moments, debrief, full report), Train, My games.
import { Engine, winPct } from './engine.js';
import { GLYPH } from './board.js';
import { BoardView } from './boardview.js';
import { STYLES, FINISHES, BOARDS, SCENES, MOTION, SOUNDS, THEMES } from './board_styles.js';
import { sound } from './sound.js';
import { review, keyMoments, accuracy, LABELS, VERSION, isError } from './review.js';
import { noteFor, debrief } from './coach.js';
import { moveNo, lineText, SIDE } from './chessutil.js';
import * as Drills from './drills.js';
import { createTrain } from './train.js';
import { createAcademy } from './academy.js';
import { createPatterns } from './patterns.js';
import { importText as importOpeningText, sets as openingSets } from './openings.js';
import { Maia } from './maia.js';
import * as Personas from './personas.js';
import { createDataPanel, meta as profileMeta } from './data_panel.js';
import { createPlayCoach } from './playcoach.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
Object.assign(UI_ICONS, {
  knight: '<path d="M7 20h11M8.5 20c0-4 1.5-6 3.5-8-1.5.3-3 1.3-4.5 1.7-1.3.3-2.2-.8-1.6-2l3-5.4-.6-2.3 2.6 1.6c5-.4 8.5 3 8.6 8.4.1 2.7-.4 4.8-1 7.4"/><circle cx="11.6" cy="7.9" r=".6"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9"/>',
  speaker: '<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v2.5"/>',
  chev: '<path d="M9 5.5l6.5 6.5L9 18.5"/>', first: '<path d="M17 5.5L10.5 12l6.5 6.5M7 5.5v13"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3.5a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V17h5v-.6c0-.8.4-1.5 1-2A6 6 0 0012 3.5z"/>',
});
uiIconsFill();
const icon = (n) => uiIcon(n);
const lab = (k, soft) => `<span class="lab${soft ? ' soft' : ''}" style="--c:var(--lb-${k})"><span class="g">${GLYPH[k]}</span>${LABELS[k].name}</span>`;
const pct = (x) => x.toFixed(2) + '%';
const secs = (r) => (r.spent != null ? r.spent.toFixed(1) + ' s' : '');
const fmtT = (s) => (s == null ? 'no clock' : s >= 60 ? `${Math.floor(s / 60)} min ${(s % 60).toFixed(1)} s` : `${s.toFixed(1)} s`);

// ---------- storage (this device only) ----------
const KEY = 'mcm.v1';
let store = { games: [], user: 'foaa' };
try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
function save() {
  store.games.forEach((g, i) => { if (i >= 20) delete g.rv; });   // keep reviews for the 20 latest games (storage limit)
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { toast('Storage full or blocked. Kept for this visit.', 'warn'); }
}

const engine = new Engine();
const board = new BoardView($('#board'), $('.bbox'), onTap);
window.mcm = { board, sound, get trainer() { return trainer; }, get academy() { return academy; }, get patterns() { return patterns; } };   // for browser tests
let sec = 'play';

// ---------- shared UI ----------
let tt; function toast(msg, ic = 'info') { const t = $('#toast'); t.innerHTML = `${icon(ic)}<span>${esc(msg)}</span>`; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }
function caption(html, ask) { const c = $('#cap'); c.innerHTML = html || ''; c.classList.toggle('ask', !!ask); }
function evalBar(w, txt) { const show = w != null; $('#ebar').hidden = !show; if (!show) return; const flip = board.o.flip; const f = $('#efill'); f.style.height = w + '%'; f.style.top = flip ? 0 : 'auto'; f.style.bottom = flip ? 'auto' : 0; $('#etxt').textContent = txt || ''; }
function boardIntoView() { const b = $('.bbox').getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) $('.bbox').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
const legalTo = (fen, from) => new Chess(fen).moves({ square: from, verbose: true }).map((m) => m.to);
const ownPiece = (fen, s) => { const g = new Chess(fen), p = g.get(s); return p && p.color === g.turn(); };

function show(s) {
  sec = s; stopSay();
  $$('.p-rail-btn[data-sec]').forEach((b) => (b.dataset.sec === s ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  $$('.sec-view').forEach((v) => (v.hidden = v.id !== 's-' + s));
  $('#title').textContent = { play: 'Play', review: 'Review', train: 'Train', academy: 'Academy', patterns: 'My patterns', data: 'Profiles and data', games: 'My games', look: 'Look and feel' }[s];
  $('#nav').hidden = s !== 'review' || !rev.rv; $('#tracepanel').hidden = s !== 'review' || !rev.rv; $('#say').hidden = s !== 'review' || !rev.rv;
  $('#sub').textContent = s === 'review' && rev.game ? rev.sub : '';
  if (s === 'play') { openingSets().then((x) => { oppSets = x; drawPlay(); }).catch(() => drawPlay()); } if (s === 'review') drawReview(); if (s === 'train') drawTrain(); if (s === 'academy') academy.draw(); if (s === 'patterns') patterns.draw(); if (s === 'data') dataPanel.draw(); if (s === 'games') drawGames(); if (s === 'look') { drawLook(); demoReset(); }
}
$$('.p-rail-btn[data-sec]').forEach((b) => b.addEventListener('click', () => show(b.dataset.sec)));
function onTap(s) { if (sec === 'look') return demoStep(); if (sec === 'play') playTap(s); else if (sec === 'review') reviewTap(s); else if (sec === 'train') trainTap(s); else if (sec === 'academy') academy.tap(s); }
document.addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.key === 'Escape') closeAppear();
  if (sec === 'review' && rev.rv) { if (e.key === 'ArrowLeft') $('#bPrev').click(); if (e.key === 'ArrowRight') $('#bNext').click(); }
});

// ================= PLAY =================
const play = { game: new Chess(), me: 'w', over: true, thinking: false, last: null, pick: null, userFlip: false, level: 4, showEval: false, msg: 'Press New game.', cls: '' };
// Opponent settings: Stockfish levels, or the human-like opponent (Maia-3) at a rating. Kept on this device.
const opp = Object.assign({ kind: 'engine', elo: 1200, variety: true, htime: true, start: 'std', persona: 'steady' }, (() => { try { return JSON.parse(localStorage.getItem('mcm.opponent_play.v1') || '{}'); } catch (e) { return {}; } })());
const saveOpp = () => { try { localStorage.setItem('mcm.opponent_play.v1', JSON.stringify(opp)); } catch (e) { /* ignore */ } };
const maia = new Maia(); let maiaMsg = '', oppSets = [], eloHint = '';
openingSets().then((x) => { oppSets = x; }).catch(() => {});
const oppPersona = () => (opp.kind === 'persona' ? Personas.get(opp.persona) || Personas.get('steady') : null);
const oppName = () => (opp.kind === 'persona' ? oppPersona().name : opp.kind === 'human' ? 'Human-like ' + opp.elo : 'Engine level ' + play.level);
// ----- coach while you play (js/playcoach.js): his last move, your candidates, blunder check, your plan -----
const pc = createPlayCoach(engine);
const coach = { on: true, check: true, speak: false };
try { Object.assign(coach, JSON.parse(localStorage.getItem('mcm.coach.v1') || '{}')); } catch (e) { /* defaults */ }
const saveCoach = () => { try { localStorage.setItem('mcm.coach.v1', JSON.stringify(coach)); } catch (e) { /* ignore */ } };
const cst = { last: null, cands: null, hint: null, verdict: null, checking: false, busy: false, arrow: null, uses: { cands: 0, hints: 0, saves: 0 } };
function speak(t) { if (!coach.speak) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-CA'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* no voice */ } }
const KIND_IC = { mate: 'warn', check: 'warn', threat: 'warn', capture: 'target', info: 'eye', quiet: 'check' };
function coachHtml() {
  const g = play.game, myTurn = !play.over && g.turn() === play.me && !play.thinking, v = cst.verdict;
  const sw = (id, on, label) => `<div class="togrow"><button class="p-toggle" role="switch" data-ct="${id}" aria-checked="${on}" aria-label="${label}"></button><span>${label}</span></div>`;
  let h = `<div class="card coachcard"><span class="p-micro">Coach</span>
    <div class="ctoggles">${sw('on', coach.on, 'Coach on')}${coach.on ? sw('check', coach.check, 'Blunder check before each move') + sw('speak', coach.speak, 'Read warnings aloud') : ''}</div>`;
  if (!coach.on) return h + '<p class="small">Off. Turn it on for help during the game; your review still works the same.</p></div>';
  if (play.over && !g.history().length) return h + '<p class="small">Start a game. Every move: 1. what did his move change, 2. your candidates, 3. blunder check. The coach follows the same order.</p></div>';
  h += `<div class="csec"><span class="p-micro">1 · His last move${cst.last ? ': ' + esc(cst.last.san) : ''}</span>${cst.last ? `<ul class="cnotes">${cst.last.notes.map((n) => `<li class="k-${n.k}">${icon(KIND_IC[n.k] || 'eye')}<span>${esc(n.t)}</span></li>`).join('')}</ul>` : `<p class="small">${play.thinking ? 'Waiting for his move.' : 'No move from him yet.'}</p>`}</div>`;
  h += `<div class="csec"><span class="p-micro">2 · Your candidates</span>`;
  if (cst.cands) h += `<div class="cands">${cst.cands.map((c, i) => `<button class="cand" data-cand="${c.uci}"><span class="hd"><b>${esc(c.san)}</b><span class="tg">${c.kind}</span><span class="mono">${esc(c.eval)}</span></span>${c.pro.length ? `<span class="pc pro">${esc(c.pro.join(' '))}</span>` : ''}${c.con.length ? `<span class="pc con">${esc(c.con.join(' '))}</span>` : ''}<span class="ln">${esc(c.line)}</span></button>`).join('')}</div><p class="small">Tap one to see its arrow on the board. Your choice: the coach never moves for you.</p>`;
  else h += `<p class="small">Find yours first: checks, captures, threats, then improving moves. Then compare.</p><div class="acts"><button class="p-btn accent-outline" data-c="cands" ${myTurn && !cst.busy ? '' : 'disabled'}>Show candidates</button><button class="p-btn ghost" data-c="hint" ${myTurn && !cst.busy ? '' : 'disabled'}>Hint</button></div>${cst.hint ? `<p class="small">Hint: look at your piece on <b>${cst.hint}</b>.</p>` : ''}`;
  h += `</div><div class="csec"><span class="p-micro">3 · Blunder check</span>`;
  if (cst.checking) h += '<p class="small">Checking your move.</p>';
  else if (v && v.level === 'danger') h += `<div class="verdict danger"><b>${esc(v.text)}</b>${v.why && v.why.length ? `<ul>${v.why.slice(0, 2).map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</div><div class="acts"><button class="p-btn primary" data-c="takeback">Take it back</button><button class="p-btn ghost" data-c="anyway">Play it anyway</button></div>`;
  else if (v) h += `<p class="small ${v.level === 'loose' ? 'warnt' : 'okt'}">${esc(v.text)}</p>`;
  else h += `<p class="small">${coach.check ? 'On: each move you make is checked before the engine answers. If it drops your win chance by 10 points or more, you can take it back.' : 'Off: your moves go straight to the engine.'}</p>`;
  const pl = pc.plan(g.fen(), play.me, g.history().length);
  h += `</div><div class="csec"><span class="p-micro">Your plan</span><ul class="cnotes">${pl.map((t) => `<li>${icon('chev')}<span>${esc(t)}</span></li>`).join('')}</ul></div>`;
  const u = cst.uses; if (u.cands + u.hints + u.saves) h += `<p class="small">This game: candidates shown ${u.cands} times, hints ${u.hints}, saves ${u.saves}.</p>`;
  return h + '</div>';
}
function resetCoachTurn() { cst.cands = null; cst.hint = null; cst.arrow = null; }
function drawPlay() {
  const g = play.game, h = g.history();
  $('#s-play').innerHTML = `<div class="card"><span class="p-micro">New game</span>
    <div class="fields" style="margin-top:8px">
      <label class="field"><span class="p-micro">Your colour</span><select class="sel" id="color"><option value="w">White</option><option value="b">Black</option><option value="r">Random</option></select></label>
      <label class="field"><span class="p-micro">Opponent</span><select class="sel" id="oppkind"><option value="engine" ${opp.kind === 'engine' ? 'selected' : ''}>Engine (levels 1 to 20)</option><option value="human" ${opp.kind === 'human' ? 'selected' : ''}>Human-like (by rating)</option><option value="persona" ${opp.kind === 'persona' ? 'selected' : ''}>Personality</option></select></label>
      ${opp.kind === 'engine' ? `<label class="field"><span class="p-micro">Engine level</span><select class="sel" id="level">${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}" ${i + 1 === play.level ? 'selected' : ''}>Level ${i + 1}${i === 0 ? ' (easiest)' : i === 19 ? ' (full strength)' : ''}</option>`).join('')}</select></label>`
        : opp.kind === 'persona' ? `<label class="field"><span class="p-micro">Personality</span><select class="sel" id="persona">${Personas.all().map((x) => `<option value="${esc(x.id)}" ${opp.persona === x.id ? 'selected' : ''}>${esc(x.name)} (${x.elo})</option>`).join('')}</select></label>`
        : `<label class="field"><span class="p-micro">Its rating (600 to 2600)</span><input class="sel" id="elo" type="number" min="600" max="2600" step="10" value="${opp.elo}"></label>`}
      <label class="field"><span class="p-micro">Start from</span><select class="sel" id="startfrom"><option value="std">The normal start</option><optgroup label="Practise against an opening">${Personas.GYM.map(([n], i) => `<option value="gym:${i}" ${opp.start === 'gym:' + i ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup><optgroup label="Your lines in Train">${oppSets.map((x) => `<option value="${esc(x.id)}" ${opp.start === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup></select></label>
    </div>
    ${opp.kind === 'persona' ? `<p class="small">${esc(oppPersona().note || '')} Rating ${oppPersona().elo}${oppPersona().source ? ' (' + esc(oppPersona().source) + ')' : ''}, randomness ${(oppPersona().randomness * 100).toFixed(2)}%, attack ${oppPersona().attack >= 0 ? '+' : ''}${oppPersona().attack.toFixed(2)}.</p><div class="togrow"><button class="p-toggle" role="switch" id="htime" aria-checked="${opp.htime}" aria-label="Human thinking time"></button><span>Take a human pause before moving (1 to 3 seconds)</span></div>${oppPersona().kind === 'player' ? '<div class="acts"><button class="p-btn ghost" id="delpersona">Remove this simulation</button></div>' : ''}${maiaMsg ? `<p class="small">${esc(maiaMsg)}</p>` : ''}` : ''}
    ${opp.kind === 'human' ? `<p class="small">Plays the moves a real player of that rating tends to play, mistakes included (Maia-3, University of Toronto). Ratings are on the Lichess blitz scale, which usually runs about 100 to 200 points above chess.com.${eloHint ? ' ' + esc(eloHint) : ''}</p>
    <div class="togrow"><button class="p-toggle" role="switch" id="variety" aria-checked="${opp.variety}" aria-label="Opening variety"></button><span>Vary the opening (its first 6 moves are drawn from what players of that rating play, so games differ)</span></div>
    <div class="togrow"><button class="p-toggle" role="switch" id="htime" aria-checked="${opp.htime}" aria-label="Human thinking time"></button><span>Take a human pause before moving (1 to 3 seconds)</span></div>
    ${maiaMsg ? `<p class="small">${esc(maiaMsg)}</p>` : ''}` : ''}
    <div class="acts"><button class="p-btn primary" id="newgame">${icon('play')}New game</button><button class="p-btn" id="undo">Take back</button><button class="p-btn" id="pflip">Flip</button><button class="p-btn danger" id="resign">Resign</button></div>
    <div class="togrow"><button class="p-toggle" role="switch" id="showeval" aria-checked="${play.showEval}" aria-label="Show the engine's number"></button><span>Show the engine's number (off is better practice)</span></div></div>
    <div class="card"><p class="status ${play.cls}" id="pmsg">${esc(play.msg)}</p>${play.note ? `<p class="small">${esc(play.note)} vs ${esc(oppName())}</p>` : `<p class="small">vs ${esc(oppName())}</p>`}
    <div class="pmoves">${Array.from({ length: Math.ceil(h.length / 2) }, (_, i) => `<span class="n">${i + 1}.</span><span>${esc(h[2 * i])}</span><span>${esc(h[2 * i + 1] || '')}</span>`).join('')}</div>
    <div class="acts"><button class="p-btn accent-outline" id="toreview" ${h.length < 2 ? 'disabled' : ''}>${icon('knight')}Review this game</button></div></div>${coachHtml()}`;
  $('#color').value = play.me;
  const v = g.history({ verbose: true }), lm = v[v.length - 1];
  const vd = cst.verdict && cst.verdict.level === 'danger' ? cst.verdict : null;
  board.set({ fen: g.fen(), flip: play.me === 'b' ? !play.userFlip : play.userFlip, last: lm ? lm.from + lm.to : null, pick: play.pick, dots: play.pick ? legalTo(g.fen(), play.pick) : [], check: g.in_check() ? kingOf(g) : null,
    arrows: vd && vd.replyUci ? [vd.replyUci] : cst.arrow ? [cst.arrow] : [], hl: vd ? (vd.hl || []) : coach.on && cst.last ? cst.last.hl.slice(1) : [] });
  caption(play.over ? '' : cst.checking ? 'Coach is checking your move.' : vd ? `<span class="k">Careful</span>The cyan arrow is his best answer.` : play.thinking ? (opp.kind !== 'engine' ? 'Your opponent is thinking.' : 'Engine is thinking.') : g.turn() === play.me ? 'Your move: tap a piece, then its square.' : '', !!vd);
  if (!play.showEval) evalBar(null);
}
const kingOf = (g) => { const b = g.board(); for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const p = b[r][f]; if (p && p.type === 'k' && p.color === g.turn()) return 'abcdefgh'[f] + (8 - r); } return null; };
function status(t, cls) { play.msg = t; play.cls = cls || ''; const m = $('#pmsg'); if (m) { m.textContent = t; m.className = 'status ' + (cls || ''); } }
function endCheck() {
  const g = play.game; let t = null;
  if (g.in_checkmate()) t = g.turn() === play.me ? `Checkmate. ${opp.kind !== 'engine' ? 'Your opponent' : 'The engine'} wins.` : 'Checkmate. You win.';
  else if (g.in_stalemate()) t = 'Stalemate. Draw.'; else if (g.in_threefold_repetition()) t = 'Draw by repetition.';
  else if (g.insufficient_material()) t = 'Draw: not enough material to mate.'; else if (g.in_draw()) t = 'Draw (50-move rule).';
  if (t) { play.over = true; sound.play('end'); status(t, g.in_checkmate() && g.turn() !== play.me ? 'ok' : ''); keepGame(pgnOf(g), 'play'); }
  return !!t;
}
async function engineMove() {
  const g = play.game; if (play.over || g.turn() === play.me) return;
  play.thinking = true; drawPlay(); status(opp.kind !== 'engine' ? 'Your opponent is thinking.' : 'Engine is thinking.');
  const fenB = g.fen(); let u;
  if (opp.kind !== 'engine') u = await humanMove(g); else u = (await engine.analyse(fenB, { skill: play.level - 1, movetime: 250 + play.level * 40 })).bestmove;
  if (!u || play.game !== g || play.over) { play.thinking = false; return; }
  g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  play.thinking = false; resetCoachTurn(); cst.verdict = null; cst.last = null;
  const over = endCheck(); if (!over) status('Your move.' + (g.in_check() ? ' You are in check.' : ''));
  drawPlay(); if (play.showEval) evalNow();
  if (coach.on && !over) { const game = g, n = g.history().length; const lm = await pc.lastMove(fenB, u, play.me); if (play.game !== game || game.history().length !== n) return; cst.last = lm; drawPlay(); const warn = lm.notes.find((x) => ['mate', 'threat', 'check'].includes(x.k)); if (warn) speak(warn.t); }
}
async function humanMove(g) {
  const t0 = performance.now();
  try { if (!maia.session) { status('Loading the human-like opponent...'); await maia.load(maiaProgress); maiaMsg = ''; } }
  catch (e) { status('The human-like opponent could not load (' + e.message + '). Switch to Engine.'); return null; }
  const c = new Chess(), fens = [c.fen()], hist = g.history(); hist.forEach((m) => { c.move(m); fens.push(c.fen()); });
  const P = oppPersona(), elo = P ? P.elo : opp.elo;
  // 1. a player's own book  2. what real players at this rating play in a practice opening  3. the human-like model
  let san = P ? Personas.bookMove(P, hist) : null;
  if (!san && opp.start && opp.start.startsWith('gym:') && hist.length < 20) san = await Personas.explorerMove(g.fen(), elo);
  if (san) { const t = new Chess(g.fen()), mv = t.move(san, { sloppy: true }); if (mv) { if (opp.htime) await new Promise((r) => setTimeout(r, Math.max(0, 900 + Math.random() * 1500 - (performance.now() - t0)))); return mv.from + mv.to + (mv.promotion || ''); } }
  const pred = await maia.predict(fens, elo, elo), pick = P ? Personas.styled(pred, P) : Maia.choose(pred, opp.variety && hist.length < 12);
  if (opp.htime) { const wait = 1000 + Math.random() * 2000 - (performance.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); }
  return pick.uci;
}
function maiaProgress(part, got, total) { maiaMsg = `First time only: downloading the ${part === 'model' ? 'opponent model' : 'runtime'} (${(got / 1048576).toFixed(2)} of ${(total / 1048576).toFixed(2)} MB). Kept on this device after that.`; status(maiaMsg); }
async function evalNow() { const r = await engine.analyse(play.game.fen(), { depth: 10 }); const l = r.lines[0]; evalBar(winPct(l), l ? (l.kind === 'mate' ? '#' + l.value : ((l.value > 0 ? '+' : '') + (l.value / 100).toFixed(2))) : ''); }
async function checkThenReply(fenB, m) {   // blunder check: hold your move until the coach has looked at it
  if (!(coach.on && coach.check)) return engineMove();
  const game = play.game; cst.checking = true; play.thinking = true; drawPlay();
  const v = await pc.check(fenB, m.from + m.to + (m.promotion || ''), play.me);
  if (play.game !== game) return;
  cst.checking = false; cst.verdict = v; play.thinking = false;
  if (v && v.level === 'danger') { drawPlay(); speak(v.text); return; }
  drawPlay(); engineMove();
}
function playTap(s) {
  const g = play.game; if (play.over || play.thinking || cst.verdict && cst.verdict.level === 'danger' || g.turn() !== play.me) return;
  if (play.pick && s !== play.pick) {
    const fenB = g.fen(), m = g.move({ from: play.pick, to: s, promotion: 'q' });
    play.pick = null;
    if (m) { cst.verdict = null; cst.arrow = null; drawPlay(); if (!endCheck()) checkThenReply(fenB, m); else if (play.showEval) evalNow(); return; }
  }
  play.pick = ownPiece(g.fen(), s) && play.pick !== s ? s : null; drawPlay();
}
$('#s-play').addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'newgame') { const c = $('#color').value; if ($('#level')) play.level = +$('#level').value; if ($('#elo')) { opp.elo = Math.max(600, Math.min(2600, +$('#elo').value || 1200)); } opp.start = $('#startfrom').value; saveOpp(); play.game = new Chess(); play.me = c === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : c; play.over = false; play.result = null; play.pick = null; play.userFlip = false; resetCoachTurn(); cst.last = null; cst.verdict = null; cst.uses = { cands: 0, hints: 0, saves: 0 }; await engine.newGame(); const line = startLine(); play.note = ''; if (line) { play.me = line.color; line.moves.forEach((m) => play.game.move(m, { sloppy: true })); play.note = `Started from: ${line.name}.`; }
    status((line ? `Started from: ${line.name}. ` : '') + (play.game.turn() === play.me ? `You are ${play.me === 'w' ? 'White' : 'Black'}. Your move.` : `You are ${play.me === 'w' ? 'White' : 'Black'}. ${opp.kind !== 'engine' ? 'Your opponent' : 'The engine'} starts.`)); drawPlay(); engineMove(); }
  if (t.id === 'undo' && !play.thinking) { const g = play.game; if (!g.history().length) return; g.undo(); if (g.turn() !== play.me && g.history().length) g.undo(); play.over = false; resetCoachTurn(); cst.verdict = null; cst.last = null; status('Move taken back. Your move.'); drawPlay(); }
  if (t.id === 'pflip') { play.userFlip = !play.userFlip; drawPlay(); }
  if (t.id === 'variety' || t.id === 'htime') { opp[t.id] = !opp[t.id]; saveOpp(); drawPlay(); return; }
  if (t.id === 'delpersona') { Personas.remove(opp.persona); opp.persona = 'steady'; saveOpp(); drawPlay(); return; }
  if (t.id === 'resign' && !play.over && play.game.history().length) { play.over = true; play.result = play.me === 'w' ? '0-1' : '1-0'; status('You resigned. Review it to see where it turned.'); keepGame(pgnOf(play.game, play.me === 'w' ? '0-1' : '1-0'), 'play'); drawPlay(); }
  if (t.id === 'showeval') { play.showEval = !play.showEval; drawPlay(); if (play.showEval) evalNow(); }
  if (t.id === 'toreview') openReview(pgnOf(play.game), play.me);
  if (t.dataset.ct) { coach[t.dataset.ct] = !coach[t.dataset.ct]; saveCoach(); if (t.dataset.ct === 'on' && !coach.on) { cst.verdict = null; } drawPlay(); return; }
  if (t.dataset.c === 'cands' || t.dataset.c === 'hint') {
    const g = play.game, game = g, fen = g.fen(); cst.busy = true; drawPlay();
    const cs = await pc.candidates(fen, play.me); cst.busy = false; if (play.game !== game || g.fen() !== fen) return;
    if (t.dataset.c === 'cands') { cst.cands = cs; cst.uses.cands++; } else { cst.hint = cs[0] ? cs[0].uci.slice(0, 2) : null; cst.uses.hints++; }
    drawPlay(); return;
  }
  if (t.dataset.c === 'takeback') { play.game.undo(); cst.verdict = null; cst.uses.saves++; status('Taken back. Find a safer move.'); drawPlay(); return; }
  if (t.dataset.c === 'anyway') { cst.verdict = null; drawPlay(); engineMove(); return; }
  const cb = e.target.closest('[data-cand]'); if (cb) { cst.arrow = cst.arrow === cb.dataset.cand ? null : cb.dataset.cand; drawPlay(); }
});
$('#s-play').addEventListener('change', (e) => {
  if (e.target.id === 'level') play.level = +e.target.value;
  if (e.target.id === 'elo') { opp.elo = Math.max(600, Math.min(2600, +e.target.value || 1200)); saveOpp(); }
  if (e.target.id === 'startfrom') { opp.start = e.target.value; saveOpp(); }
  if (e.target.id === 'persona') { opp.persona = e.target.value; saveOpp(); drawPlay(); }
  if (e.target.id === 'oppkind') { opp.kind = e.target.value; saveOpp(); if (opp.kind === 'human') suggestElo(); drawPlay(); }
});
function startLine() {
  if (!opp.start || opp.start === 'std') return null;
  if (opp.start.startsWith('gym:')) { const gy = Personas.GYM[+opp.start.slice(4)]; if (!gy) return null; return { color: play.me, moves: gy[1].split(' '), name: gy[0] }; }
  const set = oppSets.find((x) => x.id === opp.start); if (!set) return null;
  const lines = set.lines.filter((l) => !l.avoid && l.moves.length); if (!lines.length) return null;
  const l = lines[Math.floor(Math.random() * lines.length)];
  return { color: set.color, moves: l.moves, name: `${set.name}, ${l.name}` };
}
// A starting rating for the human-like opponent from your chess.com games, if they are downloaded in My patterns.
async function suggestElo() { try { const r = await patterns.latestRating(); if (r) { eloHint = `Your latest chess.com ${r.tc} rating is ${r.rating}; about ${r.rating + 100} to ${r.rating + 200} on this scale.`; drawPlay(); } } catch (e) { /* no data */ } }
if (opp.kind === 'human') setTimeout(suggestElo, 0);
function pgnOf(g, result) {
  const c = new Chess(); g.history().forEach((s) => c.move(s));
  const d = new Date(), eng = oppName();
  c.header('Event', 'My Chess Mentor', 'Date', `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`, 'White', play.me === 'w' ? 'Me' : eng, 'Black', play.me === 'b' ? 'Me' : eng, 'Result', result || play.result || (c.in_checkmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : c.in_draw() ? '1/2-1/2' : '*'));
  return c.pgn();
}

// ================= REVIEW =================
const rev = { game: null, pgn: '', rv: null, my: 'w', id: null, sub: '', step: 'take', ply: -1, mode: 'free', mom: 0, km: [], notes: {}, flagged: new Set(), revealed: false, note: '', tries: {}, solved: {}, phase: {}, line: null, lstep: 0, pick: null, hl: [], drillOn: new Set(), flip: false, depth: 12, busy: false };
const tidy = (p) => p.replace(/\r\n?/g, '\n').trim().replace(/(\][ \t]*)\n(?!\s*\[)(?!\n)/, '$1\n\n');
function openReview(pgn, my, id) {
  pgn = tidy(pgn);
  const g = new Chess();
  if (!g.load_pgn(pgn, { sloppy: true })) { toast('That game text could not be read. Paste the full PGN.', 'warn'); show('games'); return; }
  rev.game = g; rev.pgn = pgn; rev.id = id || keepGame(pgn, 'import');
  const saved = store.games.find((x) => x.id === rev.id) || {};
  const hdr = g.header();
  rev.my = my || saved.my || guessSide(hdr);
  rev.rv = saved.rv && saved.rv.v === VERSION ? saved.rv : null;
  const take = saved.take || {};
  Object.assign(rev, { step: 'take', ply: -1, mode: 'free', mom: 0, flagged: new Set(take.flagged || []), revealed: !!take.revealed, note: take.note || '', tries: {}, solved: take.solved || {}, phase: take.phase || {}, line: null, lstep: 0, pick: null, hl: [] });
  rev.sub = `${hdr.White || 'White'} vs ${hdr.Black || 'Black'}${hdr.Date ? ' · ' + hdr.Date.replace(/\./g, '-') : ''}${hdr.Result ? ' · ' + hdr.Result : ''}`;
  rev.flip = rev.my === 'b';
  prepNotes();
  show('review');
}
function guessSide(h) { const u = (store.user || '').toLowerCase(); if (u && (h.Black || '').toLowerCase() === u) return 'b'; if (h.Black === 'Me') return 'b'; return 'w'; }
function prepNotes() {
  rev.notes = {}; rev.km = [];
  if (!rev.rv) return;
  rev.km = keyMoments(rev.rv, rev.my);
  rev.km = rev.km.filter((i) => { try { rev.notes[i] = noteFor(rev.rv.rows[i]); return true; } catch (e) { console.error('coach note failed', i, e); return false; } });
  rev.km.forEach((i) => { if (rev.phase[i] == null) rev.phase[i] = 'think'; rev.tries[i] = rev.tries[i] || 0; });
  rev.drillOn = new Set(rev.km.filter((i) => isError(rev.rv.rows[i])));
}
function persist() {
  const g = store.games.find((x) => x.id === rev.id); if (!g) return;
  g.rv = rev.rv; g.my = rev.my; g.take = { flagged: [...rev.flagged], revealed: rev.revealed, note: rev.note, solved: rev.solved, phase: rev.phase };
  if (store.games.indexOf(g) > 0) { store.games.splice(store.games.indexOf(g), 1); store.games.unshift(g); }
  save();
}
const R = () => rev.rv.rows, N = () => rev.rv.rows.length, you = (w) => (rev.my === 'w' ? w : 100 - w);

function drawReview() {
  const el = $('#s-review');
  if (!rev.game) { el.innerHTML = `<div class="card"><h2>No game open</h2><p class="empty">Finish a game in Play, or open one from My games.</p><div class="acts"><button class="p-btn primary" data-go="games">${icon('folder')}My games</button></div></div>`; board.set({ fen: 'start', flip: false }); caption(''); evalBar(null); return; }
  if (!rev.rv) { drawSetup(); return; }
  $('#nav').hidden = false; $('#tracepanel').hidden = false; $('#say').hidden = false;
  el.innerHTML = `<div class="steps"><div class="p-tabs" role="tablist" aria-label="Review steps">
    ${[['take', '1', 'Your take'], ['moments', '2', 'Key moments'], ['debrief', '3', 'Debrief'], ['report', '', 'Full report']].map(([k, n, t]) => `<button role="tab" data-step="${k}" aria-selected="${rev.step === k}">${n ? `<span class="n">${n}</span>` : ''}${t}</button>`).join('')}</div></div>
    <div id="rv-body"></div>`;
  drawStep();
}
function drawSetup() {
  const hdr = rev.game.header(), n = rev.game.history().length, saved = store.games.find((x) => x.id === rev.id) || {};
  $('#nav').hidden = true; $('#tracepanel').hidden = true; $('#say').hidden = true;
  $('#s-review').innerHTML = `<div class="card"><span class="p-micro">Ready to review · ${Math.ceil(n / 2)} moves</span><h2>${esc((hdr.White || 'White') + ' vs ' + (hdr.Black || 'Black'))}</h2>
    ${saved.rv ? '<p class="small">This game was reviewed by the old version. A fresh review builds the coach notes.</p>' : ''}
    <div class="fields"><label class="field"><span class="p-micro">You played</span><select class="sel" id="mycolor"><option value="w">White</option><option value="b">Black</option></select></label>
    <label class="field"><span class="p-micro">Depth</span><select class="sel" id="depth"><option value="10">Fast (depth 10)</option><option value="12" selected>Normal (depth 12)</option><option value="16">Deep (depth 16, slow on phone)</option></select></label></div>
    <div class="acts"><button class="p-btn primary" id="run" ${rev.busy ? 'disabled' : ''}>${icon('play')}Review this game</button></div>
    <div class="progress" id="prog" ${rev.busy ? '' : 'hidden'}><div class="p-meter"><i id="progbar" style="width:0%"></i></div><p class="small" id="progtxt" style="margin-top:6px"></p></div></div>`;
  $('#mycolor').value = rev.my;
  board.set({ fen: rev.game.fen(), flip: rev.my === 'b' });
  caption('The engine checks every position with three lines, then your coach builds the key moments.');
  evalBar(null);
}
$('#s-review').addEventListener('change', (e) => { if (e.target.id === 'mycolor') { rev.my = e.target.value; rev.flip = rev.my === 'b'; board.set({ ...board.o, flip: rev.flip }); } });
async function runReview() {
  rev.busy = true; drawSetup(); const t0 = Date.now(), depth = +$('#depth').value;
  rev.rv = await review(engine, rev.game, rev.pgn, depth, (d, n) => { const b = $('#progbar'); if (b) { b.style.width = (d / n * 100).toFixed(2) + '%'; $('#progtxt').textContent = `Checked ${d} of ${n} positions · ${((Date.now() - t0) / 1000).toFixed(1)} s`; } });
  rev.busy = false; rev.flagged = new Set(); rev.revealed = false; rev.solved = {}; rev.phase = {}; rev.step = 'take';
  prepNotes(); persist(); toast(`Review ready in ${((Date.now() - t0) / 1000).toFixed(2)} s.`, 'check'); drawReview(); window.scrollTo({ top: 0, behavior: 'smooth' });
}
function setStep(s) {
  rev.step = s; stopSay(); rev.line = null; rev.pick = null; rev.hl = [];
  if ((s === 'moments' || s === 'report' || s === 'debrief') && !rev.revealed) { rev.revealed = true; persist(); }
  if (s === 'moments' && rev.km.length) openMoment(rev.mom); else { rev.mode = 'free'; }
  $$('.steps [role=tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.step === s));
  drawStep();
}
function drawStep() {
  ({ take: drawTake, moments: drawMoment, debrief: drawDebrief, report: drawReport })[rev.step]();
  drawBoard(); trace();
}
$('#s-review').addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.go) return show(t.dataset.go);
  if (t.id === 'run') return runReview();
  if (t.dataset.step) return setStep(t.dataset.step);
  // your take
  if (t.classList.contains('mvc')) { const i = +t.dataset.i; if (rev.flagged.has(i)) rev.flagged.delete(i); else if (rev.flagged.size < 3) rev.flagged.add(i); else toast('Three flags max. Untap one first.', 'warn'); persist(); free(i); drawTake(); return; }
  if (t.id === 'revealBtn') { rev.revealed = true; persist(); drawTake(); drawBoard(); trace(); $('#calib').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
  if (t.id === 'skipTake' || t.id === 'toMoments') { setStep('moments'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  // key moments
  const m = rev.km[rev.mom];
  if (t.classList.contains('mom')) return openMoment(+t.dataset.k, true);
  if (t.id === 'showMe') return solve(m, 'shown');
  if (t.id === 'nextMom') { openMoment(rev.mom + 1, true); return window.scrollTo({ top: 0, behavior: 'smooth' }); }
  if (t.id === 'toDebrief') return setStep('debrief');
  if (t.dataset.l !== undefined) { rev.line = rev.notes[m].opts[+t.dataset.l]; rev.lstep = 0; drawBoard(); drawLineActs(); return boardIntoView(); }
  if (t.id === 'lnext') { if (rev.lstep < rev.line.steps.length) rev.lstep++; drawBoard(); return; }
  if (t.id === 'lstop') { rev.line = null; drawBoard(); drawLineActs(); return; }
  if (t.id === 'drillT') { rev.drillOn.has(m) ? rev.drillOn.delete(m) : rev.drillOn.add(m); t.setAttribute('aria-checked', rev.drillOn.has(m)); syncDrill(m); return toast(rev.drillOn.has(m) ? 'Added to Train.' : 'Removed from Train.', 'check'); }
  // debrief
  if (t.id === 'saveDeb') { rev.km.forEach(syncDrill); persist(); toast('Saved. Drills are in Train.', 'check'); updateBadge(); return; }
  if (t.id === 'toReport') return setStep('report');
});
$('#s-review').addEventListener('input', (e) => { if (e.target.id === 'plan') { rev.note = e.target.value; persist(); } });

// ----- board for review -----
function drawBoard() {
  if (sec !== 'review' || !rev.rv) return;
  const rows = R(); let o = { flip: rev.flip }, cap = '', ask = false;
  const m = rev.km[rev.mom];
  if (rev.line) { const s = rev.line.steps; o = { ...o, fen: rev.lstep ? s[rev.lstep - 1][0] : rows[m].fenBefore, last: rev.lstep ? s[rev.lstep - 1][1] : null, arrows: rev.lstep ? [] : [s[0][1]] }; cap = `Line ${rev.lstep} of ${s.length}${rev.lstep ? ': ' + esc(rev.line.sans[rev.lstep - 1]) : ''}`; }
  else if (rev.mode === 'think') { const r = rows[m]; o = { ...o, fen: r.fenBefore, last: m > 0 ? rows[m - 1].uci : null, hl: rev.hl, pick: rev.pick, dots: rev.pick ? legalTo(r.fenBefore, rev.pick) : [] }; cap = `<span class="k">Your turn · ${moveNo(m)}?</span>${esc(rev.notes[m].think)} ${rev.pick ? '<b>Now tap the square it goes to.</b>' : 'Tap a piece, then its square.'}`; ask = true; }
  else if (rev.mode === 'explain') { const r = rows[m], n = rev.notes[m]; o = { ...o, fen: r.fenAfter, last: r.uci, badge: { sq: r.to, key: r.key }, arrows: n.good || !r.lines[0].pv[0] ? [] : [r.lines[0].pv[0]] }; cap = n.good ? '' : `Cyan arrow: the engine's move, ${esc(n.opts[0] ? n.opts[0].san : '')}`; }
  else if (rev.ply >= 0) { const r = rows[rev.ply]; o = { ...o, fen: r.fenAfter, last: r.uci, badge: rev.revealed ? { sq: r.to, key: r.key } : null }; cap = rev.revealed ? `${esc(moveNo(r.i) + r.san)} · ${LABELS[r.key].name} · ${r.ea}` : esc(moveNo(r.i) + r.san); }
  else { o = { ...o, fen: rows.length ? rows[0].fenBefore : 'start' }; cap = rev.step === 'take' && !rev.revealed ? 'Tap your moves on the right to see each position.' : 'Start position'; }
  board.set(o); caption(cap, ask);
  const ev = rev.line || rev.mode === 'think' ? null : rev.mode === 'explain' ? rows[m] : rev.ply >= 0 ? rows[rev.ply] : null;
  if (!rev.revealed || !ev) evalBar(50, rev.revealed ? '' : 'hidden'); else evalBar(ev.wa, ev.ea);
}
function free(i) { rev.ply = Math.max(-1, Math.min(N() - 1, i)); rev.mode = 'free'; rev.line = null; rev.pick = null; rev.hl = []; drawBoard(); trace(); markRow(); }
const cur = () => (rev.mode === 'free' ? rev.ply : rev.km[rev.mom]);
$('#bStart').onclick = () => free(-1); $('#bPrev').onclick = () => free(cur() - 1); $('#bNext').onclick = () => free(cur() + 1); $('#bEnd').onclick = () => free(N() - 1);
$('#bFlip').onclick = () => { rev.flip = !rev.flip; drawBoard(); };

// ----- win chance trace -----
function shape(kind, x, y, col) {
  if (kind === 'me') return `<path d="M${x} ${y - 6} L${x + 6} ${y} L${x} ${y + 6} L${x - 6} ${y}Z" style="fill:${col}" stroke="var(--ui-bg)" stroke-width="1.5"/>`;
  if (kind === 'opp') return `<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" style="fill:${col}" stroke="var(--ui-bg)" stroke-width="1.5"/>`;
  return `<circle cx="${x}" cy="${y}" r="5" style="fill:${col}" stroke="var(--ui-bg)" stroke-width="1.5"/>`;
}
function trace() {
  const s = $('#tsvg'); if (!s || !rev.rv || sec !== 'review') return; const W = s.clientWidth, H = s.clientHeight; if (!W) return;
  if (!rev.revealed) { s.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle">Hidden until you reveal the coach</text>`; $('#tmeta').textContent = ''; $('#legend').innerHTML = ''; return; }
  const rows = R(), pts = rev.rv.curve.map(you), x = (i) => 6 + i * (W - 12) / (pts.length - 1 || 1), y = (v) => 6 + (100 - v) * (H - 18) / 100;
  const d = 'M' + pts.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' L');
  let h = `<line class="mid" x1="0" x2="${W}" y1="${y(50)}" y2="${y(50)}"/><text x="8" y="${y(50) - 4}">50% equal</text><text x="8" y="${y(100) + 9}">100% you win</text>`;
  h += `<path class="area" d="${d} L${x(pts.length - 1)} ${y(0)} L${x(0)} ${y(0)}Z"/><path class="line glow" d="${d}" style="color:var(--ui-cat-1)"/>`;
  rows.forEach((r) => { const mine = r.color === rev.my; let k = null; if (mine && rev.km.includes(r.i)) k = isError(r) ? 'me' : 'good'; else if (!mine && ['blunder', 'mistake', 'missed'].includes(r.key)) k = 'opp'; if (k) h += shape(k, x(r.i + 1), y(you(r.wa)), `var(--lb-${r.key})`); });
  const cp = cur();
  if (cp >= 0) { const cx = x(cp + 1); h += `<line class="cur" x1="${cx}" x2="${cx}" y1="0" y2="${H - 10}"/><circle class="dot glow" cx="${cx}" cy="${y(you(rows[cp].wa))}" r="3.5" style="color:var(--ui-accent)"/>`; }
  s.innerHTML = h; $('#tmeta').textContent = cp >= 0 ? `${moveNo(cp)}${rows[cp].san} · ${pct(you(rows[cp].wa))}` : '';
  const sv = (k) => `<svg viewBox="-7 -7 14 14">${shape(k, 0, 0, 'var(--ui-t2)')}</svg>`;
  $('#legend').innerHTML = `<span>${sv('me')}Your error</span><span>${sv('good')}Your key move</span><span>${sv('opp')}Opponent's error</span>`;
}
$('#trace').addEventListener('click', (e) => { if (!rev.revealed) return; const b = e.currentTarget.getBoundingClientRect(); free(Math.round((e.clientX - b.left - 6) / (b.width - 12) * N()) - 1); });
new ResizeObserver(() => { trace(); tbars(); }).observe($('#trace'));

// ----- step 1: your take -----
function drawTake() {
  const rows = R(), mine = rows.filter((r) => r.color === rev.my), clk = rev.rv.hasClock;
  $('#rv-body').innerHTML = `<div class="card"><span class="p-micro">Step 1 of 3 · before the engine</span><h2>Where did this game turn?</h2>
    <p class="lead">Tap up to 3 of your moves where you felt unsure or think it went wrong. Tapping shows the position. The engine stays hidden until you reveal it: finding it yourself first is what makes it stick.</p>
    <div class="mvgrid">${mine.map((r) => { const long = r.spent != null && r.spent >= 30; return `<button class="mvc${long ? ' long' : ''}" data-i="${r.i}" aria-pressed="${rev.flagged.has(r.i)}"><span>${esc(moveNo(r.i) + r.san)}</span>${clk ? `<span class="t">${long ? icon('clock') : ''}${secs(r)}</span>` : ''}</button>`; }).join('')}</div>
    ${clk ? '<p class="small" style="margin-top:8px">Time spent per move from your clock. Amber: 30 s or more.</p>' : ''}
    <div class="note"><label class="p-micro" for="plan">Your plan or feeling, one line (optional, voice typing works)</label>
      <div class="p-input" style="margin-top:6px">${icon('edit')}<input id="plan" placeholder="For example: I wanted ...e5 and fast castling" value="${esc(rev.note)}"></div></div>
    <div class="acts"><button class="p-btn primary" id="revealBtn">${icon('eye')}Reveal the coach</button><button class="p-btn ghost" id="skipTake">Skip to key moments</button></div>
    <div id="calib">${rev.revealed ? calib() : ''}</div></div>`;
}
function calib() {
  const rows = R(), errs = rev.km.filter((i) => isError(rows[i]));
  if (!errs.length) return `<div class="sec"><span class="p-micro">The coach's turning points</span><p>No big errors from you in this game. The key moments show the moves that held it together.</p><div class="acts"><button class="p-btn primary" id="toMoments">Go through the key moments ${icon('chev')}</button></div></div>`;
  const hit = errs.filter((i) => rev.flagged.has(i)).length, fast = errs.filter((i) => rows[i].spent != null && rows[i].spent < 5);
  const row = (i, extra) => `<div class="row"><span class="mv">${esc(moveNo(i) + rows[i].san)}</span>${lab(rows[i].key, true)}<span class="${extra ? 'small' : rev.flagged.has(i) ? 'yes' : 'no'}">${extra || (rev.flagged.has(i) ? 'Flagged' : 'Not flagged')}</span>${rows[i].spent != null ? `<span class="r">${rows[i].spent.toFixed(1)} s</span>` : ''}</div>`;
  return `<div class="sec"><span class="p-micro">The coach's turning points</span>
    <p>You flagged <b>${hit} of ${errs.length}</b>.${fast.length ? ` ${fast.length === 1 ? 'One' : fast.length} of them ${fast.length === 1 ? 'was' : 'were'} played in under 5 seconds (${fast.map((i) => moveNo(i) + rows[i].san + ' in ' + rows[i].spent.toFixed(1) + ' s').join(', ')}): speed, not knowledge.` : ''}</p>
    <div class="calib">${errs.map((i) => row(i)).join('')}${[...rev.flagged].filter((i) => !errs.includes(i)).map((i) => row(i, 'Flagged; the engine is fine with it.')).join('')}</div>
    <div class="acts"><button class="p-btn primary" id="toMoments">Go through the key moments ${icon('chev')}</button></div></div>`;
}

// ----- step 2: key moments -----
function openMoment(k, redraw) { if (!rev.km.length) return; rev.mom = Math.max(0, Math.min(rev.km.length - 1, k)); const m = rev.km[rev.mom]; rev.mode = rev.phase[m] === 'explain' ? 'explain' : 'think'; rev.line = null; rev.pick = null; rev.hl = []; rev.ply = m; if (redraw) { drawMoment(); drawBoard(); trace(); } }
function drawMoment() {
  const body = $('#rv-body'); if (!rev.km.length) { body.innerHTML = '<div class="card"><h2>No key moments</h2><p>The engine found no big swings for you. Open the full report for the details.</p></div>'; return; }
  if (rev.mode === 'free') rev.mode = rev.phase[rev.km[rev.mom]] === 'explain' ? 'explain' : 'think';
  const rows = R(), m = rev.km[rev.mom], r = rows[m], n = rev.notes[m], themName = SIDE[r.color === 'w' ? 'b' : 'w'];
  const chips = rev.km.map((i, k) => { const done = rev.phase[i] === 'explain'; return `<button class="mom" data-k="${k}" aria-current="${k === rev.mom}"><span class="g" style="--c:${done ? `var(--lb-${rows[i].key})` : 'var(--ui-t3)'}">${done ? GLYPH[rows[i].key] : k + 1}</span>${esc(moveNo(i) + rows[i].san)}${rev.solved[i] ? `<svg class="i ok" viewBox="0 0 24 24">${UI_ICONS.check}</svg>` : ''}</button>`; }).join('');
  let h = `<div class="moments" role="list">${chips}</div><div class="card">`;
  if (rev.phase[m] !== 'explain') {
    h += `<span class="p-micro">Moment ${rev.mom + 1} of ${rev.km.length} · think first</span>
      <div class="think"><p class="q">${esc(n.think)}</p><div class="facts"><span>You played <b>${esc(moveNo(m) + r.san)}</b>${r.spent != null ? ` in <b>${fmtT(r.spent)}</b>` : ''}</span></div></div>
      <div class="sec"><span class="p-micro">Ask yourself</span><ul>${n.scaf.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></div>
      <p class="small" style="margin-top:10px">Find a better move on the board: tap a piece, then its square.</p>
      <div class="hintbox" id="hintbox" ${rev.tries[m] ? '' : 'hidden'}></div><div class="fb" id="fb" aria-live="polite"></div>
      <div class="acts">${rev.tries[m] ? `<button class="p-btn accent-outline" id="showMe">${icon('eye')}Show me</button>` : ''}</div>`;
  } else {
    h += `<span class="p-micro">Moment ${rev.mom + 1} of ${rev.km.length}${rev.solved[m] ? ' · you found it' : ''}</span>
      <div class="verdict" style="margin-top:6px">${lab(r.key)}</div><h2>${esc(n.title)}</h2>
      <div class="facts"><span>${esc(moveNo(m) + r.san)}</span><span>Eval <b>${r.eb}</b> to <b>${r.ea}</b></span><span>Your chance <b>${pct(r.before)}</b> to <b>${pct(r.after)}</b></span>${r.spent != null ? `<span>Time <b>${fmtT(r.spent)}</b></span>` : ''}</div>
      <div class="sec"><span class="p-micro">What happened</span><p>${n.happened}</p></div>
      <div class="sec"><span class="p-micro">Why</span><ul>${n.why.map((x) => `<li>${x}</li>`).join('')}</ul><div class="motifs">${n.motifs.map((x) => `<span class="p-chip">${esc(x)}</span>`).join('')}</div></div>
      <div class="sec"><span class="p-micro">Cause</span><div class="cause">${icon(n.good ? 'check' : 'clock')}<div><b>${esc(n.cause[0])}.</b> ${esc(n.cause[1])}</div></div></div>
      <div class="sec"><span class="p-micro">Your options here</span><div class="opts">${n.opts.map((o, k) => `<button class="opt${k === 0 ? ' top' : ''}" data-l="${k}"><span class="hd"><span class="mvn">${esc(o.san)}</span><span class="mono">${o.ev}</span></span><span class="tg">${esc(o.tag)}</span><span class="pc pro"><em>Pro</em>${esc(o.pro)}</span><span class="pc con"><em>Con</em>${esc(o.con)}</span><span class="ln">${esc(o.line)}</span><span class="go">${icon('play')}Step through this line</span></button>`).join('')}
        ${n.played ? `<div class="opt played"><span class="hd"><span class="mvn">${esc(n.played.san)}</span><span class="mono">${n.played.ev}</span></span><span class="tg">What you played</span><span class="pc pro"><em>Pro</em>${esc(n.played.pro)}</span><span class="pc con"><em>Con</em>${esc(n.played.con)}</span></div>` : ''}</div>
        <div class="acts" id="lineacts"></div></div>
      ${n.lt ? `<div class="sec"><span class="p-micro">The long game</span><div class="lt">${Object.entries(n.lt).map(([k, v]) => `<div><span class="p-micro">${k}</span>${esc(v)}</div>`).join('')}</div></div>` : ''}
      <div class="sec"><span class="p-micro">Take this with you</span><div class="rule">${esc(n.rule)}</div></div>
      ${isError(r) ? `<div class="sec" style="display:flex;align-items:center;gap:10px"><button class="p-toggle" role="switch" id="drillT" aria-checked="${rev.drillOn.has(m)}" aria-label="Add this position to Train"></button><span>Add this position to Train: it comes back in 1, 3, 7, 14 and 30 days.</span></div>` : ''}
      <div class="sec"><span class="p-micro">Ask the coach</span><div class="chat"><label class="p-input">${icon('knight')}<input disabled placeholder="Ask about this position (live coach: phase 7)"></label><button class="p-icon-btn boxed" disabled aria-label="Ask by voice, coming in phase 7">${icon('mic')}</button></div><p class="small" style="margin-top:6px">${esc(themName)}'s best reply and every line above come from the engine; the words come from checks in code, so nothing here is guessed.</p></div>
      <div class="acts">${rev.mom < rev.km.length - 1 ? `<button class="p-btn primary" id="nextMom">Next moment ${icon('chev')}</button>` : `<button class="p-btn primary" id="toDebrief">Go to the debrief ${icon('chev')}</button>`}</div>`;
  }
  h += '</div>'; body.innerHTML = h;
  if (rev.phase[m] !== 'explain') showHint(m);
  drawLineActs();
}
function showHint(m) {
  const t = rev.tries[m], box = $('#hintbox'); if (!box || !t) return;
  const k = Math.min(t, 2) - 1, hint = rev.notes[m].hints[k]; box.hidden = false;
  box.innerHTML = `<span class="p-micro">${icon('bulb')} Hint ${k + 1} of 2</span><div style="margin-top:4px">${esc(hint.text)}</div>`;
  rev.hl = hint.sq || []; drawBoard();
}
function drawLineActs() { const a = $('#lineacts'); if (a) a.innerHTML = rev.line ? `<button class="p-btn accent-outline" id="lnext">${icon('chev')}Next move in line</button><button class="p-btn ghost" id="lstop">Back to the game</button>` : ''; }
function solve(m, how) { rev.phase[m] = 'explain'; if (how === 'found') rev.solved[m] = true; rev.mode = 'explain'; rev.hl = []; rev.pick = null; persist(); drawMoment(); drawBoard(); trace(); }
function reviewTap(s) {
  if (rev.mode !== 'think' || rev.line) return;
  const m = rev.km[rev.mom], r = R()[m];
  if (!rev.pick || s === rev.pick) { if (s === rev.pick) rev.pick = null; else if (ownPiece(r.fenBefore, s)) rev.pick = s; else caption('<span class="k">Your turn</span>Tap one of your own pieces first.', true); drawBoard(); return; }
  if (!legalTo(r.fenBefore, rev.pick).includes(s)) { rev.pick = ownPiece(r.fenBefore, s) ? s : null; drawBoard(); return; }
  const u = rev.pick + s; rev.pick = null;
  if (rev.notes[m].accepted.some((a) => a.slice(0, 4) === u)) { toast(u === r.lines[0].pv[0].slice(0, 4) ? "Yes. That is the engine's first choice." : "Good move: one of the engine's top choices.", 'check'); return solve(m, 'found'); }
  rev.tries[m]++;
  const msg = u === r.uci.slice(0, 4) ? 'That is the move you played. Look again at what it allows.' : 'Not that one. Look at the hint.';
  drawMoment(); $('#fb').textContent = msg; drawBoard();
}
function syncDrill(m) {
  const r = R()[m], n = rev.notes[m], id = rev.id + ':' + m;
  if (!isError(r)) return;
  if (rev.drillOn.has(m)) Drills.add({ id, fen: r.fenBefore, color: r.color, accepted: n.accepted, best: n.opts[0] ? n.opts[0].san : '', mv: moveNo(m) + r.san, rule: n.rule, motif: n.motifs[0] || '', hint: n.hints[0], game: rev.sub });
  else Drills.remove(id);
  updateBadge();
}

// ----- step 3: debrief -----
function drawDebrief() {
  const rows = R(), notes = rev.km.map((i) => rev.notes[i]), d = debrief(rev.rv, rev.my, notes, rev.note);
  const found = rev.km.filter((i) => rev.solved[i]).length, tried = rev.km.filter((i) => rev.phase[i] === 'explain').length;
  const dr = rev.km.filter((i) => isError(rows[i]) && rev.drillOn.has(i));
  $('#rv-body').innerHTML = `<div class="card"><span class="p-micro">Step 3 of 3 · after action review</span><h2>${esc(rev.sub)}</h2>
    <p class="lead">Four questions, as in a military after action review: half the weight goes on what you do next time.</p>
    <div class="aar"><div><span class="p-micro">What you planned</span>${d.plan ? esc(d.plan) : 'No plan written. One line before the game ("solid ...e5, castle fast") gives this box something to check against.'}</div>
      <div><span class="p-micro">What happened</span>${esc(d.happened)}</div>
      <div><span class="p-micro">Why</span>${esc(d.why)}</div>
      <div><span class="p-micro">What went right (keep it)</span>${esc(d.keep)}${tried ? ` In this review you found the better move yourself in ${found} of ${tried} moment${tried === 1 ? '' : 's'}.` : ''}</div>
      <div class="next"><span class="p-micro">Next time</span><ol>${d.next.map((x, k) => `<li>${k === 0 ? `<b>${esc(x)}</b>` : esc(x)}</li>`).join('')}</ol></div></div>
    <div class="sec"><span class="p-micro">Your drills from this game</span><div class="drills">${dr.length ? dr.map((i) => `<div class="drill"><span class="mv">${esc(moveNo(i) + rows[i].san)}</span>${lab(rows[i].key, true)}<span class="d"><span class="p-time">1 day</span><span class="p-time">3</span><span class="p-time">7</span><span class="p-time">14</span><span class="p-time">30</span></span></div>`).join('') : '<p class="small">No positions picked. Turn drills on in Key moments.</p>'}</div></div>
    <div class="acts"><button class="p-btn primary" id="saveDeb">${icon('check')}Save and send drills to Train</button><button class="p-btn ghost" id="toReport">Full report</button></div></div>`;
}

// ----- full report -----
function drawReport() {
  const rows = R(), me = rev.my, mine = rows.filter((r) => r.color === me), op = me === 'w' ? 'b' : 'w', clk = rev.rv.hasClock;
  const tot = clk ? mine.reduce((s, r) => s + (r.spent || 0), 0) : 0, longest = clk ? mine.reduce((a, r) => ((r.spent || 0) > (a.spent || 0) ? r : a)) : null;
  const counts = {}; mine.forEach((r) => (counts[r.key] = (counts[r.key] || 0) + 1));
  const third = Math.ceil(rows.length / 3);
  $('#rv-body').innerHTML = `<div class="card"><span class="p-micro">Full report · reference</span><h2>The numbers</h2>
    <div class="stats"><div class="stat"><b>${accuracy(rev.rv, me).toFixed(2)}</b><span>Your accuracy</span></div><div class="stat"><b>${accuracy(rev.rv, op).toFixed(2)}</b><span>Opponent accuracy</span></div>${clk ? `<div class="stat"><b>${fmtT(tot)}</b><span>Your clock used</span></div><div class="stat"><b>${secs(longest)}</b><span>Longest think, ${esc(moveNo(longest.i) + longest.san)}</span></div>` : ''}</div>
    <p class="small" style="margin-top:8px">Accuracy uses the Lichess per-move formula, averaged. It ignores how hard the position was: reference, not a grade. Depth ${rev.rv.depth}.</p>
    <div class="sec"><span class="p-micro">Your moves by label</span><div class="motifs">${Object.keys(LABELS).filter((k) => counts[k]).map((k) => `${lab(k, true)}<span class="mono" style="margin-right:8px">${counts[k]}</span>`).join('')}</div></div>
    <div class="sec"><span class="p-micro">Your accuracy by phase</span>${[['Opening', 0, third], ['Middlegame', third, 2 * third], ['Finish', 2 * third, rows.length]].map(([t, a, b]) => { const v = accuracy(rev.rv, me, a, b); return `<div class="meter-row"><span>${t}, ${Math.floor(a / 2) + 1} to ${Math.ceil(b / 2)}</span><span class="p-meter"><i style="width:${v}%"></i></span><span class="mono">${v.toFixed(2)}</span></div>`; }).join('')}</div>
    ${clk ? '<div class="sec"><span class="p-micro">Your time per move (red: your errors)</span><div class="tbars"><svg class="p-chart" id="tbars"></svg></div></div>' : ''}
    <div class="sec"><span class="p-micro">Every move</span><div class="tablewrap"><table class="mtable"><thead><tr><th>Move</th><th>Label</th><th>Eval</th><th>Your chance</th>${clk ? '<th>Time</th>' : ''}</tr></thead><tbody>${rows.map((r) => `<tr data-i="${r.i}"><td>${esc(moveNo(r.i) + r.san)}</td><td>${lab(r.key, true)}</td><td class="num">${r.ea}</td><td class="num">${pct(you(r.wa))}</td>${clk ? `<td class="num">${secs(r)}</td>` : ''}</tr>`).join('')}</tbody></table></div></div></div>`;
  tbars(); markRow();
}
function tbars() {
  const s = $('#tbars'); if (!s || !rev.rv) return; const W = s.clientWidth, H = s.clientHeight; if (!W) return;
  const mine = R().filter((r) => r.color === rev.my), mx = Math.max(1, ...mine.map((r) => r.spent || 0)), bw = (W - 20) / mine.length;
  s.innerHTML = mine.map((r, k) => { const h = Math.max(2, (r.spent || 0) / mx * (H - 26)), err = ['blunder', 'mistake', 'missed'].includes(r.key); return `<rect class="bar${err ? ' err' : ''}" x="${10 + k * bw + 1.5}" y="${H - 14 - h}" width="${Math.max(2, bw - 3)}" height="${h}" rx="2"/>${err && r.spent != null ? `<text x="${10 + k * bw + bw / 2}" y="${H - 17 - h}" text-anchor="middle">${r.spent.toFixed(1)}</text>` : ''}`; }).join('') + `<text x="10" y="${H - 2}">first move</text><text x="${W - 10}" y="${H - 2}" text-anchor="end">last move</text>`;
}
function markRow() { $$('.mtable tr[data-i]').forEach((tr) => tr.setAttribute('aria-current', +tr.dataset.i === rev.ply && rev.mode === 'free')); }
$('#s-review').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-i]'); if (tr) { free(+tr.dataset.i); boardIntoView(); } });

// ----- read aloud: you start it, you stop it -----
let speaking = false;
function stopSay() { try { speechSynthesis.cancel(); } catch (e) { /* not supported */ } speaking = false; const b = $('#say'); b.querySelector('span').textContent = 'Read aloud'; b.querySelector('svg').innerHTML = UI_ICONS.speaker; }
$('#say').addEventListener('click', () => {
  if (speaking) return stopSay();
  try {
    const el = $('#rv-body').cloneNode(true); el.querySelectorAll('.chat,.mvgrid,.mtable,.tbars,.acts,.opts,.moments').forEach((x) => x.remove());
    const u = new SpeechSynthesisUtterance(el.innerText.replace(/\.\.\./g, ' ').replace(/\s+/g, ' ')); u.lang = 'en-CA'; u.rate = 1.02; u.onend = stopSay;
    speechSynthesis.cancel(); speechSynthesis.speak(u); speaking = true; $('#say span').textContent = 'Stop'; $('#say svg').innerHTML = UI_ICONS.stop;
  } catch (e) { toast('Reading aloud is not available in this browser.', 'warn'); }
});

// ================= TRAIN (js/train.js) =================
const academy = createAcademy({ board, $, esc, icon, caption, toast, legalTo, ownPiece, kingOf, engine, boardIntoView: () => boardIntoView() });
const trainer = createTrain({ board, $, esc, icon, caption, toast, evalBar, legalTo, ownPiece, kingOf, boardIntoView: () => boardIntoView(), academy: { summary: () => academy.summary(), open: (id) => { show('academy'); if (id) academy.open(id); } } });
academy.badge();
const dataPanel = createDataPanel({ $, esc, icon, toast });
{ const m = profileMeta(), p = m.list.find((x) => x.id === m.active); const b = $('#dataBtn'); if (b && p) b.dataset.tip = 'Profile: ' + p.name; }
const patterns = createPatterns({ board, $, esc, icon, caption, toast, evalBar, engine, getUser: () => store.user, setUser: (u) => { store.user = u; save(); }, openReview: (pgn, col) => openReview(pgn, col), openLesson: (id) => { show('academy'); academy.open(id); }, openTrain: (tab) => { show('train'); trainer.open(tab); }, playPersona: (p) => { Personas.save(p); opp.kind = 'persona'; opp.persona = p.id; saveOpp(); show('play'); toast(`${p.name} is ready. Pick your colour and press New game.`, 'check'); }, engine, importLines: (text) => importOpeningText(text) });
function updateBadge() { trainer.badge(); }
function drawTrain() { trainer.draw(); }
function trainTap(s) { trainer.tap(s); }

// ================= MY GAMES =================
let cgames = [], cmsg = 'Reads your public games. Nothing is sent anywhere else.';
const RESULT = { win: 'won', checkmated: 'lost (checkmated)', resigned: 'lost (resigned)', timeout: 'lost on time', abandoned: 'lost (left the game)', lose: 'lost', agreed: 'draw (agreed)', repetition: 'draw (repetition)', stalemate: 'draw (stalemate)', insufficient: 'draw (not enough material)', '50move': 'draw (50-move rule)', timevsinsufficient: 'draw (time vs not enough material)' };
function drawGames() {
  const u = (store.user || '').toLowerCase();
  $('#s-games').innerHTML = `<div class="card"><span class="p-micro">From chess.com</span>
    <div class="fields" style="margin-top:8px"><label class="p-input">${icon('user')}<input id="user" aria-label="chess.com username" value="${esc(store.user || '')}" autocomplete="off"></label><button class="p-btn primary" id="fetch">${icon('download')}Load my latest games</button></div>
    <p class="small" style="margin-top:8px">${esc(cmsg)}</p>
    <div class="glist" style="margin-top:8px">${cgames.map((x, i) => { const meW = x.white.username.toLowerCase() === u, me = meW ? x.white : x.black, op = meW ? x.black : x.white; const d = new Date(x.end_time * 1000); return `<button class="grow" data-ci="${i}"><span>${meW ? 'White' : 'Black'} vs ${esc(op.username)} (${op.rating})</span><span class="res" style="color:${me.result === 'win' ? 'var(--ui-ok)' : /agreed|repetition|stalemate|insufficient|50move/.test(me.result) ? 'var(--ui-t2)' : 'var(--ui-bad)'}">${esc(RESULT[me.result] || me.result)}</span><span class="s">${d.toLocaleDateString('en-CA')} · ${esc(x.time_class)}</span></button>`; }).join('')}</div></div>
    <div class="card"><span class="p-micro">Paste a game (PGN)</span><textarea class="ta" id="pgn" style="margin-top:8px" aria-label="PGN text" placeholder='[Event "Live Chess"] ... 1. e4 e5 2. Nf3 Nc6 3. c3'></textarea><div class="acts"><button class="p-btn primary" id="loadpgn">Open in Review</button></div></div>
    <div class="card"><span class="p-micro">Saved on this device</span><div class="glist" style="margin-top:8px">${store.games.length ? store.games.map((g) => `<button class="grow" data-id="${g.id}"><span>${esc(g.title)}</span><span class="s">${g.rv && g.rv.v === VERSION ? 'reviewed' : ''}</span></button>`).join('') : '<p class="empty">Nothing yet.</p>'}</div></div>`;
  board.set({ fen: 'start', flip: false }); caption(''); evalBar(null);
}
$('#s-games').addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.ci !== undefined) { const x = cgames[+t.dataset.ci]; return openReview(x.pgn, x.white.username.toLowerCase() === store.user ? 'w' : 'b'); }
  if (t.dataset.id) { const g = store.games.find((x) => x.id === t.dataset.id); return g && openReview(g.pgn, g.my, g.id); }
  if (t.id === 'loadpgn') { const v = $('#pgn').value.trim(); if (v) openReview(v); }
  if (t.id === 'fetch') {
    const u = $('#user').value.trim().toLowerCase(); if (!u) return; store.user = u; save(); cmsg = 'Loading...'; drawGames();
    try {
      const a = await (await fetch('https://api.chess.com/pub/player/' + encodeURIComponent(u) + '/games/archives')).json();
      cgames = [];
      for (const m of (a.archives || []).slice(-2).reverse()) { const d = await (await fetch(m)).json(); cgames.push(...(d.games || []).filter((x) => x.rules === 'chess' && x.pgn)); if (cgames.length >= 20) break; }
      cgames.sort((x, y) => y.end_time - x.end_time); cgames = cgames.slice(0, 20);
      cmsg = cgames.length ? `Your latest ${cgames.length} games. Tap one to review it.` : 'No games found in the last two months.';
    } catch (err) { cmsg = 'chess.com did not answer this browser. Paste the game instead (on chess.com: the game, then Share, then PGN).'; }
    drawGames();
  }
});
function keepGame(pgn, source) {
  const id = 'g' + hash(pgn);
  if (!store.games.find((x) => x.id === id)) {
    const h = new Chess(); h.load_pgn(tidy(pgn), { sloppy: true }); const hd = h.header();
    store.games.unshift({ id, pgn, source, title: `${hd.White || 'White'} vs ${hd.Black || 'Black'}${hd.Date ? ', ' + hd.Date.replace(/\./g, '-') : ''}${hd.Result ? ', ' + hd.Result : ''}` });
    store.games = store.games.slice(0, 60); save();
  }
  return id;
}
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

// ================= Appearance panel (required in every app) =================
const DEF = { k: 110, blur: 4, glass: 25, cb: false }; let ap = { ...DEF };
try { Object.assign(ap, JSON.parse(localStorage.getItem('ui-appearance') || '{}')); } catch (e) { /* defaults */ }
const pop = $('#appear');
const slider = (key, label, min, max, step, l, m, r) => `<div class="p-sl"><div class="t">${label} <b data-v="${key}"></b></div><input class="p-range" type="range" min="${min}" max="${max}" step="${step}" data-s="${key}" aria-label="${label}"><div class="r"><span>${l}</span><span>${m}</span><span>${r}</span></div></div>`;
pop.innerHTML = `<h4>${icon('gear')}Appearance</h4><p class="sub">Changes this whole app. Saved on this device.</p>
  ${slider('k', 'Glow', 0, 200, 5, 'off', 'default 110', '200%')}${slider('blur', 'Glass blur', 0, 12, 1, '0', 'default 4', '12 px')}${slider('glass', 'Glass density', 15, 60, 1, '15 clear', 'default 25', '60% solid')}
  <div class="p-sl"><div class="t" style="align-items:center">Colour-blind safe <button class="p-toggle" role="switch" aria-checked="false" data-cbt aria-label="Colour-blind safe"></button></div><div class="r"><span>4 colours, line styles</span><span>default off</span></div></div>
  <div style="display:flex;justify-content:space-between;align-items:center"><button class="p-btn ghost" data-reset>Reset</button><span class="p-micro">Safe glow: 60 to 160%</span></div>`;
function applyAp(saveIt = true) {
  const r = document.documentElement.style; r.setProperty('--ui-k', ap.k / 100); r.setProperty('--ui-k2', ((ap.k / 100) ** 1.6).toFixed(3)); r.setProperty('--ui-blur', ap.blur + 'px'); r.setProperty('--ui-glass', ap.glass / 100);
  if (ap.cb) document.documentElement.dataset.cb = 'on'; else delete document.documentElement.dataset.cb;
  pop.querySelector('[data-cbt]').setAttribute('aria-checked', ap.cb ? 'true' : 'false'); pop.querySelectorAll('[data-s]').forEach((i) => { i.value = ap[i.dataset.s]; });
  const out = ap.k < 60 || ap.k > 160; pop.querySelector('[data-v=k]').textContent = `${ap.k}%${out ? ' · outside safe range' : ''}`; pop.querySelector('[data-v=k]').style.color = out ? 'var(--ui-warn)' : '';
  pop.querySelector('[data-v=blur]').textContent = `${ap.blur} px`; pop.querySelector('[data-v=glass]').textContent = `${ap.glass}%`;
  if (saveIt) try { localStorage.setItem('ui-appearance', JSON.stringify(ap)); } catch (e) { /* not saved */ }
}
pop.addEventListener('input', (e) => { const i = e.target.closest('[data-s]'); if (!i) return; ap[i.dataset.s] = +i.value; applyAp(); });
pop.querySelector('[data-cbt]').addEventListener('click', () => { ap.cb = !ap.cb; applyAp(); toast(ap.cb ? 'Colour-blind safe on.' : 'Colour-blind safe off.', 'check'); });
pop.querySelector('[data-reset]').addEventListener('click', () => { ap = { ...DEF }; applyAp(); toast('Reset. Defaults restored.', 'refresh'); });
function placePop(p, btn) { const r = btn.getBoundingClientRect(), phone = innerWidth <= 640;
  p.style.left = `${Math.max(10, Math.min(innerWidth - p.offsetWidth - 10, phone ? r.right - p.offsetWidth : r.right + 10))}px`;
  p.style.top = `${Math.max(10, phone ? r.top - p.offsetHeight - 10 : Math.min(r.bottom - p.offsetHeight, innerHeight - p.offsetHeight - 10))}px`; }
function openAppear() { pop.classList.add('on'); $('#gear').classList.add('on'); placePop(pop, $('#gear')); }
function closeAppear() { pop.classList.remove('on'); $('#gear').classList.remove('on'); }
$('#gear').addEventListener('click', (e) => { e.stopPropagation(); pop.classList.contains('on') ? closeAppear() : openAppear(); });
document.addEventListener('mousedown', (e) => { if (pop.classList.contains('on') && !pop.contains(e.target) && !e.target.closest('#gear')) closeAppear(); });
window.addEventListener('resize', closeAppear);

// ================= Look and feel (themes, pieces, board, scene, motion, sound, view) =================
const LOOK_TABS = [['themes', 'Themes'], ['pieces', 'Pieces'], ['board', 'Board'], ['scene', 'Scene'], ['motion', 'Motion'], ['sound', 'Sound'], ['view', 'View']];
let lookTab = 'themes', mySet = null, demo = null;
const thumb = (kind, id) => `assets/thumbs/${kind}_${id}.webp`;
const tile = (k, id, name, note, kind, sel, extra = '') => `<button class="tile${sel ? ' on' : ''}" data-k="${k}" data-v="${id}" aria-pressed="${sel}">
  <span class="pic"><img src="${thumb(kind, id)}" alt="" loading="lazy" onerror="this.remove()">${extra}</span><span class="nm">${esc(name)}</span>${note ? `<span class="nt">${esc(note)}</span>` : ''}</button>`;
const seg = (k, opts) => `<div class="seg" role="group" data-k="${k}">${Object.entries(opts).map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(board.v[k]) === v}">${t}</button>`).join('')}</div>`;
function drawLook() {
  const v = board.v, d3 = v.mode === '3d' && !board.failed, el = $('#s-look');
  const off = (only3d) => (only3d && !d3 ? ' off' : '');
  let body = '';
  if (lookTab === 'themes') body = `<p class="small">A theme sets the pieces, board, room, movement and sound in one tap. Change anything after and it becomes Custom.</p>
    <div class="tiles">${Object.entries(THEMES).map(([id, t]) => tile('theme', id, t.name, `${STYLES[t.style].name}, ${FINISHES[t.set].name}, ${SCENES[t.scene].name}`, 'theme', v.theme === id)).join('')}</div>
    ${v.theme === 'custom' ? '<p class="small" style="margin-top:8px">Now: Custom (your own mix).</p>' : ''}`;
  if (lookTab === 'pieces') body = `<span class="p-micro">Shape</span><div class="tiles">${Object.entries(STYLES).filter(([id, S]) => !S.optional || mySet).map(([id, S]) => tile('style', id, S.name, S.note, 'style', v.style === id)).join('')}</div>
    ${mySet ? '' : '<p class="small">Your own set appears here once its file is in the app (see the kit in FLOW).</p>'}<p class="small">Modern set: "A Beautiful Game" by Moeen Sayed and Mujtaba Sayed, Academy Software Foundation, CC BY 4.0.</p>
    <span class="p-micro" style="margin-top:14px;display:block">Finish</span><div class="tiles">${Object.entries(FINISHES).map(([id, F]) => tile('set', id, F.name, id === 'classic' ? "The shape's own materials" : '', 'finish', v.set === id, `<i class="sw2" style="--w:${F.w};--b:${F.b}"></i>`)).join('')}</div>`;
  if (lookTab === 'board') body = `<div class="tiles">${Object.entries(BOARDS).map(([id, B]) => tile('board', id, B.name, '', 'board', v.board === id, `<i class="chk2" style="--l:${B.l};--d:${B.d};--f:${B.frame}"></i>`)).join('')}</div>
    <span class="p-micro" style="margin-top:14px;display:block">Last move</span>${seg('highlight', MOTION.highlight.opts)}`;
  if (lookTab === 'scene') body = `<p class="small">The room around the board. Rooms put the board on a table and light the pieces with that room's light.</p><div class="tiles">${Object.entries(SCENES).map(([id, S]) => tile('scene', id, S.name, S.note, 'scene', v.scene === id)).join('')}</div>`;
  if (lookTab === 'motion') body = ['anim', 'motion', 'capture'].map((k) => `<span class="p-micro">${MOTION[k].name}</span>${seg(k, MOTION[k].opts)}`).join('<div style="height:10px"></div>')
    + `<div class="acts"><button class="p-btn accent-outline" data-demo>${icon('play')}Preview a move</button><button class="p-btn ghost" data-demoreset>Start again</button></div>`;
  if (lookTab === 'sound') body = `<div class="togrow"><button class="p-toggle" role="switch" data-sound aria-checked="${v.soundOn}" aria-label="Sound"></button><span>Sound ${v.soundOn ? 'on' : 'off'}</span></div>
    <div class="p-sl" style="margin-top:10px"><div class="t">Volume <b>${v.volume}%</b></div><input class="p-range" type="range" min="0" max="100" step="5" value="${v.volume}" data-vol aria-label="Volume"></div>
    <span class="p-micro" style="margin-top:12px;display:block">Sound of the pieces</span>${seg('sound', SOUNDS)}
    <div class="acts"><button class="p-btn ghost" data-try="move">Move</button><button class="p-btn ghost" data-try="capture">Capture</button><button class="p-btn ghost" data-try="castle">Castle</button><button class="p-btn ghost" data-try="check">Check</button><button class="p-btn ghost" data-try="end">Game over</button></div>
    <p class="small">Made live in your browser to match the board: wood knocks, stone clacks, glass rings, soft synth. No sound files.</p>`;
  if (lookTab === 'view') body = `<span class="p-micro">Board</span>${seg('mode', { '3d': '3D', '2d': '2D' })}
    <div class="${off(true)}"><span class="p-micro" style="margin-top:12px;display:block">Camera</span><div class="row">${seg('cam', { player: 'Player', low: 'Low', top: 'From above' })}<button class="p-btn ghost" data-resetview>Reset</button></div>
    <span class="p-micro" style="margin-top:12px;display:block">Quality</span>${seg('quality', { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' })}
    <p class="small">Auto: Medium on phones, High on computers. Low turns off glow, reflections and soft shading to save battery.</p></div>
    ${board.failed ? '<p class="small" style="color:var(--ui-warn)">3D could not start in this browser, so the board stays 2D.</p>' : ''}
    <p class="small">${matchMedia('(pointer: fine)').matches ? 'Mouse: drag to turn the board, scroll to zoom, double-click to reset.' : 'Tap pieces as usual. Use Camera to change the angle.'}</p>`;
  const need3d = ['pieces', 'board', 'scene', 'motion'].includes(lookTab) && !d3;
  el.innerHTML = `<div class="card look2"><div class="p-tabs ltabs" role="tablist" aria-label="Look and feel">${LOOK_TABS.map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${lookTab === k}">${t}</button>`).join('')}</div>
    ${need3d ? '<p class="small" style="color:var(--ui-warn)">These show on the 3D board. Switch to 3D under View.</p>' : ''}<div class="lbody${need3d ? ' off' : ''}">${body}</div></div>`;
}
const DEMO_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5', DEMO_MOVES = ['O-O', 'd6', 'Bxf7+', 'Kxf7', 'Ng5+', 'Kg8', 'Qf3'];
function demoReset() { demo = { g: new Chess(DEMO_FEN), i: 0 }; board.set({ fen: DEMO_FEN, flip: false, last: 'f8c5' }); caption('Preview board. Changes show here right away.'); evalBar(null); }
function demoStep() {
  if (!demo || demo.i >= DEMO_MOVES.length) demoReset();
  const m = demo.g.move(DEMO_MOVES[demo.i++]); if (!m) return;
  board.set({ fen: demo.g.fen(), flip: false, last: m.from + m.to, check: demo.g.in_check() ? kingOf(demo.g) : null });
}
$('#s-look').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { lookTab = b.dataset.tab; drawLook(); return; }
  if (b.hasAttribute('data-resetview')) return board.resetView();
  if (b.hasAttribute('data-demo')) return demoStep();
  if (b.hasAttribute('data-demoreset')) return demoReset();
  if (b.dataset.try) return board.preview(b.dataset.try);
  if (b.hasAttribute('data-sound')) { await board.update({ soundOn: !board.v.soundOn }); return drawLook(); }
  const k = b.dataset.k || b.closest('[data-k]')?.dataset.k, val = b.dataset.v; if (!k || val === undefined || String(board.v[k]) === val) return;
  b.classList.add('busy');
  try { await board.update({ [k]: val }); } catch (err) { toast('3D could not start in this browser. Staying in 2D.', 'warn'); }
  drawLook(); trace();
});
$('#s-look').addEventListener('input', (e) => { if (e.target.hasAttribute('data-vol')) { board.update({ volume: +e.target.value }); const t = e.target.closest('.p-sl').querySelector('b'); t.textContent = e.target.value + '%'; } });
$('#s-look').addEventListener('change', (e) => { if (e.target.hasAttribute('data-vol')) board.preview('move'); });
fetch('assets/models/sets.json').then((r) => r.json()).then((j) => { mySet = !!j.mine; }).catch(() => { mySet = false; });
applyAp(false);
const tip = $('#tip');
$$('.p-rail-btn[data-tip]').forEach((b) => { b.addEventListener('mouseenter', () => { if (innerWidth <= 640) return; const r = b.getBoundingClientRect(); tip.textContent = b.dataset.tip; tip.style.left = `${r.right + 10}px`; tip.style.top = `${r.top + r.height / 2 - 14}px`; tip.classList.add('on'); }); b.addEventListener('mouseleave', () => tip.classList.remove('on')); });

// ================= start =================
show('play');
updateBadge();
engine.ready.then(() => { if (play.over && !play.game.history().length) status('Engine ready. Press New game.'); }).catch(() => status('The engine could not start in this browser.', 'bad'));
