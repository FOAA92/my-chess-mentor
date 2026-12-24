// My Chess Mentor: Progress section. Today (goal, streak, week), Mini-games (board sight), Badges, Family
// (who is playing, kids mode, daily goal). Mini-games run on the main board, 60 seconds each, best score kept.
import { year } from './archive.js';
import * as Pr from './progress.js';

const F = 'abcdefgh';
const sq = (f, r) => F[f] + (r + 1), fr = (s) => [F.indexOf(s[0]), +s[1] - 1];
const rnd = (n) => Math.floor(Math.random() * n);
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const kn = (s) => { const [f, r] = fr(s); return KN.map(([a, b]) => [f + a, r + b]).filter(([a, b]) => a >= 0 && a < 8 && b >= 0 && b < 8).map(([a, b]) => sq(a, b)); };
function fenOf(m) { const rows = []; for (let r = 7; r >= 0; r--) { let row = '', e = 0; for (let f = 0; f < 8; f++) { const p = m[sq(f, r)]; if (p) { if (e) row += e; e = 0; row += p; } else e++; } if (e) row += e; rows.push(row); } return rows.join('/') + ' w - - 0 1'; }
const pawnHits = (m) => { const out = new Set(); Object.entries(m).forEach(([s, p]) => { if (p === 'p') { const [f, r] = fr(s); [[f - 1, r - 1], [f + 1, r - 1]].forEach(([a, b]) => { if (a >= 0 && a < 8 && b >= 0) out.add(sq(a, b)); }); } }); return out; };

export const GAMES = [
  { id: 'coords', name: 'Coordinates', why: 'A square name appears: tap that square. Fast board sight makes every other skill faster.',
    steps: ['A square name appears above the board, for example e4.', 'Tap that square on the board. The board is sometimes shown from Black\'s side: read the letters and numbers on the edge.', 'Right: 1 point and the next square comes at once. Wrong: the square you tapped is named, and you try again.'], goal: [15, 25, 35] },
  { id: 'knight', name: 'Knight route', why: 'Take the knight to the target. Never land on a square a black pawn attacks (red).',
    steps: ['Your white knight must reach the glowing target square.', 'Tap a dot to jump the knight there. Red squares are attacked by black pawns: you cannot land on them.', 'Reach the target in the fewest moves for 2 points (1 point with extra moves). The clock stops while you read the result; press Next.'], goal: [6, 10, 14] },
  { id: 'forks', name: 'Find the fork', why: 'Tap the square where the white knight attacks two or more of king, queen and rooks at once.',
    steps: ['A fork is one move that attacks two pieces at once: the opponent can save only one.', 'Find the square where the white knight would attack two or more of the black king, queen and rooks. That square must not be attacked by a black pawn.', 'Tap it. Right: 1 point. Wrong: try again; after two misses the answer is shown. The clock stops while you read the result; press Next.'], goal: [4, 7, 10] },
];

