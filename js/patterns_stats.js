// My Chess Mentor: My patterns, statistics. Pure functions over the game records from patterns_data.js, so they can
// be tested without a browser. Every score comes with a 95% likely range (Wilson) and the score your rating gap
// predicted (Elo expected score), because raw win rates on small samples or against different opponents mislead.
const DAY = 86400;
export const TC = ['bullet', 'blitz', 'rapid', 'daily'];
export const RANGES = { g100: 'Last 100 games', g500: 'Last 500 games', '30d': 'Last 30 days', '90d': 'Last 90 days', '12m': 'Last 12 months', ytd: 'This year', all: 'All time', custom: 'Custom dates' };
export const DEFAULTS = { range: 'g500', from: '', to: '', tc: [], rated: false, color: 'both', opp: 'any', compare: false, drill: [] };

// ---------- small maths ----------
export const expected = (me, op) => 1 / (1 + 10 ** ((op - me) / 400));
export function wilson(score, n, z = 1.96) {
  if (!n) return [0, 0];
  const p = score / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
}
const pts = (r) => (r.res === 'W' ? 1 : r.res === 'D' ? 0.5 : 0);

// ---------- dimensions: how a game is grouped ----------
const FIX = { Kings: "King's", Queens: "Queen's", Alekhines: "Alekhine's", Petrovs: "Petrov's", Bishops: "Bishop's", Birds: "Bird's", Owens: "Owen's", Larsens: "Larsen's", Philidors: "Philidor's", Damianos: "Damiano's", Polish: 'Polish' };
const ENDS = new Set(['Opening', 'Defense', 'Defence', 'Game', 'Gambit', 'Attack', 'System', 'Countergambit']);
// chess.com names each game's opening in a link (ECOUrl). Family = the name up to its first Opening, Defense, Game,
// Gambit, Attack or System; variation = the full name without the move numbers.
export function openingName(slug) {
  if (!slug) return { family: 'Unknown opening', variation: 'Unknown opening' };
  const words = slug.split('-'), i = words.findIndex((p) => /^\d/.test(p));
  const name = (i < 0 ? words : words.slice(0, i)).filter((w) => w && w !== 'with').map((w) => FIX[w] || w);
  const j = name.findIndex((w) => ENDS.has(w));
  const family = (j < 0 ? name : name.slice(0, j + 1)).join(' ').replace(/Caro Kann/, 'Caro-Kann') || 'Unknown opening';
  return { family, variation: name.join(' ').replace(/Caro Kann/, 'Caro-Kann') || family };
}
const diffBucket = (d) => (d <= -200 ? 'Much weaker (200+ below)' : d <= -75 ? 'Weaker (75 to 199 below)' : d < 75 ? 'Similar (within 74)' : d < 200 ? 'Stronger (75 to 199 above)' : 'Much stronger (200+ above)');
const lenBucket = (p) => { const m = Math.ceil(p / 2); return m <= 20 ? 'Up to 20 moves' : m <= 30 ? '21 to 30 moves' : m <= 40 ? '31 to 40 moves' : m <= 60 ? '41 to 60 moves' : '61 moves or more'; };
const dayPart = (t) => { const h = new Date(t * 1000).getHours(); return h >= 5 && h < 12 ? 'Morning (5 to 12)' : h >= 12 && h < 17 ? 'Afternoon (12 to 17)' : h >= 17 && h < 22 ? 'Evening (17 to 22)' : 'Night (22 to 5)'; };
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const HOW = { checkmated: 'Checkmate', resigned: 'Resignation', timeout: 'On time', abandoned: 'Left the game', agreed: 'Draw agreed', repetition: 'Repetition', stalemate: 'Stalemate', insufficient: 'Not enough material', '50move': '50-move rule', timevsinsufficient: 'Time vs not enough material', lose: 'Other' };

// Session facts (game number in a session, result of the game before) need the whole list in time order.
export function annotate(recs) {
  const live = recs.filter((r) => r.tc !== 'daily').sort((a, b) => a.t - b.t);
  let k = 0;
  live.forEach((r, i) => {
    const p = live[i - 1], gap = p ? r.t - p.t : Infinity, dur = r.base ? 2 * r.base + 60 * r.inc : 1800;
    k = gap <= dur + 1800 ? k + 1 : 1;   // a new session after a 30-minute break
    r.sess = k; r.prev = k > 1 ? p.res : null;
  });
  return recs;
}

