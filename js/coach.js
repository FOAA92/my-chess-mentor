// My Chess Mentor: the coach. Turns engine lines into plain-words notes for a key moment.
// Rule: facts come from code (engine lines, attack maps, material); text comes from templates.
// No language model here, so nothing is invented: every square and move named was computed.
import { VAL, NAME, SIDE, boardMap, attacksFrom, attackers, opp, balance, loose, playLine, lineText, moveNo, castled, kingSq, fsq } from './chessutil.js';

const pct = (x) => x.toFixed(2) + '%';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function matWords(n) {
  if (n <= 0) return 'nothing';
  if (n >= 9) return n === 9 ? 'a queen' : `${n} points of material (a queen or more)`;
  if (n >= 5) return n === 5 ? 'a rook' : `${n} points of material`;
  if (n >= 3) return n === 3 ? 'a piece' : `a piece and ${plural(n - 3, 'pawn')}`;
  return n === 1 ? 'a pawn' : plural(n, 'pawn');
}
const pieceAt = (fen, s) => boardMap(fen)[s];

// What the opponent's best reply does to you (the punishment).
export function threat(r) {
  const me = r.color, them = opp(me), pv = (r.reply && r.reply.pv) || [];
  const line = playLine(r.fenAfter, pv, 8);
  const facts = { me, them, line, motifs: [], why: [], hl: [] };
  if (!line.length) return facts;
  const m1 = line[0].mv, before = boardMap(r.fenAfter), after = boardMap(line[0].fen);
  facts.m1 = m1;
  facts.hl.push(m1.to);
  // material over the line, from your side
  const end = line[Math.min(line.length, 6) - 1].fen;
  facts.lost = Math.max(0, balance(r.fenAfter, me) - balance(end, me));
  // mate threat
  if (r.reply.kind === 'mate' && (r.reply.value > 0) === (them === 'w')) {
    facts.motifs.push('Mate threat');
    facts.why.push(`This allows a forced mate in ${Math.abs(r.reply.value)}: ${lineText(r.fenAfter, line.slice(0, Math.min(line.length, 2 * Math.abs(r.reply.value) - 1)).map((x) => x.san))}.`);
  }
  // capture on your f-pawn square before you castled
  const f = fsq(me);
  if (m1.to === f && m1.captured && !castled(before, me)) {
    const a = attackers(before, f, them).length, d = attackers(before, f, me).length;
    facts.motifs.push(`Attack on ${f}`);
    facts.why.push(`<b>${f} was attacked ${plural(a, 'time')} and defended ${plural(d, 'time')}</b> (only by your king${d > 1 ? ' and others' : ''}). Until you castle, ${f} is the soft square.`);
  } else if (m1.captured) {
    const a = attackers(before, m1.to, them).length, d = attackers(before, m1.to, me).length;
    if (a > d) { facts.motifs.push('Counting attackers'); facts.why.push(`<b>Count it:</b> the ${NAME[m1.captured]} on ${m1.to} had ${plural(a, 'attacker')} and ${plural(d, 'defender')}. When attackers outnumber defenders, the target falls.`); }
    else if (!d) { facts.motifs.push('Loose piece'); facts.why.push(`Your ${NAME[m1.captured]} on ${m1.to} had no defender.`); }
  }
  // forks and discovered attacks on your pieces, over the opponent's first three moves of the line
  for (const k of [0, 2, 4]) {
    if (!line[k]) break;
    const mv = line[k].mv, b0 = boardMap(k === 0 ? r.fenAfter : line[k - 1].fen), a0 = boardMap(line[k].fen), tag = lineText(k === 0 ? r.fenAfter : line[k - 1].fen, [mv.san]);
    const myAtk = attackers(a0, mv.to, me), theirDef = attackers(a0, mv.to, them);
    const capturable = myAtk.some((x) => (a0[x].t === 'k' ? theirDef.length === 0 : theirDef.length === 0 || VAL[a0[x].t] < VAL[mv.piece]));
    const hits = capturable ? [] : attacksFrom(a0, mv.to).filter((s) => a0[s] && a0[s].c === me && a0[s].t !== 'p' && (a0[s].t === 'k' || VAL[a0[s].t] >= VAL[mv.piece] || attackers(a0, s, me).length === 0));
    if (hits.length >= 2 && !facts.motifs.includes('Fork')) {
      facts.motifs.push('Fork');
      facts.why.push(`<b>Fork:</b> ${tag} hits ${hits.map((s) => `your ${NAME[a0[s].t]} on ${s}`).join(' and ')} at once.`);
      facts.hl.push(...hits);
    }
    const newHits = [];
    Object.keys(a0).filter((s) => a0[s].c === them && s !== mv.to).forEach((s) => {
      attacksFrom(a0, s).forEach((t) => { if (a0[t] && a0[t].c === me && a0[t].t !== 'p' && !attacksFrom(b0, s).includes(t)) newHits.push([s, t]); });
    });
    if (newHits.length && !facts.motifs.includes('Discovered attack')) {
      const [s, t] = newHits[0];
      facts.motifs.push('Discovered attack');
      facts.why.push(`<b>Discovered attack:</b> ${tag} moves the ${NAME[mv.piece]} off ${mv.from}${mv.san.includes('+') ? ' with check' : ''}, and the ${NAME[a0[s].t]} on ${s} suddenly hits your ${NAME[a0[t].t]} on ${t}.`);
      facts.hl.push(s, t);
    }
  }
  if (m1.san.includes('+') && !facts.motifs.includes('Mate threat')) facts.motifs.push('Check');
  // loose pieces right after your move
  const lz = loose(before, me).filter((s) => s !== m1.to || !m1.captured);
  if (lz.length && !facts.motifs.includes('Loose piece') && facts.lost >= 2) {
    facts.motifs.push('Loose piece');
    facts.why.push(`After your move, ${lz.map((s) => `the ${NAME[before[s].t]} on ${s}`).join(' and ')} ${lz.length > 1 ? 'were' : 'was'} attacked and not safely defended.`);
  }
  return facts;
}

