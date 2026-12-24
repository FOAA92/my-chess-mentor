// My Chess Mentor: My patterns (P6). Your chess.com games as a tool: one filter bar (date range, compare with the
// period before, time control, rated, colour, opponent strength) drives every panel. Click any row to see the games
// behind it, open one in Review, or jump to the lesson or drill that fixes the leak.
import * as Data from './patterns_data.js';
import * as S from './patterns_stats.js';
import { winPct } from './engine.js';
import { createOpponent } from './opponent.js';

const KEY = 'mcm.patterns.v1';
const p2 = (x) => (x * 100).toFixed(2) + '%', sgn = (x) => (x >= 0 ? '+' : '') + (x * 100).toFixed(2);
const fmtDate = (t) => new Date(t * 1000).toLocaleDateString('en-CA');
const TCN = { bullet: 'Bullet (under 3 min)', blitz: 'Blitz (3 to under 10 min)', rapid: 'Rapid (10 min or more)', daily: 'Daily (days per move)' };

export function createPatterns(x) {
  const { board, $, esc, icon, caption, toast, evalBar, engine, getUser, setUser, openReview, openLesson, openTrain } = x;
  const el = () => $('#s-patterns');
  const st = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })();
  const P = { f: Object.assign({}, S.DEFAULTS, st.f || {}, { drill: [] }), dim: st.dim || 'opp', ocol: 'w', omode: 'names', plies: 4, omin: 5, open: null, rx: 'date',
    recs: null, user: null, sync: null, scan: null, scanMap: new Map(), listN: 30, fen: 'start' };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ f: { ...P.f, drill: [] }, dim: P.dim, view: P.view })); } catch (e) { /* ignore */ } };
  P.view = st.view || 'me';
  const opp = createOpponent({ $, esc, icon, toast, myRecs: () => P.recs, myUser: () => P.user || getUser(), importLines: x.importLines, playPersona: x.playPersona, engine, openTrain, openReview, setFen: (f) => { P.fen = f; }, redraw: () => draw() });
  const tabs = () => `<div class="steps"><div class="p-tabs" role="tablist" aria-label="My patterns">${[['me', 'My games'], ['opp', 'Opponent']].map(([k, t]) => `<button role="tab" data-a="view" data-v="${k}" aria-selected="${P.view === k}">${t}</button>`).join('')}</div></div>`;

  async function loadAll() {
    P.user = (getUser() || '').toLowerCase(); if (!P.user) { P.recs = []; return; }
    try { P.recs = S.annotate(await Data.load(P.user)); P.months = await Data.months(P.user); (await Data.scans(P.user)).forEach((r) => P.scanMap.set(r.id, r)); }
    catch (e) { P.recs = []; P.err = 'This browser blocked its local database (private mode?), so My patterns cannot store games here.'; }
  }
  async function doSync() {
    const u = (el().querySelector('#pt-user') || {}).value, site = (el().querySelector('#pt-site') || {}).value; if (u) { setUser(Data.fullUser(u, site)); }
    P.user = (getUser() || '').toLowerCase(); if (!P.user) return toast('Type your username first.', 'warn');
    const li = Data.isLichess(P.user);
    P.sync = { done: 0, total: 0, added: 0, stop: false, li, msg: li ? 'Asking Lichess for your games...' : 'Asking chess.com for your monthly archives...' }; draw();
    try {
      const r = await Data.sync(P.user, (d, t, a) => { Object.assign(P.sync, { done: d, total: t, added: a, msg: li ? `${t ? `${d} of about ${t}` : d} games read (other variants and games against the computer are skipped).` : `Month ${d} of ${t} downloaded, one at a time.` }); draw(); }, () => P.sync.stop);
      toast(r.stopped ? `Stopped. ${r.added} games saved so far; Update continues where it stopped.` : r.lichess ? `Up to date: ${r.added} new Lichess games.` : `Up to date: ${r.added} games read from ${r.months} months.`, 'check');
    } catch (e) { toast(e.message, 'warn'); }
    P.sync = null; await loadAll(); draw();
  }

  // ---------- engine scan: your big mistakes in a sample of games, sorted by type ----------
  async function scan(n) {
    const todo = cur().filter((r) => !P.scanMap.has(r.id)).sort((a, b) => b.t - a.t).slice(0, n);
    if (!todo.length) return toast('Every game in this filter is already scanned.', 'check');
    P.scan = { i: 0, n: todo.length, stop: false, t0: performance.now() }; draw();
    for (const r of todo) {
      if (P.scan.stop) break;
      const pgn = await Data.pgnOf(P.user, r.id), res = await scanGame(pgn, r.col);
      if (res) { const rec = { id: r.id, ...res }; P.scanMap.set(r.id, rec); await Data.saveScan(P.user, rec); }
      P.scan.i++; draw();
    }
    if (P.scan.i) P.rate = (performance.now() - P.scan.t0) / 1000 / P.scan.i;
    P.scan = null; draw();
  }
  async function scanGame(pgn, me) {
    const g = new Chess(); if (!g.load_pgn(pgn, { sloppy: true })) return null;
    const h = g.history({ verbose: true }), w = new Chess(), fens = [w.fen()];
    h.forEach((m) => { w.move(m.san); fens.push(w.fen()); });
    const ev = [];
    for (let i = 0; i < fens.length; i++) {
      const t = new Chess(fens[i]);
      if (t.in_checkmate()) { ev.push({ wp: t.turn() === 'w' ? 0 : 100, mate: true }); continue; }
      if (t.in_draw() || t.in_stalemate()) { ev.push({ wp: 50 }); continue; }
      const r = await engine.analyse(fens[i], { depth: 9 }), l = r.lines[0];
      ev.push({ wp: winPct(l), l });
    }
    const side = (v) => (me === 'w' ? v : 100 - v), out = { blunders: 0, kinds: {}, phases: {} };
    h.forEach((m, i) => {
      if (m.color !== me) return;
      const before = side(ev[i].wp), after = side(ev[i + 1].wp); if (before - after < 20) return;
      const nl = ev[i + 1].l, next = nl && nl.pv && nl.pv[0];
      let kind = 'other';
      if ((nl && nl.kind === 'mate' && side(winPct(nl)) === 0) || (ev[i + 1].mate && side(ev[i + 1].wp) === 0)) kind = 'mate';
      else if (next) { const t = new Chess(fens[i + 1]), mv = t.move({ from: next.slice(0, 2), to: next.slice(2, 4), promotion: next[4] || 'q' }); if (mv && mv.captured && mv.captured !== 'p') kind = 'hanging'; }
      if (kind === 'other' && before >= 70) kind = 'missed';
      const mat = fens[i].split(' ')[0].replace(/[^nbrqNBRQ]/g, '').split('').reduce((s, c) => s + { n: 3, b: 3, r: 5, q: 9 }[c.toLowerCase()], 0);
      const phase = i < 24 ? 'opening' : mat <= 13 ? 'endgame' : 'middlegame';
      out.blunders++; out.kinds[kind] = (out.kinds[kind] || 0) + 1; out.phases[phase] = (out.phases[phase] || 0) + 1;
    });
    return out;
  }
  function scanSummary(rs) {
    const s = { games: 0, blunders: 0, kinds: {}, phases: {}, ids: {} };
    rs.forEach((r) => { const x = P.scanMap.get(r.id); if (!x) return; s.games++; s.blunders += x.blunders;
      Object.entries(x.kinds).forEach(([k, n]) => { s.kinds[k] = (s.kinds[k] || 0) + n; (s.ids[k] = s.ids[k] || []).push(r.id); });
      Object.entries(x.phases).forEach(([k, n]) => { s.phases[k] = (s.phases[k] || 0) + n; }); });
    return s;
  }

  // ---------- drawing ----------
  const cur = () => S.filter(P.recs, P.f);
  const wdl = (a) => `<span class="pt-wdl" title="${a.W} won, ${a.D} drawn, ${a.L} lost"><i class="w" style="width:${a.n ? (a.W / a.n * 100).toFixed(2) : 0}%"></i><i class="d" style="width:${a.n ? (a.D / a.n * 100).toFixed(2) : 0}%"></i><i class="l" style="width:${a.n ? (a.L / a.n * 100).toFixed(2) : 0}%"></i></span>`;
  const small = (a) => a.n < 10;
  const row = (r, attrs, label) => `<button class="pt-row ${small(r) ? 'thin' : ''}" ${attrs}><span class="pt-k">${label || esc(r.key)}</span>${wdl(r)}<span class="pt-n mono">${r.n}</span><span class="pt-s mono">${p2(r.score)}</span><span class="pt-r mono small">${p2(r.lo)} to ${p2(r.hi)}</span><span class="pt-e mono small ${r.vsExp >= 0 ? 'up' : 'down'}">${sgn(r.vsExp)}</span></button>`;
  const head = `<div class="pt-row pt-head"><span class="pt-k"></span><span>Won, drawn, lost</span><span class="pt-n">Games</span><span class="pt-s">Score</span><span class="pt-r">Likely range (95%)</span><span class="pt-e">vs expected</span></div>`;

  function filterBar() {
    const f = P.f, chip = (on, a, v, t) => `<button class="pt-chip" aria-pressed="${on}" data-a="${a}" data-v="${v}">${t}</button>`;
    return `<div class="card pt-filters"><div class="pt-frow">
      <label class="field"><span class="p-micro">Which games</span><select class="sel" data-f="range">${Object.entries(S.RANGES).map(([k, t]) => `<option value="${k}" ${f.range === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${f.range === 'custom' ? `<label class="field"><span class="p-micro">From</span><input class="sel" type="date" data-f="from" value="${esc(f.from)}"></label><label class="field"><span class="p-micro">To</span><input class="sel" type="date" data-f="to" value="${esc(f.to)}"></label>` : ''}
      <label class="field"><span class="p-micro">Opponent</span><select class="sel" data-f="opp">${[['any', 'Any strength'], ['weaker', 'Weaker (75+ below)'], ['similar', 'Similar (within 74)'], ['stronger', 'Stronger (75+ above)']].map(([k, t]) => `<option value="${k}" ${f.opp === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <div class="pt-frow">${S.TC.map((t) => chip(f.tc.includes(t), 'tc', t, TCN[t])).join('')}<span class="pt-sep"></span>${[['both', 'Both colours'], ['w', 'White'], ['b', 'Black']].map(([k, t]) => chip(f.color === k, 'color', k, t)).join('')}<span class="pt-sep"></span>${chip(f.rated, 'rated', '', 'Rated only')}${chip(f.compare, 'compare', '', 'Compare with before')}</div>
      <p class="small pt-tcx">Time controls on chess.com, from the estimated game time (minutes plus 40 times the increment in seconds): Bullet under 3 minutes, Blitz 3 to under 10, Rapid 10 or more (so a 10-minute game is Rapid), Daily: days per move. Each has its own rating.</p>
      ${f.drill.length ? `<div class="pt-frow">${f.drill.map((d, i) => `<button class="pt-chip on" data-a="undrill" data-v="${i}">${esc(d.label || d.value)} ${icon('x')}</button>`).join('')}<button class="p-btn ghost" data-a="clear">Clear</button></div>` : ''}</div>`;
  }
  function cards(rs) {
    const a = S.agg(rs), prevWin = P.f.compare ? S.previous(P.f) : null, b = prevWin ? S.agg(S.filter(P.recs, P.f, prevWin)) : null;
    const d = (v, w, pts = true) => (b && b.n ? `<span class="pt-delta ${v - w >= 0 ? 'up' : 'down'}">${pts ? sgn(v - w) + ' pts' : (v - w >= 0 ? '+' : '') + (v - w)} vs before</span>` : '');
    const series = S.ratingSeries(rs), rc = Object.entries(series).map(([tc, s]) => `${TCN[tc]} ${s[0][1]} to ${s[s.length - 1][1]} (${s[s.length - 1][1] - s[0][1] >= 0 ? '+' : ''}${s[s.length - 1][1] - s[0][1]})`).join(' · ');
    return `<div class="pt-cards">
      <div class="card pt-card"><span class="p-micro">Games</span><b class="mono">${a.n}</b><span class="small">${a.W} won · ${a.D} drawn · ${a.L} lost</span>${d(a.n, b ? b.n : 0, false)}</div>
      <div class="card pt-card"><span class="p-micro">Score</span><b class="mono">${p2(a.score)}</b><span class="small">likely ${p2(a.lo)} to ${p2(a.hi)}</span>${d(a.score, b ? b.score : 0)}</div>
      <div class="card pt-card"><span class="p-micro">vs expected</span><b class="mono ${a.vsExp >= 0 ? 'up' : 'down'}">${sgn(a.vsExp)} pts</b><span class="small">ratings predicted ${p2(a.exp)}</span>${d(a.vsExp, b ? b.vsExp : 0)}</div>
      <div class="card pt-card"><span class="p-micro">Rating in this range</span><span class="small" style="margin-top:6px">${rc || 'No rated games'}</span></div></div>
      ${P.f.compare && !(b && b.n) ? '<p class="small">Nothing to compare: no games in the period before.</p>' : ''}`;
  }
  function leaksHtml(rs) {
    const L = S.leaks(rs, scanSummary(rs));
    return `<div class="card"><span class="p-micro">What to work on</span><h3>${L.length ? `${L.length} pattern${L.length === 1 ? '' : 's'} worth fixing` : 'No clear leak in these games'}</h3>
      <p class="small">Only patterns with enough games count: 20 losses or more, 15 games for an opening, 20 games per group, and the whole likely range below your usual score. Sorted by games affected.</p>
      ${L.map((l) => `<div class="pt-leak"><b>${esc(l.title)}</b><p>${esc(l.evidence)}</p><p class="small">${esc(l.advice)}</p><div class="acts"><button class="p-btn accent-outline" data-a="leakgames" data-v="${esc(l.id)}">See these games</button>${l.fix.map((x, i) => `<button class="p-btn ${i ? 'ghost' : 'primary'}" data-a="fix" data-v="${esc(l.id)}" data-i="${i}">${esc(x.label)}</button>`).join('')}</div></div>`).join('')}</div>`;
  }
  function breakdownHtml(rs) {
    const rows = S.breakdown(rs, P.dim);
    return `<div class="card"><div class="pt-h"><span class="p-micro">Break down your score by</span><select class="sel" data-f="dim">${Object.entries(S.DIMS).map(([k, d]) => `<option value="${k}" ${P.dim === k ? 'selected' : ''}>${d.name}</option>`).join('')}</select></div>
      <div class="pt-table">${head}${rows.map((r) => row(r, `data-a="drill" data-dim="${P.dim}" data-v="${esc(r.key)}"`)).join('') || '<p class="small">No games.</p>'}</div>
      <p class="small">Tap a row to filter every panel to those games. Rows under 10 games are faded: too few to trust. vs expected = your score minus what the rating gap predicted, in points per 100 games.</p></div>`;
  }
  function ratingHtml(rs) {
    const s = S.ratingSeries(rs), keys = Object.keys(s); if (!keys.length) return '';
    const W = 640, H = 200, all = keys.flatMap((k) => s[k]), lo = Math.min(...all.map((p) => p[1])) - 20, hi = Math.max(...all.map((p) => p[1])) + 20;
    const t0 = Math.min(...all.map((p) => p[0])), t1 = Math.max(...all.map((p) => p[0]));
    const col = { bullet: 'var(--ui-warn)', blitz: 'var(--ui-accent)', rapid: 'var(--ui-ok)', daily: 'var(--ui-t2)' };
    const lines = keys.map((k) => { const pts = s[k].map(([t, r], i) => `${(P.rx === 'date' ? (t - t0) / Math.max(1, t1 - t0) : i / Math.max(1, s[k].length - 1)) * W},${H - (r - lo) / (hi - lo) * H}`).join(' '); return `<polyline points="${pts}" fill="none" stroke="${col[k]}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`; }).join('');
    return `<div class="card"><div class="pt-h"><span class="p-micro">Rating</span><span class="pt-seg">${[['date', 'By date'], ['games', 'By game number']].map(([k, t]) => `<button class="pt-chip" aria-pressed="${P.rx === k}" data-a="rx" data-v="${k}">${t}</button>`).join('')}</span></div>
      <svg class="pt-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Rating over time">${lines}</svg>
      <div class="legend">${keys.map((k) => `<span><i style="background:${col[k]}"></i>${TCN[k]}: ${s[k].length} rated games, ${Math.min(...s[k].map((p) => p[1]))} to ${Math.max(...s[k].map((p) => p[1]))}</span>`).join('')}</div>
      <p class="small">${fmtDate(t0)} to ${fmtDate(t1)}.</p></div>`;
  }
  function openingsHtml(rs) {
    const list = P.omode === 'names' ? S.openings(rs, P.ocol) : S.tree(rs, P.ocol, P.plies);
    const shown = list.filter((o) => o.n >= P.omin);
    return `<div class="card"><div class="pt-h"><span class="p-micro">Openings</span><span class="pt-seg">${[['w', 'As White'], ['b', 'As Black']].map(([k, t]) => `<button class="pt-chip" aria-pressed="${P.ocol === k}" data-a="ocol" data-v="${k}">${t}</button>`).join('')}</span>
      <span class="pt-seg">${[['names', 'By name'], ['moves', 'By first moves']].map(([k, t]) => `<button class="pt-chip" aria-pressed="${P.omode === k}" data-a="omode" data-v="${k}">${t}</button>`).join('')}</span>
      ${P.omode === 'moves' ? `<select class="sel" data-f="plies">${[2, 4, 6, 8].map((k) => `<option value="${k}" ${P.plies === k ? 'selected' : ''}>First ${k / 2} move${k > 2 ? 's' : ''} each</option>`).join('')}</select>` : ''}
      <select class="sel" data-f="omin">${[1, 5, 10, 20].map((k) => `<option value="${k}" ${P.omin === k ? 'selected' : ''}>${k}+ games</option>`).join('')}</select></div>
      <div class="pt-table">${head}${shown.map((o) => {
        const lab = P.omode === 'moves' ? esc(o.key.split(' ').map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.` : '') + m).join(' ')) : esc(o.key);
        return row(o, `data-a="orow" data-v="${esc(o.key)}"`, lab) + (P.open === o.key && o.vars ? `<div class="pt-sub">${o.vars.filter((v) => v.n >= Math.min(P.omin, 3)).map((v) => row(v, `data-a="drill" data-dim="variation" data-v="${esc(v.key)}"`)).join('')}</div>` : '')
          + (P.open === o.key ? `<div class="acts pt-sub"><button class="p-btn primary" data-a="ofilter" data-v="${esc(o.key)}">Filter everything to this opening</button></div>` : '');
      }).join('') || '<p class="small">No opening with that many games here.</p>'}</div>
      <p class="small">${list.length - shown.length} more with fewer games. Opening names come from the site's record of each game. Tap a row to see it on the board${P.omode === 'names' ? ' and its variations' : ''}.</p></div>`;
  }
  function clockHtml(rs) {
    const c = S.clockFacts(rs), a = S.accuracyFacts(rs);
    return `<div class="card"><span class="p-micro">Clock and accuracy</span>
      <p>${c.lossOnTime} of ${c.losses} losses ${c.losses ? `(${p2(c.lossOnTime / c.losses)})` : ''} were on time. In ${c.low} of ${c.live} timed games your clock went under 10%: score ${p2(c.lowAgg.score)} in those, against ${p2(c.highAgg.score)} when it stayed over 25%.</p>
      <p class="small">Low clock and a worse position often come together, so this gap shows a link, not proof that the clock caused the losses.</p>
      <p>${a.n ? `chess.com accuracy exists for ${a.n} of these games (only reviewed ones): yours ${a.me.toFixed(2)}, your opponents' ${a.op.toFixed(2)}; ${a.win != null ? a.win.toFixed(2) : 'n/a'} in wins, ${a.loss != null ? a.loss.toFixed(2) : 'n/a'} in losses.` : 'No chess.com accuracy for these games (it exists only for games reviewed there).'}</p></div>`;
  }
  function scanHtml(rs) {
    const s = scanSummary(rs), K = { mate: 'Walked into a mate', hanging: 'Left material to be taken', missed: 'Let a winning position go', other: 'Other big mistakes' };
    return `<div class="card"><span class="p-micro">Engine scan</span><h3>${s.games} of ${rs.length} games scanned</h3>
      <p class="small">Replays games with the engine in your browser (depth 9) and sorts every move that cost you 20 points of win chance or more. ${P.rate ? `Last scan on this device: ${P.rate.toFixed(2)} seconds per game.` : 'A few seconds per game; slower on a phone.'} Results are kept, so the scan only grows.</p>
      ${s.blunders ? `<div class="pt-table">${Object.entries(K).map(([k, t]) => `<button class="pt-row" data-a="scandrill" data-v="${k}"><span class="pt-k">${t}</span><span class="pt-n mono">${s.kinds[k] || 0}</span><span class="pt-s mono">${p2((s.kinds[k] || 0) / s.blunders)}</span><span class="small">${(s.ids[k] || []).length} games</span></button>`).join('')}</div>
      <p class="small">By phase: opening ${s.phases.opening || 0}, middlegame ${s.phases.middlegame || 0}, endgame ${s.phases.endgame || 0} (of ${s.blunders} big mistakes).</p>` : ''}
      <div class="acts">${P.scan ? `<span class="small">Scanning game ${P.scan.i + 1} of ${P.scan.n}...</span><button class="p-btn ghost" data-a="scanstop">Stop</button>` : [10, 25, 50].map((n) => `<button class="p-btn ${n === 10 ? 'primary' : 'ghost'}" data-a="scan" data-v="${n}">Scan the latest ${n}</button>`).join('')}</div></div>`;
  }
  function listHtml(rs) {
    const L = [...rs].sort((a, b) => b.t - a.t), show = L.slice(0, P.listN);
    const RES = { W: 'Won', D: 'Draw', L: 'Lost' };
    return `<div class="card"><span class="p-micro">The games (${L.length})</span><div class="glist pt-games" style="margin-top:8px">${show.map((r) => `<button class="grow" data-a="game" data-v="${esc(r.id)}"><span>${r.col === 'w' ? 'White' : 'Black'} vs ${esc(r.opn)} (${r.op}) · ${esc(S.openingName(r.slug).family)}</span><span class="res" style="color:${r.res === 'W' ? 'var(--ui-ok)' : r.res === 'L' ? 'var(--ui-bad)' : 'var(--ui-t2)'}">${RES[r.res]} · ${esc(S.DIMS.how.key(r).split(': ')[1])}</span><span class="s">${fmtDate(r.t)} · ${TCN[r.tc]} · ${Math.ceil(r.plies / 2)} moves</span></button>`).join('')}</div>
      ${L.length > P.listN ? `<div class="acts"><button class="p-btn ghost" data-a="more">Show 30 more</button></div>` : ''}</div>`;
  }
  function syncHtml() {
    const s = P.sync, m = P.months || [], n = P.recs ? P.recs.length : 0;
    if (s) return `<div class="card"><span class="p-micro">Downloading</span><h3>${s.added} games so far</h3><div class="p-meter"><i style="width:${s.total ? (s.done / s.total * 100).toFixed(2) : 0}%"></i></div><p class="small">${esc(s.msg)} ${s.li ? 'Lichess sends about 20 games a second without an account, so a big history takes a few minutes the first time.' : 'chess.com allows one request at a time without limits, so this takes a minute or two the first time.'}</p><div class="acts"><button class="p-btn ghost" data-a="stop">Stop</button></div></div>`;
    if (!n) return `<div class="card"><span class="p-micro">My patterns</span><h2>See the patterns in your own games</h2>
      <p class="lead">Downloads all your public chess.com or Lichess games once, then filters them any way you like: date range, time control, colour, opponent strength. It finds what costs you points and links each leak to a lesson or drill.</p>
      ${P.err ? `<div class="fb warn">${esc(P.err)}</div>` : ''}
      <div class="fields" style="margin-top:8px">${Data.siteSelect('pt-site', getUser())}<label class="p-input">${icon('user')}<input id="pt-user" aria-label="Username" value="${esc(Data.splitUser(getUser() || '').name)}" autocomplete="off"></label><button class="p-btn primary" data-a="sync">${icon('download')}Download my games</button></div>
      <p class="small">Public data from the chess.com API (one month at a time) or the Lichess API. The games are kept in this browser only. To see both accounts, switch the site and download again: each account keeps its own games.</p></div>`;
    const last = m.length ? Math.max(...m.map((x) => x.at)) : 0;
    return `<div class="card pt-sync"><span>${icon('user')}<b>${esc(Data.splitUser(P.user).name)}</b> on ${Data.siteName(P.user)} · ${n} games · ${m.length} months · updated ${last ? new Date(last).toLocaleString('en-CA') : 'never'}</span>
      <span class="acts"><button class="p-btn accent-outline" data-a="sync">${icon('refresh')}Update</button><button class="p-btn ghost" data-a="wipe">Remove from this device</button></span></div>`;
  }
  function draw() {
    if (P.view === 'opp') { el().innerHTML = tabs() + opp.html(); board.set({ fen: P.fen, flip: false }); caption(''); evalBar(null); return; }
    if (!P.recs) { el().innerHTML = '<div class="card"><p class="small">Opening your games...</p></div>'; return; }
    const has = P.recs.length > 0, rs = has ? cur() : [];
    el().innerHTML = tabs() + syncHtml() + (has ? filterBar() + cards(rs) + (rs.length ? leaksHtml(rs) + breakdownHtml(rs) + ratingHtml(rs) + openingsHtml(rs) + clockHtml(rs) + scanHtml(rs) + listHtml(rs) : '<div class="card"><p class="small">No games match these filters. Widen the date range or clear a filter.</p></div>') : '');
    board.set({ fen: P.fen, flip: P.f.color === 'b' || (P.fen !== 'start' && P.ocol === 'b') }); caption(''); evalBar(null);
  }
  function posOf(moves) { const g = new Chess(); moves.split(' ').filter(Boolean).forEach((m) => g.move(m, { sloppy: true })); return g.fen(); }

  el().addEventListener('click', async (e) => {
    const ob = e.target.closest('[data-o]'); if (ob) return opp.click(ob);
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'view') { P.view = b.dataset.v; P.fen = 'start'; persist(); if (P.view === 'opp') await opp.ensure(); return draw(); }
    const a = b.dataset.a, v = b.dataset.v, f = P.f;
    if (a === 'sync') return doSync();
    if (a === 'stop') { P.sync.stop = true; return; }
    if (a === 'wipe') { if (!confirmWipe()) return; await Data.clear(P.user); P.scanMap.clear(); await loadAll(); toast('Removed from this device.', 'trash'); return draw(); }
    if (a === 'tc') { f.tc = f.tc.includes(v) ? f.tc.filter((t) => t !== v) : [...f.tc, v]; }
    if (a === 'color') f.color = v;
    if (a === 'rated') f.rated = !f.rated;
    if (a === 'compare') f.compare = !f.compare;
    if (a === 'undrill') f.drill.splice(+v, 1);
    if (a === 'clear') f.drill = [];
    if (a === 'drill') { const dim = b.dataset.dim; f.drill.push({ dim, value: v, label: `${S.DIMS[dim].name}: ${v}` }); P.listN = 30; }
    if (a === 'ofilter') { f.drill.push(P.omode === 'names' ? { dim: 'family', value: v, label: `Opening: ${v}` } : { dim: 'first', col: P.ocol, value: v, label: `${P.ocol === 'w' ? 'White' : 'Black'}: ${v}` }); }
    if (a === 'orow') { P.open = P.open === v ? null : v; const sample = cur().find((r) => r.col === P.ocol && (P.omode === 'names' ? S.openingName(r.slug).family === v : (r.first + ' ').startsWith(v + ' '))); P.fen = P.omode === 'moves' ? posOf(v) : sample ? posOf(sample.first.split(' ').slice(0, 8).join(' ')) : 'start'; }
    if (a === 'ocol') { P.ocol = v; P.open = null; }
    if (a === 'omode') { P.omode = v; P.open = null; }
    if (a === 'rx') P.rx = v;
    if (a === 'more') P.listN += 30;
    if (a === 'game') { const r = P.recs.find((x) => x.id === v), pgn = await Data.pgnOf(P.user, v); if (pgn) return openReview(pgn, r.col); return toast('That game is not stored. Press Update.', 'warn'); }
    if (a === 'scan') return scan(+v);
    if (a === 'scanstop') { if (P.scan) P.scan.stop = true; return; }
    if (a === 'scandrill') { const s = scanSummary(cur()); f.drill.push({ dim: 'scan', ids: s.ids[v] || [], value: v, label: `Scan: ${v === 'mate' ? 'walked into a mate' : v === 'hanging' ? 'left material' : v === 'missed' ? 'let a win go' : 'other big mistakes'}` }); }
    if (a === 'leakgames' || a === 'fix') {
      const l = S.leaks(cur(), scanSummary(cur())).find((y) => y.id === v); if (!l) return;
      if (a === 'leakgames') f.drill.push({ ...l.drill, label: l.title });
      else { const x = l.fix[+b.dataset.i]; if (x.kind === 'lesson') return openLesson(x.id); if (x.kind === 'train') return openTrain(x.tab); if (x.kind === 'dim') { P.dim = x.dim; } }
    }
    persist(); draw();
    if (['drill', 'leakgames', 'scandrill', 'ofilter'].includes(a)) el().querySelector('.pt-filters').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  el().addEventListener('change', (e) => {
    if (e.target.dataset.oF) return opp.change(e);
    const k = e.target.dataset.f; if (!k) return;
    if (k === 'dim') P.dim = e.target.value; else if (k === 'plies') P.plies = +e.target.value; else if (k === 'omin') P.omin = +e.target.value; else P.f[k] = e.target.value;
    persist(); draw();
  });
  const confirmWipe = () => { const ok = el().querySelector('[data-a=wipe]').dataset.armed === '1'; if (!ok) { el().querySelector('[data-a=wipe]').dataset.armed = '1'; el().querySelector('[data-a=wipe]').textContent = 'Tap again to remove'; } return ok; };

  return {
    async draw() { if (!P.recs || (getUser() || '').toLowerCase() !== P.user) { P.recs = null; if (P.view !== 'opp') draw(); await loadAll(); } if (P.view === 'opp') await opp.ensure(); draw(); },
    opponent: () => opp.state(),
    // The clearest things to work on in your last 500 games (for Train > Today). Empty when no games are downloaded.
    async recordsNow() { if (!getUser()) return []; if (!P.recs || (getUser() || '').toLowerCase() !== P.user) await loadAll(); return P.recs || []; },
    async leaksNow() { if (!getUser()) return []; if (!P.recs || (getUser() || '').toLowerCase() !== P.user) await loadAll(); const rs = (P.recs || []).slice().sort((a, b) => b.t - a.t).slice(0, 500); return rs.length ? S.leaks(rs, scanSummary(rs)) : []; },
    async latestRating() {
      if (!P.recs) await loadAll();
      const rated = (P.recs || []).filter((r) => r.rated && r.tc !== 'daily').sort((a, b) => b.t - a.t);
      const pref = rated.find((r) => r.tc === 'rapid') || rated[0];
      return pref ? { tc: pref.tc, rating: pref.me } : null;
    },
    tap() { /* the board only shows positions here */ },
    state: () => P,   // for browser tests
  };
}
