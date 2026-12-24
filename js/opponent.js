// My Chess Mentor: Opponent analysis (part of My patterns). Downloads an opponent's public chess.com games and shows
// what they play by colour, how they score with it, how your openings match up against theirs (strength, weakness,
// opportunity, threat), your games against them, and turns their main lines into a drill set in Train.
// Chess data only: openings, results, time controls. No times of day or other habits of a person. Kept on this device.
import * as Data from './patterns_data.js';
import * as S from './patterns_stats.js';
import * as Personas from './personas.js';
import { winPct } from './engine.js';

const KEY = 'mcm.opponent.v1';
const p2 = (x) => (x * 100).toFixed(2) + '%', sgn = (x) => (x >= 0 ? '+' : '') + (x * 100).toFixed(2);
const TCN = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Daily' };
const LAB = { Strength: 'up', Weakness: 'down', Threat: 'down', Opportunity: 'up' };

export function createOpponent(x) {
  const { $, esc, icon, toast, myRecs, myUser, importLines, openTrain, openReview, setFen, redraw, playPersona, engine } = x;
  const st = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })();
  const O = { user: st.user || '', recent: st.recent || [], months: st.months || 12, tc: st.tc || [], recs: null, sync: null, plies: 4 };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify({ user: O.user, recent: O.recent, months: O.months, tc: O.tc })); } catch (e) { /* ignore */ } };
  const flt = (rs) => (O.tc.length ? rs.filter((r) => O.tc.includes(r.tc)) : rs);

  async function load() { O.recs = O.user ? S.annotate(await Data.load(O.user)) : []; O.scans = new Map(O.user ? (await Data.scans(O.user)).map((r) => [r.id, r]) : []); }
  // Accuracy check: replays games with the engine (depth 9) and scores every move of both players the same way
  // (accuracy per move from the loss in win chance, the public Lichess formula), so his play is compared with his
  // opponents' play in the very same games.
  async function scanAcc(n) {
    const todo = flt(O.recs).filter((r) => !O.scans.has(r.id)).sort((a, b) => b.t - a.t).slice(0, n);
    if (!todo.length) return toast('Every game in this filter is already checked.', 'check');
    O.scan = { i: 0, n: todo.length, stop: false }; redraw();
    for (const r of todo) {
      if (O.scan.stop) break;
      const pgn = await Data.pgnOf(O.user, r.id), g = new Chess();
      if (pgn && g.load_pgn(pgn, { sloppy: true })) {
        const h = g.history(), w = new Chess(), fens = [w.fen()]; h.forEach((m) => { w.move(m); fens.push(w.fen()); });
        const wp = [];
        for (const f of fens) { const t = new Chess(f); if (t.in_checkmate()) wp.push(t.turn() === 'w' ? 0 : 100); else if (t.in_draw()) wp.push(50); else wp.push(winPct((await engine.analyse(f, { depth: 9 })).lines[0])); }
        const acc = { w: [], b: [] };
        h.forEach((_, i) => { const col = i % 2 === 0 ? 'w' : 'b', side = (v) => (col === 'w' ? v : 100 - v), loss = Math.max(0, side(wp[i]) - side(wp[i + 1])); acc[col].push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669))); });
        const avg = (a) => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : null), mine = r.col, other = mine === 'w' ? 'b' : 'w';
        const rec = { id: r.id, accHim: avg(acc[mine]), accOpp: avg(acc[other]), moves: acc[mine].length };
        O.scans.set(r.id, rec); await Data.saveScan(O.user, rec);
      }
      O.scan.i++; redraw();
    }
    O.scan = null; redraw();
  }
  async function fetchOpp(u) {
    u = (u || '').trim().toLowerCase(); if (!u) return toast('Type the opponent\'s username.', 'warn');
    if (u === (myUser() || '').toLowerCase()) return toast('That is you. My games shows your own patterns.', 'warn');
    O.user = u; O.recent = [u, ...O.recent.filter((y) => y !== u)].slice(0, 6); persist();
    O.sync = { done: 0, total: 0, added: 0, stop: false }; redraw();
    try { const r = await Data.sync(u, (d, t, a) => { Object.assign(O.sync, { done: d, total: t, added: a }); redraw(); }, () => O.sync.stop, { sinceMonths: O.months || 0 }); if (r.stopped) toast('Stopped. What was downloaded is kept.', 'check'); }
    catch (e) { toast(e.message, 'warn'); }
    O.sync = null; await load(); redraw();
  }

  const row = (r, label, attrs = '') => `<button class="pt-row ${r.n < 10 ? 'thin' : ''}" ${attrs}><span class="pt-k">${label}</span><span class="pt-wdl"><i class="w" style="width:${r.n ? (r.W / r.n * 100).toFixed(2) : 0}%"></i><i class="d" style="width:${r.n ? (r.D / r.n * 100).toFixed(2) : 0}%"></i><i class="l" style="width:${r.n ? (r.L / r.n * 100).toFixed(2) : 0}%"></i></span><span class="pt-n mono">${r.n}</span><span class="pt-s mono">${p2(r.score)}</span><span class="pt-r mono small">${p2(r.lo)} to ${p2(r.hi)}</span><span class="pt-e mono small ${r.vsExp >= 0 ? 'up' : 'down'}">${sgn(r.vsExp)}</span></button>`;
  const movesLabel = (k) => esc(k.split(' ').map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.` : '') + m).join(' '));

  function html() {
    const s = O.sync, rs = O.recs ? flt(O.recs) : [];
    const pick = `<div class="card"><span class="p-micro">Opponent analysis</span><h3>Prepare for a player</h3>
      <div class="fields" style="margin-top:8px">${Data.siteSelect('op-site', O.user)}<label class="p-input">${icon('user')}<input id="op-user" aria-label="Opponent's username" value="${esc(Data.splitUser(O.user).name)}" autocomplete="off"></label>
      <select class="sel" data-o-f="months" aria-label="How far back">${[[12, 'Last 12 months'], [36, 'Last 3 years'], [0, 'All their games']].map(([k, t]) => `<option value="${k}" ${O.months === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="p-btn primary" data-o="fetch">${icon('download')}Download their games</button></div>
      ${O.recent.length ? `<div class="pt-frow" style="margin-top:8px">${O.recent.map((u) => `<button class="pt-chip" aria-pressed="${u === O.user}" data-o="pick" data-v="${esc(u)}">${esc(Data.splitUser(u).name)}${Data.isLichess(u) ? ' (Lichess)' : ''}</button>`).join('')}</div>` : ''}
      <p class="small">Public games from the chess.com API (one month at a time) or the Lichess API. Only chess data is used (openings, results, time controls), kept on this device.</p></div>`;
    if (s) return pick + `<div class="card"><span class="p-micro">Downloading ${esc(O.user)}</span><h3>${s.added} games so far</h3><div class="p-meter"><i style="width:${s.total ? (s.done / s.total * 100).toFixed(2) : 0}%"></i></div><p class="small">${Data.isLichess(O.user) ? `${s.total ? `${s.done} of about ${s.total}` : s.done} games read.` : `Month ${s.done} of ${s.total}.`}</p><div class="acts"><button class="p-btn ghost" data-o="stop">Stop</button></div></div>`;
    if (!O.user || !O.recs) return pick;
    if (!O.recs.length) return pick + '<div class="card"><p class="small">No games stored for this player yet. Press Download.</p></div>';
    const me = myRecs() || [], a = S.agg(rs), last = {};
    [...rs].filter((r) => r.rated).sort((p, q) => p.t - q.t).forEach((r) => { last[r.tc] = r.me; });
    const tcCount = S.breakdown(rs, 'tc').sort((p, q) => q.n - p.n);
    const h2h = me.filter((r) => (r.opn || '').toLowerCase() === Data.splitUser(O.user).name.toLowerCase()), hh = S.agg(h2h);
    const tcBar = `<div class="pt-frow">${S.TC.map((t) => `<button class="pt-chip" aria-pressed="${O.tc.includes(t)}" data-o="tc" data-v="${t}">${TCN[t]}</button>`).join('')}<span class="small">${O.tc.length ? '' : 'All time controls'}</span></div>`;
    const summary = `<div class="card"><div class="pt-h"><span class="p-micro">${esc(O.user)}</span><button class="p-btn ghost" data-o="fetch">${icon('refresh')}Update</button><button class="p-btn ghost" data-o="wipe">Remove from this device</button></div>${tcBar}
      <div class="pt-cards" style="margin-top:10px"><div class="pt-card"><span class="p-micro">Games</span><b class="mono">${a.n}</b><span class="small">${a.W} won · ${a.D} drawn · ${a.L} lost</span></div>
      <div class="pt-card"><span class="p-micro">Their score</span><b class="mono">${p2(a.score)}</b><span class="small">${sgn(a.vsExp)} pts vs expected</span></div>
      <div class="pt-card"><span class="p-micro">Latest ratings</span><span class="small" style="margin-top:6px">${Object.entries(last).map(([k, v]) => `${TCN[k]} ${v}`).join(' · ') || 'No rated games'}</span></div>
      <div class="pt-card"><span class="p-micro">Mostly plays</span><span class="small" style="margin-top:6px">${tcCount.slice(0, 2).map((r) => `${r.key} (${r.n})`).join(' · ')}</span></div></div></div>`;
    const rep = (col, title) => {
      const t = S.tree(rs, col, O.plies).slice(0, 8), names = S.openings(rs, col).slice(0, 6);
      return `<div class="card"><div class="pt-h"><span class="p-micro">${title}</span></div><div class="pt-table">${t.map((r) => row(r, movesLabel(r.key), `data-o="pos" data-v="${esc(r.key)}"`)).join('') || '<p class="small">No games.</p>'}</div>
        <p class="small" style="margin-top:8px">By name: ${names.map((o) => `${esc(o.key)} ${o.n} (${p2(o.score)})`).join(' · ')}</p></div>`;
    };
    const mt = (myCol) => {
      const m = S.matchup(me.filter((r) => !O.tc.length || O.tc.includes(r.tc)), rs, myCol);
      return `<div class="card"><span class="p-micro">Matchup when you have ${myCol === 'w' ? 'White' : 'Black'}</span>
        <div class="pt-table op-match"><div class="pt-row pt-head"><span class="pt-k">Opening</span><span>Their games</span><span class="pt-n">Their score</span><span class="pt-s">Your games</span><span class="pt-r">Your score</span><span class="pt-e">Label</span></div>
        ${m.slice(0, 10).map((r) => `<div class="pt-row"><span class="pt-k">${esc(r.key)}</span><span class="mono">${r.theirs.n} (${p2(r.share)})</span><span class="pt-n mono">${r.theirs.n ? p2(r.theirs.score) : 'n/a'}</span><span class="pt-s mono">${r.mine.n}</span><span class="pt-r mono">${r.mine.n ? p2(r.mine.score) : 'n/a'}</span><span class="pt-e ${LAB[r.label] || ''}">${r.label || ''}</span></div>`).join('') || '<p class="small">Not enough games.</p>'}</div>
        <p class="small">Strength: you score 5+ points above your usual and they score 5+ below theirs (5 games each or more). Weakness: the reverse. Threat: a line they play often (10%+ of their games) and score well in, where you do not. Opportunity: a line they play often that you know better (more games) without scoring below your usual.</p></div>`;
    };
    const prep = (myCol) => { const L = linesFor(myCol); return `${L.length} line${L.length === 1 ? '' : 's'} they reached 3 times or more`; };
    const prepCard = `<div class="card"><span class="p-micro">Prepare</span><p class="small">Turns their most played lines into a drill set in Train, from your side of the board, using only games that start the way you usually start (your first move as White, your usual replies as Black). Later moves on your side are what their opponents played, so check them. The set stays on this device.</p>
      <div class="acts"><button class="p-btn primary" data-o="drill" data-v="w">When I have White (${prep('w')})</button><button class="p-btn accent-outline" data-o="drill" data-v="b">When I have Black (${prep('b')})</button></div></div>`;
    const h2hCard = `<div class="card"><span class="p-micro">Your games against ${esc(O.user)}</span>${h2h.length ? `<p>${hh.n} games: ${hh.W} won, ${hh.D} drawn, ${hh.L} lost (${p2(hh.score)}).</p><div class="glist" style="margin-top:8px">${[...h2h].sort((p, q) => q.t - p.t).slice(0, 10).map((r) => `<button class="grow" data-o="game" data-v="${esc(r.id)}"><span>${r.col === 'w' ? 'White' : 'Black'} · ${esc(S.openingName(r.slug).family)}</span><span class="res">${{ W: 'Won', D: 'Draw', L: 'Lost' }[r.res]}</span><span class="s">${new Date(r.t * 1000).toLocaleDateString('en-CA')}</span></button>`).join('')}</div>` : `<p class="small">${me.length ? 'No games between you in your downloaded games.' : 'Download your own games in My games first to see your matchup.'}</p>`}</div>`;
    const sc = rs.map((r) => O.scans.get(r.id)).filter((z) => z && z.accHim != null), avgOf = (a) => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : null);
    const ccA = rs.filter((r) => r.acc != null && r.oacc != null);
    const accCard = `<div class="card"><span class="p-micro">Accuracy compared with his opponents</span>
      <p>${sc.length ? `Engine check of ${sc.length} game${sc.length === 1 ? '' : 's'}: ${esc(O.user)} averaged ${avgOf(sc.map((z) => z.accHim)).toFixed(2)}% move accuracy; his opponents in the same games averaged ${avgOf(sc.map((z) => z.accOpp)).toFixed(2)}%.` : 'No games checked yet.'}
      ${ccA.length ? ` chess.com accuracy, ${ccA.length} reviewed game${ccA.length === 1 ? '' : 's'}: him ${avgOf(ccA.map((r) => r.acc)).toFixed(2)}, his opponents ${avgOf(ccA.map((r) => r.oacc)).toFixed(2)}.` : ''}</p>
      ${sc.length >= 10 ? `<p class="small">${sc.filter((z) => z.accHim >= 90).length} of ${sc.length} checked games at 90% or more.</p>` : `<p class="small">Check at least 10 games before reading anything into this.</p>`}
      ${signalsHtml(rs, avgOf)}
      <p class="small">For your own watch list only. High accuracy has ordinary causes: a rating that has not caught up with real strength, good preparation, short or one-sided games, opponents who blunder early. It is not evidence of anything else, and the app makes no such judgment.</p>
      <div class="acts">${O.scan ? `<span class="small">Checking game ${O.scan.i + 1} of ${O.scan.n}...</span><button class="p-btn ghost" data-o="scanstop">Stop</button>` : [10, 25].map((n) => `<button class="p-btn ${n === 10 ? 'primary' : 'ghost'}" data-o="scan" data-v="${n}">Check the latest ${n}</button>`).join('')}</div></div>`;
    const simOk = O.recs.length >= Personas.MIN_GAMES;
    const simCard = `<div class="card"><span class="p-micro">Play against a simulation of ${esc(O.user)}</span>
      <p class="small">${simOk ? `Uses his own opening moves from his ${O.recs.length} games, wherever a position came up in ${Personas.MIN_SEEN} or more of them, then the human-like model at his rating ${Data.isLichess(O.user) ? '(his Lichess rating, already on the model\'s scale)' : '(his chess.com rating plus 150, the usual gap to the model\'s scale)'}.` : `Needs ${Personas.MIN_GAMES} games or more; ${O.recs.length} stored. Download all his games first.`}</p>
      <div class="acts"><button class="p-btn primary" data-o="sim" ${simOk ? '' : 'disabled'}>${icon('play')}Build the simulation and play</button></div></div>`;
    return pick + summary + simCard + accCard + rep('w', `What ${esc(O.user)} plays as White`) + rep('b', `What ${esc(O.user)} plays as Black`) + mt('w') + mt('b') + prepCard + h2hCard;
  }

  // Their lines that start the way you usually start (White: your first move; Black: your usual reply to their first move).
  function linesFor(myCol) {
    const me = myRecs() || [];
    const common = (rs, k) => { const m = new Map(); rs.forEach((r) => { const key = r.first.split(' ').slice(0, k).join(' '); m.set(key, (m.get(key) || 0) + 1); }); return [...m.entries()].sort((p, q) => q[1] - p[1]).map((e) => e[0]); };
    let theirs = flt(O.recs).filter((r) => r.col === (myCol === 'w' ? 'b' : 'w'));
    if (myCol === 'w') { const f1 = common(me.filter((r) => r.col === 'w'), 1)[0]; if (f1) theirs = theirs.filter((r) => r.first.split(' ')[0] === f1); }
    else { const mine2 = new Set(common(me.filter((r) => r.col === 'b'), 2).slice(0, 6)); if (mine2.size) theirs = theirs.filter((r) => mine2.has(r.first.split(' ').slice(0, 2).join(' '))); }
    return S.topLines(theirs, myCol === 'w' ? 'b' : 'w');
  }

  // Unusual patterns: several separate, factual signals, each with its rule and its numbers. Daily (correspondence) games
  // are kept apart, because days per move naturally give much higher accuracy. No overall verdict or probability.
  function signalsHtml(rs, avgOf) {
    const groups = [['Live games (bullet, blitz, rapid)', rs.filter((r) => r.tc !== 'daily')], ['Daily games', rs.filter((r) => r.tc === 'daily')]];
    const rows = groups.map(([name, g]) => {
      const sc = g.map((r) => O.scans.get(r.id)).filter((z) => z && z.accHim != null), cc = g.filter((r) => r.acc != null && r.oacc != null), a = S.agg(g), sig = [];
      if (sc.length >= 10) { const d = avgOf(sc.map((z) => z.accHim)) - avgOf(sc.map((z) => z.accOpp)); sig.push([d >= 10, `Engine check: ${d >= 0 ? '+' : ''}${d.toFixed(2)} points over his opponents in ${sc.length} games (watch at +10 or more).`]); }
      if (cc.length >= 10) { const d = avgOf(cc.map((r) => r.acc)) - avgOf(cc.map((r) => r.oacc)); sig.push([d >= 15, `chess.com accuracy: ${d >= 0 ? '+' : ''}${d.toFixed(2)} points over his opponents in ${cc.length} reviewed games (watch at +15 or more).`]); }
      if (cc.length >= 10) { const hi = cc.filter((r) => r.acc >= 90).length, ohi = cc.filter((r) => r.oacc >= 90).length; sig.push([hi / cc.length >= 0.5 && hi >= 3 * Math.max(1, ohi), `Games at 90%+ accuracy: him ${hi} of ${cc.length}, his opponents ${ohi} of ${cc.length} (watch at half his games and three times his opponents).`]); }
      if (a.n >= 30) sig.push([a.vsExp >= 0.15, `Score against what the ratings predicted: ${a.vsExp >= 0 ? '+' : ''}${(a.vsExp * 100).toFixed(2)} points in ${a.n} games (watch at +15 or more).`]);
      if (!sig.length) return `<p class="small"><b>${name}:</b> not enough games for any signal.</p>`;
      const on = sig.filter((x) => x[0]).length;
      return `<p class="small"><b>${name}: ${on} of ${sig.length} signals ${on === 1 ? 'is' : 'are'} unusual.</b></p><ul class="small op-sig">${sig.map(([f, t]) => `<li class="${f ? 'down' : ''}">${f ? 'Unusual. ' : 'Normal. '}${esc(t)}</li>`).join('')}</ul>`;
    }).join('');
    return `<div class="op-sigs"><span class="p-micro">Unusual patterns to watch</span>${rows}<p class="small">Daily games allow days per move, so very high accuracy there is common. A signal is a number outside the usual range, nothing more.</p></div>`;
  }

  async function click(b) {
    const a = b.dataset.o, v = b.dataset.v;
    if (a === 'fetch') { const n = (document.getElementById('op-user') || {}).value, site = (document.getElementById('op-site') || {}).value; return fetchOpp(n ? Data.fullUser(n, site) : O.user); }
    if (a === 'pick') { O.user = v; persist(); O.recs = null; await load(); return redraw(); }
    if (a === 'stop') { if (O.sync) O.sync.stop = true; return; }
    if (a === 'tc') { O.tc = O.tc.includes(v) ? O.tc.filter((t) => t !== v) : [...O.tc, v]; persist(); return redraw(); }
    if (a === 'pos') { const g = new Chess(); v.split(' ').forEach((m) => g.move(m, { sloppy: true })); setFen(g.fen()); return redraw(); }
    if (a === 'wipe') {
      if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Tap again to remove'; return; }
      await Data.clear(O.user); O.recent = O.recent.filter((u) => u !== O.user); O.user = O.recent[0] || ''; persist(); await load(); toast('Removed from this device.', 'trash'); return redraw();
    }
    if (a === 'scan') return scanAcc(+v);
    if (a === 'scanstop') { if (O.scan) O.scan.stop = true; return; }
    if (a === 'sim') { try { return playPersona(Personas.fromPlayer(O.user, O.recs)); } catch (e) { return toast(e.message, 'warn'); } }
    if (a === 'drill') {
      const myCol = v, L = linesFor(myCol);
      if (!L.length) return toast('Not enough repeated lines to make a set.', 'warn');
      const set = [{ id: 'vs-' + O.user + '-' + myCol, name: `Against ${O.user} (${myCol === 'w' ? 'White' : 'Black'})`, color: myCol, lines: L.map((l, i) => ({ name: `Line ${i + 1}: reached in ${l.n} of their games`, moves: l.moves, note: `${O.user} played this ${l.n} times.` })) }];
      try { importLines(JSON.stringify(set)); toast(`Drill set ready in Train: ${L.length} lines.`, 'check'); return openTrain('openings'); } catch (e) { return toast(e.message, 'warn'); }
    }
    if (a === 'game') { const r = (myRecs() || []).find((y) => y.id === v), pgn = await Data.pgnOf(myUser(), v); if (pgn) return openReview(pgn, r.col); }
  }
  function change(e) { if (e.target.dataset.oF === 'months') { O.months = +e.target.value; persist(); } }

  return { html, click, change, async ensure() { if (O.recs == null) await load(); }, state: () => O };
}