const RULES = {
  'Mate threat': 'Before every move, look at each check your opponent could give next: could one of them be mate?',
  'Attack on f7': 'Until you castle, count attackers and defenders on f7 before every move.',
  'Attack on f2': 'Until you castle, count attackers and defenders on f2 before every move.',
  Fork: 'Before you move, check the squares an enemy knight or queen could jump to: does one hit two of your pieces?',
  'Discovered attack': 'When an enemy piece stands in front of a queen, rook or bishop, ask what happens if it moves away with a threat.',
  'Counting attackers': 'Count attackers and defenders on every target: when they have more attackers, it falls.',
  'Loose piece': 'After your move, which of your pieces has no defender, and can a check or capture hit it?',
  Check: 'Blunder check before every move: what can they check, capture or attack?',
  missed: 'When you are winning, choose the forcing line: checks, then captures, then threats.',
  only: 'In sharp positions, look at checks and captures first: often one move holds everything.',
  default: 'Blunder check before every move: what can they check, capture or attack?',
};

export function features(fen, uci, me) {
  const g = new Chess(fen), mv = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  if (!mv) return [];
  const out = [], before = boardMap(fen), after = boardMap(g.fen());
  if (mv.flags.includes('k') || mv.flags.includes('q')) out.push('Castles: your king gets safe and a rook joins the game.');
  if (mv.san.includes('#')) out.push('Checkmate.');
  else if (mv.captured && mv.san.includes('+')) out.push(`Takes the ${NAME[mv.captured]} on ${mv.to} with check.`);
  else if (mv.captured) out.push(`Takes the ${NAME[mv.captured]} on ${mv.to}.`);
  else if (mv.san.includes('+')) out.push('Gives check, so your opponent has no time for his own plans.');
  const home = me === 'w' ? '1' : '8';
  if (['n', 'b'].includes(mv.piece) && mv.from[1] === home) out.push('Develops a piece toward the centre.');
  if (mv.piece === 'n' && ['d4', 'e4', 'd5', 'e5'].includes(mv.to)) out.push('Puts the knight on a strong central square.');
  const newT = attacksFrom(after, mv.to).filter((s) => after[s] && after[s].c !== me && VAL[after[s].t] >= 3 && !attacksFrom(before, mv.from).includes(s));
  if (newT.length) out.push(`Attacks the ${NAME[after[newT[0]].t]} on ${newT[0]}.`);
  if (mv.piece === 'p' && ['d', 'e'].includes(mv.to[0]) && Math.abs(+mv.to[1] - +mv.from[1]) >= 1 && ['4', '5'].includes(mv.to[1])) out.push('Claims the centre with a pawn.');
  const lzB = loose(before, me), lzA = loose(after, me);
  const saved = lzB.filter((s) => !lzA.includes(s) && s !== mv.from);
  if (lzB.includes(mv.from) && !lzA.includes(mv.to)) out.push(`Moves the loose ${NAME[mv.piece]} to safety.`);
  else if (saved.length) out.push(`Protects the ${NAME[before[saved[0]].t]} on ${saved[0]}.`);
  const f = fsq(me), dB = attackers(before, f, me).length, dA = attackers(after, f, me).length, aB = attackers(before, f, opp(me)).length, aA = attackers(after, f, opp(me)).length;
  if (before[f] && (dA > dB || aA < aB)) out.push(`Covers ${f}${aA < aB ? ' by blocking an attacker' : ''}.`);
  if (lzA.length && !lzA.includes(mv.to) && !lzB.includes(lzA[0])) out.push(`__con:Leaves the ${NAME[after[lzA[0]].t]} on ${lzA[0]} loose.`);
  return out;
}

