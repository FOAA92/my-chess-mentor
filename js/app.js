// My Chess Mentor: app shell. Play, Review (your take, key moments, debrief, full report), Train, My games.
import { usedBefore } from './storage_guard.js';
import { Engine, winPct } from './engine.js';
import { GLYPH } from './board.js';
import { BoardView, isPhone } from './boardview.js';
import { STYLES, FINISHES, BOARDS, SCENES, MOTION, SOUNDS, THEMES, OLDER } from './board_styles.js';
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
import { createDataPanel, meta as profileMeta, switchTo as switchProfile, FIRST_USER } from './data_panel.js';
import * as Progress from './progress.js';
import { createProgressUI } from './progress_ui.js';
import { createArena, recordRanked } from './arena.js';
import { createPlayCoach } from './playcoach.js';
import { openingName } from './patterns_stats.js';
import { createPlaybookUI } from './playbook_ui.js';
import * as PD from './patterns_data.js';
import * as Packs from './packs.js';
import { GAMES as PGAMES_OBJ } from './party_games.js';
const champMB = '10.46 MB';   // size of assets/champions (champions.json bytes: 10,966,540)
const PGAMES = Object.values(PGAMES_OBJ);
import { battle, saveBattle, battleMove, lastStand, skillFor, newBattleState, moveAllowed, allowedMoves, MODES as BMODES, RESOLVE as BRESOLVE, TEAMS as BTEAMS, FOES as BFOES, EXTRAS as BEXTRAS, CONTESTS as BCONTESTS } from './battle.js';
import { SPELLS, POWER, cast as castSpell, canCast, aiSpell } from './battle_arcade.js';
import { CLASSES as BCLASSES } from './battle_rules.js';
import { initLayout, sectionShown, reveal } from './layout.js';
import { createGuide } from './guide.js';
import * as Offline from './offline.js';
import * as Arch from './archive.js';
import * as Climb from './opponents.js';
import { createAnalysis } from './analysis.js';
import { TIMES, parseTime, Clock, clockText, clkTag, canMate, promotes, askPiece, acceptsDraw } from './play_table.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
Object.assign(UI_ICONS, {
  tree: '<circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="17.5" cy="12" r="2.2"/><path d="M6 7.2v9.6M6 8c0 3 3.5 4 9.3 4"/>',
  knight: '<path d="M7 20h11M8.5 20c0-4 1.5-6 3.5-8-1.5.3-3 1.3-4.5 1.7-1.3.3-2.2-.8-1.6-2l3-5.4-.6-2.3 2.6 1.6c5-.4 8.5 3 8.6 8.4.1 2.7-.4 4.8-1 7.4"/><circle cx="11.6" cy="7.9" r=".6"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9"/>',
  speaker: '<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v2.5"/>',
  chev: '<path d="M9 5.5l6.5 6.5L9 18.5"/>', first: '<path d="M17 5.5L10.5 12l6.5 6.5M7 5.5v13"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V12"/>',
  keys: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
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
let store = { games: [], user: profileMeta().active === 'p1' && usedBefore ? FIRST_USER : '' };   // a new profile starts without a username
try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode */ }
if (!usedBefore) setTimeout(() => save(), 0);   // someone new: no username filled in, now or next time
function save() {
  store.games.forEach((g, i) => { if (i >= 20) delete g.rv; });   // keep reviews for the 20 latest games (storage limit)
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { toast('Storage full or blocked. Kept for this visit.', 'warn'); }
}

const engine = new Engine();
const board = new BoardView($('#board'), $('.bbox'), onTap);
window.mcm = { board, get analysis() { return analysis; }, sound, get trainer() { return trainer; }, get academy() { return academy; }, get patterns() { return patterns; }, get playbook() { return playbookUI; }, get progress() { return progressUI; }, get arena() { return arena; }, playTap: (s) => playTap(s), get play() { return play; }, get guide() { return guide; } };   // for browser tests
let sec = 'play';

// ---------- player bars: names, captured pieces, material lead; a capture is shown on the board for a moment ----------
const START = { p: 8, n: 2, b: 2, r: 2, q: 1 }, PV = { p: 1, n: 3, b: 3, r: 5, q: 9 }, PNAME = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen' };
const bars = { w: '', b: '' }; let lastTaken = null, chipT;
function counts(fen) { const c = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } }; (fen && fen !== 'start' ? fen.split(' ')[0] : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR').replace(/[pnbrq]/gi, (ch) => { c[ch === ch.toUpperCase() ? 'w' : 'b'][ch.toLowerCase()]++; return ch; }); return c; }
function trays() {
  const o = board.o || {}, c = counts(o.fen), flip = !!o.flip, top = flip ? 'w' : 'b', bot = flip ? 'b' : 'w';
  const pl = o.fen && o.fen !== 'start' ? o.fen.split(' ')[0] : 'K k';
  if (o.plain || !pl.includes('K') || !pl.includes('k')) { ['#pbTop', '#pbBot'].forEach((sel) => { const el = $(sel); el.querySelector('.tray').innerHTML = ''; el.querySelector('.adv').textContent = ''; el.querySelector('.nm').textContent = ''; }); lastTaken = null; return; }   // teaching boards: no game, no score
  // pieces each side has taken = the other side's missing pieces (a promotion can make a count go up: never below 0)
  const taken = (side) => { const them = side === 'w' ? 'b' : 'w', out = []; 'qrbnp'.split('').forEach((t) => { for (let k = 0; k < Math.max(0, START[t] - c[them][t]); k++) out.push(t); }); return { list: out, them }; };
  const mat = (side) => 'pnbrq'.split('').reduce((s, t) => s + PV[t] * c[side][t], 0), lead = mat('w') - mat('b');
  const key = JSON.stringify([taken('w').list, taken('b').list]);
  let fresh = null;
  if (lastTaken && o.last) {   // exactly one new capture since the last position shown: a single move, not a jump
    const nw = taken('w').list, nb = taken('b').list;
    if (nw.length + nb.length === lastTaken.w.length + lastTaken.b.length + 1) ['w', 'b'].forEach((sd) => { const before = lastTaken[sd], now = sd === 'w' ? nw : nb; if (now.length === before.length + 1) { const cnt = (L) => L.reduce((m, t) => ((m[t] = (m[t] || 0) + 1), m), {}), a = cnt(before), z = cnt(now); fresh = { sd, t: Object.keys(z).find((t) => z[t] > (a[t] || 0)) }; } });
  }
  lastTaken = { w: taken('w').list, b: taken('b').list, key };
  [['#pbTop', top], ['#pbBot', bot]].forEach(([sel, side]) => {
    const el = $(sel); if (!el) return; const tk = taken(side), cls = tk.them === 'w' ? 'pw' : 'pb';
    el.querySelector('.nm').textContent = bars[side] || '';
    let popped = false;
    el.querySelector('.tray').innerHTML = tk.list.map((t) => { const pop = fresh && fresh.sd === side && t === fresh.t && !popped; if (pop) popped = true; return `<svg viewBox="0 0 45 45" class="${cls}${pop ? ' pop' : ''}" aria-label="${PNAME[t]}"><use href="#pc-${t}"/></svg>`; }).join('');
    const adv = side === 'w' ? lead : -lead; el.querySelector('.adv').textContent = adv > 0 ? '+' + adv : '';
  });
  if (fresh) {
    const chip = $('#capchip'), who = fresh.sd === 'w' ? 'White' : 'Black';
    chip.textContent = `${who} takes a ${PNAME[fresh.t].toLowerCase()}`; chip.classList.add('on'); $('.bbox').classList.remove('capflash'); void $('.bbox').offsetWidth; $('.bbox').classList.add('capflash');
    clearTimeout(chipT); chipT = setTimeout(() => chip.classList.remove('on'), 1600);
  }
}
{ const set0 = board.set.bind(board); board.set = (o) => { set0(o); trays(); }; }
const setBars = (w, b) => { bars.w = w || ''; bars.b = b || ''; };

// ---------- shared UI ----------
let tt; function toast(msg, ic = 'info', ms = 2600) { const t = $('#toast'); t.innerHTML = `${icon(ic)}<span>${esc(msg)}</span>`; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); }
function undoToast(msg, back) { toast(msg, 'info', 7000); const t = $('#toast'), b = document.createElement('button'); b.className = 'undo'; b.textContent = 'Undo'; b.onclick = () => { t.classList.remove('on'); back(); }; t.append(b); }
function caption(html, ask) { const c = $('#cap'); c.innerHTML = html || ''; c.classList.toggle('ask', !!ask); }
function evalBar(w, txt) { const show = w != null; $('#ebar').hidden = !show; if (!show) return; const flip = board.o.flip; const f = $('#efill'); f.style.height = w + '%'; f.style.top = flip ? 0 : 'auto'; f.style.bottom = flip ? 'auto' : 0; $('#etxt').textContent = txt || ''; }
$('#cap').addEventListener('click', (e) => { const b = e.target.closest('[data-cap]'), t = b && $(`#s-play [data-c="${b.dataset.cap}"]`); if (t) t.click(); });
function boardIntoView() { const b = $('.bbox').getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) $('.bbox').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
const legalTo = (fen, from) => new Chess(fen).moves({ square: from, verbose: true }).map((m) => m.to);
const ownPiece = (fen, s) => { const g = new Chess(fen), p = g.get(s); return p && p.color === g.turn(); };

function show(s) {
  if (typeof play !== 'undefined' && play.clock && !play.over && !play.ranked && play.game.history().length) { if (s === 'play') play.clock.resume(); else if (sec === 'play') play.clock.pause(); }
  sec = s; stopSay(); $('#sharepop').classList.remove('on'); $('#keyspop').classList.remove('on'); if ($('#bookpop')) $('#bookpop').classList.remove('on'); setBars('', ''); lastTaken = null;
  document.body.dataset.sec = s;   // lets the style sheet give Review room for its move buttons
  $$('.p-rail-btn[data-sec]').forEach((b) => (b.dataset.sec === s ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (innerWidth <= 640) { const b = $(`.p-rail-btn[data-sec="${s}"]`), r = $('.p-rail'); if (b) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }
  $$('.sec-view').forEach((v) => (v.hidden = v.id !== 's-' + s)); setTimeout(() => sectionShown($('#s-' + s)), 0);
  $('#title').textContent = { play: 'Play', review: 'Review', analyse: 'Analysis board', train: 'Train', academy: 'Academy', playbook: 'Playbooks', progress: 'Progress', arena: 'Arena', patterns: 'My patterns', data: 'Profiles and data', games: 'My games', look: 'Look and feel' }[s];
  $('#nav').hidden = s !== 'analyse' && (s !== 'review' || !rev.rv); $('#tracepanel').hidden = s !== 'review' || !rev.rv; $('#say').hidden = s !== 'review' || !rev.rv;
  $('#sub').textContent = s === 'review' && rev.game ? rev.sub : '';
  if (s === 'play') { openingSets().then((x) => { oppSets = x; drawPlay(); }).catch(() => drawPlay()); } if (s === 'review') drawReview(); if (s === 'analyse') analysis.draw(); else analysis.leave(); if (s === 'train') drawTrain(); if (s === 'academy') academy.draw(); if (s === 'playbook') playbookUI.draw(); if (s === 'progress') progressUI.draw(); else progressUI.stop(); if (s === 'arena') arena.draw(); else arena.pause(); if (s === 'patterns') patterns.draw(); if (s === 'data') dataPanel.draw(); if (s === 'games') drawGames(); if (s === 'look') { drawLook(); demoReset(); }
}
$$('.p-rail-btn[data-sec]').forEach((b) => b.addEventListener('click', () => show(b.dataset.sec)));
{ const R = $('.p-rail'), cue = () => R.classList.toggle('more', R.scrollLeft + R.clientWidth < R.scrollWidth - 8); R.addEventListener('scroll', cue, { passive: true }); addEventListener('resize', cue); setTimeout(cue, 300); }
initLayout($$('.sec-view'), document.querySelector('.p-page-h .right'));
function onTap(s) { if (sec === 'look') return demoStep(); if (sec === 'play') playTap(s); else if (sec === 'review') reviewTap(s); else if (sec === 'analyse') analysis.tap(s); else if (sec === 'train') trainTap(s); else if (sec === 'academy') academy.tap(s); else if (sec === 'playbook') playbookUI.tap(s); else if (sec === 'progress') progressUI.tap(s); }
// Keyboard shortcuts (press ? for the list). Arrows never fire while you type in a box.
const KEYS = [['Everywhere', [['?', 'This list'], ['1 to 9', 'Play, Review, Train, Academy, Playbooks, Progress, Arena, My patterns, My games'], ['A', 'Analysis board'], ['F', 'Flip the board'], ['Right mouse button', 'Ring a square; drag for an arrow; a normal click clears them'], ['Esc', 'Close a panel; in Review, back to My games']]],
  ['Play', [['U', 'Take back'], ['N', 'New game'], ['C', 'Show candidates'], ['H', 'Hint']]],
  ['Analysis board', [['Left / Right', 'Back and forward one move'], ['Up / Down', 'Another try at this point'], ['Home / End', 'Start / end of the line'], ['Space', 'Play the best move'], ['E', 'Engine on or off'], ['T', 'What is threatened?']]],
  ['Train', [['Left / Right', 'Tutorials: back one move / next move'], ['H', 'Hint']]],
  ['Review', [['Left / Right', 'Previous / next move'], ['Home / End', 'Start / end of the game'], ['Up / Down', 'Previous / next of your moves (in Key moments: previous / next moment)'], ['E', 'Next error of yours'], ['B', 'Show the best move'], ['R', 'Reveal or hide the coach'], ['S', 'Share']]]];
function showKeys() {
  const p = $('#keyspop'); if (p.classList.toggle('on')) p.innerHTML = `<div class="kp-h"><b>Keyboard shortcuts</b><button class="p-icon-btn" id="keysX" aria-label="Close">${icon('x')}</button></div>${KEYS.map(([g, L]) => `<div class="kp-g"><span class="p-micro">${g}</span>${L.map(([k, t]) => `<div class="kp-r"><kbd>${k}</kbd><span>${t}</span></div>`).join('')}</div>`).join('')}`;
}
document.addEventListener('click', (e) => { if (e.target.closest('#keysX')) $('#keyspop').classList.remove('on'); });
document.addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key, K = k.length === 1 ? k.toLowerCase() : k, click = (sel) => { const b = $(sel); if (b && !b.disabled) { b.click(); e.preventDefault(); } };
  if (k === 'Escape') { if ($('#sharepop').classList.contains('on')) return $('#sharepop').classList.remove('on'); if ($('#keyspop').classList.contains('on')) return $('#keyspop').classList.remove('on'); if (sec === 'review' && rev.game) return show('games'); return; }
  if (k === '?') return showKeys();
  if (K === 'a' && sec !== 'analyse') return show('analyse');
  if (/^[1-9]$/.test(k)) return show(['play', 'review', 'train', 'academy', 'playbook', 'progress', 'arena', 'patterns', 'games'][+k - 1]);
  if (sec === 'play') { if (K === 'f') click('#pflip'); if (K === 'u') click('#undo'); if (K === 'n') click('#newgame'); if (K === 'c') click('[data-c="cands"]'); if (K === 'h') click('[data-c="hint"]'); return; }
  if (sec === 'train') { if (k === 'ArrowRight') click('[data-a="tut-next"], [data-a="tut-end"], [data-a="tr-next"], [data-a="cm-next"]'); if (k === 'ArrowLeft') click('[data-a="tut-back"], [data-a="tr-back"]'); if (K === 'h') click('#s-train [data-a$="-hint"]'); if (K === 'f') board.set({ ...board.o, flip: !board.o.flip }); return; }
  if (sec === 'analyse') { if (analysis.key(k === ' ' ? k : K)) e.preventDefault(); return; }
  if (sec === 'playbook') { if (playbookUI.key(k)) e.preventDefault(); return; }
  if (sec === 'academy') { if (k === 'ArrowRight') click('[data-a="pg"][data-v="1"]'); if (k === 'ArrowLeft') click('[data-a="pg"][data-v="-1"]'); if (K === 'f') board.set({ ...board.o, flip: !board.o.flip }); return; }
  if (sec === 'review' && rev.rv) {
    const inMom = rev.step === 'moments' && rev.mode !== 'free';
    if (k === 'ArrowLeft') { e.preventDefault(); return inMom ? null : focusNav('prev'); }
    if (k === 'ArrowRight') { e.preventDefault(); return inMom ? null : focusNav('next'); }
    if (k === 'Home') { e.preventDefault(); return free(-1); }
    if (k === 'End') { e.preventDefault(); return free(N() - 1); }
    if (k === 'ArrowDown') { e.preventDefault(); return inMom ? openMoment(rev.mom + 1, true) : focusNav('mine'); }
    if (k === 'ArrowUp') { e.preventDefault(); if (inMom) return openMoment(rev.mom - 1, true); const rows = R(); for (let i = rev.ply - 1; i >= 0; i--) if (rows[i].color === rev.my) return free(i); return free(-1); }
    if (K === 'e') return focusNav('err');
    if (K === 'b') return click('#fBest');
    if (K === 'r') return click('#revealBtn2') || click('#revealBtn');
    if (K === 's') return shareReview();
    if (K === 'f') return click('#bFlip');
    return;
  }
  if (K === 'f') { board.set({ ...board.o, flip: !board.o.flip }); }
});

