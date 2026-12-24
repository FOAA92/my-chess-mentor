// My Chess Mentor: the guide (Remy 2026-12-23: "it literally showed me on the screen every single place I needed to go ... I would
// click it, and it would just guide me step by step"). A welcome screen where you choose a tour; the tour lights up the real button,
// waits until you press it, and goes on from there. No video, no copy of the screen: you use the app itself.
// What the research says (Nielsen Norman Group; tour benchmarks of 2026), and so what we do: you choose the tour, tours are short,
// every step is an action, you can leave or skip at any time, and each page has its own "Show me" button for later.
// A step: sel (selector, or several: the light covers them all), t (title), x (text), and what it waits for:
//   do 'click'  press the lit button        'change' choose something in it, then Next        'move' until done() is true
//   do 'look'   just read, then Next        skip(c) leaves a step out     sec, open: the page and the tab this step needs
const KEY = 'mcm.guide.v1', PAD = 7;
const read = () => { try { return Object.assign({ seen: false, done: {} }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { seen: false, done: {} }; } };
const rail = (s) => `.p-rail-btn[data-sec="${s}"]`;
const go = (s, t, x) => ({ sel: rail(s), do: 'click', t, x, skip: (c) => c.sec() === s, page: s });
const fld = (id) => `#s-play .field:has(#${id})`;

export const TOURS = [
  { id: 'first', icon: 'play', name: 'Play your first game', note: 'Pick your side, who you play and how strong. Then make a move with the coach.', steps: [
    { sec: 'play', sel: fld('color'), do: 'change', t: 'Pick your side', x: 'White moves first. Random picks for you.' },
    { sec: 'play', sel: fld('oppkind'), do: 'change', t: 'Pick who you play', x: 'The engine, a computer that plays like a person, a famous player, or a play style.' },
    { sec: 'play', sel: '#s-play .field:has(#level, #elo, #gelo, #persona)', do: 'change', t: 'Set how strong it is', x: 'For the engine, level 1 is the easiest and level 20 is full strength. New here? Try level 1 to 4.' },
    { sec: 'play', sel: '#newgame', do: 'click', t: 'Start the game', x: (c) => (c.running() ? 'You have a game running. New game replaces it. To keep it, press Keep my game.' : 'Your choices are set. Press New game.'), nextText: (c) => (c.running() ? 'Keep my game' : ''), pass: (c) => c.running() },
    { sec: 'play', sel: '.bbox', do: 'move', t: 'Make a move', x: (c) => (c.play.me === 'w' ? 'Tap a piece, then tap where it goes. The arrow shows a good first move.' : 'Wait for the first move, then tap one of your pieces and tap where it goes.'), enter: (c) => c.arrow(c.play.me === 'w' && !c.moves() ? 'e2e4' : null), leave: (c) => c.arrow(null), done: (c, s) => c.moves() > s.base && c.lastMine(), start: (c, s) => { s.base = c.moves(); } },
    { sec: 'play', sel: '#s-play [data-c="cands"]', do: 'click', t: 'Ask the coach', x: 'Stuck? This shows a few good moves, each with what it gives and what it costs.', skip: (c) => !c.coach.on || !c.moves(), ready: (e) => !e.disabled },
    { sec: 'play', sel: '#toreview', do: 'look', t: 'After the game', x: 'Press this when the game ends. The coach goes through it with you, move by move.', skip: (c) => c.play.btlOn }] },

  { id: 'battle', icon: 'shield', name: 'Battle chess: pick your team', note: 'Every capture becomes a fight. Choose your army and who does the fighting.', steps: [
    { sec: 'play', sel: fld('bmode'), do: 'change', t: 'Turn battle chess on', x: 'Choose Battle chess, or Arcade battle for spells and traps too.', must: (c) => c.battle.mode !== 'off', help: (c) => c.pick('bmode', 'battle'), mustText: 'Turn it on for me' },
    { sec: 'play', sel: fld('bcontest'), do: 'change', t: 'How captures are settled', x: 'A fight, a 30 second minigame, or a mix of both.' },
    { sec: 'play', sel: fld('bresolve'), do: 'change', t: 'Who does the fighting', x: 'Fight yourself, watch the computer do it, or just get the result.' },
    { sec: 'play', sel: [fld('bteam'), '#s-play .champ-prev'], do: 'change', t: 'Pick your team', x: 'Heroes, Undead, the Champions HD armies, or fighters you made yourself. Try a few.' },
    { sec: 'play', sel: fld('bfoe'), do: 'change', t: 'How well he fights', x: 'Start on Easy if fighting games are new to you.' },
    { sec: 'play', sel: '#newgame', do: 'click', t: 'Start the battle', x: (c) => (c.running() ? 'You have a game running. New game replaces it. To keep it, press Keep my game.' : 'Your team is ready. Press New game.'), nextText: (c) => (c.running() ? 'Keep my game' : ''), pass: (c) => c.running() },
    { sec: 'play', sel: '.bbox', do: 'look', t: 'Now capture something', x: 'Play normal chess. The first time a piece is taken, the fight opens and I show you the buttons. For plain chess again, set Game type to Normal chess.' }] },

  { id: 'look', icon: 'cube', name: 'Choose your board and room', note: 'Wood, steel, marble or crystal. Change the pieces, the room and the camera.', steps: [
    go('look', 'Open Look and feel', 'Everything about how the board looks and sounds is here.'),
    { sec: 'look', open: '#s-look [data-tab="themes"]', sel: '#s-look .tiles', do: 'change', t: 'Try a theme', x: 'Tap any picture. The board changes right away. Try as many as you like.', click: '[data-k="theme"]' },
    { sec: 'look', sel: '#s-look [data-tab="view"]', do: 'click', t: 'Open View', x: 'This is where the camera lives.' },
    { sec: 'look', open: '#s-look [data-tab="view"]', sel: '#s-look .seg[data-k="mode"]', do: 'change', t: '3D or 2D', x: '3D looks best. 2D is lighter and easier to tap on a phone.', click: 'button' },
    { sec: 'look', open: '#s-look [data-tab="view"]', sel: '#s-look .seg[data-k="cam"]', do: 'change', t: 'Where you sit', x: 'Seated shows the most of the room. From above is the clearest for playing.', click: 'button', skip: (c) => !c.is3d() },
    { sec: 'look', sel: '#s-look .ltabs', do: 'look', t: 'Mix your own', x: 'Pieces, Board, Scene, Motion, Sound and Effects let you change one thing at a time.' }] },

  { id: 'learn', icon: 'book', name: 'Lessons and puzzles', note: '119 lessons, 9,177 puzzles and openings explained move by move.', steps: [
    go('academy', 'Open the Academy', 'Lessons in order, from how a rook moves to planning an attack.'),
    { sec: 'academy', sel: '#s-academy .p-btn.primary', do: 'look', t: 'Your next lesson', x: 'This button always opens the right one for you. Press Next for now and come back to it.' },
    go('train', 'Open Train', 'Short practice that adapts to you.'),
    { sec: 'train', open: '#s-train [data-tab="today"]', sel: '#s-train [data-a="sess-go"], #s-train [data-a="sess-on"]', do: 'look', t: 'One button a day', x: 'A short mix made for you: your own mistakes, puzzles on your weak spot, an opening line and an ending.' },
    { sec: 'train', sel: '#s-train [data-tab="endgames"]', do: 'click', t: 'Open Endgames', x: 'Play 23 kinds of endings out against perfect defence.' },
    { sec: 'train', sel: '#s-train [data-tab="puzzles"]', do: 'click', t: 'Open Puzzles', x: 'Find the winning move. The level follows your results.' },
    { sec: 'train', open: '#s-train [data-tab="puzzles"]', sel: '#s-train [data-a="pz-rated"]', do: 'look', t: 'Start here', x: 'One puzzle at a time, with a rating that is yours.' },
    { sec: 'train', sel: '#s-train [data-tab="openings"]', do: 'click', t: 'Open Openings', x: 'Learn how to start a game, and why each move is played.' },
    { sec: 'train', open: '#s-train [data-tab="openings"]', sel: '#s-train .p-tabs:has([data-src="tutorial"])', do: 'look', t: 'Pick how you learn', x: 'Tutorials teach step by step. Traps shows the tricks to know. Library has every named opening.' }] },

  { id: 'review', icon: 'knight', name: 'Learn from a finished game', note: 'Bring in your own games, or open a famous one, and let the coach explain it.', steps: [
    go('games', 'Open My games', 'Your saved games, your online games and the classics.'),
    { sec: 'games', open: '#s-games [data-gtab="mine"]', sel: '#s-games .fields:has(#user)', do: 'look', t: 'Your online games', x: 'Type your chess.com or Lichess name and press Load my latest games.' },
    { sec: 'games', sel: '#s-games [data-gtab="classics"]', do: 'click', t: 'Open Classic games', x: '100 famous games. We use one to show you the review.' },
    { sec: 'games', open: '#s-games [data-gtab="classics"]', sel: '#s-games [data-cl]', do: 'click', t: 'Open this game', x: 'It opens in Review, just like one of your own.' },
    { sec: 'review', sel: '#run', do: 'look', t: 'Let the coach look', x: 'Press Review this game. The engine checks every move, then the coach shows the moments that mattered.', skip: (c) => c.sec() !== 'review' }] },

  { id: 'analyse', icon: 'tree', name: 'The analysis board', note: 'Move both sides, try ideas, set up any position and see what the engine thinks.', steps: [
    go('analyse', 'Open the analysis board', 'A free board: no opponent, no clock.'),
    { sec: 'analyse', sel: '.bbox', do: 'move', t: 'Make any move', x: 'White or Black, as often as you like.', done: (c, s) => c.tried() > s.base, start: (c, s) => { s.base = c.tried(); } },
    { sec: 'analyse', sel: '#an-tree', do: 'look', t: 'Every try is kept', x: 'Go back with the arrows and try another move: both stay. Tap a move to jump to it. You can add a note or a sign, or make a side line the main line.' },
    { sec: 'analyse', sel: '#s-analyse [data-a="on"]', do: 'look', t: 'Engine on or off', x: 'Think first with the engine off, then switch it on and compare.' },
    { sec: 'analyse', sel: '#s-analyse [data-a="edit"]', do: 'look', t: 'Set up a position', x: 'Put the pieces where you want them, for example from a book, then analyse it or play it against the computer.' }] },

  { id: 'arena', icon: 'target', name: 'Ranked games, tournaments and party', note: 'Get a rating, climb the fight ladder, play minigames, make your own fighter.', steps: [
    go('arena', 'Open the Arena', 'Everything competitive is here.'),
    { sec: 'arena', open: '#s-arena [data-tab="ranked"]', sel: '#s-arena [data-a="rk-go"]', do: 'look', t: 'Ranked game', x: 'No coach and no take-backs. Your rating in this app goes up or down.' },
    { sec: 'arena', sel: '#s-arena [data-tab="tourney"]', do: 'click', t: 'Open Tournaments', x: 'Computer players against each other, while you watch.' },
    { sec: 'arena', sel: '#s-arena [data-tab="ladder"]', do: 'click', t: 'Open Fight ladder', x: 'Six fights in a row, from the pawn up to the king.' },
    { sec: 'arena', sel: '#s-arena [data-tab="party"]', do: 'click', t: 'Open Party', x: 'Practise the minigames, or play a Party night.' },
    { sec: 'arena', sel: '#s-arena [data-tab="fighters"]', do: 'click', t: 'Open My fighters', x: 'Build your own fighter: body, helmet, weapon, shield and colour. Then pick My fighters as your team.' }] },

  { id: 'patterns', icon: 'grid', name: 'Find your weak spots', note: 'See what costs you points, study an opponent, keep your own opening book.', kids: false, steps: [
    go('patterns', 'Open My patterns', 'It reads your online games and finds what keeps repeating.'),
    { sec: 'patterns', open: '#s-patterns [data-a="view"][data-v="me"]', sel: '#s-patterns .fields:has(#pt-user), #s-patterns #pt-user', do: 'look', t: 'Your name goes here', x: 'Type your chess.com or Lichess name, then press Download my games.', skip: () => !document.querySelector('#s-patterns #pt-user') },
    { sec: 'patterns', sel: '#s-patterns [data-a="view"][data-v="opp"]', do: 'click', t: 'Open Opponent', x: 'Look up someone you are about to play, and get lines to practise against them.' },
    go('playbook', 'Open Playbooks', 'Your own opening book.'),
    { sec: 'playbook', sel: '#s-playbook .fields:has(#pbName), #s-playbook #pbName', do: 'look', t: 'Make a playbook', x: 'Give it a name, start empty or from a ready one, and press Create.', skip: () => !document.querySelector('#s-playbook #pbName') }] },

  { id: 'profile', icon: 'user', name: 'Progress, family and backup', note: 'Daily goal and badges, a profile for each person, and a safe copy of your data.', steps: [
    go('progress', 'Open Progress', 'Your points, daily goal, streak and badges.'),
    { sec: 'progress', sel: '#s-progress [data-tab="games"]', do: 'click', t: 'Open Mini-games', x: 'Three quick games that train your board sight.' },
    { sec: 'progress', sel: '#s-progress [data-tab="family"]', do: 'click', t: 'Open Family', x: 'Switch between people, and turn on kids mode.' },
    go('data', 'Open Profiles and data', 'Everything you do is kept on this device only.'),
    { sec: 'data', sel: ['#newprof', '#s-data [data-d="addprof"]'], do: 'look', t: 'One profile per person', x: 'Each person gets their own games, progress and look.' },
    { sec: 'data', sel: '#s-data [data-d="export"]', do: 'look', t: 'Make a backup', x: 'Saves one file. Use it to move to another device or to get everything back.' }] },
];
const PAGE = { play: 'first', review: 'review', games: 'review', analyse: 'analyse', train: 'learn', academy: 'learn', playbook: 'patterns', patterns: 'patterns', progress: 'profile', data: 'profile', arena: 'arena', look: 'look' };

export function createGuide({ esc, icon, toast, show, reveal, ctx }) {
  const S = read(), save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* kept for this visit */ } };
  const c = ctx, val = (v) => (typeof v === 'function' ? v(c) : v), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const list = () => TOURS.filter((t) => t.kids !== false || !document.body.classList.contains('kids'));
  let T = null, i = 0, step = null, els = [], timer = 0, back = null, trail = [], lastBox = '', token = 0, moved = false;

  // ---------- the parts on screen ----------
  const root = document.createElement('div'); root.className = 'gd'; root.hidden = true;
  root.innerHTML = '<div class="gd-hole"></div><i class="gd-b"></i><i class="gd-b"></i><i class="gd-b"></i><i class="gd-b"></i><div class="gd-ring"><span class="gd-tap"></span></div><div class="gd-card" role="dialog" aria-modal="false" aria-labelledby="gd-t" aria-describedby="gd-x" tabindex="-1"></div>';
  document.body.appendChild(root);
  const hole = root.children[0], blocks = [...root.querySelectorAll('.gd-b')], ring = root.querySelector('.gd-ring'), card = root.querySelector('.gd-card');
  const hub = document.createElement('div'); hub.className = 'gd-hub'; hub.hidden = true; hub.setAttribute('role', 'dialog'); hub.setAttribute('aria-modal', 'true'); hub.setAttribute('aria-labelledby', 'gdh-t'); document.body.appendChild(hub);

  // ---------- welcome and menu ----------
  function openHub(welcome) {
    stop(); back = document.activeElement; const L = list(), n = L.filter((t) => S.done[t.id]).length, next = L.find((t) => !S.done[t.id]);
    hub.innerHTML = `<div class="gd-panel"><button class="p-icon-btn gd-x" data-g="close" aria-label="Close the guide">${icon('x')}</button>
      <h2 id="gdh-t">${welcome ? 'Welcome. What do you want to do first?' : 'Guide: what do you want to see?'}</h2>
      <p class="gd-sub">Pick one. The app lights up where to press, step by step. You can leave at any time.${n ? ` <b>${n} of ${L.length} done.</b>` : ''}</p>
      <div class="gd-list">${L.map((t) => `<button class="gd-tour${t === next ? ' next' : ''}${S.done[t.id] ? ' ok' : ''}" data-tour="${t.id}"><span class="gd-ic">${icon(S.done[t.id] ? 'check' : t.icon)}</span><span class="gd-tx"><b>${esc(t.name)}</b><span>${esc(t.note)}</span></span><span class="gd-n">${S.done[t.id] ? 'Done' : t === next ? 'Start here' : t.steps.length + ' steps'}</span></button>`).join('')}</div>
      <div class="gd-foot"><button class="p-btn ghost" data-g="close">${welcome ? 'No thanks, I will look around' : 'Close'}</button><span class="small">Find this again: the Guide button, or Show me on any page.</span></div></div>`;
    hub.hidden = false; const f = hub.querySelector('.gd-tour.next') || hub.querySelector('.gd-tour'); if (f) f.focus({ preventScroll: true });
  }
  function closeHub() { if (hub.hidden) return; hub.hidden = true; S.seen = true; save(); if (back && back.focus && document.contains(back)) back.focus({ preventScroll: true }); }
  hub.addEventListener('click', (e) => { if (hub.classList.contains('must')) return; const t = e.target.closest('[data-tour]'); if (t) { closeHub(); return start(t.dataset.tour); } if (e.target.closest('[data-g="close"]') || e.target === hub) closeHub(); });

  // ---------- running a tour ----------
  function start(id) { T = TOURS.find((t) => t.id === id); if (!T) return; S.seen = true; save(); hub.hidden = true; trail = []; root.hidden = false; document.body.classList.add('guiding'); enter(0, 1); }
  function stop() { token++; clearInterval(timer); timer = 0; if (step && step.leave) step.leave(c, step); step = null; T = null; els = []; root.hidden = true; document.body.classList.remove('guiding'); }
  function quit() { const was = T; stop(); if (was) toast('Guide closed. Open it again with the Guide button.', 'info'); }
  function finish() {
    const was = T; S.done[was.id] = Date.now(); save(); if (step && step.leave) step.leave(c, step); step = null; clearInterval(timer); token++; els = []; lastBox = '';
    const next = list().find((t) => !S.done[t.id]); root.classList.add('end'); ring.hidden = true;
    card.innerHTML = `<div class="gd-h"><span class="gd-c">${icon('check')}Done</span></div><h3 id="gd-t">${esc(was.name)}: you know the way</h3><p id="gd-x">${next ? (was.id === 'first' && c.running() ? 'Your game is still going. Press Done and play on.' : 'Press Done and carry on. The other tours are under Guide.') : 'That was the last one. You have seen everything.'}</p><div class="gd-a"><button class="p-btn primary" data-g="end">Done</button></div>${next ? `<button class="gd-more" data-g="nexttour" data-id="${next.id}">Start the next tour: ${esc(next.name)}</button>` : ''}`;
    calm = Date.now() + 700;   // a second, late press on Next must not choose anything here (Remy was thrown into another tour that way)
    placeCard(null); card.focus({ preventScroll: true });
  }
  let calm = 0;
  const find = () => { const L = [].concat(step.sel).map((s) => document.querySelector(s)).filter(Boolean); return L; };
  const visible = (e) => e && e.getClientRects().length && e.offsetWidth > 0;
  async function enter(k, dir) {
    if (step && step.leave) step.leave(c, step);
    while (T && k >= 0 && k < T.steps.length && T.steps[k].skip && T.steps[k].skip(c)) k += dir;
    if (k < 0) k = 0; if (!T) return; if (k >= T.steps.length) return finish();
    const my = ++token; i = k; step = T.steps[k]; step.changed = false; els = []; lastBox = ''; moved = false; root.classList.remove('end'); ring.hidden = false;
    if (dir > 0) trail.push(k);
    if (step.sec && c.sec() !== step.sec) { if (step.sec === 'review') return enter(k + 1, 1); show(step.sec); await wait(60); if (my !== token) return; }
    if (step.start) step.start(c, step); if (step.enter) step.enter(c, step);
    draw(); place(); calm = Date.now() + 250; clearInterval(timer); let n = 0, opened = false; const t0 = Date.now();
    const tick = () => {
      if (my !== token || !step) return;
      if (document.querySelector('#battle, #party')) { root.style.visibility = 'hidden'; return; } root.style.visibility = '';
      let L = find();
      if (L.length && !visible(L[0]) && reveal) { reveal(L[0]); L = find(); }             // its window was closed or folded: open it
      if ((!L.length || !visible(L[0])) && step.open && !opened) { const o = document.querySelector(step.open); if (o) { opened = true; o.click(); } }
      L = L.filter(visible); const first = L[0] && L[0] !== els[0]; els = L;
      if (first && !moved) { moved = true; bring(L[0]); }
      else if (els.length && n % 5 === 0 && Date.now() - scrolled > 2500 && lostSight(els[0])) bring(els[0]);   // the page grew or shrank above it
      if (step.done && step.done(c, step)) return enter(i + 1, 1);
      place(); if (!els.length && Date.now() - t0 > 6000 && !card.dataset.lost) { card.dataset.lost = '1'; draw(); }
      if (n++ % 4 === 0) refresh();
    };
    delete card.dataset.lost; tick(); timer = setInterval(tick, 120); card.focus({ preventScroll: true });
  }
  let scrolled = 0; for (const t of ['wheel', 'touchmove']) addEventListener(t, () => { scrolled = Date.now(); }, { capture: true, passive: true });
  function lostSight(e) { const r = e.getBoundingClientRect(), seen = Math.min(r.bottom, floor()) - Math.max(r.top, 0); return seen < Math.min(r.height, innerHeight * 0.5) * 0.9; }
  // Bring the target into view, and leave room for the card.
  function bring(e) {
    const r = e.getBoundingClientRect(), phone = innerWidth <= 640, low = phone ? innerHeight * 0.5 : innerHeight - 40;
    if (e.closest('.p-rail')) return e.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (r.height > innerHeight * 0.7) { e.scrollIntoView({ block: 'start', inline: 'nearest' }); return scrollBy(0, -60); }   // taller than the screen: show its top
    if (r.top < 60 || r.bottom > low) e.scrollIntoView({ block: phone && r.height < innerHeight * 0.4 ? 'start' : 'center', inline: 'nearest' });
    if (phone && r.height < innerHeight * 0.4) scrollBy(0, -70);
  }
  const nextLabel = () => { const nt = val(step.nextText); if (nt) return nt; if (step.must && !step.must(c)) return step.mustText; if (step.do === 'click') return 'Press it for me'; if (step.do === 'move') return 'Skip this step'; if (step.do === 'change' && !step.changed) return 'Keep it, next'; return i === T.steps.length - 1 ? 'Finish' : 'Next'; };
  const primary = () => step.do === 'look' || step.changed || (step.must && step.must(c) && step.changed);
  function draw() {
    const L = T.steps, k = i + 1, tell = card.dataset.lost ? '<p class="gd-lost">This part is not on the screen right now. Press Next to go on.</p>' : step.do === 'click' ? '<p class="gd-do">Press the lit button.</p>' : step.do === 'change' ? '<p class="gd-do">Your turn: choose, then press Next.</p>' : step.do === 'move' ? '<p class="gd-do">Your turn.</p>' : '';
    card.innerHTML = `<div class="gd-h"><span class="gd-c">${k} of ${L.length}</span><span class="gd-dots" aria-hidden="true">${L.map((_, j) => `<i class="${j < i ? 'p' : j === i ? 'n' : ''}"></i>`).join('')}</span><button class="p-icon-btn gd-x" data-g="quit" aria-label="Leave the guide">${icon('x')}</button></div>
      <h3 id="gd-t">${esc(step.t)}</h3><p id="gd-x">${esc(val(step.x))}</p>${tell}<div class="gd-a">${i > 0 && trail.length > 1 ? '<button class="p-btn ghost" data-g="back">Back</button>' : ''}<button class="p-btn ${primary() ? 'primary' : 'ghost'}" data-g="next">${esc(nextLabel())}</button></div>`;
    lastBox = '';
  }
  function refresh() { const b = card.querySelector('[data-g="next"]'); if (!b || !step) return; const t = nextLabel(); if (b.textContent !== t) b.textContent = t; b.className = 'p-btn ' + (primary() ? 'primary' : 'ghost'); const x = card.querySelector('#gd-x'), v = val(step.x); if (x && x.textContent !== v) x.textContent = v; }
  function box() { els = els.filter(visible); if (!els.length) return null; const R = els.map((e) => e.getBoundingClientRect()); const l = Math.min(...R.map((r) => r.left)), t = Math.min(...R.map((r) => r.top)), r = Math.max(...R.map((q) => q.right)), b = Math.max(...R.map((q) => q.bottom)); return { l: Math.max(2, l - PAD), t: Math.max(2, t - PAD), r: Math.min(innerWidth - 2, r + PAD), b: Math.min(floor(), b + PAD) }; }
  // On a phone the bar at the bottom covers the page: the light stops above it.
  function floor() { const bar = document.querySelector('.p-rail'); return innerWidth <= 640 && bar && els[0] && !bar.contains(els[0]) ? bar.getBoundingClientRect().top - 4 : innerHeight - 2; }
  function place() {
    const B = box(), key = B ? [B.l, B.t, B.r, B.b, innerWidth, innerHeight, card.offsetHeight].map(Math.round).join() : 'none' + innerWidth + innerHeight; if (key === lastBox) return; lastBox = key;
    const set = (e, x, y, w, h) => { e.style.cssText = `left:${x}px;top:${y}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px`; };
    if (!B || B.b <= B.t) { set(hole, innerWidth / 2, innerHeight / 2, 0, 0); set(blocks[0], 0, 0, innerWidth, innerHeight); blocks.slice(1).forEach((b) => set(b, 0, 0, 0, 0)); ring.style.opacity = 0; return placeCard(null); }
    set(hole, B.l, B.t, B.r - B.l, B.b - B.t); set(ring, B.l, B.t, B.r - B.l, B.b - B.t); ring.style.opacity = 1;
    set(blocks[0], 0, 0, innerWidth, B.t); set(blocks[1], 0, B.b, innerWidth, innerHeight - B.b); set(blocks[2], 0, B.t, B.l, B.b - B.t); set(blocks[3], B.r, B.t, innerWidth - B.r, B.b - B.t);
    ring.classList.toggle('press', step.do === 'click'); placeCard(B);
  }
  // The card goes beside the light, never over it when there is room anywhere.
  function placeCard(B) {
    const w = card.offsetWidth, h = card.offsetHeight, g = 14, W = innerWidth, H = innerHeight, cl = (v, a, b) => Math.max(a, Math.min(b, v)); let x = (W - w) / 2, y = (H - h) / 2, side = '';
    if (B) {
      const cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2;
      if (W > 640 && B.r + g + w < W - 8) { side = 'r'; x = B.r + g; y = cl(cy - h / 2, 10, H - h - 10); }
      else if (W > 640 && B.l - g - w > 8) { side = 'l'; x = B.l - g - w; y = cl(cy - h / 2, 10, H - h - 10); }
      else if (B.b + g + h < H - 8) { side = 'b'; x = cl(cx - w / 2, 10, W - w - 10); y = B.b + g; }
      else if (B.t - g - h > 8) { side = 't'; x = cl(cx - w / 2, 10, W - w - 10); y = B.t - g - h; }
      else { x = cl(cx - w / 2, 10, W - w - 10); y = H - B.t > B.b ? floor() - h - 8 : 10; }
    }
    card.dataset.side = side; card.style.left = x + 'px'; card.style.top = y + 'px';
    if (B && side) card.style.setProperty('--ar', (side === 'r' || side === 'l' ? cl((B.t + B.b) / 2 - y, 16, h - 16) : cl((B.l + B.r) / 2 - x, 16, w - 16)) + 'px');
  }
  const forward = () => { const was = step; if (forward.of === was) return; forward.of = was; clearTimeout(forward.t); forward.t = setTimeout(() => { forward.of = null; if (step === was) enter(i + 1, 1); }, 160); };
  function next() {
    if (!step) return;
    if (step.must && !step.must(c)) { step.help(c); step.changed = true; lastBox = ''; return; }
    if (step.do === 'click' && !(step.pass && step.pass(c)) && els[0]) { if (els[0].disabled) return enter(i + 1, 1); els[0].click(); return; }   // our own click listener moves on
    enter(i + 1, 1);
  }
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]'); if (!b) return; const a = b.dataset.g; if (a !== 'quit' && Date.now() < calm) return;
    if (a === 'quit') quit(); if (a === 'next') next();
    if (a === 'back') { trail.pop(); const k = trail.pop() ?? 0; enter(k, 1); }
    if (a === 'end') stop(); if (a === 'nexttour') start(b.dataset.id);
  });
  // What the person does in the lit place. The app handles the press itself; the guide only listens.
  document.addEventListener('click', (e) => {
    if (!step || root.contains(e.target)) return; const hit = els.some((x) => x.contains(e.target)); if (!hit) return;
    if (step.do === 'click') { if (els[0].disabled) return; forward(); }
    if (step.do === 'look' && e.target.closest('button')) forward();
    if (step.do === 'change' && step.click && e.target.closest(step.click)) { step.changed = true; }
  }, true);
  document.addEventListener('change', (e) => { if (step && step.do === 'change' && els.some((x) => x.contains(e.target))) { step.changed = true; lastBox = ''; } }, true);
  blocks.forEach((b) => b.addEventListener('click', () => { if (root.classList.contains('end')) return stop(); card.classList.remove('nudge'); ring.classList.remove('nudge'); void card.offsetWidth; card.classList.add('nudge'); ring.classList.add('nudge'); }));
  addEventListener('resize', () => { lastBox = ''; if (step) { moved = false; if (els[0]) bring(els[0]); place(); } else if (!root.hidden) placeCard(null); });
  addEventListener('scroll', () => { if (step) place(); }, { capture: true, passive: true });
  // While a tour runs, single-key shortcuts stay quiet (they would jump to another page) and Esc leaves the guide.
  addEventListener('keydown', (e) => {
    if (!hub.hidden) { if (e.key === 'Escape') { e.stopImmediatePropagation(); if (hub.classList.contains('must')) hub.querySelector('[data-f="quick"]').click(); else closeHub(); } if (e.key === 'Tab') trap(e, hub); else if (e.key.length === 1 && e.key !== ' ') e.stopImmediatePropagation(); return; }
    if (root.hidden || document.querySelector('#battle, #party')) return;
    if (e.key === 'Escape') { e.stopImmediatePropagation(); return root.classList.contains('end') ? stop() : quit(); }
    if (!/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && ((e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey) || /^Arrow|Home|End/.test(e.key))) e.stopImmediatePropagation();
  }, true);
  function trap(e, box) { const F = [...box.querySelectorAll('button')].filter((x) => !x.disabled && x.offsetParent), a = F[0], z = F[F.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }

  // ---------- once, right before the first fight you play yourself: the buttons ----------
  function firstFight(names) {
    if (S.fight) return Promise.resolve(); S.fight = true; save(); stop();
    const touch = matchMedia('(pointer: coarse)').matches, rows = touch
      ? [['Arrows', 'walk'], ['Attack', 'hit him'], ['Block', 'hold it while he swings'], ['Dodge', 'jump away from his special'], ['The violet button', 'your own special move']]
      : [['A  D', 'walk (or the arrow keys)'], ['J', 'hit him (or Space)'], ['K', 'hold to block while he swings'], ['L', 'dodge his special'], ['I', 'your own special move']];
    return new Promise((res) => {
      hub.innerHTML = `<div class="gd-panel small"><h2 id="gdh-t">Your first fight</h2><p class="gd-sub">${esc(names || '')} Bring his health down before yours runs out.</p><div class="gd-keys">${rows.map(([k, t]) => `<kbd>${k}</kbd><span>${t}</span>`).join('')}</div>
        <p class="small">Too fast? At the top of the fight you can let the computer fight for you, or skip to the result.</p><div class="gd-foot"><button class="p-btn primary" data-f="go">${icon('shield')}Start the fight</button></div></div>`;
      hub.hidden = false; const b = hub.querySelector('[data-f]'), end = () => { hub.hidden = true; hub.removeEventListener('click', on); mo.disconnect(); res(); }, on = (e) => { if (e.target.closest('[data-f]')) end(); };
      const mo = new MutationObserver(() => { if (hub.hidden) { mo.disconnect(); hub.removeEventListener('click', on); res(); } }); mo.observe(hub, { attributes: true, attributeFilter: ['hidden'] });
      hub.addEventListener('click', on); b.focus({ preventScroll: true });
    });
  }
  // He attacks one of your pieces: say so, and let the person choose. Resolves { quick, never }.
  function attacked({ his, yours, sq, game }) {
    stop(); const what = game === 'fight' ? 'a fight' : game === 'party' ? 'a minigame' : 'a fight or a minigame';
    return new Promise((res) => {
      hub.innerHTML = `<div class="gd-panel small"><h2 id="gdh-t">He attacks your ${esc(yours)} on ${esc(sq)}</h2><p class="gd-sub">His ${esc(his)} wants that square. ${what.charAt(0).toUpperCase() + what.slice(1)} decides it: win, and your ${esc(yours)} stays.</p>
        <label class="gd-ask"><input type="checkbox" data-never> Do not ask again (you can turn this back on under Game type)</label>
        <div class="gd-foot"><button class="p-btn ghost" data-f="quick">Just give me the result</button><button class="p-btn primary" data-f="go">${icon('shield')}Defend it</button></div></div>`;
      const from = Date.now() + 450; hub.hidden = false; hub.classList.add('must');
      const on = (e) => { const b = e.target.closest('[data-f]'); if (!b || Date.now() < from) return; const never = hub.querySelector('[data-never]').checked; hub.hidden = true; hub.classList.remove('must'); hub.removeEventListener('click', on); res({ quick: b.dataset.f === 'quick', never }); };
      hub.addEventListener('click', on); hub.querySelector('[data-f="go"]').focus({ preventScroll: true });
    });
  }
  return { attacked, open: () => openHub(false), welcome: () => { if (!S.seen) openHub(true); }, page: (s) => start(PAGE[s] === 'first' && c.battle.mode !== 'off' ? 'battle' : PAGE[s] || 'first'), start, stop, firstFight, get state() { return { tour: T && T.id, i, step, S, hub: !hub.hidden }; } };
}