function kingLine(m, me) {
  const k = kingSq(m, me), home = me === 'w' ? '1' : '8', second = me === 'w' ? '2' : '7';
  if (castled(m, me)) return 'Your king is castled, so the danger is in loose pieces, not the king.';
  if (k && 'def'.includes(k[0]) && (k[1] === home || k[1] === second)) return `Your king is still in the centre: ${fsq(me)} and every early check matter.`;
  return `Your king stands on ${k}, away from shelter: checks are the danger.`;
}

// Build the full coach note for one of your moves.
export function noteFor(r, opts = {}) {
  const me = r.color, them = opp(me), themName = SIDE[them], mv = moveNo(r.i) + r.san;
  const t = threat(r), best = r.lines[0], bestLine = playLine(r.fenBefore, best.pv, 6);
  const e0 = best.kind === 'cp' ? best.value : null;
  const accepted = r.lines.filter((l, k) => k === 0 || (l.kind === best.kind && (l.kind === 'cp' ? Math.abs(l.value - e0) <= 35 : l.value === best.value))).map((l) => l.pv[0]);
  const good = r.key === 'only' || r.key === 'best';
  const motifs = r.key === 'missed' ? ['Missed chance', ...t.motifs.slice(0, 1)] : good ? ['Only move'] : t.motifs.slice(0, 3);
  // title
  let title;
  if (r.key === 'only') title = `${mv} was the only good move, and you found it`;
  else if (r.key === 'missed') title = `${mv} let ${r.before >= 70 ? 'the win' : 'the chance'} slip`;
  else if (t.motifs.includes('Mate threat')) title = `${mv} allows mate`;
  else if (t.lost >= 1) title = `${mv} loses ${matWords(t.lost)}`;
  else title = r.key === 'inacc' ? `${mv} gives away a little` : `${mv} hands over the advantage`;
  // what happened
  let happened;
  if (good) {
    const second = r.lines[1];
    happened = `${bestLine.length ? bestLine[0].san : r.san} was the move. ${second ? `The next best, ${playLine(r.fenBefore, second.pv, 1).map((x) => x.san)[0] || ''}, was ${second.kind === 'mate' ? 'a different story' : 'clearly worse'}; ` : ''}your winning chance went from ${pct(r.before)} to ${pct(r.after)}.`;
  } else if (t.m1) {
    happened = `After ${mv}, ${themName} has <b>${lineText(r.fenAfter, [t.m1.san])}</b>${t.lost ? `, and the engine's line ${lineText(r.fenAfter, t.line.slice(0, 5).map((x) => x.san))} wins ${matWords(t.lost)}` : ''}. Better was <b>${bestLine[0] ? bestLine[0].san : '?'}</b>. Your winning chance fell from ${pct(r.before)} to ${pct(r.after)}.`;
  } else happened = `Your winning chance fell from ${pct(r.before)} to ${pct(r.after)}. Better was ${bestLine[0] ? bestLine[0].san : '?'}.`;
  if (r.key === 'missed' && bestLine.length) happened = `You had <b>${lineText(r.fenBefore, bestLine.slice(0, 5).map((x) => x.san))}</b>${bestLine[0].mv.san.includes('+') ? ', starting with a check' : ''}. ${mv} let ${themName} back in: your winning chance fell from ${pct(r.before)} to ${pct(r.after)}.`;
  const why = good ? ['Checks and captures first: forcing moves leave your opponent no time.'] : t.why.length ? t.why.slice(0, 3) : [`The engine prefers ${bestLine[0] ? bestLine[0].san : 'another move'}; the difference is ${r.loss.toFixed(2)} points of winning chance.`];
  // cause
  let cause;
  const s = r.spent;
  if (good) cause = ['Strength to keep', s != null ? `${s.toFixed(1)} s, and correct.` : 'Correct under pressure.'];
  else if (s != null && s < 5) cause = ['Thinking error', `Played in ${s.toFixed(1)} s. A blunder check (what can they check, capture or attack?) would have caught it.`];
  else if (s != null && s >= 30) cause = ['Decision error', `${s.toFixed(1)} s of thinking, but the forcing line was missed.`];
  else cause = ['Pattern to learn', `${s != null ? s.toFixed(1) + ' s. ' : ''}The pattern here: ${(motifs[0] || 'a tactic').toLowerCase()}. It goes into your drills.`];
  // options
  const optsOut = r.lines.slice(0, 3).map((l, k) => {
    const pl = playLine(r.fenBefore, l.pv, 6); if (!pl.length) return null;
    const fs = features(r.fenBefore, l.pv[0], me), pros = fs.filter((x) => !x.startsWith('__con:')), cons = fs.filter((x) => x.startsWith('__con:')).map((x) => x.slice(6));
    const ev = l.kind === 'mate' ? (l.value > 0 ? '#' : '#-') + Math.abs(l.value) : ((l.value > 0 ? '+' : '') + (l.value / 100).toFixed(2));
    const d = k && l.kind === 'cp' && best.kind === 'cp' ? Math.abs(l.value - best.value) / 100 : 0;
    return { uci: l.pv[0], san: pl[0].san, ev, line: lineText(r.fenBefore, pl.map((x) => x.san)), steps: pl.map((x) => [x.fen, x.uci]), sans: pl.map((x) => x.san),
      tag: k === 0 ? "Engine's first choice" : accepted.includes(l.pv[0]) ? 'Also good' : 'Playable',
      pro: pros[0] || 'Keeps the position together.', con: cons[0] || (k === 0 ? `Needs the follow-up: ${lineText(pl[0].fen, pl.slice(1, 3).map((x) => x.san)) || 'keep developing'}.` : `About ${d.toFixed(2)} pawns worse than the first choice.`) };
  }).filter(Boolean);
  const playedF = features(r.fenBefore, r.uci, me).filter((x) => !x.startsWith('__con:'));
  const played = good ? null : { san: r.san, ev: r.ea, pro: playedF[0] || 'Looks natural.', con: t.m1 ? (t.motifs[0] ? `Allows ${t.m1.san} (${t.motifs[0].toLowerCase()}).` : `Allows ${lineText(r.fenAfter, t.line.slice(0, 1).map((x) => x.san))}, and ${themName} is back in the game.`) : 'Gives away winning chances.' };
  // long game
  const end = t.line.length ? t.line[Math.min(t.line.length, 6) - 1].fen : r.fenAfter, bal = balance(end, me), mAfter = boardMap(r.fenAfter);
  const lt = good ? null : {
    Material: bal < 0 ? `After the engine's line you are ${matWords(-bal)} down.` : bal > 0 ? `After the engine's line you are still ${matWords(bal)} up.` : 'Material stays level; the damage is in position and time.',
    King: kingLine(mAfter, me),
    Endgame: bal <= -2 ? `${matWords(-bal)[0].toUpperCase() + matWords(-bal).slice(1)} down in an endgame is usually lost: keep pieces on and make threats.` : bal >= 2 ? 'Trade pieces, not pawns: an extra piece wins more easily in the endgame.' : 'A small edge in an endgame often decides; keep it in mind before trading.',
  };
  const ruleKey = r.key === 'missed' ? 'missed' : good ? 'only' : (t.motifs.find((x) => RULES[x]) || 'default');
  const rule = RULES[ruleKey].replace('f7', fsq(me));
  // think-first prompt, scaffold and hints
  const think = good ? 'One move holds here. Find it.' : r.key === 'missed' ? 'You are better here. What is the most forcing move?' : `What would you play here? First check: what can ${themName} check, capture or attack?`;
  const scaf = [`What does ${themName}'s last move attack?`, 'Which of your pieces has no defender?', 'Which moves give check or capture?'];
  const firstBest = bestLine[0] ? bestLine[0].mv : null;
  const hints = good || r.key === 'missed'
    ? [{ text: firstBest && firstBest.san.includes('+') ? 'Start with checks.' : firstBest && firstBest.captured ? 'Start with captures.' : 'Look for the move that creates the biggest threat.', sq: firstBest ? [firstBest.to] : [] },
       { text: firstBest ? `The move starts from ${firstBest.from}: your ${NAME[firstBest.piece]}.` : 'Look again at checks and captures.', sq: firstBest ? [firstBest.from] : [] }]
    : [{ text: t.m1 ? `Look at ${t.m1.to}: after a careless move, ${themName} plays ${t.m1.san}${t.motifs[0] ? ' (' + t.motifs[0].toLowerCase() + ')' : ''}. Pick a move that stops it.` : 'Check every capture your opponent could make after your move.', sq: t.hl.slice(0, 3) },
       { text: firstBest ? `The best move uses your ${NAME[firstBest.piece]} on ${firstBest.from}.` : 'Look at your least active piece.', sq: firstBest ? [firstBest.from] : [] }];
  return { mv, title, think, scaf, hints, happened, why, motifs, cause, opts: optsOut, played, lt, rule, ruleKey, accepted, good };
}