export const DIMS = {
  color: { name: 'Colour', key: (r) => (r.col === 'w' ? 'White' : 'Black') },
  tc: { name: 'Time control', key: (r) => r.tc[0].toUpperCase() + r.tc.slice(1), order: ['Bullet', 'Blitz', 'Rapid', 'Daily'] },
  ctl: { name: 'Exact time control', key: (r) => (r.tc === 'daily' ? 'Daily' : `${r.base / 60}+${r.inc}`) },
  opp: { name: 'Opponent strength', key: (r) => diffBucket(r.op - r.me), order: ['Much weaker (200+ below)', 'Weaker (75 to 199 below)', 'Similar (within 74)', 'Stronger (75 to 199 above)', 'Much stronger (200+ above)'] },
  len: { name: 'Game length', key: (r) => lenBucket(r.plies), order: ['Up to 20 moves', '21 to 30 moves', '31 to 40 moves', '41 to 60 moves', '61 moves or more'] },
  how: { name: 'How it ended', key: (r) => (r.res === 'W' ? 'Won: ' : r.res === 'L' ? 'Lost: ' : 'Draw: ') + (HOW[r.how] || r.how) },
  day: { name: 'Time of day', key: (r) => dayPart(r.t), order: ['Morning (5 to 12)', 'Afternoon (12 to 17)', 'Evening (17 to 22)', 'Night (22 to 5)'] },
  wd: { name: 'Weekday', key: (r) => WD[new Date(r.t * 1000).getDay()], order: WD },
  sess: { name: 'Game in a session', key: (r) => (r.sess == null ? null : r.sess === 1 ? '1st game' : r.sess <= 3 ? '2nd or 3rd game' : r.sess <= 6 ? '4th to 6th game' : '7th game or later'), order: ['1st game', '2nd or 3rd game', '4th to 6th game', '7th game or later'] },
  prev: { name: 'After the game before', key: (r) => (r.prev ? { W: 'After a win', D: 'After a draw', L: 'After a loss' }[r.prev] : null), order: ['After a win', 'After a draw', 'After a loss'] },
  clock: { name: 'Lowest clock', key: (r) => (r.minClk == null ? null : r.minClk < 0.1 ? 'Under 10% left' : r.minClk < 0.25 ? '10% to 25% left' : 'Always over 25%'), order: ['Always over 25%', '10% to 25% left', 'Under 10% left'] },
  year: { name: 'Year', key: (r) => String(new Date(r.t * 1000).getFullYear()) },
  month: { name: 'Month', key: (r) => { const d = new Date(r.t * 1000); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); } },
  family: { name: 'Opening', key: (r) => openingName(r.slug).family },
  variation: { name: 'Opening variation', key: (r) => openingName(r.slug).variation },
};

// ---------- filters ----------
export function window_(f, now = Date.now() / 1000) {
  const d0 = new Date(now * 1000);
  if (f.range === 'all' || f.range[0] === 'g') return [0, Infinity];
  if (f.range === '30d') return [now - 30 * DAY, now];
  if (f.range === '90d') return [now - 90 * DAY, now];
  if (f.range === '12m') return [now - 365 * DAY, now];
  if (f.range === 'ytd') return [new Date(d0.getFullYear(), 0, 1).getTime() / 1000, now];
  const a = f.from ? new Date(f.from + 'T00:00:00').getTime() / 1000 : 0, b = f.to ? new Date(f.to + 'T23:59:59').getTime() / 1000 : now;
  return [a, b];
}
export function previous(f, now) { if (f.range[0] === 'g') return 'games'; const [a, b] = window_(f, now); if (!isFinite(b) || a === 0) return null; return [a - (b - a), a]; }
// win: [from, to] in seconds, or 'games' for the N games before the current window (game-count ranges).
export function filter(recs, f, win, withDrill = true) {
  const byCount = f.range[0] === 'g', N = byCount ? +f.range.slice(1) : 0;
  const [a, b] = win && win !== 'games' ? win : window_(f);
  let rs = recs.filter((r) => r.t >= a && r.t <= b
    && (!f.tc.length || f.tc.includes(r.tc))
    && (!f.rated || r.rated)
    && (f.color === 'both' || r.col === f.color)
    && (f.opp === 'any' || (f.opp === 'weaker' ? r.op - r.me <= -75 : f.opp === 'stronger' ? r.op - r.me >= 75 : Math.abs(r.op - r.me) < 75)));
  if (byCount) { rs.sort((x, y) => x.t - y.t); rs = win === 'games' ? rs.slice(Math.max(0, rs.length - 2 * N), Math.max(0, rs.length - N)) : rs.slice(-N); }
  return withDrill ? rs.filter((r) => f.drill.every((d) => matchDrill(r, d))) : rs;
}
export function matchDrill(r, d) {
  if (d.dim === 'first') return (r.col === d.col) && (r.first + ' ').startsWith(d.value + ' ');
  if (d.dim === 'scan') return d.ids.includes(r.id);
  const D = DIMS[d.dim]; return D && (!d.col || r.col === d.col) && D.key(r) === d.value;
}

