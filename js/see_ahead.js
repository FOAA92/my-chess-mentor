// My Chess Mentor: two ways to train your inner board. See ahead: the first moves of a puzzle are only written, the board
// does not change, and you play the next move from the position in your head. Guess the move: sit in the winner's chair of
// a famous game, find each move yourself, and compare (the engine says how good your own idea was).
import * as P from './puzzles.js';
import { winPct } from './engine.js';
import { lineText } from './chessutil.js';
import { promotes, askPiece } from './play_table.js';
const KEY = 'mcm.ahead.v1', read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
// Points for a guess: 3 the same move, 2 as good (within 2 points of win chance), 1 playable (within 7), 0 worse.
export const points = (same, drop) => (same ? 3 : drop <= 2 ? 2 : drop <= 7 ? 1 : 0);
export const startPly = (moves, side) => { const n = Math.min(12, Math.max(4, Math.floor(moves / 5))); return n + ((n % 2 === 0) === (side === 'w') ? 0 : 1); };

export function createAhead(x) {
  const { T, show, esc, icon, toast, later, sideName, focus, legalTo, kingOf, tapMove, engine, ownPiece } = x;
  const S = Object.assign({ depth: 1, run: 0, best: {}, guess: {} }, read()), save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* kept for this visit */ } };
  const uci = (g, u) => g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
  async function ahead() {
    let p = null; const need = 2 + S.depth * 2; for (let k = 0; k < 40 && !p; k++) { const c = await P.pick(P.state.rating - 300 + S.run * 10, 'mix'); if (!c) break; if (c.moves.length >= need) p = c; else P.state.seen[c.id] = P.state.seen[c.id] || 0; if (!p) (T.skipA ||= []).push(c.id); }
    (T.skipA || []).forEach((id) => { if (!P.state.seen[id]) delete P.state.seen[id]; }); T.skipA = []; if (!p) return toast('No puzzle long enough was found. Try a shorter look ahead.', 'warn');
    const g = new Chess(p.fen); uci(g, p.moves[0]); const fen = g.fen(), told = []; for (let i = 1; i <= S.depth * 2; i++) told.push(uci(g, p.moves[i]).san);
    T.mode = { type: 'ahead', p, fen, told, real: g.fen(), me: new Chess(fen).turn(), want: p.moves[S.depth * 2 + 1], pick: null, done: false }; T.tab = 'puzzles'; show(); focus();
  }
  async function tapAhead(s) {
    const M = T.mode; if (M.done) return; if (!M.pick) { M.pick = s; return show(); } if (M.pick === s) { M.pick = null; return show(); }
    const from = M.pick; M.pick = null; const g = new Chess(M.real), pr = promotes(g, from, s) ? await askPiece(M.me) : 'q'; if (T.mode !== M) return; const mv = pr && g.move({ from, to: s, promotion: pr });
    if (!mv) { M.miss = (M.miss || 0) + 1; M.msg = `No piece of yours can go from ${from} to ${s} in that position. Play the written moves through in your head again.`; if (M.miss >= 3) return end(false); return show(); }
    end(from + s === M.want.slice(0, 4) || g.in_checkmate(), mv.san);
  }
  function end(ok, san) { const M = T.mode; M.done = true; M.ok = ok; M.yours = san; P.state.seen[M.p.id] = ok ? 1 : -1; P.save(); const k = 'd' + S.depth; S.run = ok ? S.run + 1 : 0; S.best[k] = Math.max(S.best[k] || 0, S.run); save(); if (ok) window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'puzzle', n: S.depth } })); const g = new Chess(M.real); M.ans = uci(g, M.want).san; M.after = g.fen(); show(); }

  // ---------- guess the move ----------
  function guess(c) {
    const g = new Chess(); if (!g.load_pgn(c.pgn, { sloppy: true })) return toast('That game could not be opened.', 'warn'); const mv = g.history(), me = c.result === '0-1' ? 'b' : 'w', at = startPly(mv.length, me), f = new Chess(g.header().FEN || undefined); for (let i = 0; i < at; i++) f.move(mv[i]);
    T.mode = { type: 'guess', c, mv, me, i: at, from: at, g: f, sum: 0, n: 0, hits: 0, last: null, busy: false, fb: null, done: false }; T.tab = 'puzzles'; show(); focus();
  }
  async function guessMove(from, to) {
    const M = T.mode, fen = M.g.fen(), pr = promotes(M.g, from, to) ? await askPiece(M.me) : 'q'; if (T.mode !== M || !pr) return show(); const t = new Chess(fen), mine = t.move({ from, to, promotion: pr }); if (!mine) return show();
    const real = new Chess(fen).move(M.mv[M.i], { sloppy: true }), same = real.from === mine.from && real.to === mine.to && real.promotion === mine.promotion; M.busy = true; M.ghost = t.fen(); M.last = from + to; show();
    const ev = async (f) => { const q = new Chess(f); if (q.in_checkmate()) return q.turn() === M.me ? 0 : 100; if (q.game_over()) return 50; const w = winPct((await engine.analyse(f, { depth: 13 })).lines[0]); return M.me === 'w' ? w : 100 - w; };
    const best = await ev(fen), a = same ? best : await ev(t.fen()), b = same ? best : await ev((() => { const q = new Chess(fen); q.move(real); return q.fen(); })()); if (T.mode !== M) return;
    const drop = Math.max(0, Math.max(best, b) - a), pt = points(same, drop); M.sum += pt; M.n++; if (same) M.hits++; M.fb = { mine: mine.san, real: real.san, pt, drop, better: !same && a > b + 2 }; M.busy = false; M.wait = true; show();
  }
  function go() {
    const M = T.mode; if (!M.wait) return; M.wait = false; M.ghost = null; const r = M.g.move(M.mv[M.i++], { sloppy: true }); M.last = r.from + r.to; if (M.i < M.mv.length) { const o = M.g.move(M.mv[M.i++], { sloppy: true }); M.last = o.from + o.to; M.told = `${r.san} ${o.san}`; }
    if (M.i >= M.mv.length) { M.done = true; const pc = M.sum / (M.n * 3) * 100; M.pc = pc; M.old = S.guess[M.c.id]; S.guess[M.c.id] = Math.max(pc, M.old || 0); save(); window.dispatchEvent(new CustomEvent('mcm:xp', { detail: { kind: 'review', extra: { guessed: 1 } } })); } else M.fb = null; show();
  }
  const PT = ['A different path', 'Playable', 'As good as the game move', 'The same move'];
  function view() {
    const M = T.mode; let body, bd, cap = '';
    if (M.type === 'ahead') {
      const g = new Chess(M.fen); bd = { fen: M.done && M.showEnd ? M.after : M.fen, flip: M.me === 'b', pick: M.pick, last: M.done && M.showEnd ? M.want.slice(0, 4) : null, check: !M.done && g.in_check() ? kingOf(g) : null }; cap = M.done ? '' : `<span class="k">See ahead</span>${M.pick ? `From ${M.pick}: now tap where it goes.` : 'Tap the piece\'s square in your head, then its target.'}`;
      body = `<div class="card" data-win-title="Your task"><span class="p-micro">See ahead · ${S.depth} move${S.depth > 1 ? 's' : ''} · in a row ${S.run} · best ${S.best['d' + S.depth] || 0}</span><h2>${M.done ? (M.ok ? 'Right' : 'Not this time') : `You are ${sideName(M.me)}`}</h2><p class="small">These moves are played, but not on the board:</p><p class="ahead mono">${esc(lineText(M.fen, M.told))}</p>
        <p class="lead">${M.done ? `${M.ok ? '' : M.yours ? `You played ${esc(M.yours)}. ` : ''}The move was <b>${esc(M.ans)}</b>.` : 'Now find your next move, without touching the pieces before it.'}</p>${M.msg && !M.done ? `<div class="fb warn">${esc(M.msg)}</div>` : ''}
        <div class="acts">${M.done ? `<button class="p-btn primary" data-a="ah-new">Next ${icon('chev')}</button><button class="p-btn" data-a="ah-show">${M.showEnd ? 'Show the start' : 'Show it on the board'}</button>` : '<button class="p-btn ghost" data-a="ah-give">Show me</button>'}<button class="p-btn ghost" data-a="pz-quit">Back</button></div></div>`;
    } else {
      const g = new Chess(M.ghost || M.g.fen()), mine = !M.busy && !M.wait && !M.done; bd = { fen: g.fen(), flip: M.me === 'b', last: M.last, pick: T.pick, dots: T.pick && mine ? legalTo(M.g.fen(), T.pick) : [], check: g.in_check() ? kingOf(g) : null }; const who = M.me === 'w' ? M.c.white : M.c.black, F = M.fb; cap = mine ? `<span class="k">Guess</span>What would you play for ${esc(who)}?` : '';
      body = `<div class="card" data-win-title="Your task"><span class="p-micro">Guess the move · ${esc(M.c.title)}</span><h2>${M.done ? `${M.pc.toFixed(2)}% of the points` : `You are ${esc(who)}`}</h2><p class="small">${esc(M.c.white)} against ${esc(M.c.black)}, ${esc(M.c.event)} ${esc(M.c.year)}. ${M.n ? `${M.sum} of ${M.n * 3} points, ${M.hits} of ${M.n} the same.` : `The first ${M.from} half-moves are played for you.`}</p>
        ${F ? `<div class="fb ${F.pt ? '' : 'warn'}"><b>${PT[F.pt]}: ${F.pt} point${F.pt === 1 ? '' : 's'}.</b> ${F.pt === 3 ? `${esc(F.real)}.` : `You: ${esc(F.mine)}. The game: ${esc(F.real)}. ${F.better ? 'The engine even likes yours better.' : `Yours costs ${F.drop.toFixed(2)} points of win chance.`}`}</div>` : M.told ? `<p class="small">Played: <span class="mono">${esc(M.told)}</span></p>` : ''}
        <p class="lead">${M.done ? `${M.old != null ? `Your best before: ${M.old.toFixed(2)}%. ` : ''}Now step through it in Review and look at the moves you did not expect.` : M.busy ? 'Comparing.' : M.wait ? '' : 'Take your time. Choose the move you would really play.'}</p>
        <div class="acts">${M.done ? '<button class="p-btn primary" data-a="gs-rev">Open in Review</button><button class="p-btn" data-a="gs-again">Once more</button>' : M.wait ? `<button class="p-btn primary" data-a="gs-go">Next move ${icon('chev')}</button>` : ''}<button class="p-btn ghost" data-a="pz-quit">Stop</button></div></div>`;
    }
    return { body, bd, cap };
  }
  const homeCard = () => `<div class="card"><span class="p-micro">See ahead</span><p class="small">The next moves are only written down. You keep the position in your head and find what comes after. Trains calculation better than moving the pieces around.</p><div class="seg" role="group" aria-label="How far">${[1, 2].map((n) => `<button data-a="ah-d" data-v="${n}" aria-pressed="${S.depth === n}">${n} move${n > 1 ? 's' : ''} ahead</button>`).join('')}</div><div class="acts"><button class="p-btn accent-outline" data-a="ah-new">${icon('eye')}Start · best ${S.best['d' + S.depth] || 0} in a row</button></div></div>
    <div class="card"><span class="p-micro">Guess the move</span><p class="small">Play the winner's moves of a famous game yourself, one by one, and compare.</p><div class="acts"><button class="p-btn accent-outline" data-a="gs-pick">Choose a classic game</button></div></div>`;
  function click(a, v) {
    const M = T.mode; if (a === 'ah-d') { S.depth = +v; S.run = 0; save(); show(); return true; } if (a === 'ah-new') { ahead(); return true; } if (a === 'ah-show') { M.showEnd = !M.showEnd; show(); return true; } if (a === 'ah-give') { end(false); return true; }
    if (a === 'gs-go') { go(); return true; } if (a === 'gs-again') { guess(M.c); return true; } if (a === 'gs-rev') { x.openReview(M.c.pgn, M.me); return true; } if (a === 'gs-pick') { x.pickClassic(); return true; } return false;
  }
  return { ahead, guess, view, homeCard, click, bestOf: (id) => S.guess[id], tap(s) { const M = T.mode; if (M.type === 'ahead') return tapAhead(s); if (!M.busy && !M.wait && !M.done) tapMove(M.g.fen(), s, guessMove); } };
}
