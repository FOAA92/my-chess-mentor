// My Chess Mentor: Playbooks section. Your own opening books: make several, add chapters (from a template, your
// Train sets, a PGN, or lines you play on the board), write the plan and the traps, then drill, practise against the
// computer, and check where your real games left the book.
import { promotes, askPiece } from './play_table.js';
import * as PB from './playbooks.js';
import * as O from './openings.js';

export function createPlaybookUI(x) {
  const { board, $, esc, icon, toast, caption, legalTo, ownPiece, kingOf, openTrain, practice, getUser, loadRecs, boardIntoView } = x;
  const S = { pb: null, ch: null, line: -1, step: 0, rec: null, pick: null, check: null, mst: null, holes: null };
  const el = () => $('#s-playbook');
  const side = (c) => (c === 'b' ? 'Black' : 'White');
  const mv = (moves, upto = moves.length) => moves.slice(0, upto).map((m, k) => (k % 2 === 0 ? `<span class="n">${k / 2 + 1}.</span>` : '') + `<span>${esc(m)}</span>`).join(' ');
  const fenAfter = (moves, n = moves.length) => { const c = new Chess(); moves.slice(0, n).forEach((m) => c.move(m, { sloppy: true })); return c; };
  const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const fname = (t) => t.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'Playbook';

  function drawBoard() {
    if (S.rec) { const g = S.rec.g; board.set({ fen: g.fen(), last: S.rec.last, pick: S.pick, dots: S.pick ? legalTo(g.fen(), S.pick) : [], check: g.in_check() ? kingOf(g) : null, flip: S.rec.color === 'b' }); caption(`<span class="k">Recording</span>Play both sides. ${S.mst ? 'Masters here: ' + esc(S.mst) : ''}`); return; }
    const c = chap(), set = c && PB.setOf(c), l = set && S.line >= 0 ? set.lines[S.line] : null;
    if (l) { const g = fenAfter(l.moves, S.step), h = g.history({ verbose: true }), last = h[h.length - 1]; board.set({ fen: g.fen(), last: last ? last.from + last.to : null, flip: c.color === 'b' }); caption(`<span class="k">${esc(l.name)}</span>Move ${S.step} of ${l.moves.length}. Left and right arrows step through.`); }
    else { const root = set ? PB.rootOf(set.lines.map((z) => z.moves)) : []; const g = fenAfter(root); board.set({ fen: g.fen(), flip: c ? c.color === 'b' : false }); caption(c ? `<span class="k">${esc(c.name)}</span>The position where this chapter starts.` : ''); }
  }
  const pbook = () => (S.pb ? PB.get(S.pb) : null);
  const chap = () => { const p = pbook(); return p && S.ch ? p.chapters.find((c) => c.id === S.ch) : null; };
  function stats(set) { return set ? O.stats({ ...set, lines: set.lines.map((l, i) => ({ ...l, id: `${set.id}:${i}`, avoid: /\bAVOID\b/i.test(l.name) })) }) : { total: 0, mastered: 0, due: 0, learned: 0 }; }

  async function draw() {
    const p = pbook(); if (S.pb && !p) { S.pb = null; S.ch = null; }
    if (!S.pb) return home();
    if (!S.ch) return pbView(p);
    return chView(p, chap());
  }
  async function home() {
    const list = PB.all(), T = await PB.templates();
    el().innerHTML = `<div class="card"><span class="p-micro">Playbooks · your own opening books</span><h2>${list.length ? `${list.length} playbook${list.length === 1 ? '' : 's'}` : 'Make your first playbook'}</h2>
      <p class="small">A playbook holds your openings as chapters: the lines, the plan, the traps. Make as many as you like: one for tournaments, one for fun. Lines you add here can be drilled in Train and practised against the computer.</p>
      <div class="pb-new"><input class="inp" id="pbName" placeholder="Name, for example Tournament" maxlength="60"><select class="sel" id="pbTpl"><option value="">Empty</option>${T.map((t) => `<option value="${esc(t.id)}">Start from: ${esc(t.name)}</option>`).join('')}</select><button class="p-btn primary" data-a="new">${icon('plus')}Create</button></div>
      <div class="acts"><label class="p-btn ghost" style="cursor:pointer">${icon('upload')}Import a playbook or PGN file<input type="file" accept=".json,.pgn,.html,.htm,.txt" data-import hidden></label></div></div>
      ${list.map((pb) => { const n = pb.chapters.reduce((s, c) => { const st = stats(PB.setOf(c)); s.t += st.total; s.m += st.mastered; s.d += st.due; return s; }, { t: 0, m: 0, d: 0 });
        return `<div class="card pbc"><div class="oset-h"><div><span class="p-micro">${pb.chapters.length} chapter${pb.chapters.length === 1 ? '' : 's'} · ${n.t} lines · ${n.d} due</span><h3>${esc(pb.name)}</h3>${pb.note ? `<p class="small">${esc(pb.note)}</p>` : ''}</div><div class="oset-n"><b>${n.m} of ${n.t}</b><span class="small">mastered</span></div></div>
        <div class="p-meter"><i style="width:${n.t ? (n.m / n.t * 100).toFixed(2) : 0}%"></i></div>
        <div class="acts"><button class="p-btn primary" data-a="open" data-v="${pb.id}">Open</button><button class="p-btn ghost" data-a="dup" data-v="${pb.id}">${icon('copy')}Duplicate</button><button class="p-btn ghost" data-a="export" data-v="${pb.id}">${icon('download')}Export</button><button class="p-btn ghost" data-a="del" data-v="${pb.id}">${icon('trash')}Delete</button></div></div>`; }).join('')}`;
    drawBoard();
  }
  function pbView(p) {
    el().innerHTML = `<div class="pbtop"><button class="p-btn ghost" data-a="home">${icon('chevron')}<span>All playbooks</span></button></div>
      <div class="card"><span class="p-micro">Playbook</span><input class="inp h2inp" id="pbTitle" value="${esc(p.name)}" maxlength="60" aria-label="Playbook name"><textarea class="ta" id="pbNote" placeholder="What this playbook is for (optional)">${esc(p.note || '')}</textarea><div class="acts"><button class="p-btn ghost" data-a="savepb">Save name and note</button><button class="p-btn ghost" data-a="export" data-v="${p.id}">${icon('download')}Export</button></div></div>
      ${p.chapters.map((c, i) => { const set = PB.setOf(c), st = stats(set);
        return `<div class="card pbch"><div class="oset-h"><div><span class="p-micro">Chapter ${i + 1} · ${side(c.color)} · ${st.total} lines · ${st.due} due</span><h3>${esc(c.name)}</h3>${c.plan ? `<p class="small">${esc(c.plan.slice(0, 180))}${c.plan.length > 180 ? '...' : ''}</p>` : ''}</div><div class="oset-n"><b>${st.mastered} of ${st.total}</b><span class="small">mastered</span></div></div>
        <div class="acts"><button class="p-btn primary" data-a="ch" data-v="${c.id}">Open</button><button class="p-btn ghost" data-a="drill" data-v="${c.id}">${icon('target')}Drill</button><button class="p-btn ghost" data-a="practice" data-v="${c.id}">${icon('play')}Practise</button><button class="p-icon-btn" data-a="up" data-v="${c.id}" aria-label="Move up" ${i ? '' : 'disabled'}>&#8593;</button><button class="p-icon-btn" data-a="down" data-v="${c.id}" aria-label="Move down" ${i < p.chapters.length - 1 ? '' : 'disabled'}>&#8595;</button></div></div>`; }).join('')}
      <div class="card"><span class="p-micro">Add a chapter</span><div class="pb-new"><input class="inp" id="chName" placeholder="Chapter name, for example Ponziani" maxlength="60"><select class="sel" id="chColor"><option value="w">I play White</option><option value="b">I play Black</option></select></div>
        <div class="pb-new"><select class="sel" id="chFrom"><option value="">Start empty (record lines on the board)</option></select><button class="p-btn primary" data-a="addch">${icon('plus')}Add chapter</button></div>
        <div class="acts"><label class="p-btn ghost" style="cursor:pointer">${icon('upload')}Or import a PGN as chapters<input type="file" accept=".pgn,.html,.htm,.txt" data-chimport hidden></label></div></div>`;
    O.sets().then((sets) => { const s = $('#chFrom'); if (s) s.innerHTML = `<option value="">Start empty (record lines on the board)</option>` + sets.filter((z) => !(z.id || '').startsWith('my-pb-')).map((z) => `<option value="${esc(z.id)}">Copy lines from: ${esc(z.name)}</option>`).join(''); });
    drawBoard();
  }
  function chView(p, c) {
    if (!c) { S.ch = null; return pbView(p); }
    const set = PB.setOf(c), lines = set ? set.lines : [], st = stats(set), R = S.check;
    el().innerHTML = `<div class="pbtop"><button class="p-btn ghost" data-a="back">${icon('chevron')}<span>${esc(p.name)}</span></button></div>
      <div class="card"><span class="p-micro">Chapter · ${side(c.color)} · ${st.total} lines · ${st.mastered} mastered · ${st.due} due</span><input class="inp h2inp" id="chTitle" value="${esc(c.name)}" maxlength="60" aria-label="Chapter name">
        <div class="acts"><button class="p-btn primary" data-a="drill" data-v="${c.id}">${icon('target')}Drill in Train</button><button class="p-btn accent-outline" data-a="practice" data-v="${c.id}">${icon('play')}Practise against the computer</button><button class="p-btn ghost" data-a="check">${icon('search')}Check my games</button><button class="p-btn ghost" data-a="holes" ${st.total ? '' : 'disabled'}>${icon('target')}Find the holes</button></div></div>
      ${S.holes && S.holes.ch === c.id ? holesHtml(S.holes) : ''}${R ? checkHtml(R, c) : ''}
      <div class="card"><span class="p-micro">The plan</span><textarea class="ta pbta" id="chPlan" placeholder="What you aim for: the pawn centre, where the pieces go, the typical plan">${esc(c.plan || '')}</textarea>
        <span class="p-micro">Traps and things to watch</span><textarea class="ta pbta" id="chTraps" placeholder="Traps you set, traps to avoid">${esc(c.traps || '')}</textarea>
        <div class="acts"><button class="p-btn ghost" data-a="savech">Save</button><button class="p-btn ghost" data-a="delch">${icon('trash')}Delete chapter</button></div></div>
      <div class="card"><span class="p-micro">Lines (${lines.length}) · tap one to see it on the board</span>
        <div class="glist">${lines.map((l, i) => `<div class="grow pbline${i === S.line ? ' on' : ''}"><button class="pbl" data-a="line" data-v="${i}"><span>${esc(l.name)}</span><span class="s">${esc(l.moves.length)} half-moves</span></button><button class="p-icon-btn" data-a="dline" data-v="${i}" aria-label="Delete this line">${icon('trash')}</button></div>`).join('') || '<p class="small">No lines yet. Record one below, or import a PGN.</p>'}</div>
        ${S.line >= 0 && lines[S.line] ? `<div class="oline" style="margin-top:8px">${mv(lines[S.line].moves, S.step)}</div>${lines[S.line].note ? `<p class="small">${esc(lines[S.line].note)}</p>` : ''}<div class="acts"><button class="p-btn ghost" data-a="st" data-v="-1">Back</button><button class="p-btn ghost" data-a="st" data-v="1">Forward</button></div>` : ''}
      </div>
      <div class="card"><span class="p-micro">Add a line</span>${S.rec ? `<p class="small">Play the moves for both sides on the board. ${S.rec.g.history().length} half-moves so far.</p><div class="oline">${mv(S.rec.g.history()) || '<span class="small">Start position</span>'}</div>
        <input class="inp" id="lnName" placeholder="Line name, for example 3...d5 4.Qa4" maxlength="80"><input class="inp" id="lnNote" placeholder="Note (optional)" maxlength="300">
        <div class="acts"><button class="p-btn primary" data-a="recsave" ${S.rec.g.history().length ? '' : 'disabled'}>Save line</button><button class="p-btn ghost" data-a="recundo">Undo a move</button><button class="p-btn ghost" data-a="recstop">Cancel</button></div>`
        : `<div class="acts"><button class="p-btn primary" data-a="rec">${icon('edit')}Record a line on the board</button><button class="p-btn ghost" data-a="recfrom" ${S.line >= 0 ? '' : 'disabled'}>Start from the line shown</button></div><textarea class="ta" id="lnPaste" placeholder="Or paste moves or PGN, for example 1.e4 e5 2.Nf3 Nc6 3.c3"></textarea><div class="acts"><button class="p-btn ghost" data-a="paste">Add pasted moves</button></div>`}</div>`;
    drawBoard();
  }
  function holesHtml(H) {
    if (H.msg) return `<div class="card"><span class="p-micro">Holes in this chapter</span><p class="small">${esc(H.msg)}</p></div>`;
    const no = (h) => `${Math.floor(h.before.length / 2) + 1}${h.before.length % 2 ? '...' : '.'}${h.san}`;
    return `<div class="card"><span class="p-micro">Holes in this chapter · ${H.looked} position${H.looked === 1 ? '' : 's'} checked</span>
      <p class="small">${H.holes.length ? 'Replies that masters often play and your lines do not answer, most likely first. "Often" is how many of 100 games from the start of the chapter reach that move.' : 'No holes: every common master reply has an answer in this chapter.'}${H.offline ? ' The masters database stopped answering, so this list may be incomplete.' : ''}</p>
      <div class="glist">${H.holes.slice(0, 10).map((h, i) => `<div class="grow" style="flex-wrap:wrap"><span style="flex:1;min-width:180px"><b>${esc(no(h))}</b> <span class="small">after</span> <span class="oline">${mv(h.before)}</span></span><span class="small">often ${h.often.toFixed(2)} · ${h.share.toFixed(2)}% here</span>${h.added ? '<span class="small" style="color:var(--ui-ok)">line added</span>' : `<button class="p-btn accent-outline" data-a="hole-see" data-v="${i}">Show</button><button class="p-btn primary" data-a="hole-add" data-v="${i}">Add an answer</button>`}</div>`).join('')}</div></div>`;
  }
  async function runHoles(c) {
    const set = PB.setOf(c); S.holes = { ch: c.id, msg: 'Looking at the masters database...' }; await draw();
    const r = await PB.findHoles(set.lines.map((l) => l.moves), c.color, O.masters, { onStep: (n, t) => { if (S.ch !== c.id || !S.holes || !S.holes.msg) return; S.holes.msg = `Checked ${n} of up to ${t} positions...`; const p = [...el().querySelectorAll('.card')].find((x) => /Holes in this chapter/.test(x.textContent)); if (p) p.querySelector('p').textContent = S.holes.msg; } });
    if (S.ch !== c.id) return; S.holes = r && r.looked ? { ch: c.id, ...r } : { ch: c.id, msg: r && r.offline ? 'This needs the internet (Lichess masters database).' : 'Nothing to check in this chapter yet.' }; draw();
  }
  function checkHtml(R, c) {
    if (R.msg) return `<div class="card"><span class="p-micro">Your games</span><p class="small">${esc(R.msg)}</p></div>`;
    const row = (d, mine) => `<div class="grow"><span class="oline">${mv(d.before.concat([d.played]))}</span><span class="res small">${d.n} game${d.n === 1 ? '' : 's'} · ${(100 * d.pts / d.n).toFixed(2)}%</span><span class="s">${mine ? 'book: ' : 'not in book; you know: '}${esc(d.book.join(', '))}</span></div>`;
    return `<div class="card"><span class="p-micro">Your games in this chapter · from My patterns</span><h3>${R.games} game${R.games === 1 ? '' : 's'} ${R.root.length ? `start with ${esc(R.root.join(' '))}` : 'with this colour'}</h3>
      <p class="small">Score ${R.games ? (100 * R.score / R.games).toFixed(2) : '0.00'}%. Stayed in the book to its end: ${R.followed}. Below: where the game left the book, most frequent first.</p>
      ${R.mine.length ? `<span class="p-micro">You left the book (fix these first)</span><div class="glist">${R.mine.slice(0, 8).map((d) => row(d, true)).join('')}</div>` : '<p class="small">You never left the book first. Well done.</p>'}
      ${R.theirs.length ? `<span class="p-micro" style="margin-top:10px;display:block">Your opponent left the book (lines to add)</span><div class="glist">${R.theirs.slice(0, 8).map((d) => row(d, false)).join('')}</div>` : ''}</div>`;
  }

  async function runCheck(c) {
    const set = PB.setOf(c), user = (getUser() || '').toLowerCase();
    if (!user) { S.check = { msg: 'Type your chess.com username in My patterns and download your games first.' }; return draw(); }
    const recs = await loadRecs(user);
    if (!recs || !recs.length) { S.check = { msg: `No downloaded games for ${user} yet. Open My patterns and download them first.` }; return draw(); }
    const r = PB.checkGames(set.lines.map((l) => l.moves), c.color, recs);
    S.check = r || { msg: 'This chapter has no lines yet.' }; draw();
  }
  async function masterHint() { if (!S.rec) return; const m = await O.masters(S.rec.g.fen()); S.mst = m && m.moves.length ? m.moves.slice(0, 3).map((z) => `${z.san} ${z.share.toFixed(2)}%`).join(', ') : ''; drawBoard(); }

  el().addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, v = b.dataset.v;
    const p = pbook(), c = chap();
    if (a === 'new') { const name = $('#pbName').value.trim(), t = $('#pbTpl').value; const pb = t ? await PB.fromTemplate(t, name || undefined) : PB.create(name || 'My playbook'); S.pb = pb.id; S.ch = null; toast('Playbook created.', 'check'); return draw(); }
    if (a === 'open') { S.pb = v; S.ch = null; S.line = -1; return draw(); }
    if (a === 'home') { S.pb = null; S.ch = null; S.rec = null; return draw(); }
    if (a === 'back') { S.ch = null; S.line = -1; S.rec = null; S.check = null; return draw(); }
    if (a === 'dup') { const d = PB.duplicate(v); toast(`Made a copy: ${d.name}.`, 'check'); return draw(); }
    if (a === 'export') { const d = PB.exportOne(v); download(`Playbook_${fname(d.name)}.json`, JSON.stringify(d, null, 1)); return toast('Saved as a file. Import it on any device under Playbooks.', 'check'); }
    if (a === 'del') { if (!confirmDel(b)) return; PB.remove(v); toast('Playbook deleted.', 'check'); return draw(); }
    if (a === 'savepb') { PB.rename(p.id, $('#pbTitle').value.trim(), $('#pbNote').value.trim()); toast('Saved.', 'check'); return draw(); }
    if (a === 'addch') { const name = $('#chName').value.trim() || 'New chapter', from = $('#chFrom').value; let lines = []; if (from) { const s = (await O.sets()).find((z) => z.id === from); lines = s ? s.lines.map((l) => ({ name: l.name, moves: l.moves, note: l.note })) : []; } S.ch = PB.addChapter(p.id, { name, color: $('#chColor').value, lines }); S.line = -1; return draw(); }
    if (a === 'ch') { S.ch = v; S.line = -1; S.check = null; S.rec = null; return draw(); }
    if (a === 'up' || a === 'down') { PB.moveChapter(p.id, v, a === 'up' ? -1 : 1); return draw(); }
    if (a === 'drill') { const cc = p.chapters.find((z) => z.id === v); return openTrain(cc.setId); }
    if (a === 'practice') { const cc = p.chapters.find((z) => z.id === v), s = PB.setOf(cc); if (!s || !s.lines.length) return toast('Add some lines first.', 'warn'); return practice(s.lines.map((l) => l.moves), cc.color, cc.name); }
    if (a === 'check') { S.check = { msg: 'Checking your games...' }; draw(); return runCheck(c); }
    if (a === 'holes') return runHoles(c);
    if (a === 'hole-see') { const h = S.holes.holes[+v], g = fenAfter([...h.before, h.san]), z = g.history({ verbose: true }).pop(); board.set({ fen: g.fen(), last: z.from + z.to, flip: c.color === 'b' }); caption(`<span class="k">Hole</span>${esc(h.san)}: what is your answer?`); return boardIntoView(); }
    if (a === 'hole-add') { const h = S.holes.holes[+v]; b.disabled = true; const m = await PB.fillHole(h, c.color, O.masters); if (!m) return toast('No master moves to build an answer from.', 'warn'); const n = h.before.length, nm = `${Math.floor(n / 2) + 1}${n % 2 ? '...' : '.'}${h.san} ${m.slice(n + 1, n + 4).join(' ')}`; PB.addLine(p.id, c.id, { name: nm, moves: m, note: `Answer to ${h.san}, from the most played master moves.` }); h.added = true; toast('Answer added to this chapter.', 'check'); return draw(); }
    if (a === 'savech') { PB.editChapter(p.id, c.id, { name: $('#chTitle').value.trim(), plan: $('#chPlan').value, traps: $('#chTraps').value }); toast('Saved.', 'check'); return draw(); }
    if (a === 'delch') { if (!confirmDel(b)) return; PB.removeChapter(p.id, c.id); S.ch = null; return draw(); }
    if (a === 'line') { S.line = +v; const s = PB.setOf(c); S.step = s.lines[S.line].moves.length; draw(); return boardIntoView(); }
    if (a === 'dline') { if (!confirmDel(b)) return; PB.removeLine(p.id, c.id, +v); S.line = -1; return draw(); }
    if (a === 'st') { const s = PB.setOf(c), l = s.lines[S.line]; S.step = Math.max(0, Math.min(l.moves.length, S.step + +v)); return draw(); }
    if (a === 'rec') { S.rec = { g: new Chess(), last: null, color: c.color }; S.pick = null; draw(); masterHint(); return boardIntoView(); }
    if (a === 'recfrom') { const s = PB.setOf(c), l = s.lines[S.line]; S.rec = { g: fenAfter(l.moves, S.step), last: null, color: c.color }; S.pick = null; draw(); masterHint(); return boardIntoView(); }
    if (a === 'recundo') { S.rec.g.undo(); S.rec.last = null; draw(); return masterHint(); }
    if (a === 'recstop') { S.rec = null; return draw(); }
    if (a === 'recsave') { const ok = PB.addLine(p.id, c.id, { name: $('#lnName').value.trim(), note: $('#lnNote').value.trim(), moves: S.rec.g.history() }); toast(ok ? 'Line saved.' : 'That line is already in this chapter.', ok ? 'check' : 'warn'); S.rec = null; return draw(); }
    if (a === 'paste') { const t = $('#lnPaste').value; const moves = t.replace(/\{[^}]*\}/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter((z) => z && !/^(\*|1-0|0-1|1\/2-1\/2)$/.test(z)); const ok = PB.addLine(p.id, c.id, { moves }); toast(ok ? 'Line added.' : 'Those moves are not a legal line, or it is already in.', ok ? 'check' : 'warn'); return draw(); }
  });
  let delArm = null;
  function confirmDel(b) { if (delArm === b) { delArm = null; return true; } delArm = b; b.classList.add('arm'); if (b.lastChild && b.lastChild.nodeType === 3) b.lastChild.textContent = ' Tap again to delete'; else toast('Tap again to delete.', 'warn'); setTimeout(() => { if (delArm === b) { delArm = null; draw(); } }, 3000); return false; }
  el().addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return; const text = await f.text();
    try {
      if (e.target.hasAttribute('data-import')) { const pb = PB.importFile(text, f.name); S.pb = pb.id; S.ch = null; toast(`Imported ${pb.name}: ${pb.chapters.length} chapters.`, 'check'); }
      if (e.target.hasAttribute('data-chimport')) { const tmp = PB.importFile(text, 'tmp'); tmp.chapters.forEach((cc) => { const s = PB.setOf(cc); PB.addChapter(S.pb, { name: cc.name, color: cc.color, lines: s ? s.lines : [] }); }); PB.remove(tmp.id); toast('Chapters imported.', 'check'); }
    } catch (err) { toast(err.message || 'Could not read that file.', 'warn'); }
    draw();
  });

  return {
    draw,
    async tap(s) {
      if (!S.rec) return; const g = S.rec.g, fen = g.fen();
      if (!S.pick || s === S.pick) { S.pick = s === S.pick ? null : ownPiece(fen, s) ? s : null; return drawBoard(); }
      if (!legalTo(fen, S.pick).includes(s)) { S.pick = ownPiece(fen, s) ? s : null; return drawBoard(); }
      const from = S.pick, pr = promotes(g, from, s) ? await askPiece(g.turn()) : 'q'; if (!pr || !S.rec || S.rec.g !== g) { S.pick = null; return drawBoard(); }
      const m = g.move({ from, to: s, promotion: pr }); S.pick = null; if (m) S.rec.last = m.from + m.to; draw(); masterHint();
    },
    key(k) { if (S.line >= 0 && !S.rec && (k === 'ArrowLeft' || k === 'ArrowRight')) { const b = el().querySelector(`[data-a="st"][data-v="${k === 'ArrowLeft' ? -1 : 1}"]`); if (b) b.click(); return true; } return false; },
    state: () => S,
  };
}