// One-screen debrief (After Action Review) for the whole game.
export function debrief(rv, me, notes, plan) {
  const mine = rv.rows.filter((r) => r.color === me), errs = mine.filter((r) => ['blunder', 'mistake', 'missed'].includes(r.key));
  const fast = errs.filter((r) => r.spent != null && r.spent < 5), slow = errs.filter((r) => r.spent != null && r.spent >= 30);
  const lowest = Math.min(...mine.map((r) => r.after));
  const myFinal = me === 'w' ? rv.curve[rv.curve.length - 1] : 100 - rv.curve[rv.curve.length - 1];
  const outcome = myFinal >= 99 ? 'won' : myFinal <= 1 ? 'lost' : 'reached the end';
  const happened = `You ${outcome === 'reached the end' ? 'reached the end of the game' : outcome}. Your lowest point was ${pct(lowest)} winning chance. ${errs.length ? `Your biggest swings: ${errs.slice(0, 3).map((r) => moveNo(r.i) + r.san + ' (' + r.loss.toFixed(2) + ' points)').join(', ')}.` : 'No big errors from you: clean game.'}`;
  const why = errs.length
    ? (rv.hasClock ? `${fast.length} of your ${errs.length} big errors took under 5 seconds${fast.length ? ' (' + fast.map((r) => moveNo(r.i) + r.san + ' in ' + r.spent.toFixed(1) + ' s').join(', ') + ')' : ''}.${slow.length ? ` ${slow.length} came after a long think of 30 s or more.` : ''} ` : '')
      + (fast.length >= Math.ceil(errs.length / 2) ? 'Speed, not knowledge, is the pattern: the fix is a blunder check, not more theory.' : 'The pattern is in the motifs below: they become your drills.')
    : 'Nothing big went wrong. Look at your inaccuracies in the full report.';
  const onlies = mine.filter((r) => r.key === 'only'), bests = mine.filter((r) => r.key === 'best').length;
  const keep = `${bests} of your ${mine.length} moves matched the engine's first choice${onlies.length ? `, and you found ${onlies.length > 1 ? 'the only moves ' : 'the only move '}${onlies.map((r) => moveNo(r.i) + r.san).join(', ')}` : ''}.`;
  const rules = []; notes.forEach((n) => { if (!n.good && !rules.includes(n.rule)) rules.push(n.rule); });
  if (!rules.length) rules.push(RULES.default);
  return { plan, happened, why, keep, next: rules.slice(0, 3) };
}
