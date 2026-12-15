// My Chess Mentor: the coach while you play. Follows Remy's move routine (Learning Method, Heisman and Kotov):
// 1. What did his last move change?  2. Candidate moves: checks, captures, threats first.  3. Blunder check.
// Facts come from the engine and from attack maps in code; the words come from templates. Nothing is guessed.
import { winPct, scoreText } from './engine.js';
import { threat, features } from './coach.js';
import { VAL, NAME, boardMap, attacksFrom, attackers, opp, balance, loose, playLine, lineText, castled, kingSq } from './chessutil.js';

const DEPTH = 11;
const mine = (w, me) => (me === 'w' ? w : 100 - w);                 // White's win chance to my side's
const myScore = (line, me) => { if (!line) return ''; const l = me === 'w' ? line : { ...line, value: -line.value }; return scoreText(l); };
const sqName = (m, s) => `${NAME[m[s].t]} on ${s}`;

export function createPlayCoach(engine) {
  // ---------- 1. What did his last move change? ----------
  async function lastMove(fenBefore, uci, me) {
    const g = new Chess(fenBefore), mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    if (!mv) return null;
    const fen = g.fen(), b = boardMap(fenBefore), a = boardMap(fen), them = opp(me), out = [], hl = [mv.to];
    if (g.in_check()) out.push({ k: 'check', t: `${mv.san} gives check. First: every legal answer, then pick the safest.` });
    if (mv.captured) out.push({ k: 'capture', t: `${mv.san} took your ${NAME[mv.captured]} on ${mv.to}. Can you take back, and is it safe?` });
    // pieces of yours that his moved piece (or a piece it uncovered) now attacks, and that are not safely defended
    const hits = Object.keys(a).filter((s) => a[s].c === me && a[s].t !== 'k' && attackers(a, s, them).length && !attackers(b, s, them).length);
    const weak = hits.filter((s) => loose(a, me).includes(s));
    weak.forEach((s) => { out.push({ k: 'threat', t: `Your ${sqName(a, s)} is now attacked and not safely defended.` }); hl.push(s); });
    if (!weak.length && hits.length) out.push({ k: 'info', t: `He now attacks your ${hits.map((s) => sqName(a, s)).join(' and ')}, but ${hits.length > 1 ? 'they are' : 'it is'} defended.` });
    // what would he play if it were his move again? (the classic "what does he threaten" check)
    if (!g.in_check()) {
      const parts = fen.split(' '); parts[1] = them; parts[3] = '-';
      const nul = parts.join(' ');
      if (new Chess(nul).moves().length) {
        const r = await engine.analyse(nul, { depth: 9 }), l = r.lines[0];
        if (l && l.kind === 'mate' && (l.value > 0) === (them === 'w')) {
          const line = playLine(nul, l.pv, 1);
          out.unshift({ k: 'mate', t: `He threatens mate${line[0] ? `, starting with ${line[0].san}` : ''}. Deal with that first.` }); if (line[0]) hl.push(line[0].mv.to);
        } else if (l) {
          const now = await engine.analyse(fen, { depth: 9 }), drop = mine(winPct(now.lines[0]), me) - mine(winPct(l), me), line = playLine(nul, l.pv, 1);
          if (drop >= 15 && line[0]) {
            const m0 = line[0].mv, d = Math.round(drop * 100) / 100;
            const t = m0.captured
              ? `He threatens ${m0.san}, taking your ${NAME[m0.captured]} on ${m0.to}. Your win chance would drop by ${d} points if you ignore it.`
              : `If you ignore it, his best move is ${m0.san} and your win chance would drop by ${d} points. Check what ${m0.san} would attack.`;
            out.push({ k: 'threat', t }); hl.push(m0.to);
          }
        }
      }
    }
    if (!out.length) out.push({ k: 'quiet', t: `${mv.san} makes no direct threat. You have time for your plan.` });
    return { san: mv.san, notes: out, hl };
  }

  // ---------- 2. Candidate moves, with pros and cons ----------
  async function candidates(fen, me, n = 3) {
    const r = await engine.analyse(fen, { depth: DEPTH + 1, multipv: n }), best = r.lines[0];
    return r.lines.map((l, i) => {
      const line = playLine(fen, l.pv, 4), first = line[0];
      if (!first) return null;
      const f = features(fen, l.pv[0], me), pro = f.filter((x) => !x.startsWith('__con:')), con = f.filter((x) => x.startsWith('__con:')).map((x) => x.slice(6));
      const gap = mine(winPct(best), me) - mine(winPct(l), me);
      const kind = first.mv.san.includes('#') ? 'Checkmate' : first.mv.san.includes('+') ? 'Check' : first.mv.captured ? 'Capture' : pro.some((x) => /^Attacks/.test(x)) ? 'Threat' : 'Improving move';
      if (i > 0 && gap >= 5) con.push(`About ${gap.toFixed(2)} win-chance points below the best move.`);
      return { san: first.san, uci: l.pv[0], kind, eval: myScore(l, me), win: mine(winPct(l), me), pro: pro.slice(0, 2), con: con.slice(0, 2), line: lineText(fen, line.map((x) => x.san)) };
    }).filter(Boolean);
  }

  // ---------- 3. Blunder check on the move you want to play ----------
  async function check(fenBefore, uci, me) {
    const g = new Chess(fenBefore), mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    if (!mv) return null;
    const fenAfter = g.fen();
    if (g.in_checkmate()) return { level: 'safe', san: mv.san, text: 'Checkmate.' };
    const [b, a] = [await engine.analyse(fenBefore, { depth: DEPTH }), await engine.analyse(fenAfter, { depth: DEPTH })];
    const before = mine(winPct(b.lines[0]), me), after = mine(winPct(a.lines[0]), me), loss = Math.max(0, before - after);
    const res = { san: mv.san, before, after, loss, best: b.bestmove, bestSan: (playLine(fenBefore, [b.bestmove], 1)[0] || {}).san, reply: a.lines[0] };
    if (loss < 5) return { ...res, level: 'safe', text: `${mv.san} looks safe.` };
    const facts = threat({ color: me, fenAfter, reply: a.lines[0] });
    const reply = facts.line && facts.line[0] ? facts.line[0].san : '';
    const why = facts.why.map((x) => x.replace(/<[^>]+>/g, ''));
    if (loss < 10) return { ...res, level: 'loose', text: `${mv.san} is playable but a bit loose (${loss.toFixed(2)} win-chance points).`, why, motifs: facts.motifs, hl: facts.hl };
    const lost = facts.lost ? ` It can lose ${facts.lost === 1 ? 'a pawn' : facts.lost + ' points of material'}.` : '';
    return { ...res, level: 'danger', text: `Careful: after ${mv.san}, he can answer ${reply || 'strongly'}.${lost} Your win chance would drop by ${loss.toFixed(2)} points.`, why, motifs: facts.motifs, hl: facts.hl, replyUci: a.lines[0] && a.lines[0].pv[0] };
  }

  // ---------- Your plan, in plain words (no engine needed) ----------
  function plan(fen, me, ply) {
    const m = boardMap(fen), out = [], home = me === 'w' ? '1' : '8';
    const idle = Object.keys(m).filter((s) => m[s].c === me && ['n', 'b'].includes(m[s].t) && s[1] === home);
    const lz = loose(m, me), bal = balance(fen, me);
    if (lz.length) out.push(`Loose: your ${lz.map((s) => sqName(m, s)).join(' and ')}. Defend or move ${lz.length > 1 ? 'them' : 'it'} first.`);
    if (!castled(m, me) && ply >= 10 && 'def'.includes((kingSq(m, me) || 'e')[0])) out.push('Your king is still in the centre. Castle soon.');
    if (idle.length && ply < 30) out.push(`Develop: ${idle.map((s) => sqName(m, s)).join(', ')} ${idle.length > 1 ? 'are' : 'is'} still at home.`);
    if (bal >= 2) out.push(`You are ${bal} points of material up: trade pieces, not pawns, and keep it simple.`);
    else if (bal <= -2) out.push(`You are ${-bal} points down: keep pieces on and look for active play.`);
    const targets = Object.keys(m).filter((s) => m[s].c === opp(me) && m[s].t !== 'k' && attackers(m, s, me).length && !attackers(m, s, opp(me)).length);
    if (targets.length) out.push(`Target: his ${targets.map((s) => sqName(m, s)).join(', ')} ${targets.length > 1 ? 'are' : 'is'} attacked and undefended.`);
    if (!out.length) out.push('No loose pieces. Improve your worst piece, and before every move ask what he can check, capture or attack.');
    return out.slice(0, 3);
  }

  return { lastMove, candidates, check, plan };
}
