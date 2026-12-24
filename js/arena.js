// My Chess Mentor: Arena. Ranked play (your rating in this app, from games without help against opponents that have
// a rating) and tournaments between computer players that you watch on the board.
// Rating: Elo with K 40 for the first 20 ranked games, then 20 (the FIDE values for new and established players).
// Ratings of the human-like opponents are on the Lichess blitz scale, so yours is too. Stored in mcm.ranked.v1 and
// mcm.tourney.v1 (per profile).
import * as Personas from './personas.js';
import { TIMES } from './play_table.js';
import { CLASSES } from './battle_rules.js';
import { battle, gfxLevel, packFor, dress } from './battle.js';

const RK = 'mcm.ranked.v1', TK = 'mcm.tourney.v1', LK = 'mcm.ladder.v1', PK = 'mcm.party.v1';
import { GAMES as PGAMES } from './party_games.js';
import * as FK from './fighter_kit.js';
const LADDER = ['p', 'n', 'b', 'r', 'q', 'k'];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || '') || d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* not saved */ } };
export const ranked = () => read(RK, { rating: null, games: [] });
export const expected = (me, op) => 1 / (1 + Math.pow(10, (op - me) / 400));
export function recordRanked(score, oppElo, oppName, start) {
  const R = ranked(); if (R.rating == null) R.rating = start || 1200;
  const K = R.games.length < 20 ? 40 : 20, d = K * (score - expected(R.rating, oppElo));
  R.rating = Math.round((R.rating + d) * 100) / 100;
  R.games.unshift({ t: Date.now(), opp: oppName, elo: oppElo, score, delta: Math.round(d * 100) / 100, after: R.rating }); R.games = R.games.slice(0, 300); write(RK, R); return { delta: d, rating: R.rating };
}