// ---------- aggregates ----------
export function agg(rs) {
  const n = rs.length; let W = 0, D = 0, L = 0, s = 0, e = 0;
  rs.forEach((r) => { if (r.res === 'W') W++; else if (r.res === 'D') D++; else L++; s += pts(r); e += expected(r.me, r.op); });
  const [lo, hi] = wilson(s, n);
  return { n, W, D, L, score: n ? s / n : 0, lo, hi, exp: n ? e / n : 0, vsExp: n ? (s - e) / n : 0 };
}
export function breakdown(rs, dim, minN = 1) {
  const D = DIMS[dim], m = new Map();
  rs.forEach((r) => { const k = D.key(r); if (k == null) return; if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
  let rows = [...m.entries()].map(([k, list]) => ({ key: k, ...agg(list) })).filter((x) => x.n >= minN);
  if (D.order) rows.sort((a, b) => D.order.indexOf(a.key) - D.order.indexOf(b.key));
  else if (dim === 'year' || dim === 'month') rows.sort((a, b) => (a.key < b.key ? -1 : 1));
  else rows.sort((a, b) => b.n - a.n);
  return rows;
}
// Openings by first moves for one colour: groups by the first k half-moves.
export function tree(rs, col, k) {
  const m = new Map();
  rs.filter((r) => r.col === col).forEach((r) => { const key = r.first.split(' ').slice(0, k).join(' '); if (!key) return; if (!m.has(key)) m.set(key, []); m.get(key).push(r); });
  return [...m.entries()].map(([key, list]) => ({ key, ...agg(list) })).sort((a, b) => b.n - a.n);
}
export function openings(rs, col) {
  const m = new Map();
  rs.filter((r) => r.col === col).forEach((r) => { const o = openingName(r.slug); if (!m.has(o.family)) m.set(o.family, []); m.get(o.family).push(r); });
  return [...m.entries()].map(([key, list]) => {
    const v = new Map(); list.forEach((r) => { const k = openingName(r.slug).variation; if (!v.has(k)) v.set(k, []); v.get(k).push(r); });
    return { key, ...agg(list), vars: [...v.entries()].map(([k, l]) => ({ key: k, ...agg(l) })).sort((a, b) => b.n - a.n) };
  }).sort((a, b) => b.n - a.n);
}
// Rating per time control over time (one point per game), oldest first.
export function ratingSeries(rs) {
  const out = {};
  [...rs].filter((r) => r.rated).sort((a, b) => a.t - b.t).forEach((r) => { (out[r.tc] = out[r.tc] || []).push([r.t, r.me]); });
  return out;
}
export function clockFacts(rs) {
  const live = rs.filter((r) => r.minClk != null), losses = rs.filter((r) => r.res === 'L'), low = live.filter((r) => r.minClk < 0.1);
  return { live: live.length, low: low.length, lowAgg: agg(low), highAgg: agg(live.filter((r) => r.minClk >= 0.25)), lossOnTime: losses.filter((r) => r.how === 'timeout').length, losses: losses.length };
}
export function accuracyFacts(rs) {
  const a = rs.filter((r) => r.acc != null);
  const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
  return { n: a.length, me: avg(a.map((r) => r.acc)), op: avg(a.map((r) => r.oacc)), win: avg(a.filter((r) => r.res === 'W').map((r) => r.acc)), loss: avg(a.filter((r) => r.res === 'L').map((r) => r.acc)) };
}

// ---------- what to work on ----------
// Rules with a minimum sample, so a handful of games never becomes a "weakness". Sorted by games affected. Each leak carries its evidence,
// the games behind it (a drill filter) and a fix in the app. Thresholds are a starting point, shown to the user.
export const RULES = {
  minLosses: 20, mateShare: 0.3, timeShare: 0.15, shortShare: 0.35, openingMin: 15, gapPts: 0.08, groupMin: 20,
};
const pct = (x) => (x * 100).toFixed(2) + '%';
export function leaks(rs, scan) {
  const out = [], all = agg(rs), losses = rs.filter((r) => r.res === 'L'), R = RULES;
  if (!rs.length) return out;
  if (losses.length >= R.minLosses) {
    const mate = losses.filter((r) => r.how === 'checkmated');
    if (mate.length / losses.length >= R.mateShare) out.push({ id: 'mate', weight: mate.length, title: 'Many losses end in checkmate', evidence: `${mate.length} of ${losses.length} losses (${pct(mate.length / losses.length)}) ended in checkmate.`, advice: 'Check his threats before every move, and learn the common mating pictures so you see them coming.', drill: { dim: 'how', value: 'Lost: Checkmate' }, fix: [{ kind: 'lesson', id: 'his-threat', label: 'Lesson: What does he threaten?' }, { kind: 'lesson', id: 'back-rank', label: 'Lesson: Back rank mate' }] });
    const time = losses.filter((r) => r.how === 'timeout');
    if (time.length / losses.length >= R.timeShare) out.push({ id: 'time', weight: time.length, title: 'Too many losses on time', evidence: `${time.length} of ${losses.length} losses (${pct(time.length / losses.length)}) were on time.`, advice: 'Play with an increment, and leave the opening with most of your clock. Spend time on the critical moments, not on obvious moves.', drill: { dim: 'how', value: 'Lost: On time' }, fix: [{ kind: 'dim', dim: 'clock', label: 'See results by lowest clock' }] });
    const short = losses.filter((r) => r.plies <= 40);
    if (short.length / losses.length >= R.shortShare) out.push({ id: 'short', weight: short.length, title: 'Short losses: tactics decide early', evidence: `${short.length} of ${losses.length} losses (${pct(short.length / losses.length)}) were over in 20 moves or fewer.`, advice: 'Quick losses usually come from a missed tactic or a loose piece. Blunder check every move.', drill: { dim: 'len', value: 'Up to 20 moves' }, fix: [{ kind: 'lesson', id: 'hanging', label: 'Lesson: Hanging pieces' }, { kind: 'lesson', id: 'blunder-check', label: 'Lesson: The blunder check' }] });
  }
  ['w', 'b'].forEach((col) => {
    const mine = rs.filter((r) => r.col === col), base = agg(mine);
    openings(rs, col).filter((o) => o.n >= R.openingMin && o.hi < base.score).slice(0, 2).forEach((o) => {
      out.push({ id: 'open-' + col + o.key, weight: o.n, title: `${o.key} as ${col === 'w' ? 'White' : 'Black'}`, evidence: `${o.n} games, score ${pct(o.score)} (likely ${pct(o.lo)} to ${pct(o.hi)}) against ${pct(base.score)} in all your ${col === 'w' ? 'White' : 'Black'} games; ${o.vsExp >= 0 ? '+' : ''}${(o.vsExp * 100).toFixed(2)} points against what the ratings predicted.`, advice: 'Learn the main lines and plans of this opening, or switch to a line you know.', drill: { dim: 'family', col, value: o.key }, fix: /Ponziani/.test(o.key) ? [{ kind: 'lesson', id: 'ponz-idea', label: 'Lesson: The Ponziani idea' }, { kind: 'train', tab: 'openings', label: 'Drill your opening lines' }] : [{ kind: 'train', tab: 'openings', label: 'Drill or import your lines' }] });
    });
  });
  const gap = (dim, a, b, id, title, advice, fix) => {
    const rows = breakdown(rs, dim), x = rows.find((r) => r.key === a), y = rows.find((r) => r.key === b);
    if (x && y && x.n >= R.groupMin && y.n >= R.groupMin && y.score - x.score >= R.gapPts && x.hi < y.score) out.push({ id, weight: x.n, title, evidence: `${a}: ${pct(x.score)} in ${x.n} games. ${b}: ${pct(y.score)} in ${y.n} games.`, advice, drill: { dim, value: a }, fix });
  };
  gap('clock', 'Under 10% left', 'Always over 25%', 'lowclock', 'Low clock costs games', 'When your clock drops under 10%, results fall. Spend less time on easy moves early, so you have time when it matters.', [{ kind: 'dim', dim: 'clock', label: 'See results by lowest clock' }]);
  gap('prev', 'After a loss', 'After a win', 'tilt', 'Results drop after a loss', 'One loss tends to bring the next. After a loss, take a break before the next game, or stop for the day after two.', []);
  gap('sess', '7th game or later', '1st game', 'fatigue', 'Long sessions cost points', 'Your later games in a session score lower. Set a game limit per sitting.', []);
  gap('len', '61 moves or more', '31 to 40 moves', 'long', 'Long games slip away', 'Long games end in the endgame. The endgame lessons train exactly that.', [{ kind: 'lesson', id: 'opposition', label: 'Lesson: The opposition' }, { kind: 'lesson', id: 'lucena', label: 'Lesson: The Lucena position' }]);
  const cw = agg(rs.filter((r) => r.col === 'w')), cb = agg(rs.filter((r) => r.col === 'b'));
  if (cw.n >= R.groupMin && cb.n >= R.groupMin && Math.abs(cw.score - cb.score) >= 0.1) { const weak = cw.score < cb.score ? 'White' : 'Black', a = weak === 'White' ? cw : cb, b = weak === 'White' ? cb : cw; out.push({ id: 'colour', weight: a.n, title: `Weaker with ${weak}`, evidence: `${weak}: ${pct(a.score)} in ${a.n} games, the other colour: ${pct(b.score)} in ${b.n} games.`, advice: `Look at your ${weak} openings first.`, drill: { dim: 'color', value: weak }, fix: [{ kind: 'train', tab: 'openings', label: 'Drill your opening lines' }] }); }
  if (scan && scan.games >= 10) {
    const kinds = [['mate', 'Walked into a mate', 'his-threat'], ['hanging', 'Left material to be taken', 'hanging'], ['missed', 'Let a winning position go', 'blunder-check'], ['other', 'Other big mistakes', 'his-threat']];
    const top = kinds.map(([k, t, l]) => ({ k, t, l, n: scan.kinds[k] || 0 })).sort((a, b) => b.n - a.n)[0];
    if (top && top.n) out.push({ id: 'scan', weight: top.n, title: `Engine scan: ${top.t.toLowerCase()}`, evidence: `${top.n} of ${scan.blunders} big mistakes in ${scan.games} scanned games.`, advice: 'The scan replays your games with the engine and sorts each big mistake by type.', drill: { dim: 'scan', ids: scan.ids[top.k] || [], value: top.t }, fix: [{ kind: 'lesson', id: top.l, label: 'Lesson for this' }] });
  }
  return out.sort((a, b) => b.weight - a.weight);
}

// ---------- opponent analysis ----------
// Matchup by opening family for one board colour of yours (myCol): your games with that colour against the
// opponent's games with the other colour. Labels follow the SWOT idea used by opponent-prep tools, with minimum
// samples and a 5-point margin so a few games never decide a label.
export const MATCH = { minN: 5, margin: 0.05, often: 0.1 };
export function matchup(mine, theirs, myCol) {
  const thCol = myCol === 'w' ? 'b' : 'w', A = openings(mine, myCol), B = openings(theirs, thCol);
  const baseA = agg(mine.filter((r) => r.col === myCol)), baseB = agg(theirs.filter((r) => r.col === thCol));
  const keys = new Set([...A.map((x) => x.key), ...B.map((x) => x.key)]);
  return [...keys].map((key) => {
    const a = A.find((x) => x.key === key) || agg([]), b = B.find((x) => x.key === key) || agg([]);
    const share = baseB.n ? b.n / baseB.n : 0, my = a.n >= MATCH.minN ? a.score - baseA.score : null, th = b.n >= MATCH.minN ? b.score - baseB.score : null, M = MATCH.margin;
    let label = '';
    if (my != null && th != null && my >= M && th <= -M) label = 'Strength';
    else if (my != null && th != null && my <= -M && th >= M) label = 'Weakness';
    else if (th != null && share >= MATCH.often && th >= M && (my == null || my <= 0)) label = 'Threat';
    else if (b.n >= MATCH.minN && share >= MATCH.often && a.n > b.n && (my == null || my >= 0)) label = 'Opportunity';
    return { key, mine: { ...a, key }, theirs: { ...b, key }, share, label };
  }).filter((x) => x.theirs.n >= MATCH.minN || x.label).sort((x, y) => y.theirs.n - x.theirs.n);
}
// Their most played lines with one colour, as SAN move lists (first `plies` half-moves), for a drill set.
export function topLines(theirs, thCol, plies = 10, minN = 3, max = 12) {
  const m = new Map();
  theirs.filter((r) => r.col === thCol).forEach((r) => { const k = r.first.split(' ').slice(0, plies).join(' '); if (k.split(' ').length === plies) m.set(k, (m.get(k) || 0) + 1); });
  return [...m.entries()].filter(([, n]) => n >= minN).sort((a, b) => b[1] - a[1]).slice(0, max).map(([k, n]) => ({ moves: k.split(' '), n }));
}