export function createProgressUI(x) {
  const { board, $, esc, icon, toast, caption, profiles, switchProfile, applyKids, yearData, boardIntoView } = x;
  const S = { tab: 'today', G: null };
  const el = () => $('#s-progress');

  function draw() {
    const TABS = [['today', 'Today'], ['games', 'Mini-games'], ['year', 'Your year'], ['badges', 'Badges'], ['family', 'Family']];
    const st = Pr.state(), s = Pr.streak(), t = Pr.today(), w = Pr.week(), mx = Math.max(st.goal, ...w.map((d) => d.pts));
    let body = '';
    if (S.tab === 'today') body = `<div class="card"><span class="p-micro">Today</span><h2>${t} of ${st.goal} points${t >= st.goal ? ' · goal met' : ''}</h2>
      <div class="p-meter"><i style="width:${Math.min(100, t / st.goal * 100).toFixed(2)}%"></i></div>
      <div class="facts" style="margin-top:10px"><span>Streak <b>${s} day${s === 1 ? '' : 's'}</b></span><span>Streak freezes <b>${st.freezes} of 2</b></span><span>Badges <b>${Object.keys(st.badges).length} of ${Pr.BADGES.length}</b></span></div>
      <p class="small">Points come only from real practice: puzzle solved ${Pr.POINTS.puzzle}, opening line played cleanly ${Pr.POINTS.line}, Academy task ${Pr.POINTS.task}, lesson finished ${Pr.POINTS.lesson}, game of 10 moves or more ${Pr.POINTS.game} (win +${Pr.POINTS.win}), game reviewed ${Pr.POINTS.review}, mini-game point ${Pr.POINTS.mini}. Every 7 days of streak earns a freeze (2 at most); a freeze saves the streak on a day you miss.</p></div>
      <div class="card"><span class="p-micro">This week</span><div class="wk">${w.map((d) => `<div class="wkd${d.pts >= st.goal ? ' met' : ''}${d.frozen ? ' fz' : ''}"><i style="height:${mx ? (d.pts / mx * 100).toFixed(2) : 0}%"></i><b>${d.pts}</b><span>${esc(d.d)}${d.frozen ? ' (freeze)' : ''}</span></div>`).join('')}</div></div>`;
    if (S.tab === 'games') body = S.G ? gameCard() : GAMES.map((g) => `<div class="card"><div class="oset-h"><div><span class="p-micro">60 seconds</span><h3>${esc(g.name)}</h3><p class="small">${esc(g.why)}</p></div><div class="oset-n"><b>${Pr.bestOf(g.id)}</b><span class="small">your best</span></div></div><div class="acts"><button class="p-btn primary" data-a="go" data-v="${g.id}">${icon('play')}Play</button></div></div>`).join('');
    if (S.tab === 'year') body = yearHtml(st);
    if (S.tab === 'badges') body = `<div class="card"><span class="p-micro">${Object.keys(st.badges).length} of ${Pr.BADGES.length} badges</span><div class="badges">${Pr.BADGES.map((b) => `<div class="bdg${st.badges[b.id] ? ' on' : ''}">${icon(st.badges[b.id] ? 'check' : 'lock')}<b>${esc(b.name)}</b><span>${esc(b.why)}</span>${st.badges[b.id] ? `<span class="small">${new Date(st.badges[b.id]).toLocaleDateString()}</span>` : ''}</div>`).join('')}</div></div>`;
    if (S.tab === 'family') { const P = profiles();
      body = `<div class="card"><span class="p-micro">Who is playing?</span><p class="small">Each person has a profile with their own progress, games and settings. Switching reloads the app.</p><div class="acts">${P.list.map((p) => `<button class="p-btn ${p.id === P.active ? 'primary' : 'ghost'}" data-a="prof" data-v="${esc(p.id)}" ${p.id === P.active ? 'aria-pressed="true"' : ''}>${icon('user')}${esc(p.name)}</button>`).join('')}</div><p class="small">Add or rename profiles in Profiles and data.</p></div>
      <div class="card"><span class="p-micro">Kids mode for this profile</span><div class="togrow"><button class="p-toggle" role="switch" data-a="kids" aria-checked="${!!st.kids}" aria-label="Kids mode"></button><span>Simpler app: hides My patterns and Playbooks, and keeps Play, Academy, Train, Review and the mini-games. The Academy starts with the pieces.</span></div></div>
      <div class="card"><span class="p-micro">Daily goal for this profile</span><div class="acts">${[10, 20, 40, 60].map((n) => `<button class="p-btn ${st.goal === n ? 'primary' : 'ghost'}" data-a="goal" data-v="${n}">${n} points</button>`).join('')}</div><p class="small">10 is a few puzzles; 20 is about a lesson; 40 and 60 are for serious days.</p></div>`; }
    el().innerHTML = `<div class="p-tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${n}</button>`).join('')}</div>${body}`;
    if (!S.G) { board.set({ fen: 'start' }); caption(''); }
  }

  // ---------------- your year (numbers: js/archive.js year()) ----------------
  function yearHtml(st) {
    if (!S.yd) { yearData().then((d) => { S.yd = d; if (S.tab === 'year' && !el().hidden) draw(); }).catch(() => { S.yd = { online: [], own: [] }; if (S.tab === 'year' && !el().hidden) draw(); }); return '<div class="card"><p class="small">Adding up your year.</p></div>'; }
    const now = new Date().getFullYear(), src = S.ysrc || (S.yd.online.length ? 'online' : 'own'), G = S.yd[src], ys = [...new Set([now, ...S.yd.online.concat(S.yd.own).map((g) => new Date(g.t * 1000).getFullYear()), ...Object.keys(st.days).map((k) => +k.slice(0, 4))])].sort((a, b) => b - a), y = ys.includes(S.y) ? S.y : now, Y = year(y, G, st.days, st.goal, st.used), mx = Math.max(1, ...Y.months), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], p2 = (v) => (v * 100).toFixed(2) + '%';
    const fact = (t, b, s) => `<div class="card pt-card" data-nowin><span class="p-micro">${t}</span><b class="mono">${b}</b><span class="small">${s}</span></div>`;
    return `<div class="card" data-win-title="Your year"><span class="p-micro">Your year in chess</span><h2>${y}</h2><div class="fields"><select class="sel" id="yr" aria-label="Year">${ys.map((v) => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select><select class="sel" id="ysrc" aria-label="Games"><option value="online" ${src === 'online' ? 'selected' : ''}>Your online games</option><option value="own" ${src === 'own' ? 'selected' : ''}>Games in this app</option></select></div>
      ${Y.n ? `<div class="yrb" role="img" aria-label="Games for each month: ${Y.months.map((n, i) => `${M[i]} ${n}`).join(', ')}">${Y.months.map((n, i) => `<div><b>${n || ''}</b><i style="height:${(n / mx * 100).toFixed(2)}%"></i><span>${M[i]}</span></div>`).join('')}</div>` : `<p class="empty">${src === 'online' ? 'No online games for this year here. Download them under My patterns.' : 'No finished games in this app this year.'}</p>`}</div>
      <div class="pt-cards">${Y.n ? fact('Games', Y.n, `${Y.W} won, ${Y.D} drawn, ${Y.L} lost`) + fact('Score', p2(Y.score), `best run: ${Y.winRun} won in a row`) + (Y.bestWin ? fact('Best win', Y.bestWin.op, `against ${esc(Y.bestWin.opn)}`) : '') + (Y.longest ? fact('Longest game', Math.ceil(Y.longest.plies / 2), `moves, against ${esc(Y.longest.opn)}`) : '') + (Y.white && Y.white.name ? fact('As White', p2(Y.white.score), `${esc(Y.white.name)}, ${Y.white.n} game${Y.white.n === 1 ? '' : 's'}`) : '') + (Y.black && Y.black.name ? fact('As Black', p2(Y.black.score), `${esc(Y.black.name)}, ${Y.black.n} game${Y.black.n === 1 ? '' : 's'}`) : '') + (Y.rival && Y.rival.n > 1 ? fact('Most games against', Y.rival.n, `${esc(Y.rival.name)}, you scored ${p2(Y.rival.score)}`) : '') : ''}${fact('Practice days', Y.days, `${Y.points} points in this app`)}${fact('Longest streak', Y.streak, 'days in a row at your daily goal')}</div>`;
  }
  // ---------------- mini-games ----------------
  // Medals: bronze, silver and gold scores for 60 seconds. Reaching bronze is a win.
  const MEDAL = ['bronze', 'silver', 'gold'];
  function medalOf(g, sc) { let m = -1; g.goal.forEach((v, i) => { if (sc >= v) m = i; }); return m; }
  function gameCard() {
    const G = S.G, GM = GAMES.find((g) => g.id === G.id), left = Math.max(0, Math.ceil(((G.fb ? G.left : G.end - Date.now())) / 1000));
    const nextId = GAMES[(GAMES.findIndex((g) => g.id === G.id) + 1) % GAMES.length].id;
    if (G.intro) return `<div class="card"><span class="p-micro">${esc(GM.name)} · 60 seconds · your best ${Pr.bestOf(G.id)}</span><h2>How to play</h2>
      <ol class="mg-steps">${GM.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      <p class="small">Medals: bronze ${GM.goal[0]}, silver ${GM.goal[1]}, gold ${GM.goal[2]} points. Bronze or better is a win.</p>
      <div class="acts"><button class="p-btn primary" data-a="begin">${icon('play')}Start</button><button class="p-btn ghost" data-a="quit">Back</button></div></div>`;
    if (G.over) { const m = medalOf(GM, G.score), won = m >= 0;
      return `<div class="card mg-result ${won ? 'win' : 'lose'}"><span class="p-micro">${esc(GM.name)} · time is up</span>
        <h2>${won ? `You win: ${MEDAL[m]}` : 'Not this time'}</h2>
        <p class="lead">Score <b>${G.score}</b>${G.record ? ' · new personal best' : ` · your best ${Pr.bestOf(G.id)}`}.</p>
        <p class="small">${m < 2 ? `Next medal (${MEDAL[m + 1]}): ${GM.goal[m + 1]} points, ${GM.goal[m + 1] - G.score} more.` : 'Gold: the top medal. Beat your best next time.'}</p>
        <div class="acts"><button class="p-btn primary" data-a="go" data-v="${nextId}">Next mini-game ${icon('chev')}</button><button class="p-btn accent-outline" data-a="go" data-v="${G.id}">Play again</button><button class="p-btn ghost" data-a="quit">All mini-games</button></div></div>`; }
    if (G.fb) return `<div class="card mg-result ${G.fb.ok ? 'win' : 'lose'}"><span class="p-micro">${esc(GM.name)} · clock paused · ${left} s left · score ${G.score}</span>
      <h2>${G.fb.ok ? 'Correct' : 'Missed'}</h2><p class="lead">${esc(G.fb.text)}</p>
      <div class="acts"><button class="p-btn primary" data-a="next">Next ${icon('chev')}</button><button class="p-btn ghost" data-a="quit">Stop</button></div></div>`;
    return `<div class="card"><span class="p-micro">${esc(GM.name)} · best ${Pr.bestOf(G.id)}</span>
      ${`<h2 class="mg-ask">${G.id === 'coords' ? `Tap <b>${G.target}</b>` : G.id === 'knight' ? `Knight to <b>${G.target}</b>` : 'Where is the fork?'}</h2><div class="facts"><span>Time <b id="mgT">${left} s</b></span><span>Score <b>${G.score}</b></span>${G.id === 'knight' ? `<span>Moves <b>${G.moves}</b> (fewest ${G.par})</span>` : ''}</div>${G.ok ? `<div class="fb">${esc(G.ok)}</div>` : ''}${G.msg ? `<div class="fb warn">${esc(G.msg)}</div>` : ''}<div class="acts"><button class="p-btn ghost" data-a="quit">Stop</button></div>`}</div>`;
  }
  function start(id) {   // the how-to-play card first; Start begins the clock
    clearInterval(S.tick); S.G = { id, score: 0, over: false, intro: true, msg: '', flip: id === 'coords' && Math.random() < 0.5 };
    draw(); board.set({ fen: '8/8/8/8/8/8/8/8 w - - 0 1', flip: false }); caption('');
  }
  function begin() {
    const G = S.G; G.intro = false; G.end = Date.now() + 60000;
    next(); draw(); boardIntoView();
    S.tick = setInterval(() => { const G = S.G; if (!G || G.over || G.fb) return; if (Date.now() >= G.end) return finish(); const t = $('#mgT'); if (t) t.textContent = Math.ceil((G.end - Date.now()) / 1000) + ' s'; }, 250);
  }
  function finish() {
    const G = S.G; clearInterval(S.tick); G.over = true; G.record = Pr.best(G.id, G.score);
    if (G.score) window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'mini', n: G.score } }));
    draw(); drawBoard();
  }
  // Pause the clock and show the result of this round, with a Next button.
  function feedback(ok, text) { const G = S.G; G.left = G.end - Date.now(); G.fb = { ok, text }; draw(); drawBoard(); }
  function resume() { const G = S.G; G.end = Date.now() + G.left; G.fb = null; G.tries = 0; next(); draw(); }
  function next() {
    const G = S.G; G.msg = ''; G.tries = 0;
    if (G.id === 'coords') { let t; do { t = sq(rnd(8), rnd(8)); } while (t === G.target); G.target = t; G.m = {}; }
    if (G.id === 'knight') {
      for (;;) { const m = {}; const from = sq(rnd(8), rnd(8)); for (let i = 0; i < 3; i++) { const p = sq(rnd(8), 1 + rnd(6)); if (p !== from) m[p] = 'p'; }
        const bad = pawnHits(m), to = sq(rnd(8), rnd(8)); if (to === from || m[to] || bad.has(to) || bad.has(from)) continue;
        const seen = { [from]: 0 }, q = [from]; while (q.length) { const c = q.shift(); kn(c).forEach((s) => { if (!(s in seen) && !m[s] && !bad.has(s)) { seen[s] = seen[c] + 1; q.push(s); } }); }
        if (!(to in seen) || seen[to] < 2) continue; m[from] = 'N'; Object.assign(G, { m, at: from, target: to, par: seen[to], moves: 0, bad: [...bad] }); break; }
    }
    if (G.id === 'forks') {
      for (;;) { const m = {}, n = sq(rnd(8), rnd(8)); m[n] = 'N'; const t = kn(n)[rnd(kn(n).length)], hits = kn(t).filter((s) => s !== n); if (hits.length < 2) continue;
        const pick = hits.sort(() => Math.random() - 0.5).slice(0, 2); m[pick[0]] = 'k'; m[pick[1]] = Math.random() < 0.5 ? 'q' : 'r';
        for (let i = 0; i < 2; i++) { const s = sq(rnd(8), rnd(8)); if (!m[s]) m[s] = 'pbn'[rnd(3)]; }
        // the fork square must be safe from black pawns, and every correct square is accepted
        const bad = pawnHits(m), good = kn(n).filter((s) => !m[s] || m[s] === m[s].toLowerCase()).filter((s) => !bad.has(s) && kn(s).filter((z) => ['k', 'q', 'r'].includes(m[z])).length >= 2);
        if (!good.length || !m[pick[0]]) continue; Object.assign(G, { m, at: n, good }); break; }
    }
    drawBoard();
  }
  function drawBoard() {
    const G = S.G; if (!G) return;
    if (G.id === 'coords') { board.set({ fen: '8/8/8/8/8/8/8/8 w - - 0 1', flip: G.flip, hl: G.over ? [] : [], wrong: G.miss ? [G.miss] : [] }); caption(G.over ? '' : `<span class="k">Tap ${G.target}</span>You see the board from ${G.flip ? 'Black' : 'White'}'s side.`); }
    if (G.id === 'knight') { board.set({ fen: fenOf(G.m), hl: [G.target], wrong: G.bad, dots: G.over ? [] : kn(G.at).filter((s) => !G.m[s] || G.m[s] === 'N') }); caption(G.over ? '' : `<span class="k">Knight to ${G.target}</span>Red squares are attacked by black pawns.`); }
    if (G.id === 'forks') { board.set({ fen: fenOf(G.m), dots: G.over || G.fb ? G.good : [], wrong: G.miss ? [G.miss] : [] }); caption(G.over ? '' : '<span class="k">Find the fork</span>Tap where the white knight should jump.'); }
  }
  function tap(s) {
    const G = S.G; if (!G || G.over || G.intro || G.fb) return;
    if (G.id === 'coords') { if (s === G.target) { G.score++; G.miss = null; G.ok = `Correct: ${s}.`; next(); } else { G.miss = s; G.ok = ''; G.msg = `That was ${s}. Find ${G.target}.`; drawBoard(); } return draw(), drawBoard(); }
    if (G.id === 'knight') {
      if (!kn(G.at).includes(s) || (G.m[s] && G.m[s] !== 'N')) return;
      if (G.bad.includes(s)) { G.msg = `${s} is attacked by a pawn. Pick another square.`; return draw(), drawBoard(); }
      delete G.m[G.at]; G.m[s] = 'N'; G.at = s; G.moves++;
      if (s === G.target) { const best = G.moves <= G.par; G.score += best ? 2 : 1; return feedback(true, best ? `Target reached in ${G.moves} moves, the fewest possible: +2.` : `Target reached in ${G.moves} moves; the fewest was ${G.par}: +1.`); }
      return draw(), drawBoard();
    }
    if (G.id === 'forks') {
      const big = (z) => kn(z).filter((q) => ['k', 'q', 'r'].includes(G.m[q])).map((q) => ({ k: 'king', q: 'queen', r: 'rook' }[G.m[q]] + ' on ' + q));
      if (G.good.includes(s)) { G.score++; G.miss = null; return feedback(true, `From ${s} the knight attacks the ${big(s).join(' and the ')}: a fork. +1.`); }
      G.miss = s; G.tries = (G.tries || 0) + 1;
      if (G.tries >= 2) return feedback(false, `The fork was on ${G.good.join(' or ')}: from there the knight attacks the ${big(G.good[0]).join(' and the ')}. No point this time.`);
      G.msg = 'No fork from there. Look for a square that hits two big pieces. One more try.'; drawBoard(); return draw(), drawBoard();
    }
  }

  el().addEventListener('change', (e) => { if (e.target.id === 'yr') { S.y = +e.target.value; draw(); } if (e.target.id === 'ysrc') { S.ysrc = e.target.value; draw(); } });
  el().addEventListener('click', (e) => {
    const b = e.target.closest('[data-a],[data-tab]'); if (!b) return;
    if (b.dataset.tab) { S.tab = b.dataset.tab; if (S.G && !S.G.over) { clearInterval(S.tick); } S.G = null; return draw(); }
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'go') return start(v);
    if (a === 'begin') return begin();
    if (a === 'next') return resume();
    if (a === 'quit') { clearInterval(S.tick); S.G = null; return draw(); }
    if (a === 'goal') { Pr.setGoal(+v); return draw(); }
    if (a === 'kids') { Pr.setKids(!Pr.state().kids); applyKids(); return draw(); }
    if (a === 'prof') return switchProfile(v, (t) => toast(t, 'warn'));
  });
  return { draw, tap, stop() { clearInterval(S.tick); S.G = null; S.yd = null; }, state: () => S };
}