// ---------------- tournament players ----------------
// kind: engine (level 1 to 20), human (rating), style (built-in personality), great (famous player at a strength).
export function entrantName(e) {
  if (e.kind === 'engine') return `Engine level ${e.level}`;
  if (e.kind === 'human') return `Human-like ${e.elo}`;
  const p = Personas.get(e.id); return p ? (e.kind === 'great' ? `${p.name} style (${e.elo})` : p.name) : e.id;
}
export function createArena(x) {
  const { $, esc, icon, toast, caption, board, engine, maia, Maia, startRanked, boardIntoView, ratingHint } = x;
  const S = { tab: 'ranked', T: read(TK, null), run: false, g: null, speed: 'normal', pick: [], lad: { me: 'n', run: null }, pty: { me: 'n', foe: 'normal', night: null } };
  const el = () => $('#s-arena');
  const saveT = () => write(TK, S.T);

  function draw() {
    const TABS = [['ranked', 'Ranked'], ['tourney', 'Tournaments'], ['ladder', 'Fight ladder'], ['party', 'Party'], ['fighters', 'My fighters']];
    el().innerHTML = `<div class="p-tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${n}</button>`).join('')}</div>${S.tab === 'ranked' ? rankedHtml() : S.tab === 'ladder' ? ladderHtml() : S.tab === 'party' ? partyHtml() : S.tab === 'fighters' ? fightersHtml() : tourHtml()}`;
    if (S.tab === 'fighters') mountPreview();
    if (S.tab === 'ranked' || !S.g) { board.set({ fen: S.g ? S.g.fen() : 'start' }); caption(''); }
  }
  // Fight ladder: the arcade part of Battle chess on its own. Pick a fighter and beat six opponents in a row,
  // pawn up to king. Half the health you lost comes back between fights. Best run per fighter in mcm.ladder.v1.
  function ladderHtml() {
    const L = read(LK, { best: {}, wins: 0 }), R = S.lad.run;
    const pick = LADDER.map((t) => `<button class="pt-chip" data-lme="${t}" aria-pressed="${S.lad.me === t}" ${R ? 'disabled' : ''}>${CLASSES[t].name}${L.best[t] ? ` · best ${L.best[t]} of 6` : ''}</button>`).join('');
    return `<div class="card"><span class="p-micro">Fight ladder</span><p class="small">The fights from Battle chess, without the board: pick your fighter, then beat six opponents in a row, from pawn to king. Between fights you get back half the health you lost. Your team and fight graphics come from Play (team: ${battle.team === 'undead' ? 'Undead' : 'Heroes'}).</p>
      <div class="spellbook" style="margin-top:8px">${pick}</div>
      <p class="small">${esc(CLASSES[S.lad.me].tip)}</p>
      ${R ? `<p class="status">Fight ${R.stage + 1} of 6: against the ${CLASSES[LADDER[R.stage]].name}. Your health ${(R.frac * 100).toFixed(2)}%.</p>` : ''}
      <div class="acts"><button class="p-btn primary" data-a="l-go">${R ? 'Next fight' : 'Start the ladder'}</button>${R ? '<button class="p-btn ghost" data-a="l-stop">Stop</button>' : ''}</div>
      <p class="small">Ladder fights won so far: ${L.wins}.</p></div>`;
  }
  // Party: the minigames from Battle chess on their own (practice, as Mario Party lets you try a minigame first),
  // plus Party night: three random minigames, best of three. Results per minigame in mcm.party.v1.
  const PSKILL = { easy: 0.2, normal: 0.5, hard: 0.85 };
  function partyHtml() {
    const P = read(PK, { g: {}, nights: { w: 0, l: 0 } }), N = S.pty.night;
    const rec = (id) => { const r = P.g[id]; return r ? `Won ${r.w}, lost ${r.l}, best score ${r.best}` : 'Not played yet'; };
    return `<div class="card"><span class="p-micro">Party</span><p class="small">The minigames from Battle chess, without the board. 30 seconds each, you against the computer. Power-ups favour whoever is behind; a tie goes to the attacker (you).</p>
      ${(() => { let g = {}; try { g = JSON.parse(localStorage.getItem('mcm.packs.v1') || '{}'); } catch (e) { /* none yet */ } return g.seen ? '' : '<div class="fb" style="margin-top:8px">Sharper rooms are available: see the HD and Ultra graphics packs (optional downloads, pictures first). <button class="p-btn ghost" data-a="gfx">See the packs</button></div>'; })()}
      <div class="spellbook" style="margin-top:8px">${LADDER.map((t) => `<button class="pt-chip" data-pme="${t}" aria-pressed="${S.pty.me === t}">${CLASSES[t].name}</button>`).join('')}</div>
      <label class="field"><span class="p-micro">Computer skill</span><select class="sel" id="pFoe">${[['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']].map(([v, t]) => `<option value="${v}" ${S.pty.foe === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <div class="pt-cards">${Object.entries(PGAMES).map(([id, g]) => `<button class="pt-card" data-pg="${id}"><b>${g.name}</b><span>${esc(g.goal)} ${rec(id)}.</span></button>`).join('')}</div>
      ${N ? `<p class="status">Party night: game ${N.i + 1} of 3. You ${N.w}, computer ${N.l}.</p>` : ''}
      <div class="acts"><button class="p-btn primary" data-a="p-night">${N ? 'Next game' : 'Party night: best of three'}</button>${N ? '<button class="p-btn ghost" data-a="p-stop">Stop</button>' : ''}</div>
      <p class="small">Party nights won ${P.nights.w}, lost ${P.nights.l}.</p></div>`;
  }
  // Your own fighter for a piece, if you made one (Arena > My fighters); otherwise the standard Hero.
  function dressed(type) { const x = FK.forPiece(type); return x ? { type, color: 'w', frac: 1, pack: x.base, look: x, label: x.name } : { type, color: 'w', frac: 1 }; }
  // ---------- My fighters: make your own Battle chess fighters ----------
  const FS = { edit: null, pv: null, pvP: null };
  const opt = (id, obj, cur) => `<select class="sel" data-fk="${id}" aria-label="${id}">${Object.entries(obj).map(([k, v]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join('')}</select>`;
  function fightersHtml() {
    const L = FK.list(), E = FS.edit;
    const rows = L.map((f) => `<div class="grow" style="display:flex;gap:8px;align-items:center"><span style="flex:1"><b>${esc(f.name)}</b> · stands in for your ${FK.PIECES[f.piece]}${f.on === false ? ' (off)' : ''}<br><span class="s">${FK.BASES[f.base]}, ${FK.HELMETS[f.helmet]}, ${FK.WEAPONS[f.weapon]}, ${FK.SHIELDS[f.shield]}, ${FK.TINTS[f.tint][0]}</span></span><button class="p-btn ghost" data-fx="edit" data-v="${f.id}">Edit</button></div>`).join('');
    const ed = E ? `<div class="card" style="margin-top:10px"><span class="p-micro">${L.some((f) => f.id === E.id) ? 'Edit fighter' : 'New fighter'}</span>
      <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:8px">
        <div><canvas id="fkCanvas" style="width:100%;aspect-ratio:3/4;display:block;border-radius:10px;background:radial-gradient(#2a2238,#0d0b12)"></canvas>
          <div class="acts" style="margin-top:6px"><button class="p-btn ghost" data-fx="move" data-v="attack">Attack</button><button class="p-btn ghost" data-fx="move" data-v="block">Block</button><button class="p-btn ghost" data-fx="move" data-v="cheer">Cheer</button></div></div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <label class="field"><span class="p-micro">Name</span><input class="p-input" style="padding:8px" data-fk="name" value="${esc(E.name)}" maxlength="24"></label>
          <label class="field"><span class="p-micro">Stands in for</span>${opt('piece', FK.PIECES, E.piece)}</label>
          <label class="field"><span class="p-micro">Body</span>${opt('base', FK.BASES, E.base)}</label>
          <label class="field"><span class="p-micro">Helmet</span>${opt('helmet', FK.HELMETS, E.helmet)}</label>
          <label class="field"><span class="p-micro">Weapon</span>${opt('weapon', FK.WEAPONS, E.weapon)}</label>
          <label class="field"><span class="p-micro">Shield</span>${opt('shield', FK.SHIELDS, E.shield)}</label>
          <label class="field"><span class="p-micro">Armour colour</span>${opt('tint', FK.TINTS, E.tint)}</label>
        </div></div>
      <p class="small">Strength, health and moves come from the chess piece, so your fighter looks new and still plays fair.</p>
      <div class="acts"><button class="p-btn primary" data-fx="save">Save fighter</button><button class="p-btn ghost" data-fx="cancel">Close</button>${L.some((f) => f.id === E.id) ? `<button class="p-btn ghost" data-fx="toggle">${E.on === false ? 'Switch on' : 'Switch off'}</button><button class="p-btn ghost" data-fx="del">Delete</button>` : ''}</div></div>` : '';
    return `<div class="card"><span class="p-micro">My fighters</span><p class="small">Make your own Battle chess fighters: pick a body, a helmet, a weapon, a shield and an armour colour. Each one stands in for one of your pieces when Play > Battle chess > Your team is set to My fighters, and in Arena > Party for that piece. The newest fighter for a piece is the one used.</p>
      <div class="glist" style="margin-top:8px">${rows || '<p class="small">No fighters yet.</p>'}</div>
      ${E ? '' : `<div class="acts"><button class="p-btn primary" data-fx="new">${icon('plus')}New fighter</button></div>`}</div>${ed}`;
  }
  async function mountPreview() {
    const c = document.getElementById('fkCanvas'); if (!c || !FS.edit) return;
    try {
      if (!FS.pv || FS.pvC !== c) { if (FS.pv) FS.pv.dispose(); FS.pvC = c; const { createPreview } = await import('./fighter_preview.js'); FS.pv = await createPreview(c); }
      await FS.pv.show(FS.edit);
    } catch (e) { const p = c.parentElement; if (p) p.insertAdjacentHTML('beforeend', '<p class="small">The 3D preview could not start in this browser. Your choices still save.</p>'); }
  }
  function fighterClick(b) {
    const a = b.dataset.fx;
    if (a === 'new') { FS.edit = FK.blank(S.pty.me || 'n'); return draw(); }
    if (a === 'edit') { FS.edit = { ...FK.list().find((f) => f.id === b.dataset.v) }; return draw(); }
    if (a === 'cancel') { FS.edit = null; if (FS.pv) { FS.pv.dispose(); FS.pv = null; } return draw(); }
    if (a === 'move') { if (FS.pv) FS.pv.play(b.dataset.v); return; }
    if (a === 'save') { const n = (document.querySelector('[data-fk="name"]') || {}).value; FS.edit.name = (n || '').trim() || 'My ' + FK.PIECES[FS.edit.piece]; try { FK.save(FS.edit); toast(`${FS.edit.name} saved. Set Your team to My fighters in Play > Battle chess to use it.`, 'check'); } catch (e) { toast(e.message, 'warn'); } return draw(); }
    if (a === 'toggle') { FS.edit.on = FS.edit.on === false; FK.save(FS.edit); return draw(); }
    if (a === 'del') { FK.remove(FS.edit.id); FS.edit = null; if (FS.pv) { FS.pv.dispose(); FS.pv = null; } toast('Fighter deleted.', 'trash'); return draw(); }
  }
  async function partyPlay(game) {
    const { runParty } = await import('./party.js');
    const foe = LADDER[Math.floor(Math.random() * LADDER.length)];
    const res = await runParty({ game, you: 'att', skill: PSKILL[S.pty.foe] ?? 0.5, att: dressed(S.pty.me), def: { type: foe, color: 'b', frac: 1 }, square: 'e4', lowGfx: gfxLevel() === 'phone' });
    const P = read(PK, { g: {}, nights: { w: 0, l: 0 } }), r = P.g[res.game] || (P.g[res.game] = { w: 0, l: 0, best: 0 }), won = res.winner === 'att';
    if (won) r.w++; else r.l++; r.best = Math.max(r.best, res.scores[0]);
    const N = S.pty.night;
    if (N) { N.i++; if (won) N.w++; else N.l++; if (N.w >= 2 || N.l >= 2 || N.i >= 3) { if (N.w > N.l) P.nights.w++; else P.nights.l++; toast(N.w > N.l ? `You won Party night, ${N.w} to ${N.l}.` : `The computer won Party night, ${N.l} to ${N.w}.`, 'check'); S.pty.night = null; } }
    write(PK, P);
    window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'mini' } }));
    draw();
  }
  async function ladderFight() {
    const R = S.lad.run || (S.lad.run = { stage: 0, frac: 1 });
    const { mine: myPack, his: foePack } = packFor(), foe = LADDER[R.stage];
    const mk = (side, type, color, pack, frac) => { const max = CLASSES[type].hp * (side === 'att' ? 1.1 : 1); return { side, type, color, pack, max, hp: max * frac, bonuses: side === 'att' ? ['attacker +10%'] : [] }; };
    const duel = { square: 'e4', att: mk('att', S.lad.me, 'w', myPack, R.frac), def: mk('def', foe, 'b', foePack, 1) }; dress(duel.att, 'w');
    const skill = 0.3 + R.stage * 0.09;
    let res;
    try { const { runDuel } = await import('./battle_view.js'); res = await runDuel({ duel, you: 'att', skill, gfx: gfxLevel() }); }
    catch (e) { toast('The fight could not start on this device (3D graphics are off or not supported).', 'warn'); return; }
    const L = read(LK, { best: {}, wins: 0 });
    if (res.winner === 'att') {
      L.wins += 1; R.stage += 1; R.frac = Math.min(1, res.left + (1 - res.left) * 0.5);
      L.best[S.lad.me] = Math.max(L.best[S.lad.me] || 0, R.stage); write(LK, L);
      window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'mini' } }));
      if (R.stage >= 6) { toast(`Ladder cleared with the ${CLASSES[S.lad.me].name}: six wins in a row.`, 'check'); S.lad.run = null; }
      else toast(`You beat the ${CLASSES[foe].name}. Next: the ${CLASSES[LADDER[R.stage]].name}.`, 'check');
    } else { toast(`The ${CLASSES[foe].name} beat you at fight ${R.stage + 1} of 6.`, 'warn'); S.lad.run = null; }
    draw();
  }
  function rankedHtml() {
    const R = ranked(), n = R.games.length, w = R.games.filter((g) => g.score === 1).length, d = R.games.filter((g) => g.score === 0.5).length;
    const pts = R.games.slice(0, 40).reverse().map((g) => g.after), lo = Math.min(...pts, R.rating || 1200) - 20, hi = Math.max(...pts, R.rating || 1200) + 20;
    const path = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, pts.length - 1) * 300).toFixed(2)},${(80 - (v - lo) / (hi - lo) * 76).toFixed(2)}`).join(' ');
    const target = Math.round(R.rating || ratingHint() || 1200);
    return `<div class="card"><span class="p-micro">Your rating in this app · ${n} ranked game${n === 1 ? '' : 's'}</span><h2>${R.rating == null ? 'Not rated yet' : R.rating.toFixed(2)}</h2>
      ${n ? `<p class="small">Wins ${w}, draws ${d}, losses ${n - w - d}. ${n < 20 ? `Provisional: ratings move fast for the first 20 games (${20 - n} to go).` : ''}</p><svg class="p-chart rk" viewBox="0 0 300 84" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="var(--ui-accent)" stroke-width="2"/></svg>` : '<p class="small">Play ranked games to get a rating. It uses the same scale as the human-like opponents (Lichess blitz).</p>'}
      <label class="field" style="max-width:220px;margin-top:10px"><span class="p-micro">Opponent rating</span><input class="inp" type="number" id="rkElo" min="600" max="2600" step="50" value="${Math.max(600, Math.min(2600, Math.round(target / 50) * 50))}"></label>
      <label class="field" style="max-width:320px;margin-top:10px"><span class="p-micro">Clock</span><select class="sel" id="rkTc">${TIMES.map(([v, t]) => `<option value="${v}" ${(S.tc || '600+0') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <div class="acts"><button class="p-btn primary" data-a="rk-go">${icon('play')}Play a ranked game</button></div>
      <p class="small">Ranked rules: a human-like opponent at the rating you pick, random colour, no coach, no take-backs. Your result changes your rating; normal games never do.</p></div>
      ${n ? `<div class="card"><span class="p-micro">Last games</span><div class="glist">${R.games.slice(0, 15).map((g) => `<div class="grow"><span>${esc(g.opp)}</span><span class="res small">${g.score === 1 ? 'win' : g.score === 0.5 ? 'draw' : 'loss'}</span><span class="s">${g.delta >= 0 ? '+' : ''}${g.delta.toFixed(2)} · ${g.after.toFixed(2)}</span></div>`).join('')}</div></div>` : ''}`;
  }

  // ---------------- tournaments ----------------
  function pool() {
    const L = [];
    [1, 5, 10, 15, 20].forEach((l) => L.push({ kind: 'engine', level: l }));
    [800, 1200, 1600, 2000, 2400].forEach((e) => L.push({ kind: 'human', elo: e }));
    Personas.BUILT_IN.forEach((p) => L.push({ kind: 'style', id: p.id }));
    Personas.greats().forEach((g) => L.push({ kind: 'great', id: g.id, elo: 2000 }));
    return L;
  }
  const key = (e) => `${e.kind}:${e.level || ''}:${e.elo || ''}:${e.id || ''}`;
  function tourHtml() {
    const T = S.T;
    if (!T) {
      const P = pool();
      return `<div class="card"><span class="p-micro">New tournament · round robin</span><h3>Pick 3 to 8 players (${S.pick.length} picked)</h3><p class="small">Every player meets every other player once, colours balanced. You watch the games on the board. Famous players play at 2000 here.</p>
        <div class="greats">${P.map((e) => `<button class="great${S.pick.some((p) => key(p) === key(e)) ? ' on' : ''}" data-ent="${esc(key(e))}"><b>${esc(entrantName(e))}</b><span class="yrs">${e.kind === 'great' ? 'famous player' : e.kind}</span></button>`).join('')}</div>
        <div class="acts"><button class="p-btn primary" data-a="t-new" ${S.pick.length >= 3 && S.pick.length <= 8 ? '' : 'disabled'}>Create the tournament</button><button class="p-btn ghost" data-a="t-rand">Pick 6 at random</button></div></div>`;
    }
    const st = standings(T), done = T.games.filter((g) => g.res != null).length, cur = T.games.find((g) => g.res == null);
    return `<div class="card"><span class="p-micro">Tournament · ${done} of ${T.games.length} games played</span><h3>${done === T.games.length ? `Winner: ${esc(st[0].name)}` : cur ? `${esc(T.players[cur.w].name)} vs ${esc(T.players[cur.b].name)}` : ''}</h3>
      ${S.g && S.run ? `<div class="oline">${esc(S.g.history().slice(-12).join(' '))}</div>` : ''}
      <div class="acts">${done < T.games.length ? `<button class="p-btn primary" data-a="t-run">${S.run ? 'Pause' : done ? 'Continue' : 'Start'}</button>` : ''}<select class="sel" id="tSpeed" style="max-width:180px"><option value="fast" ${S.speed === 'fast' ? 'selected' : ''}>Fast</option><option value="normal" ${S.speed === 'normal' ? 'selected' : ''}>Normal</option><option value="slow" ${S.speed === 'slow' ? 'selected' : ''}>Slow, to watch</option></select><button class="p-btn ghost" data-a="t-end">${done === T.games.length ? 'New tournament' : 'Cancel the tournament'}</button></div>
      <table class="rtab"><thead><tr><th>#</th><th>Player</th><th>Points</th><th>Played</th><th>W</th><th>D</th><th>L</th></tr></thead><tbody>${st.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.pts.toFixed(1)}</td><td>${r.n}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td></tr>`).join('')}</tbody></table>
      <p class="small">Games end on mate, stalemate, repetition, the 50-move rule, too little material, or at 200 half-moves (draw). Tie order: points, then wins.</p></div>
      ${done ? `<div class="card"><span class="p-micro">Results</span><div class="glist">${T.games.filter((g) => g.res != null).map((g) => `<div class="grow"><span>${esc(T.players[g.w].name)} vs ${esc(T.players[g.b].name)}</span><span class="res small">${g.res}</span><span class="s">${g.plies} half-moves</span></div>`).join('')}</div></div>` : ''}`;
  }
  function standings(T) {
    const r = T.players.map((p) => ({ name: p.name, pts: 0, n: 0, w: 0, d: 0, l: 0 }));
    T.games.filter((g) => g.res != null).forEach((g) => { const [a, b] = g.res === '1-0' ? [1, 0] : g.res === '0-1' ? [0, 1] : [0.5, 0.5]; [[g.w, a], [g.b, b]].forEach(([i, s]) => { r[i].pts += s; r[i].n++; if (s === 1) r[i].w++; else if (s === 0.5) r[i].d++; else r[i].l++; }); });
    return r.sort((a, b) => b.pts - a.pts || b.w - a.w);
  }
  function makeT(players) {   // round robin, circle method, colours alternate
    const P = players.map((e) => ({ ...e, name: entrantName(e) })), n = P.length, ids = [...Array(n).keys()]; if (n % 2) ids.push(-1);
    const games = [], m = ids.length;
    for (let r = 0; r < m - 1; r++) { for (let i = 0; i < m / 2; i++) { const a = ids[i], b = ids[m - 1 - i]; if (a >= 0 && b >= 0) games.push(r % 2 ? { w: b, b: a, res: null } : { w: a, b: b, res: null }); } ids.splice(1, 0, ids.pop()); }
    S.T = { players: P, games, created: Date.now() }; saveT();
  }
  async function moveFor(e, g, fens) {
    const hist = g.history();
    if (e.kind === 'engine') return (await engine.analyse(g.fen(), { skill: e.level - 1, movetime: 60 + e.level * 15 })).bestmove;
    const P = e.kind === 'style' || e.kind === 'great' ? Personas.get(e.id) : null;
    if (P && e.kind === 'great') await Personas.withBook(P);
    const san = P ? Personas.bookMove(P, hist) : null;
    if (san) { const mv = new Chess(g.fen()).move(san, { sloppy: true }); if (mv) return mv.from + mv.to + (mv.promotion || ''); }
    if (!maia.session) await maia.load(() => {});
    const elo = e.kind === 'human' ? e.elo : e.kind === 'great' ? e.elo : P.elo, pred = await maia.predict(fens, elo, elo);
    return (P ? Personas.styled(pred, P) : Maia.choose(pred, hist.length < 12)).uci;
  }
  async function runLoop() {
    const T = S.T, gap = { fast: 0, normal: 250, slow: 900 };
    while (S.run) {
      const gi = T.games.findIndex((x) => x.res == null); if (gi < 0) { S.run = false; window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'mini', n: 0, extra: { tourney: 1 } } })); toast(`Tournament over. Winner: ${standings(T)[0].name}.`, 'check'); draw(); return; }
      const G = T.games[gi], g = new Chess(), fens = [g.fen()]; S.g = g; await engine.newGame(); draw();
      while (S.run && !g.game_over() && g.history().length < 200) {
        const e = T.players[g.turn() === 'w' ? G.w : G.b];
        let u; try { u = await moveFor(e, g, fens); } catch (err) { u = null; }
        if (!S.run) return;
        const mv = u && g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); if (!mv) break;
        fens.push(g.fen());
        if (sec() === 'arena' && S.tab === 'tourney') { board.set({ fen: g.fen(), last: mv.from + mv.to }); caption(`<span class="k">${esc(T.players[G.w].name)} vs ${esc(T.players[G.b].name)}</span>Move ${Math.ceil(g.history().length / 2)}`); }
        await new Promise((r) => setTimeout(r, gap[S.speed]));
      }
      if (!S.run) return;
      G.res = g.in_checkmate() ? (g.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2'; G.plies = g.history().length; G.pgn = g.pgn(); saveT(); draw();
    }
  }
  let sec = () => 'arena';
  el().addEventListener('click', (ev) => {
    const fx = ev.target.closest('[data-fx]'); if (fx) return fighterClick(fx);
    const b = ev.target.closest('[data-a],[data-tab],[data-ent],[data-lme],[data-pme],[data-pg]'); if (!b) return;
    if (b.dataset.pme) { S.pty.me = b.dataset.pme; return draw(); }
    if (b.dataset.pg) return partyPlay(b.dataset.pg);
    if (b.dataset.lme) { S.lad.me = b.dataset.lme; return draw(); }
    if (b.dataset.tab) { S.tab = b.dataset.tab; return draw(); }
    if (b.dataset.ent) { const e = pool().find((p) => key(p) === b.dataset.ent), i = S.pick.findIndex((p) => key(p) === b.dataset.ent); if (i >= 0) S.pick.splice(i, 1); else if (S.pick.length < 8) S.pick.push(e); return draw(); }
    const a = b.dataset.a;
    if (a === 'rk-go') { const elo = Math.max(600, Math.min(2600, +$('#rkElo').value || 1200)); S.tc = $('#rkTc').value; return startRanked(elo, S.tc); }
    if (a === 't-rand') { const P = pool().sort(() => Math.random() - 0.5); S.pick = P.slice(0, 6); return draw(); }
    if (a === 't-new') { makeT(S.pick); S.pick = []; return draw(); }
    if (a === 't-run') { S.run = !S.run; if (S.run) { boardIntoView(); runLoop(); } return draw(); }
    if (a === 'l-go') return ladderFight();
    if (a === 'l-stop') { S.lad.run = null; return draw(); }
    if (a === 'gfx') return dispatchEvent(new CustomEvent('mcm:open-graphics'));
    if (a === 'p-night') { if (!S.pty.night) S.pty.night = { i: 0, w: 0, l: 0, order: Object.keys(PGAMES).sort(() => Math.random() - 0.5) }; return partyPlay(S.pty.night.order[S.pty.night.i % S.pty.night.order.length]); }
    if (a === 'p-stop') { S.pty.night = null; return draw(); }
    if (a === 't-end') { S.run = false; S.T = null; S.g = null; saveT(); return draw(); }
  });
  el().addEventListener('change', (ev) => { const k = ev.target.dataset && ev.target.dataset.fk; if (k && FS.edit && k !== 'name') { FS.edit[k] = ev.target.value; if (FS.pv) FS.pv.show(FS.edit); return; } if (ev.target.id === 'tSpeed') S.speed = ev.target.value; if (ev.target.id === 'pFoe') S.pty.foe = ev.target.value; });
  return { draw, pause() { S.run = false; }, setSec(f) { sec = f; }, state: () => S };
}