// ================= PLAY =================
const play = { game: new Chess(), me: 'w', over: true, thinking: false, last: null, pick: null, userFlip: false, level: 4, showEval: false, msg: 'Press New game.', cls: '', btlOn: false, btl: { hp: {}, log: [] } };
// The game in progress survives a reload (phones reload tabs that use a lot of memory): saved after every move.
const PLAY_KEY = 'mcm.play_current.v1';
function savePlay() { try { if (play.over || (!play.game.history().length && !play.btlOn)) localStorage.removeItem(PLAY_KEY); else localStorage.setItem(PLAY_KEY, JSON.stringify({ pgn: play.game.pgn(), fen: play.game.fen(), me: play.me, level: play.level, clock: play.clock ? play.clock.save() : null, two: play.two || null, result: null, userFlip: play.userFlip, undos: play.undos || 0, opp: play.opp || null, btlOn: !!play.btlOn, btl: play.btl, ranked: play.ranked || null })); } catch (e) { /* not saved */ } }
(() => { try { const d = JSON.parse(localStorage.getItem(PLAY_KEY) || 'null'); if (!d) return; let g = new Chess(); if (!g.load_pgn(d.pgn)) { g = new Chess(); if (!d.fen || !g.load(d.fen)) return; } Object.assign(play, { undos: d.undos || 0, opp: d.opp || null, two: d.two || null, clock: d.clock ? Clock.load(d.clock) : null, btlOn: !!d.btlOn, btl: d.btl || { hp: {}, log: [] }, game: g, me: d.me, level: d.level || 4, userFlip: !!d.userFlip, over: false, resume: true, ranked: d.ranked || null, msg: d.ranked ? 'Your ranked game is back where you left it.' : 'Your game is back where you left it.' }); } catch (e) { /* start fresh */ } })();
// Opponent settings: Stockfish levels, or the human-like opponent (Maia-3) at a rating. Kept on this device.
const opp = Object.assign({ kind: 'engine', elo: 1200, variety: true, htime: true, start: 'std', persona: 'steady', great: 'great-capablanca', gelo: 2600, tc: 'none', names: ['', ''], turnBoard: true }, (() => { try { return JSON.parse(localStorage.getItem('mcm.opponent_play.v1') || '{}'); } catch (e) { return {}; } })());
const saveOpp = () => { try { localStorage.setItem('mcm.opponent_play.v1', JSON.stringify(opp)); } catch (e) { /* ignore */ } };
const maia = new Maia(); let maiaMsg = '', oppSets = [], eloHint = '';
openingSets().then((x) => { oppSets = x; }).catch(() => {});
// opp is what is chosen in the form; foe() is the opponent of the game on the board, fixed when that game starts.
const foe = () => (play.opp && (!play.over || play.game.history().length) ? play.opp : opp), setFoe = () => { if (opp.kind === 'climb') opp.climb = oppPersona().id; play.opp = { ...opp }; };
const oppPersona = (o = opp) => (o.kind === 'climb' ? Climb.climbOf(o.climb || Climb.nextUp().id) : o.kind === 'persona' ? Personas.get(o.persona) || Personas.get('steady') : o.kind === 'great' ? Personas.get(o.great) || Personas.greats()[0] || null : null);
const oppName = (o = foe()) => (play.two ? play.two[play.me === 'w' ? 1 : 0] : o.kind === 'two' ? 'Another person' : o.kind === 'great' && oppPersona(o) ? `${oppPersona(o).name} style (${o.gelo})` : o.kind === 'climb' ? `${oppPersona(o).name} (${oppPersona(o).elo})` : o.kind === 'persona' ? oppPersona(o).name : o.kind === 'human' ? 'Human-like ' + o.elo : 'Engine level ' + play.level);
function climbHtml() {
  const C = oppPersona(), R = Climb.record(C.id);
  return `<div class="climb" role="list">${Climb.CLIMB.map((c) => { const r = Climb.record(c.id); return `<button class="rung${c.id === C.id ? ' on' : ''}${r.w ? ' won' : ''}" data-climb="${c.id}" aria-pressed="${c.id === C.id}"><svg viewBox="0 0 45 45" class="pw" aria-hidden="true"><use href="#pc-${c.piece}"/></svg><span><b>${esc(c.name)}</b><i>${c.elo}</i></span>${r.w ? `<em>${icon('check')}<span class="vh">beaten</span></em>` : ''}</button>`; }).join('')}</div>
    <p class="small">${esc(C.note)} ${R.w + R.d + R.l ? `Your results: ${R.w} won, ${R.d} drawn, ${R.l} lost.` : 'Not played yet.'} Beaten so far: ${Climb.beaten()} of ${Climb.CLIMB.length}. A win counts when you take back no move. Ratings are about the Lichess blitz scale.</p>${maiaMsg ? `<p class="small">${esc(maiaMsg)}</p>` : ''}`;
}
Personas.loadGreats().then(() => { if (sec === 'play') drawPlay(); });
const GSTR = [[2600, 'Full strength (2600, the top of the model)'], [2200, 'Master (2200)'], [1800, 'Strong club (1800)'], [1500, 'Club (1500)'], [1200, 'Improver (1200)'], [1000, 'Beginner (1000)']];
function greatsHtml() {
  const G = Personas.greats(); if (!G.length) return '<p class="small">Loading the famous players.</p>';
  const P = oppPersona(), r = P && P.results ? P.results : null, n = r ? (r.win || 0) + (r.draw || 0) + (r.loss || 0) : 0;
  return `<div class="greats" role="list">${G.map((g) => `<button class="great${g.id === opp.great ? ' on' : ''}" data-great="${g.id}" aria-pressed="${g.id === opp.great}"><b>${esc(g.name)}</b><span class="yrs">${esc(g.years)}</span><span class="sty">${esc(g.style)}</span></button>`).join('')}</div>
    ${P ? `<p class="small">${esc(P.note)}${n ? ` In those games: ${(100 * (r.win || 0) / n).toFixed(2)}% wins, ${(100 * (r.draw || 0) / n).toFixed(2)}% draws, ${(100 * (r.loss || 0) / n).toFixed(2)}% losses.` : ''} Style lean: attack ${P.attack >= 0 ? '+' : ''}${P.attack.toFixed(2)}, variety ${(P.randomness * 100).toFixed(2)}%.${P.openingsW && P.openingsW[0] ? ` Favourite as White: ${esc(P.openingsW[0][0])} (${P.openingsW[0][1]} games).` : ''}${P.openingsB && P.openingsB[0] ? ` As Black: ${esc(P.openingsB[0][0])} (${P.openingsB[0][1]} games).` : ''}</p>` : ''}`;
}
// ----- coach while you play (js/playcoach.js): his last move, your candidates, blunder check, your plan -----
const pc = createPlayCoach(engine);
const coach = { on: true, check: true, speak: false };
try { Object.assign(coach, JSON.parse(localStorage.getItem('mcm.coach.v1') || '{}')); } catch (e) { /* defaults */ }
if (play.ranked) { opp.kind = 'human'; opp.elo = play.ranked.elo; opp.start = 'std'; coach.on = false; }   // a ranked game that comes back after a reload stays ranked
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
  savePlay(); if (sec !== 'play') return;   // the game goes on, but another page has the board
  if (play.resume) { play.resume = false; if (play.clock && play.game.history().length) setTimeout(() => play.clock.resume(), 1500); if (play.two) twoSide(play.game.turn()); else if (play.game.turn() !== play.me) setTimeout(() => engineMove(), 400); }
  const g = play.game, h = g.history();
  const live = !play.over && innerWidth <= 1060 && !document.body.classList.contains('guiding');
  $('#s-play').innerHTML = `<div class="card"><span class="p-micro">New game</span><details class="setup" ${live && !play.setup ? '' : 'open'}><summary>${live ? 'Settings for the next game' : ''}</summary>
    <div class="fields" style="margin-top:8px">
      <label class="field" ${opp.kind === 'two' ? 'hidden' : ''}><span class="p-micro">Your colour</span><select class="sel" id="color"><option value="w">White</option><option value="b">Black</option><option value="r">Random</option></select></label>
      <label class="field"><span class="p-micro">Opponent</span><select class="sel" id="oppkind"><option value="engine" ${opp.kind === 'engine' ? 'selected' : ''}>Computer: engine, levels 1 to 20</option><option value="climb" ${opp.kind === 'climb' ? 'selected' : ''}>The ladder: 12 opponents from 400 to 2400</option><option value="human" ${opp.kind === 'human' ? 'selected' : ''}>Computer that plays like a person (by rating)</option><option value="two" ${opp.kind === 'two' ? 'selected' : ''}>Another person, on this device</option><option value="great" ${opp.kind === 'great' ? 'selected' : ''}>Famous player (${Personas.greats().length || 17} greats)</option><option value="persona" ${opp.kind === 'persona' ? 'selected' : ''}>Play styles and your simulations</option></select></label>
      ${opp.kind === 'two' ? `<label class="field"><span class="p-micro">White is</span><input class="sel" id="nmw" maxlength="24" placeholder="White" value="${esc(opp.names[0])}"></label><label class="field"><span class="p-micro">Black is</span><input class="sel" id="nmb" maxlength="24" placeholder="Black" value="${esc(opp.names[1])}"></label>` : opp.kind === 'engine' ? `<label class="field"><span class="p-micro">Engine level</span><select class="sel" id="level">${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}" ${i + 1 === play.level ? 'selected' : ''}>Level ${i + 1}${i === 0 ? ' (easiest)' : i === 19 ? ' (full strength)' : ''}</option>`).join('')}</select></label>`
        : opp.kind === 'climb' ? '' : opp.kind === 'great' ? `<label class="field"><span class="p-micro">Their strength</span><select class="sel" id="gelo">${GSTR.map(([v, t]) => `<option value="${v}" ${+opp.gelo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`
        : opp.kind === 'persona' ? `<label class="field"><span class="p-micro">Personality</span><select class="sel" id="persona">${Personas.all().filter((x) => x.kind !== 'great').map((x) => `<option value="${esc(x.id)}" ${opp.persona === x.id ? 'selected' : ''}>${esc(x.name)} (${x.elo})</option>`).join('')}</select></label>`
        : `<label class="field"><span class="p-micro">Its rating (600 to 2600)</span><input class="sel" id="elo" type="number" min="600" max="2600" step="10" value="${opp.elo}"></label>`}
      <label class="field"><span class="p-micro">Clock</span><select class="sel" id="tc" ${battle.mode !== 'off' && opp.kind !== 'two' ? 'disabled title="Battle chess is played without a clock"' : ''}>${TIMES.map(([v, t]) => `<option value="${v}" ${opp.tc === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${opp.kind === 'two' ? '' : `<label class="field"><span class="p-micro">Game type</span><select class="sel" id="bmode">${BMODES.map(([v, t]) => `<option value="${v}" ${battle.mode === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${battle.mode !== 'off' ? `<label class="field"><span class="p-micro">A capture is settled by</span><select class="sel" id="bcontest">${BCONTESTS.map(([v, t]) => `<option value="${v}" ${battle.contest === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field"><span class="p-micro">Who plays</span><select class="sel" id="bresolve">${BRESOLVE.map(([v, t]) => `<option value="${v}" ${battle.resolve === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field"><span class="p-micro">Your team</span><select class="sel" id="bteam">${BTEAMS.map(([v, t]) => `<option value="${v}" ${battle.team === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${battle.team.startsWith('champ') ? `<figure class="champ-prev"><img src="assets/champions/preview.jpg" alt="The Champions: six Heroic fighters and six Undead skeleton fighters" loading="lazy"><figcaption class="small">Champions HD: 12 fighters made for this app. About ${champMB} downloaded on the first fight, then kept on this device (works offline). Phones may load them more slowly.</figcaption></figure>` : ''}
      <label class="field"><span class="p-micro">His fighting skill</span><select class="sel" id="bfoe">${BFOES.map(([v, t]) => `<option value="${v}" ${battle.foe === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${battle.resolve !== 'quick' ? `<label class="field"><span class="p-micro">Fight graphics</span><select class="sel" id="bgfx"><option value="auto" ${battle.gfx === 'auto' ? 'selected' : ''}>Automatic (phone level on phones)</option><option value="phone" ${battle.gfx === 'phone' ? 'selected' : ''}>Phone level (light, fast)</option><option value="full" ${battle.gfx === 'full' ? 'selected' : ''}>Full level (shadows, glow, backdrop; for a real graphics card)</option></select></label>` : ''}` : ''}`}
      <label class="field"><span class="p-micro">Start from</span><select class="sel" id="startfrom"><option value="std">The normal start</option>${Climb.STARTS.map(([g, L]) => `<optgroup label="${g}">${L.map(([id, n]) => `<option value="pos:${id}" ${opp.start === 'pos:' + id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}<optgroup label="Practise against an opening">${Personas.GYM.map(([n], i) => `<option value="gym:${i}" ${opp.start === 'gym:' + i ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup><optgroup label="Your lines in Train">${oppSets.map((x) => `<option value="${esc(x.id)}" ${opp.start === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup></select></label>
    </div>
    ${opp.kind === 'climb' ? climbHtml() + `<div class="togrow"><button class="p-toggle" role="switch" id="htime" aria-checked="${opp.htime}" aria-label="Human thinking time"></button><span>Take a human pause before moving (1 to 3 seconds)</span></div>` : ''}
    ${opp.kind === 'great' ? greatsHtml() + `<div class="togrow"><button class="p-toggle" role="switch" id="htime" aria-checked="${opp.htime}" aria-label="Human thinking time"></button><span>Take a human pause before moving (1 to 3 seconds)</span></div>${maiaMsg ? `<p class="small">${esc(maiaMsg)}</p>` : ''}` : ''}
    ${opp.kind === 'persona' ? `<p class="small">${esc(oppPersona().note || '')} Rating ${oppPersona().elo}${oppPersona().source ? ' (' + esc(oppPersona().source) + ')' : ''}, randomness ${(oppPersona().randomness * 100).toFixed(2)}%, attack ${oppPersona().attack >= 0 ? '+' : ''}${oppPersona().attack.toFixed(2)}.</p><div class="togrow"><button class="p-toggle" role="switch" id="htime" aria-checked="${opp.htime}" aria-label="Human thinking time"></button><span>Take a human pause before moving (1 to 3 seconds)</span></div>${oppPersona().kind === 'player' ? '<div class="acts"><button class="p-btn ghost" id="delpersona">Remove this simulation</button></div>' : ''}${maiaMsg ? `<p class="small">${esc(maiaMsg)}</p>` : ''}` : ''}
    ${opp.kind === 'human' ? `<p class="small">Plays the moves a real player of that rating tends to play, mistakes included (Maia-3, University of Toronto). Ratings are on the Lichess blitz scale, which usually runs about 100 to 200 points above chess.com.${eloHint ? ' ' + esc(eloHint) : ''}</p>
    <div class="togrow"><button class="p-toggle" role="switch" id="variety" aria-checked="${opp.variety}" aria-label="Opening variety"></button><span>Vary the opening (its first 6 moves are drawn from what players of that rating play, so games differ)</span></div>
    <div class="togrow"><button class="p-toggle" role="switch" id="htime" aria-checked="${opp.htime}" aria-label="Human thinking time"></button><span>Take a human pause before moving (1 to 3 seconds)</span></div>
    ${maiaMsg ? `<p class="small">${esc(maiaMsg)}</p>` : ''}` : ''}
    ${opp.kind === 'two' ? `<div class="togrow"><button class="p-toggle" role="switch" id="turnb" aria-checked="${opp.turnBoard}" aria-label="Turn the board after every move"></button><span>Turn the board after every move, so each player sees it from their own side</span></div>` : ''}
    ${opp.kind === 'two' ? '' : battle.mode !== 'off' ? `<p class="small">Battle chess: the board follows normal chess, but every capture is a fight. Win it and the capture happens; lose it and your attacking piece is gone and the turn passes. The attacker gets +10% health, a piece fighting on a square of its own colour gets +10%, and damage carries over to the next fight.${play.btlOn && play.btl.mode === battle.mode ? '' : ' Your choices here start with your next New game.'}</p>` : ''}
    ${opp.kind !== 'two' && battle.mode !== 'off' && battle.resolve === 'fight' ? `<div class="togrow"><button class="p-toggle" role="switch" id="bask" aria-checked="${battle.ask !== false}" aria-label="Ask me first when he attacks"></button><span>Ask me first when he attacks (play it, or take the quick result)</span></div>` : ''}
    ${opp.kind !== 'two' && battle.mode !== 'off' ? `<details class="bt-help"><summary>How fights work</summary><p class="small">Keys: A and D or the arrows move, J or Space attack, K block (hold), L dodge, I special. On a phone, the buttons on screen. Block when he swings, dodge his special, hit back while he recovers. You can always let the computer fight for you or skip to the result.</p><ul class="small">${['p', 'n', 'b', 'r', 'q', 'k'].map((t) => `<li><b>${BCLASSES[t].name}:</b> ${BCLASSES[t].hp} health. ${esc(BCLASSES[t].tip)}</li>`).join('')}</ul></details>` : ''}
    ${opp.kind !== 'two' && battle.mode !== 'off' && battle.contest !== 'fight' ? `<details class="bt-help"><summary>How minigames work</summary><p class="small">A random minigame, 30 seconds, you against the piece you attack (or that attacks you). Win and the capture goes through; lose and the attacker is removed, as in a fight. A tie goes to the attacker. Move by touch and drag, or WASD and the arrows; Dash with the button, Space or J. Power-ups favour whoever is behind. Wounded pieces move a little slower. Practise each one in Arena, Party.</p><ul class="small">${PGAMES.map((g) => `<li><b>${g.name}:</b> ${esc(g.goal)} ${esc(g.how)}</li>`).join('')}</ul></details>` : ''}
    ${opp.kind !== 'two' && battle.mode === 'arcade' ? `<div class="bx-list">${BEXTRAS.map(([k, n, tip]) => `<div class="togrow"><button class="p-toggle" role="switch" data-bx="${k}" aria-checked="${!!battle.extras[k]}" aria-label="${n}"></button><span><b>${n}.</b> ${tip}</span></div>`).join('')}</div>` : ''}
    </details><div class="acts"><button class="p-btn ${play.over ? 'primary' : ''}" id="newgame">${icon('play')}New game</button><button class="p-btn" id="undo">Take back</button><button class="p-btn" id="pflip">Flip</button><button class="p-btn" id="offerdraw" ${play.over || play.btlOn ? 'disabled' : ''}>${play.askDraw ? 'Both agree: draw' : 'Offer a draw'}</button><button class="p-btn danger" id="resign">${play.askResign ? 'Yes, resign' : 'Resign'}</button></div>
    <div class="togrow"><button class="p-toggle" role="switch" id="showeval" aria-checked="${play.showEval}" aria-label="Show the engine's number"></button><span>Show the engine's number (off is better practice)</span></div></div>
    <div class="card" data-win-title="Game"><p class="status ${play.cls}" id="pmsg">${esc(play.msg)}</p>${play.note ? `<p class="small">${esc(play.note)} vs ${esc(oppName())}</p>` : `<p class="small">vs ${esc(oppName())}</p>`}
    ${play.btlOn ? battlePanel(g) : ''}
    ${(() => { const M = play.btlOn && play.btl.moves ? play.btl.moves : h; return `<div class="pmoves">${Array.from({ length: Math.ceil(M.length / 2) }, (_, i) => `<span class="n">${i + 1}.</span><span>${esc(M[2 * i])}</span><span>${esc(M[2 * i + 1] || '')}</span>`).join('')}</div>`; })()}
    <div class="acts"><button class="p-btn accent-outline" id="toreview" ${h.length < 2 || play.btlOn ? 'disabled' : ''} ${play.btlOn ? 'title="Battle games cannot be reviewed: fights change the position."' : ''}>${icon('knight')}Review this game</button></div></div>${play.two ? '' : coachHtml()}`;
  $('#color').value = play.me;
  if (play.two) setBars(play.two[0], play.two[1]); else setBars(play.me === 'w' ? 'You' : oppName(), play.me === 'b' ? 'You' : oppName());
  const v = g.history({ verbose: true }), lm = v[v.length - 1];
  const vd = cst.verdict && cst.verdict.level === 'danger' ? cst.verdict : null;
  board.set({ fen: g.fen(), flip: play.me === 'b' ? !play.userFlip : play.userFlip, last: lm ? lm.from + lm.to : null, pick: play.pick, dots: play.pick ? legalTo(g.fen(), play.pick) : [], check: g.in_check() ? kingOf(g) : null,
    arrows: vd && vd.replyUci ? [vd.replyUci] : cst.arrow ? [cst.arrow] : [], hl: vd ? (vd.hl || []) : coach.on && cst.last ? cst.last.hl.slice(1) : [], marks: arcadeMarks(), wrong: play.btlOn && play.btl.arc ? Object.keys(play.btl.arc.chains) : [] });
  caption(play.over ? '' : cst.checking ? 'Coach is checking your move.' : vd ? `${esc(vd.text)} The cyan arrow is his best answer.<span class="capacts"><button class="p-btn primary" data-cap="takeback">Take it back</button><button class="p-btn" data-cap="anyway">Play it anyway</button></span>` : play.two ? `${g.turn() === 'w' ? play.two[0] : play.two[1]} to move: tap or drag a piece.` : play.thinking ? (opp.kind !== 'engine' ? 'Your opponent is thinking.' : 'Engine is thinking.') : g.turn() === play.me ? 'Your move: tap a piece and its square, or drag it.' : '', !!vd);
  if (!play.showEval) evalBar(null);
}
const arcadeMarks = () => { const A = play.btlOn && play.btl.arc; if (!A) return []; return [...(A.cfg.power ? POWER.map((sq) => ({ sq, kind: 'power' })) : []), ...(A.cfg.traps ? A.traps[play.me].map((sq) => ({ sq, kind: 'trap' })) : []), ...Object.keys(A.shield).map((sq) => ({ sq, kind: 'shield' }))]; };
const kingOf = (g) => { const b = g.board(); for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const p = b[r][f]; if (p && p.type === 'k' && p.color === g.turn()) return 'abcdefgh'[f] + (8 - r); } return null; };
function status(t, cls) { play.msg = t; play.cls = cls || ''; const m = $('#pmsg'); if (m) { m.textContent = t; m.className = 'status ' + (cls || ''); } }
// Points and records for a finished game: score 1, 0.5 or 0 for you.
function gameXp(score) {
  if (play.two) return; if (foe().kind === 'climb' && !play.btlOn && !play.book) climbDone(score);
  const P = oppPersona(foe()), great = foe().kind === 'great' && P;
  if (play.game.history().length >= 10) window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'game', extra: { beatGreat: great && score === 1 ? 1 : 0 } } }));
  if (score === 1) window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'win' } }));
  window.dispatchEvent(new CustomEvent('mcm:gameover', { detail: { score, opp: oppName(), kind: foe().kind, elo: P ? (P.kind === 'great' ? +foe().gelo : P.elo) : foe().kind === 'human' ? foe().elo : null, level: play.level, moves: play.game.history().length, book: !!play.book } }));
}
function endCheck() {
  const g = play.game; let t = null;
  if (play.two) t = g.in_checkmate() ? `Checkmate. ${g.turn() === 'w' ? play.two[1] : play.two[0]} wins.` : null;
  else if (g.in_checkmate()) t = g.turn() === play.me ? `Checkmate. ${foe().kind !== 'engine' ? 'Your opponent' : 'The engine'} wins.` : 'Checkmate. You win.';
  if (t) { /* mate */ } else if (g.in_stalemate()) t = 'Stalemate. Draw.'; else if (g.in_threefold_repetition()) t = 'Draw by repetition.';
  else if (g.insufficient_material()) t = 'Draw: not enough material to mate.'; else if (g.in_draw()) t = 'Draw (50-move rule).';
  if (t) { if (play.clock) { const c = g.turn() === 'w' ? 'b' : 'w'; if (play.clock.log.length === g.history().length - 1) play.clock.press(c); play.clock.pause(); } gameXp(g.in_checkmate() && g.turn() !== play.me ? 1 : g.in_checkmate() ? 0 : 0.5); play.over = true; sound.play('end'); status(t, g.in_checkmate() && g.turn() !== play.me ? 'ok' : ''); if (!play.btlOn) keepGame(pgnOf(g), 'play'); }
  return !!t;
}
// Practise a playbook chapter: the computer answers with your book's lines while the game is in them, then plays normally.
function bookNext(hist) { return [...new Set((play.book || []).filter((m) => m.length > hist.length && m.slice(0, hist.length).join(' ') === hist.join(' ')).map((m) => m[hist.length]))]; }
function practiceBook(lines, color, name) {
  leaveGame(); play.clock = null; play.two = null; if (opp.kind === 'two') { opp.kind = 'engine'; saveOpp(); } setFoe();
  show('play'); play.cast = null; play.game = new Chess(); play.me = color; play.btl = newBattleState(color); play.btlOn = play.btl.on; play.over = false; play.result = null; play.pick = null; play.userFlip = false;
  resetCoachTurn(); cst.last = null; cst.verdict = null; play.book = lines; play.bookOut = false; play.bookName = name;
  play.note = `Practising your playbook: ${name}. The computer answers with your book lines while you stay in them.`; engine.newGame(); drawPlay();
  status(color === 'w' ? 'Your move.' : 'The computer starts.'); if (color === 'b') engineMove();
}
// Battle chess: play a move through battle.js. Returns { stop: true } when the game object was replaced or ended.
function battleNote(t, mine) { play.btl.log.push(t); toast(t, mine ? 'check' : 'warn'); }
function battleOver(youLose, why) { play.over = true; gameXp(youLose ? 0 : 1); sound.play('end'); status(why + (youLose ? ' You lose.' : ' You win.'), youLose ? '' : 'ok'); drawPlay(); }
function battleContinue() {
  const over = endCheck();
  if (!over) { if (play.game.turn() === play.me) status('Your move.' + (play.game.in_check() ? ' You are in check.' : '')); else engineMove(); }
  drawPlay();
}
async function applyBattle(g, from, to, promo) {
  const cap = battle.resolve === 'fight' && g.moves({ verbose: true }).find((m) => m.from === from && m.to === to && m.captured); let resolve = battle.resolve;
  if (cap && cap.color !== play.me && battle.ask !== false) {   // he attacks: never drop anyone into a fight or a minigame without asking (Remy 2026-12-23)
    drawPlay(); const a = await guide.attacked({ his: BCLASSES[cap.piece].name.toLowerCase(), yours: BCLASSES[cap.captured].name.toLowerCase(), sq: to, game: battle.contest }); if (play.game !== g) return { stop: true };
    if (a.never) { battle.ask = false; saveBattle(); } if (a.quick) resolve = 'quick';
  }
  if (cap && resolve === 'fight' && battle.contest === 'fight') { await guide.firstFight(cap.color === play.me ? 'You attack his piece.' : 'He attacks your piece.'); if (play.game !== g) return { stop: true }; }
  const B = play.btl, r = await battleMove(Chess, g, from, to, promo, play.me, skillFor(opp, play.level, oppPersona()), B, resolve);
  if (!r || play.game !== g) return { stop: true };
  const mine = r.move.color === play.me;
  (play.btl.moves ||= []).push(r.move.san + (r.kind === 'lost' || r.kind === 'kingfell' ? ' (lost)' : r.kind === 'trap' ? ' (trap)' : r.move.captured ? ' (won)' : ''));
  r.notes.forEach((t) => battleNote(t, r.kind === 'won' || r.kind === 'normal' ? mine : !mine));
  if (r.kind === 'kingfell') { battleOver(mine, mine ? 'Your king fell in battle.' : 'His king fell in battle.'); return { stop: true }; }
  if (r.kind === 'lost' || r.kind === 'trap') { play.game = new Chess(r.fen); battleContinue(); return { stop: true }; }
  if (B.arc && B.arc.cfg.laststand && g.in_checkmate()) {
    const L = await lastStand(Chess, g.fen(), play.me, skillFor(opp, play.level, oppPersona()), B);
    if (play.game !== g) return { stop: true };
    L.notes.forEach((t) => battleNote(t, mine));
    if (L.kingFell) { battleOver(g.turn() === play.me, g.turn() === play.me ? 'Checkmate, and your king lost the last stand.' : 'Checkmate, and his king lost the last stand.'); return { stop: true }; }
    play.game = new Chess(L.fen); battleContinue(); return { stop: true };
  }
  return r;
}
// Arcade spells: your spellbook, and the computer's choice before it moves.
function battlePanel(g) {
  const B = play.btl, A = B.arc, nm = (sq) => { const pc = g.get(sq); return pc ? `${pc.color === play.me ? 'your' : 'his'} ${BCLASSES[pc.type].name} on ${sq}` : ''; };
  let h = `<p class="small">${B.mode === 'arcade' ? 'Arcade battle.' : 'Battle chess.'} ${Object.keys(B.hp).length ? 'Wounded: ' + Object.entries(B.hp).map(([sq, f]) => nm(sq) && `${nm(sq)} ${(f * 100).toFixed(2)}%`).filter(Boolean).join(', ') + '.' : 'No wounded pieces.'}</p>`;
  if (A) {
    const bits = [];
    if (A.cfg.power) bits.push(`Power squares ${POWER.join(' and ')} (cyan circles).`);
    if (A.cfg.traps) bits.push(`Your hidden traps: ${A.traps[play.me].join(', ') || 'all used'} (red spikes, only you see them). His: ${A.traps[play.me === 'w' ? 'b' : 'w'].length} left, hidden.`);
    const sh = Object.keys(A.shield).map(nm).filter(Boolean), ch = Object.keys(A.chains).map(nm).filter(Boolean);
    if (sh.length) bits.push('Shielded (cyan frame): ' + sh.join(', ') + '.'); if (ch.length) bits.push('In chains (red square): ' + ch.join(', ') + '.');
    h += `<p class="small">${bits.join(' ')}</p>`;
    if (A.cfg.spells) {
      const can = !play.over && !play.thinking && g.turn() === play.me && canCast(Chess, A, g.fen(), play.me);
      h += `<div class="spellbook">${Object.entries(SPELLS).map(([k, S]) => `<button class="pt-chip" data-spell="${k}" aria-pressed="${play.cast === k}" ${A.spells[play.me][k] && can ? '' : 'disabled'} title="${esc(S.tip)}">${esc(S.name)}${A.spells[play.me][k] ? '' : ' (used)'}</button>`).join('')}</div>
        <p class="small">${play.cast ? `${esc(SPELLS[play.cast].name)}: ${esc(SPELLS[play.cast].tip)} ${SPELLS[play.cast].target === 'none' ? '' : 'Tap the target piece on the board. Tap the spell again to cancel.'}` : 'Spells: each one once per game, instead of a move, while you still have a bishop and are not in check.'}</p>`;
    }
  }
  if (B.log.length) h += `<ul class="cnotes">${B.log.slice(-4).map((t) => `<li>${icon('target')}<span>${esc(t)}</span></li>`).join('')}</ul>`;
  return h;
}
function doCast(spell, sq) {
  const B = play.btl, g = play.game, r = castSpell(Chess, B.arc, g.fen(), play.me, spell, sq, B.hp);
  if (!r.ok) { toast(r.why, 'warn'); return; }
  play.cast = null; B.arc = r.st; B.hp = r.hp; (B.moves ||= []).push(SPELLS[spell].name + (sq ? ' ' + sq : '')); battleNote(r.note, true); sound.play('heal');
  play.game = new Chess(r.fen); battleContinue();
}
async function computerSpell(g) {
  const B = play.btl; if (!B || !B.arc) return false;
  const side = g.turn(), pick = aiSpell(Chess, B.arc, g.fen(), side, B.hp); if (!pick) return false;
  const r = castSpell(Chess, B.arc, g.fen(), side, pick[0], pick[1], B.hp); if (!r.ok) return false;
  await new Promise((res) => setTimeout(res, 600)); if (play.game !== g) return true;
  B.arc = r.st; B.hp = r.hp; (B.moves ||= []).push(SPELLS[pick[0]].name + (pick[1] ? ' ' + pick[1] : '')); battleNote('His spell. ' + r.note, false); sound.play('heal');
  play.thinking = false; play.game = new Chess(r.fen); battleContinue(); return true;
}
// How long the computer may think: all it likes without a clock, about a 25th of what it has left with one.
const spare = () => (play.clock ? Math.max(60, play.clock.time(play.me === 'w' ? 'b' : 'w') / 25 + play.clock.inc * 500) : 1e9);
async function engineMove() {
  const g = play.game; if (play.over || g.turn() === play.me) return;
  if (play.clock && play.clock.run !== g.turn()) { if (g.history().length) play.clock.press(play.me); }
  play.thinking = true; drawPlay(); status(foe().kind !== 'engine' ? 'Your opponent is thinking.' : 'Engine is thinking.');
  const fenB = g.fen(); let u;
  if (play.btlOn && play.btl.arc && await computerSpell(g)) return;
  if (play.book && !play.bookOut) {
    const hist = g.history(), mine = hist[hist.length - 1], exp = hist.length ? bookNext(hist.slice(0, -1)) : [];
    if (mine && exp.length && !exp.includes(mine)) { play.bookOut = true; toast(`You left your playbook. Here it plays ${exp.join(' or ')}.`, 'warn'); }
    else { const nx = bookNext(hist); if (nx.length) { const mv = new Chess(fenB).move(nx[Math.floor(Math.random() * nx.length)], { sloppy: true }); if (mv) { await new Promise((r) => setTimeout(r, 500)); u = mv.from + mv.to + (mv.promotion || ''); } } else { play.bookOut = true; toast(`End of your book in ${play.bookName}. From here the computer plays on its own.`, 'info'); } }
  }
  if (!u) { if (foe().kind !== 'engine') u = await humanMove(g); else u = (await engine.analyse(fenB, { skill: play.level - 1, movetime: Math.min(250 + play.level * 40, spare()) })).bestmove; }
  if (!u && play.game === g && !play.over && foe().kind !== 'engine') { play.opp = { ...play.opp, kind: 'engine' }; play.thinking = false; endRanked(); toast(`The human-like opponent could not be loaded, so the engine plays on at level ${play.level}. This game does not count for the ladder or your rating.`, 'warn', 6000); return engineMove(); }
  if (!u || play.game !== g || play.over) { play.thinking = false; return; }
  if (play.btlOn && play.btl.arc && !moveAllowed(Chess, play.btl, fenB, u.slice(0, 2), u.slice(2, 4))) {
    const ok = allowedMoves(Chess, play.btl, fenB), V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    const best = ok.filter((m) => m.captured).sort((a, b) => V[b.captured] - V[a.captured])[0] || ok[Math.floor(Math.random() * ok.length)];
    if (best) u = best.from + best.to + (best.promotion || '');
  }
  if (play.btlOn) { const r = await applyBattle(g, u.slice(0, 2), u.slice(2, 4), u[4]); play.thinking = false; if (!r || r.stop) return; }
  else { g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); if (play.clock) play.clock.press(play.me === 'w' ? 'b' : 'w'); }
  play.thinking = false; resetCoachTurn(); cst.verdict = null; cst.last = null;
  const over = endCheck(); if (!over) status('Your move.' + (g.in_check() ? ' You are in check.' : ''));
  drawPlay(); if (play.showEval) evalNow();
  if (coach.on && !over) { const game = g, n = g.history().length; const lm = await pc.lastMove(fenB, u, play.me); if (play.game !== game || game.history().length !== n) return; cst.last = lm; drawPlay(); const warn = lm.notes.find((x) => ['mate', 'threat', 'check'].includes(x.k)); if (warn) speak(warn.t); }
}
async function humanMove(g) {
  const t0 = performance.now();
  try { if (!maia.session) { status('Loading the human-like opponent...'); await maia.load(maiaProgress); maiaMsg = ''; } }
  catch (e) { status('The human-like opponent could not load (' + e.message + '). Switch to Engine.'); return null; }
  const c = g.header().FEN ? new Chess(g.header().FEN) : new Chess(), fens = [c.fen()], hist = g.history(), std = !g.header().FEN; hist.forEach((m) => { c.move(m); fens.push(c.fen()); });
  const P = oppPersona(foe()), elo = P ? (P.kind === 'great' ? +foe().gelo : P.model || P.elo) : foe().elo; const odd = P && P.kind === 'climb' ? Climb.slip(P, g) : null;
  // 1. a player's own book  2. what real players at this rating play in a practice opening  3. the human-like model
  let san = odd ? new Chess(g.fen()).move({ from: odd.slice(0, 2), to: odd.slice(2, 4), promotion: odd[4] }).san : P && std ? Personas.bookMove(P, hist) : null;
  if (!san && foe().start && foe().start.startsWith('gym:') && hist.length < 20) san = await Personas.explorerMove(g.fen(), elo);
  if (san) { const t = new Chess(g.fen()), mv = t.move(san, { sloppy: true }); if (mv) { if (opp.htime) await new Promise((r) => setTimeout(r, Math.max(0, Math.min(900 + Math.random() * 1500, spare()) - (performance.now() - t0)))); return mv.from + mv.to + (mv.promotion || ''); } }
  const pred = await maia.predict(fens, elo, elo); if (P && P.guard) { const r = await engine.analyse(g.fen(), { depth: 10, multipv: 6 }); const u = Climb.guarded(P, pred, r.lines, g.turn()); if (opp.htime) await new Promise((q) => setTimeout(q, Math.max(0, Math.min(1000 + Math.random() * 2000, spare()) - (performance.now() - t0)))); return u; }
  const pick = P ? Personas.styled(pred, P) : Maia.choose(pred, opp.variety && hist.length < 12);
  if (opp.htime) { const wait = Math.min(1000 + Math.random() * 2000, spare()) - (performance.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); }
  return pick.uci;
}
function maiaProgress(part, got, total) { maiaMsg = `First time only: downloading the ${part === 'model' ? 'opponent model' : 'runtime'} (${(got / 1048576).toFixed(2)} of ${(total / 1048576).toFixed(2)} MB). Kept on this device after that.`; status(maiaMsg); }
async function evalNow() { if (sec !== 'play') return; const r = await engine.analyse(play.game.fen(), { depth: 10 }); const l = r.lines[0]; evalBar(winPct(l), l ? (l.kind === 'mate' ? '#' + l.value : ((l.value > 0 ? '+' : '') + (l.value / 100).toFixed(2))) : ''); }
async function checkThenReply(fenB, m) {   // blunder check: hold your move until the coach has looked at it
  if (!(coach.on && coach.check)) return engineMove();
  const game = play.game; cst.checking = true; play.thinking = true; if (play.clock) play.clock.pause(); drawPlay();
  const v = await pc.check(fenB, m.from + m.to + (m.promotion || ''), play.me);
  if (play.game !== game) return;
  cst.checking = false; cst.verdict = v; play.thinking = false;
  if (v && v.level === 'danger') { drawPlay(); speak(v.text); return; }   // the clock stands still while you read the warning
  drawPlay(); engineMove();
}
// Two people, one device: after a move the other player is at the board. "me" is always the side to move.
let turnT;
function twoMoved() {
  const g = play.game, side = g.turn(); if (play.clock) play.clock.press(side === 'w' ? 'b' : 'w'); play.askDraw = play.askResign = false;
  drawPlay(); if (endCheck()) { drawPlay(); return; }
  clearTimeout(turnT); turnT = setTimeout(() => { if (play.game !== g || play.over) return; twoSide(side); drawPlay(); status(`${side === 'w' ? play.two[0] : play.two[1]} to move.${g.in_check() ? ' Check.' : ''}`); }, opp.turnBoard ? 650 : 0);
}
function twoSide(side) { const seen = play.me === 'b' ? !play.userFlip : play.userFlip; play.me = side; play.userFlip = opp.turnBoard ? false : (side === 'b' ? !seen : seen); }
// The clock on screen, and the flag.
function drawClock() {
  const on = sec === 'play' && play.clock, flip = !!board.o.flip;
  [['#pbTop', flip ? 'w' : 'b'], ['#pbBot', flip ? 'b' : 'w']].forEach(([sel, c]) => { let el = $(sel + ' .clk'); if (!on) { if (el) el.remove(); return; } if (!el) { el = document.createElement('span'); el.className = 'clk'; el.setAttribute('role', 'timer'); $(sel).appendChild(el); } const t = play.clock.time(c), x = clockText(t); if (el.textContent !== x) el.textContent = x; el.classList.toggle('run', play.clock.run === c && !play.over); el.classList.toggle('low', t < 20000 && play.clock.base > 60); });
  if (!play.clock || play.over) return; if (sec !== 'play' && !play.ranked) { play.clock.pause(); return; } const f = play.clock.flag(); if (!f) return;
  play.clock.pause(); const win = f === 'w' ? 'b' : 'w', draw = !canMate(play.game.fen(), win), nm = (c) => (play.two ? play.two[c === 'w' ? 0 : 1] : c === play.me ? 'You' : 'Your opponent');
  finishGame(draw ? '1/2-1/2' : win === 'w' ? '1-0' : '0-1', draw ? `Time is up, but the other side cannot give mate. Draw.` : `${nm(f)} ran out of time. ${play.two ? nm(win) + ' wins.' : win === play.me ? 'You win.' : 'You lose.'}`);
}
setInterval(drawClock, 100);
// A game that ends away from the board: time, resignation, agreed draw.
function finishGame(result, text) {
  if (play.over) return; if (play.clock) play.clock.pause(); const score = result === '1/2-1/2' ? 0.5 : (result === '1-0') === (play.me === 'w') ? 1 : 0;
  gameXp(score); play.over = true; play.thinking = false; play.result = result; play.askDraw = play.askResign = false; cst.verdict = null; cst.checking = false; sound.play('end'); if (!play.btlOn && play.game.history().length) keepGame(pgnOf(play.game, result), 'play'); status(text, score === 1 && !play.two ? 'ok' : ''); drawPlay();
}
function climbDone(score) {
  if (play.game.header().FEN || play.game.history().length < 6 && score !== 1) return; const C = oppPersona(foe()), clean = !play.undos;
  if (score === 1 && !clean) return toast(`You won. To beat ${C.name} on the ladder, win without taking a move back.`, 'info', 5000);
  const first = Climb.finished(C.id, score, clean); if (!first) return; const n = Climb.nextUp(); window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'mini', n: 0, extra: { climb: 1 } } }));
  setTimeout(() => toast(`${C.name} beaten: ${Climb.beaten()} of ${Climb.CLIMB.length}. ${n.id !== C.id && !Climb.record(n.id).w ? `Next: ${n.name} (${n.elo}).` : 'You beat the whole ladder.'}`, 'check', 6000), 900);
}
async function offerDraw() {
  const g = play.game; if (play.over || play.btlOn) return;
  if (play.two) { if (!play.askDraw) { play.askDraw = true; drawPlay(); return toast('If both of you agree, press it again.', 'info'); } return finishGame('1/2-1/2', 'Draw agreed.'); }
  if (g.turn() !== play.me || play.thinking) return toast('Offer a draw when it is your move.', 'info');
  const n = g.history().length; if (play.drawAt != null && n - play.drawAt < 10) return toast('He has just said no. Try again in a few moves.', 'info');
  const r = await engine.analyse(g.fen(), { depth: 12 }); if (play.game !== g || play.over) return; const w = winPct(r.lines[0]), a = acceptsDraw(play.me === 'w' ? 100 - w : w, n, g.fen());
  if (a.yes) finishGame('1/2-1/2', a.why); else { play.drawAt = n; toast(a.why, 'warn'); }
}
async function playTap(s) {
  const g = play.game; if (play.over || play.thinking || cst.verdict && cst.verdict.level === 'danger' || g.turn() !== play.me) return;
  if (play.cast) { doCast(play.cast, s); return; }
  if (play.pick && s !== play.pick) {
    const fenB = g.fen(), from0 = play.pick; let pr = 'q';
    if (promotes(g, from0, s)) { pr = await askPiece(g.turn()); if (play.game !== g || g.fen() !== fenB || play.over) return; if (!pr) { play.pick = null; drawPlay(); return; } play.pick = from0; }
    if (play.btlOn) { const from = play.pick; play.pick = null; if (new Chess(fenB).move({ from, to: s, promotion: 'q' }) && !moveAllowed(Chess, play.btl, fenB, from, s)) { toast(play.btl.arc.shield[s] ? 'That piece is shielded by a spell.' : 'That piece is in chains and cannot move.', 'warn'); drawPlay(); return; } if (!new Chess(fenB).move({ from, to: s, promotion: 'q' })) { play.pick = ownPiece(g.fen(), s) ? s : null; drawPlay(); return; } play.thinking = true; applyBattle(g, from, s, pr).then((r) => { play.thinking = false; if (!r || r.stop) return; cst.verdict = null; cst.arrow = null; drawPlay(); if (!endCheck()) engineMove(); }); return; }
    const m = g.move({ from: play.pick, to: s, promotion: pr });
    play.pick = null;
    if (m && play.two) return twoMoved();
    if (m) { cst.verdict = null; cst.arrow = null; drawPlay(); if (!endCheck()) checkThenReply(fenB, m); else if (play.showEval) evalNow(); return; }
  }
  play.pick = ownPiece(g.fen(), s) && play.pick !== s ? s : null; drawPlay();
}
$('#s-play').addEventListener('click', async (e) => {
  if (e.target.closest('.setup > summary')) { play.setup = !e.target.closest('details').open; return; }
  const t = e.target.closest('button'); if (!t) return; if (t.id !== 'resign' && play.askResign) { play.askResign = false; } if (t.id !== 'offerdraw') play.askDraw = false;
  if (t.id === 'offerdraw') return offerDraw();
  if (t.id === 'turnb') { opp.turnBoard = !opp.turnBoard; saveOpp(); if (play.two) twoSide(play.game.turn()); drawPlay(); return; }
  if (t.dataset.climb) { if (!play.over && opp.climb !== t.dataset.climb && play.game.history().length) toast('Your choice starts with the next New game.', 'info'); opp.climb = t.dataset.climb; saveOpp(); drawPlay(); return; }
  if (t.dataset.great) { opp.great = t.dataset.great; saveOpp(); drawPlay(); return; }
  if (t.id === 'newgame') { if (opp.kind === 'great') { try { await Personas.withBook(oppPersona()); } catch (err) { toast('Could not load that player\'s openings. Check the connection.', 'warn'); return; } } const c = $('#color').value; if ($('#level')) play.level = +$('#level').value; if ($('#elo')) { opp.elo = Math.max(600, Math.min(2600, +$('#elo').value || 1200)); } opp.start = $('#startfrom').value; if ($('#nmw')) opp.names = [$('#nmw').value.trim(), $('#nmb').value.trim()]; saveOpp(); leaveGame(); setFoe(); play.two = opp.kind === 'two' ? [opp.names[0] || 'White', opp.names[1] || 'Black'] : null; play.book = null; play.cast = null; play.game = new Chess(); play.me = c === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : c; { const L0 = startLine(); if (L0 && L0.color) play.me = L0.color; } if (play.two) play.me = 'w'; play.undos = 0; play.btl = newBattleState(play.me); play.btlOn = !play.two && play.btl.on && !String(opp.start).startsWith('pos:'); play.clock = parseTime(opp.tc) && !play.btlOn ? new Clock(parseTime(opp.tc)) : null; play.over = false; play.result = null; play.pick = null; play.userFlip = false; resetCoachTurn(); cst.last = null; cst.verdict = null; cst.uses = { cands: 0, hints: 0, saves: 0 }; await engine.newGame(); const line = startLine(); play.note = ''; if (line && line.fen) { play.game = new Chess(line.fen(play.me)); play.note = `${line.name}. ${line.tip}`; if (play.two) play.me = play.game.turn(); } else if (line) { play.me = line.color; line.moves.forEach((m) => play.game.move(m, { sloppy: true })); play.note = `Started from: ${line.name}.`; if (play.two) play.me = play.game.turn(); }
    status(play.two ? `${play.game.turn() === 'w' ? play.two[0] : play.two[1]} to move.` : (line ? `${line.fen ? '' : 'Started from: '}${line.name}. ` : '') + (play.game.turn() === play.me ? `You are ${play.me === 'w' ? 'White' : 'Black'}. Your move.` : `You are ${play.me === 'w' ? 'White' : 'Black'}. ${opp.kind !== 'engine' ? 'Your opponent' : 'The engine'} starts.`)); drawPlay(); engineMove(); }
  if (t.id === 'undo' && play.ranked && !play.over) { toast('Ranked game: no take-backs.', 'warn'); return; }
  if (t.id === 'undo' && play.btlOn && !play.over) { toast('Battle game: fights cannot be taken back.', 'warn'); return; }
  if (t.id === 'undo' && !play.thinking) { const g = play.game; if (!g.history().length) return; g.undo(); play.undos = (play.undos || 0) + 1; let nb = 1; if (play.two) twoSide(g.turn()); else if (g.turn() !== play.me && g.history().length) { g.undo(); nb = 2; } if (play.clock) { play.clock.back(nb); if (g.history().length) play.clock.start(g.turn()); else play.clock.pause(); } play.over = false; play.result = null; resetCoachTurn(); cst.verdict = null; cst.last = null; status('Move taken back. Your move.'); drawPlay(); }
  if (t.id === 'pflip') { play.userFlip = !play.userFlip; drawPlay(); }
  if (t.id === 'variety' || t.id === 'htime') { opp[t.id] = !opp[t.id]; saveOpp(); drawPlay(); return; }
  if (t.id === 'delpersona') { Personas.remove(opp.persona); opp.persona = 'steady'; saveOpp(); drawPlay(); return; }
  if (t.id === 'resign' && !play.over && play.game.history().length) { if (!play.askResign) { play.askResign = true; drawPlay(); return toast('Press again to resign.', 'info'); } return finishGame(play.me === 'w' ? '0-1' : '1-0', play.two ? `${play.me === 'w' ? play.two[0] : play.two[1]} resigns. ${play.me === 'w' ? play.two[1] : play.two[0]} wins.` : 'You resigned. Review it to see where it turned.'); }
  if (t.id === 'showeval' && play.ranked && !play.over) { toast('Ranked game: the engine number stays off until the game ends.', 'warn'); return; }
  if (t.id === 'showeval') { play.showEval = !play.showEval; drawPlay(); if (play.showEval) evalNow(); }
  if (t.id === 'toreview') openReview(pgnOf(play.game), play.me);
  if (t.id === 'bask') { battle.ask = battle.ask === false; saveBattle(); drawPlay(); return; }
  if (t.dataset.bx) { battle.extras[t.dataset.bx] = !battle.extras[t.dataset.bx]; saveBattle(); if (play.over || !play.game.history().length) { play.btl = newBattleState(play.me); play.btlOn = play.btl.on; } drawPlay(); return; }
  if (t.dataset.spell) { const k = t.dataset.spell; if (play.cast === k) play.cast = null; else if (SPELLS[k].target === 'none') { doCast(k, null); return; } else play.cast = k; play.pick = null; drawPlay(); return; }
  if (t.dataset.ct && play.ranked && !play.over) { toast('Ranked game: the coach stays off until the game ends.', 'warn'); return; }
  if (t.dataset.ct) { coach[t.dataset.ct] = !coach[t.dataset.ct]; saveCoach(); if (t.dataset.ct === 'on' && !coach.on) { cst.verdict = null; } drawPlay(); return; }
  if (t.dataset.c === 'cands' || t.dataset.c === 'hint') {
    const g = play.game, game = g, fen = g.fen(); cst.busy = true; drawPlay();
    const cs = await pc.candidates(fen, play.me); cst.busy = false; if (play.game !== game || g.fen() !== fen) return;
    if (t.dataset.c === 'cands') { cst.cands = cs; cst.uses.cands++; } else { cst.hint = cs[0] ? cs[0].uci.slice(0, 2) : null; cst.uses.hints++; }
    drawPlay(); return;
  }
  if (t.dataset.c === 'takeback') { play.game.undo(); play.undos = (play.undos || 0) + 1; if (play.clock && play.game.history().length) play.clock.start(play.me); cst.verdict = null; cst.uses.saves++; status('Taken back. Find a safer move.'); drawPlay(); return; }
  if (t.dataset.c === 'anyway') { cst.verdict = null; drawPlay(); engineMove(); return; }
  const cb = e.target.closest('[data-cand]'); if (cb) { cst.arrow = cst.arrow === cb.dataset.cand ? null : cb.dataset.cand; drawPlay(); }
});
$('#s-play').addEventListener('change', (e) => {
  if (e.target.id === 'level') play.level = +e.target.value;
  if (e.target.id === 'elo') { opp.elo = Math.max(600, Math.min(2600, +e.target.value || 1200)); saveOpp(); }
  if (e.target.id === 'startfrom') { opp.start = e.target.value; saveOpp(); }
  if (e.target.id === 'persona') { opp.persona = e.target.value; saveOpp(); drawPlay(); }
  if (e.target.id === 'gelo') { opp.gelo = +e.target.value; saveOpp(); }
  if (e.target.id === 'bmode') { battle.mode = e.target.value; saveBattle(); if (play.over || !play.game.history().length) { play.btl = newBattleState(play.me); play.btlOn = play.btl.on; } drawPlay(); return; }
  if (e.target.id === 'bfoe') { battle.foe = e.target.value; saveBattle(); return; }
  if (e.target.id === 'bcontest') { battle.contest = e.target.value; saveBattle(); drawPlay(); return; }
  if (e.target.id === 'bresolve') { battle.resolve = e.target.value; saveBattle(); drawPlay(); return; }
  if (e.target.id === 'bteam') { battle.team = e.target.value; battle.teamPicked = true; saveBattle(); if (play.btl && play.btl.on) { const B2 = newBattleState(play.me); play.btl.pack = B2.pack; } drawPlay(); return; }
  if (e.target.id === 'bgfx') { battle.gfx = e.target.value; saveBattle(); return; }
  if (e.target.id === 'tc') { opp.tc = e.target.value; saveOpp(); return; }
  if (e.target.id === 'nmw' || e.target.id === 'nmb') { opp.names = [$('#nmw').value.trim(), $('#nmb').value.trim()]; saveOpp(); return; }
  if (e.target.id === 'oppkind') { opp.kind = e.target.value; saveOpp(); if (opp.kind === 'human') suggestElo(); drawPlay(); }
});
function startLine() {
  if (!opp.start || opp.start === 'std') return null;
  if (opp.start.startsWith('pos:')) { const s = Climb.startOf(opp.start.slice(4)); return s ? { color: null, moves: [], name: s[1], fen: s[2], tip: s[3] } : null; }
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
  const from = g.header().FEN, c = from ? new Chess(from) : new Chess(), H = g.history(), log = play.clock ? play.clock.log : []; H.forEach((s) => c.move(s));
  const d = new Date(), eng = oppName(), two = play.two;
  c.header('Event', two ? 'Two players' : 'My Chess Mentor', 'Date', `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`, 'White', two ? two[0] : play.me === 'w' ? 'Me' : eng, 'Black', two ? two[1] : play.me === 'b' ? 'Me' : eng, 'Result', result || play.result || (c.in_checkmate() ? (c.turn() === 'w' ? '0-1' : '1-0') : c.in_draw() ? '1/2-1/2' : '*'));
  if (play.clock) c.header('TimeControl', `${play.clock.base}+${play.clock.inc}`);
  if (!log.length || log.length !== H.length || from) return c.pgn();
  const hd = c.pgn().split('\n').filter((l) => l.startsWith('[')).join('\n'), res = c.header().Result;   // with the time left after each move
  return hd + '\n\n' + H.map((s, i) => `${i % 2 ? '' : i / 2 + 1 + '. '}${s} {${clkTag(log[i])}}`).join(' ') + ' ' + res;
}

// ================= REVIEW =================
const rev = { game: null, pgn: '', rv: null, my: 'w', id: null, sub: '', opening: '', allNotes: {}, showBest: false, lineAt: null, labIdx: {}, labSel: null, step: 'take', ply: -1, mode: 'free', mom: 0, km: [], notes: {}, flagged: new Set(), revealed: false, note: '', tries: {}, solved: {}, phase: {}, line: null, lstep: 0, pick: null, hl: [], drillOn: new Set(), drillSeen: new Set(), flip: false, depth: 12, busy: false };
const tidy = (p) => p.replace(/\r\n?/g, '\n').trim().replace(/(\][ \t]*)\n(?!\s*\[)(?!\n)/, '$1\n\n');
// 1858.??.?? reads as 1858
const gameDate = (d) => (d || '').split('.').filter((x) => /^\d+$/.test(x)).join('-');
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
  Object.assign(rev, { step: 'take', ply: -1, mode: 'free', mom: 0, flagged: new Set(take.flagged || []), revealed: !!take.revealed, note: take.note || '', tries: {}, solved: take.solved || {}, phase: take.phase || {}, drillSeen: new Set(take.drillSeen || []), line: null, lstep: 0, pick: null, hl: [] });
  rev.sub = `${hdr.White || 'White'} vs ${hdr.Black || 'Black'}${gameDate(hdr.Date) ? ' · ' + gameDate(hdr.Date) : ''}${hdr.Result ? ' · ' + hdr.Result : ''}`;
  rev.flip = rev.my === 'b'; rev.allNotes = {}; rev.showBest = false; rev.lineAt = null; rev.labSel = null; rev.labIdx = {};
  const nm = (c) => `${hdr[c] || c}${hdr[c + 'Elo'] ? ' (' + hdr[c + 'Elo'] + ')' : ''}`; rev.names = { w: nm('White'), b: nm('Black') };
  rev.opening = hdr.Opening || (hdr.ECOUrl ? openingName(hdr.ECOUrl.split('/openings/')[1] || '').variation : '');
  nameOpening(g).then((o) => { if (o && rev.game === g) { rev.opening = o; if (sec === 'review') drawFocus(); } });
  prepNotes();
  show('review');
}
// Opening name from the position (Lichess chess-openings list, CC0; data/eco.json loaded on first use): the deepest named
// position the game passed through.
let ECO = null;
async function nameOpening(g) {
  try { if (!ECO) ECO = await (await fetch('data/eco.json')).json(); } catch (e) { return null; }
  const c = new Chess(); let best = null, at = 0;
  g.history().slice(0, 40).forEach((m, i) => { c.move(m); const k = c.fen().split(' ').slice(0, 3).join(' '); if (ECO[k]) { best = ECO[k]; at = i + 1; } });
  return best ? `${best[1]} (${best[0]}), book until ${moveNo(at - 1)}` : null;
}
function noteAt(i) { if (!(i in rev.allNotes)) { try { rev.allNotes[i] = rev.notes[i] || noteFor(R()[i]); } catch (e) { rev.allNotes[i] = null; } } return rev.allNotes[i]; }
function guessSide(h) { const u = (store.user || '').toLowerCase(); if (u && (h.Black || '').toLowerCase() === u) return 'b'; if (h.Black === 'Me') return 'b'; return 'w'; }
function prepNotes() {
  rev.notes = {}; rev.km = [];
  if (!rev.rv) return;
  rev.km = keyMoments(rev.rv, rev.my);
  rev.km = rev.km.filter((i) => { try { rev.notes[i] = noteFor(rev.rv.rows[i]); return true; } catch (e) { console.error('coach note failed', i, e); return false; } });
  rev.km.forEach((i) => { if (rev.phase[i] == null) rev.phase[i] = 'think'; rev.tries[i] = rev.tries[i] || 0; });
  // The switch "Add this position to Train" tells the truth: on when it is in the deck, or when you have not seen it yet
  // (it is added the moment you see the explanation, see drawMoment).
  rev.drillOn = new Set(rev.km.filter((i) => isError(rev.rv.rows[i]) && (Drills.has(rev.id + ':' + i) || !rev.drillSeen.has(i))));
}
function persist() {
  const g = store.games.find((x) => x.id === rev.id); if (!g) return;
  g.rv = rev.rv; g.my = rev.my; g.take = { flagged: [...rev.flagged], revealed: rev.revealed, note: rev.note, solved: rev.solved, phase: rev.phase, drillSeen: [...rev.drillSeen] };
  if (store.games.indexOf(g) > 0) { store.games.splice(store.games.indexOf(g), 1); store.games.unshift(g); }
  save();
}
const R = () => rev.rv.rows, N = () => rev.rv.rows.length, you = (w) => (rev.my === 'w' ? w : 100 - w);

function drawReview() {
  const el = $('#s-review');
  if (!rev.game) { el.innerHTML = `<div class="card"><h2>No game open</h2><p class="empty">Finish a game in Play, or open one from My games.</p><div class="acts"><button class="p-btn primary" data-go="games">${icon('folder')}My games</button></div></div>`; board.set({ fen: 'start', flip: false }); caption(''); evalBar(null); return; }
  if (!rev.rv) { drawSetup(); return; }
  $('#nav').hidden = false; $('#tracepanel').hidden = false; $('#say').hidden = false;
  el.innerHTML = `<div class="rvtop"><button class="p-btn ghost" id="rvBack" title="Back to My games (Esc)">${icon('chev')}<span>My games</span></button><span class="opn" id="opn"></span><button class="p-btn ghost" id="rvShare" title="Share this game and position">${icon('share')}<span>Share</span></button><button class="p-btn ghost" id="rvKeys" title="Keyboard shortcuts (?)">${icon('keys')}<span>Keys</span></button></div>
    <div id="rv-focus"></div>
    <div class="steps"><div class="p-tabs" role="tablist" aria-label="Review steps">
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
  if (rev.rv) window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'review' } }));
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
  drawBoard(); trace(); drawFocus();
}
// ----- the move you are looking at, first: what happened, the best move, your options, then tools -----
function drawFocus() {
  const el = $('#rv-focus'); if (!el || !rev.rv) return;
  const o = $('#opn'); if (o) o.innerHTML = rev.opening ? `<span class="p-micro">Opening</span> ${esc(rev.opening)}` : '';
  setBars(rev.names.w, rev.names.b); trays();
  if (rev.step === 'moments' && rev.mode !== 'free') { el.innerHTML = ''; return; }
  if (!rev.revealed) { el.innerHTML = `<div class="card focus"><span class="p-micro">This move</span><p class="small">The coach is hidden so you can judge your moves first (step 1). Reveal it to see, for every move: its label, the best move, what happened and your options.</p>${rev.step === 'take' ? '' : `<div class="acts"><button class="p-btn primary" id="revealBtn2">${icon('eye')}Reveal the coach</button></div>`}</div>`; return; }
  const rows = R(), i = rev.ply;
  if (i < 0) { el.innerHTML = `<div class="card focus"><span class="p-micro">This move</span><p class="small">Start position. Press the right arrow key or Next to go through the game: the coach explains every move here, yours and your opponent's.</p><div class="acts"><button class="p-btn primary" data-fnav="next">Start the walk-through ${icon('chev')}</button><button class="p-btn ghost" data-fnav="mine">First of your moves</button></div></div>`; return; }
  const r = rows[i], n = noteAt(i), mine = r.color === rev.my, who = mine ? 'You' : 'Your opponent', side = SIDE[r.color];
  const best = r.lines[0] && r.lines[0].pv[0], isBest = r.key === 'best' || r.key === 'only', bestSan = n && n.opts[0] ? n.opts[0].san : '';
  el.innerHTML = `<div class="card focus"><div class="fhead"><span class="p-micro">Move ${moveNo(i).replace('...', '... ')} · ${esc(side)} · ${who}</span>${lab(r.key)}</div>
    <h2>${esc(moveNo(i) + r.san)}${n && !isBest ? ` <span class="small">best was <b>${esc(bestSan)}</b></span>` : ''}</h2>
    <div class="facts"><span>Eval <b>${r.eb}</b> to <b>${r.ea}</b></span><span>${esc(side)}'s chance <b>${pct(r.before)}</b> to <b>${pct(r.after)}</b></span>${r.spent != null ? `<span>Time <b>${fmtT(r.spent)}</b></span>` : ''}<span class="small">${esc(LABELS[r.key].note)}</span></div>
    ${n ? `<div class="sec"><span class="p-micro">What happened</span><p>${mine ? n.happened : n.happened.replace(/Your winning chance/g, side + "'s winning chance").replace(/your winning chance/g, side.toLowerCase() + "'s winning chance")}</p>${n.why && n.why.length && !isBest ? `<ul>${n.why.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}${n.motifs && n.motifs.length && !isBest ? `<div class="motifs">${n.motifs.map((x) => `<span class="p-chip">${esc(x)}</span>`).join('')}</div>` : ''}</div>
    <div class="sec"><span class="p-micro">${mine ? 'Your options here' : side + "'s options here"}</span><div class="opts">${n.opts.map((op, k) => `<button class="opt${k === 0 ? ' top' : ''}${op.uci === r.uci ? ' played' : ''}" data-fl="${k}"><span class="hd"><span class="mvn">${esc(op.san)}</span><span class="mono">${op.ev}</span></span><span class="tg">${esc(op.uci === r.uci ? 'Played. ' + op.tag : op.tag)}</span><span class="pc pro"><em>Pro</em>${esc(op.pro)}</span><span class="pc con"><em>Con</em>${esc(op.con)}</span><span class="ln">${esc(op.line)}</span><span class="go">${icon('play')}Step through this line</span></button>`).join('')}</div><div class="acts" id="flineacts"></div></div>
    ${!isBest && n.rule ? `<div class="sec"><span class="p-micro">Take this with you</span><div class="rule">${esc(n.rule)}</div></div>` : ''}` : '<p class="small">No engine lines for this move.</p>'}
    <div class="acts fnav"><button class="p-btn" data-fnav="prev" title="Previous move (left arrow)">${icon('chev').replace('<svg', '<svg style="transform:scaleX(-1)"')}Previous</button><button class="p-btn primary" data-fnav="next" title="Next move (right arrow)">Next ${icon('chev')}</button><button class="p-btn ghost" data-fnav="mine" title="Next of your moves (down arrow)">Next of my moves</button><button class="p-btn ghost" data-fnav="err" title="Next error (E)">Next error</button>
      ${best && !isBest ? `<button class="p-btn accent-outline" id="fBest" aria-pressed="${rev.showBest}" title="Show the best move on the board (B)">${icon('eye')}${rev.showBest ? 'Back to the game move' : 'Show the best move'}</button>` : ''}
      <button class="p-btn ghost" id="fPlay" title="Play this position against the computer">${icon('play')}Play from here</button>
      <button class="p-btn ghost" id="fTry" title="Try your own moves from here, with the engine">${icon('tree')}Analyse from here</button></div></div>`;
  drawFLineActs();
}
function focusTop() { const c = $('.coachcol'); if (c && c.scrollHeight > c.clientHeight) c.scrollTo({ top: 0, behavior: 'smooth' }); else boardIntoView(); }
function drawFLineActs() { const a = $('#flineacts'); if (a) a.innerHTML = rev.line && rev.lineAt === rev.ply ? `<button class="p-btn accent-outline" id="flnext">${icon('chev')}Next move in line (${rev.lstep} of ${rev.line.steps.length})</button><button class="p-btn ghost" id="flstop">Back to the game</button>` : ''; }
function focusNav(kind) {
  const rows = R(); let i = rev.ply;
  if (kind === 'prev') i--; else if (kind === 'next') i++;
  else { for (let k = i + 1; k < rows.length; k++) { if (rows[k].color === rev.my && (kind === 'mine' || isError(rows[k]))) { i = k; break; } if (k === rows.length - 1) { toast(kind === 'err' ? 'No more errors after this move.' : 'That was your last move.', 'info'); return; } } }
  if (rev.step === 'moments') { rev.step = 'report'; $$('.steps [role=tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.step === 'report')); drawReport(); }
  rev.showBest = false; free(i);
}
$('#s-review').addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.go) return show(t.dataset.go);
  if (t.id === 'run') return runReview();
  if (t.dataset.step) return setStep(t.dataset.step);
  // your take
  if (t.classList.contains('mvc')) { const i = +t.dataset.i; if (rev.ply !== i) { free(i); drawTake(); return; } if (rev.flagged.has(i)) rev.flagged.delete(i); else if (rev.flagged.size < 3) rev.flagged.add(i); else toast('Three flags max. Untap one first.', 'warn'); persist(); free(i); drawTake(); return; }
  if (t.id === 'revealBtn' || t.id === 'revealBtn2') { rev.revealed = !rev.revealed; persist(); if (rev.step === 'take') drawTake(); drawBoard(); trace(); drawFocus(); if (rev.revealed && $('#calib')) $('#calib').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
  if (t.id === 'rvBack') return show('games');
  if (t.id === 'rvShare') return shareReview();
  if (t.id === 'rvKeys') return showKeys();
  if (t.dataset.fnav) return focusNav(t.dataset.fnav);
  if (t.id === 'fBest') { rev.showBest = !rev.showBest; rev.line = null; drawBoard(); drawFocus(); return boardIntoView(); }
  if (t.id === 'fTry') { if (analysis.openPgn(rev.pgn, rev.showBest ? rev.ply - 1 : rev.ply, board.o.flip)) show('analyse'); return; }
  if (t.id === 'fPlay' && new Chess(rev.ply >= 0 ? (rev.showBest ? R()[rev.ply].fenBefore : R()[rev.ply].fenAfter) : R()[0].fenBefore).game_over()) return toast('The game is over in this position. Go back a move.', 'info');
  if (t.id === 'fPlay') return playFrom(rev.ply >= 0 ? (rev.showBest ? R()[rev.ply].fenBefore : R()[rev.ply].fenAfter) : R()[0].fenBefore);
  if (t.dataset.fl !== undefined) { const n = noteAt(rev.ply); rev.line = n.opts[+t.dataset.fl]; rev.lineAt = rev.ply; rev.lstep = 0; drawBoard(); drawFLineActs(); return boardIntoView(); }
  if (t.id === 'flnext') { if (rev.lstep < rev.line.steps.length) rev.lstep++; drawBoard(); drawFLineActs(); return; }
  if (t.id === 'flstop') { rev.line = null; rev.lineAt = null; drawBoard(); drawFLineActs(); return; }
  if (t.dataset.lk) { const k = t.dataset.lk, list = R().filter((r) => r.color === rev.my && r.key === k).map((r) => r.i); if (!list.length) return; rev.labSel = k; rev.labIdx[k] = ((rev.labIdx[k] ?? -1) + 1) % list.length; free(list[rev.labIdx[k]]); drawReport(); return focusTop(); }
  if (t.dataset.jump !== undefined) { free(+t.dataset.jump); drawReport(); return focusTop(); }
  if (t.id === 'hintBtn') { const mm = rev.km[rev.mom]; rev.tries[mm] = (rev.tries[mm] || 0) + 1; drawMoment(); return; }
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
  if (t.id === 'drillT') { rev.drillOn.has(m) ? rev.drillOn.delete(m) : rev.drillOn.add(m); t.setAttribute('aria-checked', rev.drillOn.has(m)); rev.drillSeen.add(m); syncDrill(m); persist(); return toast(rev.drillOn.has(m) ? 'Added to Train.' : 'Removed from Train.', 'check'); }
  // debrief
  if (t.id === 'saveDeb') { rev.km.forEach((i) => { rev.drillSeen.add(i); syncDrill(i); }); persist(); toast('Saved. Drills are in Train.', 'check'); updateBadge(); return; }
  if (t.id === 'toReport') return setStep('report');
});
$('#s-review').addEventListener('input', (e) => { if (e.target.id === 'plan') { rev.note = e.target.value; persist(); } });

// ----- board for review -----
function drawBoard() {
  if (sec !== 'review' || !rev.rv) return;
  const rows = R(); let o = { flip: rev.flip }, cap = '', ask = false;
  const m = rev.km[rev.mom];
  if (rev.line) { const s = rev.line.steps, lb = rev.lineAt != null ? rev.lineAt : m; o = { ...o, fen: rev.lstep ? s[rev.lstep - 1][0] : rows[lb].fenBefore, last: rev.lstep ? s[rev.lstep - 1][1] : null, arrows: rev.lstep ? [] : [s[0][1]] }; cap = `Line ${rev.lstep} of ${s.length}${rev.lstep ? ': ' + esc(rev.line.sans[rev.lstep - 1]) : ''}`; }
  else if (rev.mode === 'think') { const r = rows[m]; o = { ...o, fen: r.fenBefore, last: m > 0 ? rows[m - 1].uci : null, hl: rev.hl, pick: rev.pick, dots: rev.pick ? legalTo(r.fenBefore, rev.pick) : [] }; cap = `<span class="k">Your turn · ${moveNo(m)}?</span>${esc(rev.notes[m].think)} ${rev.pick ? '<b>Now tap the square it goes to.</b>' : 'Tap a piece, then its square.'}`; ask = true; }
  else if (rev.mode === 'explain') { const r = rows[m], n = rev.notes[m]; o = { ...o, fen: r.fenAfter, last: r.uci, badge: { sq: r.to, key: r.key }, arrows: n.good || !r.lines[0].pv[0] ? [] : [r.lines[0].pv[0]] }; cap = n.good ? '' : `Cyan arrow: the engine's move, ${esc(n.opts[0] ? n.opts[0].san : '')}`; }
  else if (rev.ply >= 0 && rev.showBest && rev.revealed) { const r = rows[rev.ply], n = noteAt(rev.ply); o = { ...o, fen: r.fenBefore, last: rev.ply > 0 ? rows[rev.ply - 1].uci : null, arrows: r.lines[0] && r.lines[0].pv[0] ? [r.lines[0].pv[0]] : [] }; cap = `<span class="k">Before ${esc(moveNo(r.i) + r.san)}</span>Cyan arrow: the best move, ${esc(n && n.opts[0] ? n.opts[0].san : '')}. ${esc(SIDE[r.color])} played ${esc(r.san)}.`; }
  else if (rev.ply >= 0) { const r = rows[rev.ply]; o = { ...o, fen: r.fenAfter, last: r.uci, badge: rev.revealed ? { sq: r.to, key: r.key } : null }; cap = rev.revealed ? `${esc(moveNo(r.i) + r.san)} · ${LABELS[r.key].name} · ${r.ea}` : esc(moveNo(r.i) + r.san); }
  else { o = { ...o, fen: rows.length ? rows[0].fenBefore : 'start' }; cap = rev.step === 'take' && !rev.revealed ? 'Tap your moves on the right to see each position.' : 'Start position'; }
  board.set(o); caption(cap, ask);
  const ev = rev.line || rev.mode === 'think' ? null : rev.mode === 'explain' ? rows[m] : rev.ply >= 0 ? rows[rev.ply] : null;
  if (!rev.revealed || !ev) evalBar(50, rev.revealed ? '' : 'hidden'); else evalBar(ev.wa, ev.ea);
}
function free(i) { rev.ply = Math.max(-1, Math.min(N() - 1, i)); rev.mode = 'free'; rev.line = null; rev.lineAt = null; rev.pick = null; rev.hl = []; drawBoard(); trace(); markRow(); drawFocus(); }
const cur = () => (rev.mode === 'free' ? rev.ply : rev.km[rev.mom]);
const navBtn = (id, k, f) => { $(id).onclick = () => (sec === 'analyse' ? analysis.nav(k) : f()); };
navBtn('#bStart', 'first', () => free(-1)); navBtn('#bPrev', 'prev', () => free(cur() - 1)); navBtn('#bNext', 'next', () => free(cur() + 1)); navBtn('#bEnd', 'last', () => free(N() - 1));
navBtn('#bFlip', 'flip', () => { rev.flip = !rev.flip; drawBoard(); });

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
$('#trace').addEventListener('mousemove', (e) => {
  if (!rev.rv || !rev.revealed) return; const b = e.currentTarget.getBoundingClientRect(), i = Math.max(0, Math.min(N() - 1, Math.round((e.clientX - b.left - 6) / (b.width - 12) * N()) - 1)), r = R()[i], tip = $('#ttip');
  tip.hidden = false; tip.style.left = Math.min(b.width - 150, Math.max(0, e.clientX - b.left - 70)) + 'px';
  tip.innerHTML = `<b>${esc(moveNo(i) + r.san)}</b> ${LABELS[r.key].name}<br>Your chance ${pct(you(r.wa))} · eval ${r.ea}`;
});
$('#trace').addEventListener('mouseleave', () => { $('#ttip').hidden = true; });
$('#trace').addEventListener('click', (e) => { if (!rev.revealed) return; const b = e.currentTarget.getBoundingClientRect(); free(Math.round((e.clientX - b.left - 6) / (b.width - 12) * N()) - 1); });
new ResizeObserver(() => { trace(); tbars(); }).observe($('#trace'));

// ----- step 1: your take -----
function drawTake() {
  const rows = R(), mine = rows.filter((r) => r.color === rev.my), clk = rev.rv.hasClock;
  $('#rv-body').innerHTML = `<div class="card"><span class="p-micro">Step 1 of 3 · before the engine</span><h2>Where did this game turn?</h2>
    <p class="lead">Tap a move to see it. Tap it again to flag it: up to 3 moves where you felt unsure or think it went wrong. The engine stays hidden until you reveal it: finding it yourself first is what makes it stick.</p>
    <div class="mvgrid">${mine.map((r) => { const long = r.spent != null && r.spent >= 30; return `<button class="mvc${long ? ' long' : ''}" data-i="${r.i}" aria-pressed="${rev.flagged.has(r.i)}"><span>${esc(moveNo(r.i) + r.san)}</span>${clk ? `<span class="t">${long ? icon('clock') : ''}${secs(r)}</span>` : ''}</button>`; }).join('')}</div>
    ${clk ? '<p class="small" style="margin-top:8px">Time spent per move from your clock. Amber: 30 s or more.</p>' : ''}
    <div class="note"><label class="p-micro" for="plan">Your plan or feeling, one line (optional, voice typing works)</label>
      <div class="p-input" style="margin-top:6px">${icon('edit')}<input id="plan" placeholder="For example: I wanted ...e5 and fast castling" value="${esc(rev.note)}"></div></div>
    <div class="acts"><button class="p-btn primary" id="revealBtn" aria-pressed="${rev.revealed}">${icon('eye')}${rev.revealed ? 'Hide the coach' : 'Reveal the coach'}</button><button class="p-btn ghost" id="skipTake">Skip to key moments</button></div>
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
      <div class="acts"><button class="p-btn ghost" id="hintBtn">${icon('bulb')}${rev.tries[m] ? 'Another hint' : 'Hint'}</button><button class="p-btn accent-outline" id="showMe">${icon('eye')}Show the solution</button></div>`;
  } else {
    if (isError(r) && !rev.drillSeen.has(m)) { rev.drillSeen.add(m); if (rev.drillOn.has(m)) syncDrill(m); persist(); }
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
    <div class="sec"><span class="p-micro">Your moves by label (tap one to go through those moves)</span><div class="motifs">${Object.keys(LABELS).filter((k) => counts[k]).map((k) => `<button class="labbtn${rev.labSel === k ? ' on' : ''}" data-lk="${k}" aria-pressed="${rev.labSel === k}">${lab(k, true)}<span class="mono">${counts[k]}</span></button>`).join('')}</div>
      ${rev.labSel ? `<div class="jumps">${mine.filter((r) => r.key === rev.labSel).map((r) => `<button class="p-chip" data-jump="${r.i}" aria-current="${r.i === rev.ply}">${esc(moveNo(r.i) + r.san)}</button>`).join('')}</div>` : ''}</div>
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

// ----- share: a link that opens this game at this move (the game travels inside the link, nothing is uploaded) -----
const b64 = (t) => btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (t) => decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/'))));
async function shareReview() {
  if (!rev.game) return;
  const pg = rev.pgn.replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim();   // clocks and comments left out: shorter link
  const url = `${location.origin}${location.pathname}#review=${b64(pg)}&ply=${rev.ply}&me=${rev.my}`;
  const fen = rev.ply >= 0 ? R()[rev.ply].fenAfter : (rev.rv ? R()[0].fenBefore : rev.game.fen());
  const text = `${rev.sub}${rev.ply >= 0 ? ', after ' + moveNo(rev.ply) + R()[rev.ply].san : ''}`;
  const p = $('#sharepop'); p.classList.add('on');
  p.innerHTML = `<div class="kp-h"><b>Share</b><button class="p-icon-btn" id="shareX" aria-label="Close">${icon('x')}</button></div><p class="small">${esc(text)}</p>
    <div class="acts">${navigator.share ? `<button class="p-btn primary" id="shNative">${icon('share')}Send with your phone or computer</button>` : ''}<button class="p-btn" data-copy="${esc(url)}">${icon('link')}Copy link to this move</button><button class="p-btn ghost" data-copy="${esc(rev.pgn)}">${icon('copy')}Copy the game (PGN)</button><button class="p-btn ghost" data-copy="${esc(fen)}">${icon('copy')}Copy the position (FEN)</button>
    <a class="p-btn ghost" href="https://lichess.org/analysis/${encodeURI(fen.replace(/ /g, '_'))}" target="_blank" rel="noopener">${icon('external')}Open on Lichess</a></div>
    <p class="small">The link holds the whole game, so friends see it without an account. Your coach notes and drills stay on your device.</p>`;
  p.dataset.url = url; p.dataset.text = text;
}
document.addEventListener('click', async (e) => {
  if (e.target.closest('#shareX')) return $('#sharepop').classList.remove('on');
  const c = e.target.closest('[data-copy]'); if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); toast('Copied.', 'check'); } catch (err) { toast('Copy is blocked in this browser.', 'warn'); } return; }
  if (e.target.closest('#shNative')) { const p = $('#sharepop'); try { await navigator.share({ title: 'My Chess Mentor', text: p.dataset.text, url: p.dataset.url }); } catch (err) { /* cancelled */ } }
});
function openFromLink() {
  const h = new URLSearchParams(location.hash.slice(1)), go = h.get('go'); if (['train', 'analyse', 'academy', 'play'].includes(go)) { show(go); history.replaceState(null, '', location.pathname); return true; } if (!h.get('review')) return false;
  try { const pg = unb64(h.get('review')); const ply = +h.get('ply'); openReview(pg, h.get('me') || undefined); if (rev.rv && ply >= 0) { rev.revealed = true; rev.step = 'report'; drawReview(); free(ply); } history.replaceState(null, '', location.pathname); return true; }
  catch (e) { toast('That link could not be read.', 'warn'); return false; }
}
// Play any position from Review against the computer (the opponent you picked in Play).
function playFrom(fen, me, name, note) {
  leaveGame(); play.clock = null; play.two = null; if (opp.kind === 'two') { opp.kind = 'engine'; saveOpp(); } setFoe();
  const g = new Chess(fen); play.game = g; play.me = me || g.turn(); play.book = null; play.btlOn = false; play.over = false; play.result = null; play.pick = null; play.userFlip = false; play.note = note || (name ? `Started from the opening: ${name}.` : 'Started from a position in Review.');
  resetCoachTurn(); cst.last = null; cst.verdict = null; show('play'); status(`${name ? 'From the end of the line' : note ? 'From your position' : 'From the review position'}. You are ${play.me === 'w' ? 'White' : 'Black'}. ${g.turn() === play.me ? 'Your move.' : 'The computer moves.'}`); if (g.turn() !== play.me) engineMove();
}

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
// Arena: ranked games (no coach, no take-backs, rating in this app) and tournaments between computer players.
const arena = createArena({ $, esc, icon, toast, caption, board, engine, maia, Maia, boardIntoView: () => boardIntoView(), ratingHint: () => null,
  startRanked: (elo, tc) => { leaveGame(); play.two = null; play.clock = parseTime(tc) ? new Clock(parseTime(tc)) : null; play.showEval = false; show('play'); opp.kind = 'human'; opp.elo = elo; opp.start = 'std'; setFoe(); play.ranked = { elo, coach: coach.on }; coach.on = false;
    play.book = null; play.btlOn = false; play.btl = { hp: {}, log: [] }; play.game = new Chess(); play.me = Math.random() < 0.5 ? 'w' : 'b'; play.over = false; play.result = null; play.pick = null; play.userFlip = false; resetCoachTurn(); cst.last = null; cst.verdict = null;
    play.note = `Ranked game against a human-like ${elo}. No coach, no take-backs.`; engine.newGame(); drawPlay(); status(play.me === 'w' ? 'Ranked game. You are White. Your move.' : 'Ranked game. You are Black.'); if (play.me === 'b') engineMove(); } });
arena.setSec(() => sec);
// Leaving a ranked game early counts as a loss, whichever way you leave it. Every new game starts from a clean table.
function leaveGame() { if (play.ranked && !play.over && play.game.history().length >= 2) finishGame(play.me === 'w' ? '0-1' : '1-0', 'You left a ranked game: it counts as a loss.'); endRanked(); play.thinking = false; cst.checking = false; play.drawAt = null; play.askDraw = play.askResign = false; play.undos = 0; play.book = null; }
function endRanked() { if (play.ranked) { coach.on = play.ranked.coach; play.ranked = null; } }
window.addEventListener('mcm:gameover', (e) => {
  if (!play.ranked) return; const d = e.detail, r = recordRanked(d.score, play.ranked.elo, `Human-like ${play.ranked.elo}`);
  window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'mini', n: 0, extra: { ranked: 1 } } }));
  toast(`Ranked: ${d.score === 1 ? 'win' : d.score === 0.5 ? 'draw' : 'loss'}, ${r.delta >= 0 ? '+' : ''}${r.delta.toFixed(2)}. Your rating: ${r.rating.toFixed(2)}.`, 'check'); endRanked();
});
// Progress: points, daily goal, streak, badges, mini-games, family (js/progress.js, js/progress_ui.js)
const applyKids = () => document.body.classList.toggle('kids', !!Progress.state().kids);
const progressUI = createProgressUI({ board, $, esc, icon, toast, caption, boardIntoView: () => boardIntoView(), profiles: () => profileMeta(), switchProfile: (id, fail) => switchProfile(id, fail), applyKids,
  yearData: async () => { const recs = (await patterns.recordsNow()).map((r) => ({ t: r.t, col: r.col, res: r.res, op: r.op, opn: r.opn, open: openingName(r.slug).family.replace('Unknown opening', ''), plies: r.plies })), own = (await Arch.dump(PROF)).filter((g) => g.source === 'play' && g.res).map((g) => ({ t: g.t / 1000, col: g.my, res: g.res, op: +(g.opp.match(/\((\d+)\)|Human-like (\d+)/) || []).slice(1).find(Boolean) || null, opn: g.opp, open: g.open.replace(/ \(.*$/, '').split(':')[0], plies: g.pgn.replace(/\{[^}]*\}|^\[.*$/gm, ' ').split(/\s+/).filter((z) => /^[a-hKQRBNO]/.test(z)).length })); return { online: recs, own }; } });
applyKids();
function streakBadge() { const b = $('#prBadge'); if (!b) return; const n = Progress.streak(); b.hidden = !n; b.textContent = n; }
window.addEventListener('mcm:xp', (e) => {
  const d = e.detail || {}, r = Progress.add(d.kind, d.n || 1, d.extra || {});
  if (r.goalMet) toast(`Daily goal met. Streak: ${r.streak} day${r.streak === 1 ? '' : 's'}${r.freeze ? '. You earned a streak freeze' : ''}.`, 'check');
  r.badges.forEach((b, i) => setTimeout(() => toast(`New badge: ${b.name}. ${b.why}`, 'check'), 1200 * (i + (r.goalMet ? 1 : 0))));
  streakBadge(); if (sec === 'progress' && !progressUI.state().G) progressUI.draw();
});
streakBadge();
// Playbooks: your own opening books (js/playbook_ui.js, js/playbooks.js)
const playbookUI = createPlaybookUI({ board, $, esc, icon, toast, caption, legalTo, ownPiece, kingOf, boardIntoView: () => boardIntoView(),
  openTrain: (setId) => { show('train'); trainer.openSet(setId); }, practice: (lines, color, name) => practiceBook(lines, color, name),
  getUser: () => store.user || '', loadRecs: (u) => PD.load(u).catch(() => []) });
// Analysis board (js/analysis.js): free moves for both sides, engine lines, side lines, set up a position
const analysis = createAnalysis({ $, esc, icon, board, toast, undoToast, caption, evalBar, engine, legalTo, ownPiece, kingOf, coach: pc, playFrom: (f, me, nm, note) => playFrom(f, me, nm, note), bars: (w, b) => setBars(w, b),
  opening: async (fens) => { try { if (!ECO) ECO = await (await fetch('data/eco.json')).json(); } catch (e) { return ''; } for (let i = Math.min(fens.length, 40); i-- > 0;) { const o = ECO[fens[i].split(' ').slice(0, 3).join(' ')]; if (o) return `${o[1]} (${o[0]})`; } return ''; } });
const academy = createAcademy({ board, $, esc, icon, caption, toast, legalTo, ownPiece, kingOf, engine, boardIntoView: () => boardIntoView() });
const trainer = createTrain({ board, $, esc, icon, caption, toast, evalBar, legalTo, ownPiece, kingOf, boardIntoView: () => boardIntoView(), engine, playFrom: (fen, me, name) => playFrom(fen, me, name), leaks: () => patterns.leaksNow(), openPatterns: () => show('patterns'), openReview: (p, c) => openReview(p, c), pickClassic: () => { gamesTab = 'classics'; show('games'); toast('Press Guess the moves under a game.', 'info', 4000); }, academy: { summary: () => academy.summary(), open: (id) => { show('academy'); if (id) academy.open(id); } } });
academy.badge();
const dataPanel = createDataPanel({ $, esc, icon, toast,
  freeSpace: () => { const was = JSON.stringify(store).length; store.games.forEach((g) => { if (g.id !== rev.id) delete g.rv; }); save(); return was - JSON.stringify(store).length; } });
window.addEventListener('mcm:storagefull', () => setTimeout(() => toast('Storage on this device is full: new progress is NOT being saved. Open Profiles and data, make a backup, then free up space.', 'warn', 12000), 0));
{ const m = profileMeta(), p = m.list.find((x) => x.id === m.active); const b = $('#dataBtn'); if (b && p) b.dataset.tip = 'Profile: ' + p.name; }
const patterns = createPatterns({ board, $, esc, icon, caption, toast, evalBar, engine, getUser: () => store.user, setUser: (u) => { store.user = u; save(); }, openReview: (pgn, col) => openReview(pgn, col), openLesson: (id) => { show('academy'); academy.open(id); }, openTrain: (tab) => { show('train'); trainer.open(tab); }, playPersona: (p) => { Personas.save(p); opp.kind = 'persona'; opp.persona = p.id; saveOpp(); show('play'); toast(`${p.name} is ready. Pick your colour and press New game.`, 'check'); }, engine, importLines: (text) => importOpeningText(text) });
function updateBadge() { trainer.badge(); }
function drawTrain() { trainer.draw(); }
function trainTap(s) { trainer.tap(s); }

// ================= MY GAMES =================
let cgames = [], cmsg = 'Reads your public games. Nothing is sent anywhere else.';
const RESULT = { win: 'won', checkmated: 'lost (checkmated)', resigned: 'lost (resigned)', timeout: 'lost on time', abandoned: 'lost (left the game)', lose: 'lost', agreed: 'draw (agreed)', repetition: 'draw (repetition)', stalemate: 'draw (stalemate)', insufficient: 'draw (not enough material)', '50move': 'draw (50-move rule)', timevsinsufficient: 'draw (time vs not enough material)' };
// Classic games library (data/classics.json, built by tools/build_classics.py): famous games, opened in Review.
let CLASSICS = null, CLGROUPS = [], gamesTab = 'mine', clQ = '', clG = 'all';
async function loadClassics() {
  if (!CLASSICS) { try { const d = await (await fetch('data/classics.json')).json(); CLASSICS = Array.isArray(d) ? d : d.games; CLGROUPS = d.groups || []; } catch (e) { CLASSICS = []; } }
  return CLASSICS;
}
function classicsHtml() {
  if (!CLASSICS) { loadClassics().then(() => { if (sec === 'games') drawGames(); }); return '<p class="small">Loading.</p>'; }
  const q = clQ.toLowerCase();
  const L = CLASSICS.filter((c) => (clG === 'all' || c.group === clG) && (!q || [c.title, c.white, c.black, c.event, c.year, c.note].join(' ').toLowerCase().includes(q)));
  const row = (c) => `<div class="clrow"><button class="grow clg" data-cl="${esc(c.id)}"><span><b>${esc(c.title)}</b><span class="small ac-sub">${esc(c.white)} vs ${esc(c.black)} · ${esc(c.event)} ${esc(c.year)} · ${esc(c.result)}</span><span class="small ac-sub">${esc(c.note)}</span></span><span class="s">${Math.ceil(c.plies / 2)} moves</span></button><button class="p-btn ghost" data-guess="${esc(c.id)}">Guess the moves${trainer.guessBest(c.id) != null ? ` · ${trainer.guessBest(c.id).toFixed(2)}%` : ''}</button></div>`;
  const chips = `<div class="chips cl-groups" role="group" aria-label="Groups"><button class="pt-chip" data-clg="all" aria-pressed="${clG === 'all'}">All ${CLASSICS.length}</button>${CLGROUPS.map((g) => `<button class="pt-chip" data-clg="${g.id}" aria-pressed="${clG === g.id}">${esc(g.name)} ${CLASSICS.filter((c) => c.group === g.id).length}</button>`).join('')}</div>`;
  const groups = CLGROUPS.length ? CLGROUPS : [{ id: undefined, name: '' }];
  const body = groups.map((g) => { const G = L.filter((c) => g.id === undefined || c.group === g.id); return G.length ? `${g.name ? `<h3 class="cl-h">${esc(g.name)}</h3>` : ''}<div class="glist">${G.map(row).join('')}</div>` : ''; }).join('');
  return `<div class="card"><span class="p-micro">${CLASSICS.length} famous games in ${CLGROUPS.length || 1} groups · ${L.length} shown</span><label class="p-input" style="margin-top:8px">${icon('search')}<input id="clq" aria-label="Search the classic games" placeholder="Search a player, a year, an idea" value="${esc(clQ)}" autocomplete="off"></label>
    ${chips}
    <p class="small">Tap a game to open it in Review: run the coach on it and step through every move with the move panel. The board is shown from the winner's side.</p>
    <div style="margin-top:8px">${body || '<p class="small">No game matches.</p>'}</div></div>`;
}
function drawGames() {
  const u = PD.splitUser((store.user || '').toLowerCase()).name;
  const tabs = `<div class="p-tabs" role="tablist"><button role="tab" data-gtab="mine" aria-selected="${gamesTab === 'mine'}">My games</button><button role="tab" data-gtab="classics" aria-selected="${gamesTab === 'classics'}">Classic games</button></div>`;
  if (gamesTab === 'classics') { $('#s-games').innerHTML = tabs + classicsHtml(); board.set({ fen: 'start', flip: false }); caption(''); evalBar(null); return; }
  $('#s-games').innerHTML = tabs + `<div class="card"><span class="p-micro">From chess.com or Lichess</span>
    <div class="fields" style="margin-top:8px">${PD.siteSelect('usite', store.user)}<label class="p-input">${icon('user')}<input id="user" aria-label="Username" value="${esc(PD.splitUser(store.user || '').name)}" autocomplete="off"></label><button class="p-btn primary" id="fetch">${icon('download')}Load my latest games</button></div>
    <p class="small" style="margin-top:8px">${esc(cmsg)}</p>
    <div class="glist" style="margin-top:8px">${cgames.map((x, i) => { const meW = x.white.username.toLowerCase() === u, me = meW ? x.white : x.black, op = meW ? x.black : x.white; const d = new Date(x.end_time * 1000); return `<button class="grow" data-ci="${i}"><span>${meW ? 'White' : 'Black'} vs ${esc(op.username)} (${op.rating})</span><span class="res" style="color:${me.result === 'win' ? 'var(--ui-ok)' : /agreed|repetition|stalemate|insufficient|50move/.test(me.result) ? 'var(--ui-t2)' : 'var(--ui-bad)'}">${esc(RESULT[me.result] || me.result)}</span><span class="s">${d.toLocaleDateString('en-CA')} · ${esc(x.time_class)}</span></button>`; }).join('')}</div></div>
    <div class="card"><span class="p-micro">Paste a game (PGN)</span><textarea class="ta" id="pgn" style="margin-top:8px" aria-label="PGN text" placeholder='[Event "Live Chess"] ... 1. e4 e5 2. Nf3 Nc6 3. c3'></textarea><div class="acts"><button class="p-btn primary" id="loadpgn">Open in Review</button></div></div>${archiveHtml()}`;
  board.set({ fen: 'start', flip: false }); caption(''); evalBar(null);
}
$('#s-games').addEventListener('change', (e) => { if (e.target.id === 'arf') { arF = e.target.value; arN = 40; drawGames(); } });
$('#s-games').addEventListener('input', (e) => { if (e.target.id === 'arq') { arQ = e.target.value; arN = 40; const p = e.target.selectionStart; drawGames(); const i = $('#arq'); i.focus(); i.setSelectionRange(p, p); } if (e.target.id === 'clq') { clQ = e.target.value; const pos = e.target.selectionStart; drawGames(); const i = $('#clq'); i.focus(); i.setSelectionRange(pos, pos); } });
$('#s-games').addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t) return; if (arL && await archiveClick(t)) return;
  if (t.dataset.guess) { const c = CLASSICS.find((x) => x.id === t.dataset.guess); if (c) { show('train'); trainer.guess(c); } return; }
  if (t.dataset.gtab) { gamesTab = t.dataset.gtab; return drawGames(); }
  if (t.dataset.clg) { clG = t.dataset.clg; return drawGames(); }
  if (t.dataset.cl) { const c = CLASSICS.find((x) => x.id === t.dataset.cl); return c && openReview(c.pgn, c.result === '0-1' ? 'b' : 'w'); }
  if (t.dataset.ci !== undefined) { const x = cgames[+t.dataset.ci]; return openReview(x.pgn, x.white.username.toLowerCase() === PD.splitUser(store.user).name ? 'w' : 'b'); }
  if (t.dataset.id) { const g = store.games.find((x) => x.id === t.dataset.id); return g && openReview(g.pgn, g.my, g.id); }
  if (t.id === 'loadpgn') { const v = $('#pgn').value.trim(); if (v) openReview(v); }
  if (t.id === 'fetch') {
    const u = PD.fullUser($('#user').value, ($('#usite') || {}).value); if (!u) return; store.user = u; save(); cmsg = 'Loading...'; drawGames();
    if (PD.isLichess(u)) {
      try {
        const name = PD.splitUser(u).name, r = await fetch('https://lichess.org/api/games/user/' + encodeURIComponent(name) + '?max=20&pgnInJson=true&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence', { headers: { Accept: 'application/x-ndjson' } });
        if (!r.ok) throw new Error(r.status);
        cgames = (await r.text()).split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((g) => g.variant === 'standard' && g.pgn).map((g) => {
          const P = (c) => ({ username: ((g.players[c].user || {}).name) || (g.players[c].aiLevel ? 'Computer level ' + g.players[c].aiLevel : 'Anonymous'), rating: g.players[c].rating || '', result: !g.winner ? 'agreed' : g.winner === c ? 'win' : 'lose' });
          return { pgn: g.pgn, white: P('white'), black: P('black'), end_time: Math.round((g.lastMoveAt || g.createdAt) / 1000), time_class: g.speed, lichess: true };
        });
        cmsg = cgames.length ? `Your latest ${cgames.length} Lichess games. Tap one to review it.` : 'No standard games found on this Lichess account.';
      } catch (err) { cmsg = 'Lichess did not answer this browser (' + err.message + '). Paste the game instead (on Lichess: the game, then Share and export, then PGN).'; }
      return drawGames();
    }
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
// Every game also goes to the archive, which has no limit (js/archive.js).
const PROF = profileMeta().active;
async function archive(id) {
  const x = store.games.find((g) => g.id === id); if (!x) return; try { const h = new Chess(); h.load_pgn(tidy(x.pgn), { sloppy: true }); const nm = await nameOpening(h); await Arch.add(PROF, Arch.entry(id, x.pgn, x.source, x.title, Date.now(), nm ? nm.replace(/, book until.*/, '') : '', x.my || PD.splitUser(store.user || '').name)); arL = null; if (sec === 'games' && gamesTab === 'mine') drawGames(); } catch (e) { /* no database here (private mode): the last 60 are still kept */ }
}
setTimeout(async () => { try { const have = new Set((await Arch.all(PROF)).map((g) => g.id)); for (const g of store.games.slice().reverse()) if (!have.has(g.id)) await archive(g.id); } catch (e) { /* private mode */ } }, 4000);
let arQ = '', arF = 'all', arN = 40, arNote = null, arL = null;
function archiveHtml() {
  if (!arL) { Arch.all(PROF).catch(() => store.games.map((g) => Arch.entry(g.id, g.pgn, g.source, g.title))).then((L) => { arL = L; if (sec === 'games' && gamesTab === 'mine') drawGames(); }); return '<div class="card" data-win-title="Your games"><p class="small">Loading your games.</p></div>'; }
  const L = Arch.search(arL, arQ, arF), C = { W: ['Won', 'ok'], L: ['Lost', 'bad'], D: ['Draw', ''] };
  return `<div class="card" data-win-title="Your games"><span class="p-micro">Your games · ${arL.length} kept, ${L.length} shown</span><div class="fields" style="margin-top:8px"><label class="p-input">${icon('search')}<input id="arq" aria-label="Search your games" placeholder="Opponent, opening, note" value="${esc(arQ)}"></label><select class="sel" id="arf" aria-label="Show">${[['all', 'All'], ['mine', 'Played here'], ['W', 'Won'], ['L', 'Lost'], ['D', 'Drawn'], ['star', 'Starred'], ['note', 'With a note']].map(([v, t]) => `<option value="${v}" ${arF === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="glist" style="margin-top:8px">${L.slice(0, arN).map((g) => `<div class="grow ar"><button class="an-open" data-id="${g.id}" data-arc="1"><b>${esc(g.title)}</b><span class="small">${g.res ? `<i class="ar-${C[g.res][1]}">${C[g.res][0]}</i> · ` : ''}${g.open ? esc(g.open) + ' · ' : ''}${new Date(g.t).toLocaleDateString('en-CA')}</span>${g.note && arNote !== g.id ? `<span class="small ar-n">${esc(g.note)}</span>` : ''}</button><button class="p-icon-btn${g.star ? ' on' : ''}" data-star="${g.id}" aria-pressed="${!!g.star}" aria-label="Star">${g.star ? '★' : '☆'}</button><button class="p-icon-btn" data-note="${g.id}" aria-label="Note">${icon('edit')}</button><button class="p-icon-btn" data-gdel="${g.id}" aria-label="Delete">${icon('x')}</button>${arNote === g.id ? `<div class="ar-edit"><textarea class="ta" id="arnote" rows="2" maxlength="600" aria-label="Your note">${esc(g.note)}</textarea><button class="p-btn primary" data-nsave="${g.id}">Save note</button></div>` : ''}</div>`).join('') || `<p class="empty">${arL.length ? 'No game matches.' : 'Nothing yet. Games you play or open here are kept for good.'}</p>`}</div>
    <div class="acts">${L.length > arN ? `<button class="p-btn ghost" id="armore">Show more (${L.length - arN} left)</button>` : ''}${L.length ? `<button class="p-btn ghost" id="arpgn">${icon('download')}Download ${L.length === arL.length ? 'all' : 'these'} as PGN</button>` : ''}</div></div>`;
}
async function archiveClick(t) {
  const d = t.dataset, find = (id) => arL.find((g) => g.id === id);
  if (d.star) { const g = find(d.star); await Arch.change(PROF, g.id, { star: g.star ? 0 : 1 }); drawGames(); return true; }
  if (d.note) { arNote = arNote === d.note ? null : d.note; drawGames(); if (arNote) $('#arnote').focus(); return true; }
  if (d.nsave) { await Arch.change(PROF, d.nsave, { note: $('#arnote').value.trim() }); arNote = null; drawGames(); return true; }
  if (d.gdel) { const e = await Arch.remove(PROF, d.gdel), i = store.games.findIndex((g) => g.id === d.gdel), old = i >= 0 ? store.games.splice(i, 1)[0] : null; save(); arL = null; drawGames(); undoToast('Game deleted.', async () => { await Arch.add(PROF, e); if (old) { store.games.splice(i, 0, old); save(); } arL = null; drawGames(); }); return true; }
  if (t.id === 'armore') { arN += 60; drawGames(); return true; }
  if (t.id === 'arpgn') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Arch.pgnFile(Arch.search(arL, arQ, arF))], { type: 'application/x-chess-pgn' })); a.download = 'My-Chess-Games.pgn'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); return true; }
  if (d.arc) { const g = find(d.id), s = store.games.find((x) => x.id === g.id); if (s) openReview(s.pgn, s.my || g.my || undefined, s.id); else openReview(g.pgn, g.my || undefined); return true; }
  return false;
}
function keepGame(pgn, source) {
  const id = 'g' + hash(pgn);
  if (!store.games.find((x) => x.id === id)) {
    const h = new Chess(); h.load_pgn(tidy(pgn), { sloppy: true }); const hd = h.header();
    store.games.unshift({ id, pgn, source, title: `${hd.White || 'White'} vs ${hd.Black || 'Black'}${gameDate(hd.Date) ? ', ' + gameDate(hd.Date) : ''}${hd.Result ? ', ' + hd.Result : ''}` });
    store.games = store.games.slice(0, 60); save(); archive(id);
  }
  return id;
}
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

// ================= Appearance panel (required in every app) =================
const DEF = { k: 110, blur: 4, glass: 25, cb: false }; let ap = { ...DEF };
try { Object.assign(ap, JSON.parse(localStorage.getItem('ui-appearance') || '{}')); } catch (e) { /* defaults */ }
const pop = document.createElement('div'); pop.className = 'effects';   // shown under Look and feel, Effects
const slider = (key, label, min, max, step, l, m, r) => `<div class="p-sl"><div class="t">${label} <b data-v="${key}"></b></div><input class="p-range" type="range" min="${min}" max="${max}" step="${step}" data-s="${key}" aria-label="${label}"><div class="r"><span>${l}</span><span>${m}</span><span>${r}</span></div></div>`;
pop.innerHTML = `<p class="small">Glow, glass and colours of the whole app, not of the board.</p>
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
window.addEventListener('mcm:3dlost', () => toast('This device ran out of graphics memory, so the board switched to 2D. Your game is kept. You can turn 3D back on under Look and feel, View.', 'warn'));

// ================= Look and feel (themes, pieces, board, scene, motion, sound, view) =================
const LOOK_TABS = [['themes', 'Themes'], ['pieces', 'Pieces'], ['board', 'Board'], ['scene', 'Scene'], ['motion', 'Motion'], ['sound', 'Sound'], ['view', 'View'], ['effects', 'Effects'], ['graphics', 'HD rooms']];
let lookTab = 'themes', mySet = null, demo = null;
const thumb = (kind, id) => `assets/thumbs/${kind}_${id}.webp`;
const tile = (k, id, name, note, kind, sel, extra = '') => `<button class="tile${sel ? ' on' : ''}" data-k="${k}" data-v="${id}" aria-pressed="${sel}">
  <span class="pic"><img src="${thumb(kind, id)}" alt="" loading="lazy" onerror="this.remove()">${extra}</span><span class="nm">${esc(name)}</span>${note ? `<span class="nt">${esc(note)}</span>` : ''}</button>`;
// Realistic choices first; older ones are one tap away, and open by themselves when one of them is in use.
const shelf = (k, list, draw) => { const old = OLDER[k] || [], A = list.filter(([id]) => !old.includes(id)), B = list.filter(([id]) => old.includes(id)); return `<div class="tiles">${A.map(draw).join('')}</div>${B.length ? `<details class="olderlooks"${B.some(([id]) => id === board.v[k]) ? ' open' : ''}><summary>Older looks (${B.length})</summary><div class="tiles">${B.map(draw).join('')}</div></details>` : ''}`; };
const seg = (k, opts) => `<div class="seg" role="group" data-k="${k}">${Object.entries(opts).map(([v, t]) => `<button data-v="${v}" aria-pressed="${String(board.v[k]) === v}">${t}</button>`).join('')}</div>`;
function drawLook() {
  const v = board.v, d3 = v.mode === '3d' && !board.failed, el = $('#s-look');
  const off = (only3d) => (only3d && !d3 ? ' off' : '');
  let body = '';
  if (lookTab === 'themes') body = `<p class="small">A theme sets the pieces, board, room, movement and sound in one tap. Change anything after and it becomes Custom.</p>
    ${shelf('theme', Object.entries(THEMES), ([id, t]) => tile('theme', id, t.name, `${STYLES[t.style].name}, ${FINISHES[t.set].name}`, 'theme', v.theme === id))}
    ${v.theme === 'custom' ? '<p class="small" style="margin-top:8px">Now: Custom (your own mix).</p>' : ''}`;
  if (lookTab === 'pieces') body = `<span class="p-micro">Shape</span>${shelf('style', Object.entries(STYLES).filter(([id, S]) => !S.optional || mySet), ([id, S]) => tile('style', id, S.name, S.note, 'style', v.style === id))}
    ${mySet ? '' : '<p class="small">Your own set appears here once its file is in the app (see the kit in FLOW).</p>'}<p class="small">Modern set: "A Beautiful Game" by Moeen Sayed and Mujtaba Sayed, Academy Software Foundation, CC BY 4.0.</p>
    <span class="p-micro" style="margin-top:14px;display:block">Finish</span>${shelf('set', Object.entries(FINISHES), ([id, F]) => tile('set', id, F.name, id === 'classic' ? "The shape's own materials" : '', 'finish', v.set === id, `<i class="sw2" style="--w:${F.w};--b:${F.b}"></i>`))}`;
  if (lookTab === 'board') body = `${shelf('board', Object.entries(BOARDS), ([id, B]) => tile('board', id, B.name, '', 'board', v.board === id, `<i class="chk2" style="--l:${B.l};--d:${B.d};--f:${B.frame}"></i>`))}
    <span class="p-micro" style="margin-top:14px;display:block">Last move</span>${seg('highlight', MOTION.highlight.opts)}`;
  if (lookTab === 'scene') body = `<p class="small">The room around the board. Rooms put the board on a table and light the pieces with that room's light.</p>${shelf('scene', Object.entries(SCENES), ([id, S]) => tile('scene', id, S.name, S.note, 'scene', v.scene === id))}
    <span class="p-micro" style="margin-top:14px;display:block">Room background</span>${seg('backBlur', { sharp: 'Sharp', soft: 'Soft', blurred: 'Blurred' })}
    <p class="small">Sharp shows the room in full detail (best with the HD or Ultra graphics pack). Blurred keeps the eye on the board, like a camera's depth of field. Also used in Battle chess and the minigames.</p>`;
  if (lookTab === 'motion') body = ['anim', 'motion', 'capture'].map((k) => `<span class="p-micro">${MOTION[k].name}</span>${seg(k, MOTION[k].opts)}`).join('<div style="height:10px"></div>')
    + `<div class="acts"><button class="p-btn accent-outline" data-demo>${icon('play')}Preview a move</button><button class="p-btn ghost" data-demoreset>Start again</button></div>`;
  if (lookTab === 'sound') body = `<div class="togrow"><button class="p-toggle" role="switch" data-sound aria-checked="${v.soundOn}" aria-label="Sound"></button><span>Sound ${v.soundOn ? 'on' : 'off'}</span></div>
    <div class="p-sl" style="margin-top:10px"><div class="t">Volume <b>${v.volume}%</b></div><input class="p-range" type="range" min="0" max="100" step="5" value="${v.volume}" data-vol aria-label="Volume"></div>
    <span class="p-micro" style="margin-top:12px;display:block">Sound of the pieces</span>${seg('sound', SOUNDS)}
    <div class="acts"><button class="p-btn ghost" data-try="move">Move</button><button class="p-btn ghost" data-try="capture">Capture</button><button class="p-btn ghost" data-try="castle">Castle</button><button class="p-btn ghost" data-try="check">Check</button><button class="p-btn ghost" data-try="end">Game over</button></div>
    <p class="small">Real recordings of pieces being put down, never the same twice in a row. Heavier pieces land lower and firmer. A check is put down harder, and at the end the king is laid on its side. No bells or beeps.</p>`;
  if (lookTab === 'view') body = `<span class="p-micro">Board</span>${seg('mode', { '3d': '3D', '2d': '2D' })}${isPhone() ? '<p class="small">Phones start in 2D: easier to tap and lighter on memory. Tap 3D to try it; this phone then remembers your choice.</p>' : ''}
    <div class="${off(true)}"><span class="p-micro" style="margin-top:12px;display:block">Camera</span><div class="row">${seg('cam', { player: 'Player', low: 'Low', seat: 'Seated', top: 'From above' })}<button class="p-btn ghost" data-resetview>Reset</button></div>
    <span class="p-micro" style="margin-top:12px;display:block">Quality</span>${seg('quality', { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' })}
    <p class="small">Auto: Medium on phones, High on computers. Low turns off glow, reflections and soft shading to save battery.</p></div>
    ${board.failed ? '<p class="small" style="color:var(--ui-warn)">3D could not start in this browser, so the board stays 2D.</p>' : ''}
    <p class="small">${matchMedia('(pointer: fine)').matches ? 'Mouse: drag to turn the board, scroll to zoom, double-click to reset.' : 'Tap pieces as usual. Use Camera to change the angle.'}</p>`;
  if (lookTab === 'graphics') body = graphicsHtml();
  if (lookTab === 'effects') body = '<div id="fxhere"></div>';
  const need3d = ['pieces', 'board', 'scene', 'motion'].includes(lookTab) && !d3;
  const pv = `<div class="acts lookpv"><button class="p-btn accent-outline" data-demoauto>${icon('play')}Preview on the board</button><span class="small">Every change plays a short sample on the board: a move, a capture and a check.</span></div>`;
  el.innerHTML = `<div class="card look2" data-win-title="Look and feel">${pv}<div class="p-tabs ltabs" role="tablist" aria-label="Look and feel">${LOOK_TABS.map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${lookTab === k}">${t}</button>`).join('')}</div>
    ${need3d ? '<p class="small" style="color:var(--ui-warn)">These show on the 3D board. Switch to 3D under View.</p>' : ''}<div class="lbody${need3d ? ' off' : ''}">${body}</div></div>`;
  const fx = $('#fxhere'); if (fx) { fx.replaceWith(pop); applyAp(false); }
}
// Graphics packs (js/packs.js): pictures first, then the choice. Standard is built in; HD and Ultra are optional downloads.
let gfx = { room: 'castle', job: null, cat: null };
const ROOM_NAMES = { castle: 'Castle', ballroom: 'Ballroom', lounge: 'Lounge', fireside: 'Fireside', 'neon-studio': 'Neon studio' };
function graphicsHtml() {
  if (!gfx.cat) { Packs.catalog().then((c) => { gfx.cat = c; if (lookTab === 'graphics') drawLook(); }).catch(() => { gfx.cat = {}; }); return '<p class="small">Loading the packs...</p>'; }
  const st = Packs.state(), cur = Packs.level(), j = gfx.job;
  const card = (lvl) => {
    const L = Packs.LEVELS[lvl], got = lvl === 'std' || st.got.includes(lvl), size = lvl === 'std' ? 'Built in' : Packs.fmtMB((gfx.cat[lvl] || {}).bytes || 0);
    const act = j && j.lvl === lvl ? `<div class="p-meter"><i style="width:${(j.done / j.total * 100).toFixed(2)}%"></i></div><p class="small">${Packs.fmtMB(j.done)} of ${Packs.fmtMB(j.total)}</p><button class="p-btn ghost" data-pk-stop>Stop</button>`
      : cur === lvl ? `<span class="p-badge">In use</span>${lvl !== 'std' ? ` <button class="p-btn ghost" data-pk-rm="${lvl}">Remove from this device</button>` : ''}`
      : got ? `<button class="p-btn primary" data-pk-use="${lvl}">Use ${L.name}</button>${lvl !== 'std' ? ` <button class="p-btn ghost" data-pk-rm="${lvl}">Remove</button>` : ''}`
      : `<button class="p-btn primary" data-pk-get="${lvl}"${j ? ' disabled' : ''}>${icon('download')}Download ${L.name} (${size})</button>`;
    return `<div class="card pk${cur === lvl ? ' on' : ''}" style="margin-top:10px"><span class="p-micro">${L.name} · ${size}</span>
      <img src="assets/packs/previews/${gfx.room}_${lvl}.jpg" alt="${L.name}: a close look at the ${ROOM_NAMES[gfx.room]} room" style="width:100%;border-radius:8px;margin:8px 0;display:block" loading="lazy">
      <p class="small">${L.note}</p><div class="acts">${act}</div></div>`;
  };
  return `<p class="small">Same rooms, more detail. Each picture shows the same small part of the room at each level, at full size. The packs change the rooms behind the board, Battle chess and the minigames; your games and settings stay as they are. Standard is always there, so nothing is ever required.</p>
    <div class="seg" role="group">${Object.entries(ROOM_NAMES).map(([k, n]) => `<button data-pk-room="${k}" aria-pressed="${gfx.room === k}">${n}</button>`).join('')}</div>
    ${['std', 'hd', 'ultra'].map(card).join('')}
    ${isPhone() ? '<p class="small" style="color:var(--ui-warn)">On a phone, HD is the safe choice. Ultra can run out of graphics memory; the board then falls back to 2D and keeps your game.</p>' : ''}
    <p class="small">Rooms from Poly Haven (CC0). Downloads are kept in this browser; Remove frees the space.</p>`;
}
addEventListener('mcm:open-graphics', () => { lookTab = 'graphics'; show('look'); });
async function applyPack() { try { if (board.v.mode === '3d') await board.update({ scene: board.v.scene }); } catch (e) { /* stays as it was */ } }
$('#s-look').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.pkRoom) { gfx.room = b.dataset.pkRoom; return drawLook(); }
  if (b.hasAttribute('data-pk-stop')) { if (gfx.job) gfx.job.stop = true; return; }
  if (b.dataset.pkUse) { Packs.use(b.dataset.pkUse); Packs.markSeen(); drawLook(); await applyPack(); return toast(`${Packs.LEVELS[Packs.level()].name} graphics in use.`, 'check'); }
  if (b.dataset.pkRm) { await Packs.remove(b.dataset.pkRm); drawLook(); await applyPack(); return toast('Removed. Standard graphics in use.', 'trash'); }
  if (b.dataset.pkGet) {
    const lvl = b.dataset.pkGet; gfx.job = { lvl, done: 0, total: (gfx.cat[lvl] || {}).bytes || 1, stop: false }; drawLook(); Packs.markSeen();
    try {
      const ok = await Packs.install(lvl, (d, t) => { Object.assign(gfx.job, { done: d, total: t }); if (lookTab === 'graphics') drawLook(); }, () => gfx.job.stop);
      gfx.job = null; drawLook();
      if (ok) { await applyPack(); toast(`${Packs.LEVELS[lvl].name} downloaded and in use.`, 'check'); } else toast('Stopped. What was downloaded is kept; Download continues from there.', 'check');
    } catch (err) { gfx.job = null; drawLook(); toast(err.message + ' Standard stays in use.', 'warn'); }
  }
});
const DEMO_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5', DEMO_MOVES = ['O-O', 'd6', 'Bxf7+', 'Kxf7', 'Ng5+', 'Kg8', 'Qf3'];
function demoReset() { demo = { g: new Chess(DEMO_FEN), i: 0 }; board.set({ fen: DEMO_FEN, flip: false, last: 'f8c5' }); caption('Preview board. Changes show here right away.'); evalBar(null); }
// Live preview (Remy 2026-12-15): after every change the preview board plays a move, a capture and a check, so the
// speed, the capture effect, the sound and the look are seen at once, not imagined.
let demoT = [];
function demoAuto() {
  demoT.forEach(clearTimeout); demoT = []; demoReset(); caption('Preview: a move, a capture, a recapture and a check.');
  const gap = { off: 450, fast: 650, normal: 900, slow: 1300 }[board.v.anim] || 900;
  [0, 1, 2, 3, 4].forEach((k) => demoT.push(setTimeout(() => { if (sec === 'look') demoStep(); }, 350 + k * gap)));
}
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
  if (b.hasAttribute('data-demoauto')) return demoAuto();
  if (b.hasAttribute('data-demoreset')) return demoReset();
  if (b.dataset.try) return board.preview(b.dataset.try);
  if (b.hasAttribute('data-sound')) { await board.update({ soundOn: !board.v.soundOn }); drawLook(); return demoAuto(); }
  const k = b.dataset.k || b.closest('[data-k]')?.dataset.k, val = b.dataset.v; if (!k || val === undefined || String(board.v[k]) === val) return;
  b.classList.add('busy');
  try { await board.update({ [k]: val }); } catch (err) { toast('3D could not start in this browser. Staying in 2D.', 'warn'); }
  drawLook(); trace(); if (k !== 'quality' && k !== 'cam') demoAuto();
});
$('#s-look').addEventListener('input', (e) => { if (e.target.hasAttribute('data-vol')) { board.update({ volume: +e.target.value }); const t = e.target.closest('.p-sl').querySelector('b'); t.textContent = e.target.value + '%'; } });
$('#s-look').addEventListener('change', (e) => { if (e.target.hasAttribute('data-vol')) board.preview('move'); });
fetch('assets/models/sets.json').then((r) => r.json()).then((j) => { mySet = !!j.mine; }).catch(() => { mySet = false; });
applyAp(false);
const tip = $('#tip');
$$('.p-rail-btn[data-tip]').forEach((b) => { b.addEventListener('mouseenter', () => { if (innerWidth <= 640) return; const r = b.getBoundingClientRect(); tip.textContent = b.dataset.tip; tip.style.left = `${r.right + 10}px`; tip.style.top = `${r.top + r.height / 2 - 14}px`; tip.classList.add('on'); }); b.addEventListener('mouseleave', () => tip.classList.remove('on')); });

// ================= start =================
// The guide: a welcome with tours on the first visit, the Guide button in the bar, and Show me on every page (js/guide.js).
const guide = createGuide({ esc, icon, toast, show, reveal, ctx: { tried: () => analysis.moves(), play, battle, coach, sec: () => sec, is3d: () => board.is3d, moves: () => play.game.history().length, running: () => !play.over && play.game.history().length > 0,
  lastMine: () => { const h = play.game.history({ verbose: true }); return h.some((m, i) => m.color === play.me && i >= h.length - 2); }, arrow: (u) => { if (cst.arrow !== u) { cst.arrow = u; if (sec === 'play') drawPlay(); } },
  pick: (id, v) => { const s = $('#' + id); if (s) { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); } } } });
$('#guideBtn').addEventListener('click', () => guide.open()); $('#showme').addEventListener('click', () => guide.page(sec));
if (!openFromLink()) { show('play'); guide.welcome(); }
window.addEventListener('hashchange', openFromLink);
updateBadge(); Offline.start();
addEventListener('offline', () => toast('No internet. Playing, lessons and the engine keep working.', 'info', 4000));
engine.ready.then(() => { if (play.over && !play.game.history().length) status('Engine ready. Press New game.'); }).catch(() => status('The engine could not start in this browser.', 'bad'));
