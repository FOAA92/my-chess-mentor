// Builds data/opening_mistakes.json: what club players get wrong in each opening, and how to punish it.
// For every tutorial (data/opening_tutorials.json): the positions where the opponent has to move. Maia-3 (the human-like
// model that ships with the app) says which moves players rated RATING really choose; Stockfish 19 lite says which of
// those lose at least MIN_LOSS centipawns and leave you clearly better. For each one the file keeps the best answer, every
// answer that is about as good, and a short line. Nothing is written by hand, so nothing is claimed that was not checked.
// Run from tools/: node build_club_mistakes.mjs [opening name]   (about an hour for all; evaluations are cached)
import fs from 'fs'; import { spawn } from 'child_process'; import { loadMaia, ROOT } from './maia_node.mjs';
const RATING = 1200, MIN_P = 0.05, MIN_LOSS = 110, MIN_AFTER = 90, DEPTH = 14, DEEP = 17, PER = 8, CF = ROOT + 'tools/.mistake_evals.json';
const cache = fs.existsSync(CF) ? JSON.parse(fs.readFileSync(CF)) : {}; let dirty = 0;
const save = () => { fs.writeFileSync(CF, JSON.stringify(cache)); };
const sf = spawn(process.execPath, [ROOT + 'vendor/stockfish/stockfish-19-lite-single.js']); let buf = '', wait = null;
sf.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (wait) wait(l); } });
sf.stdin.write('uci\nsetoption name Hash value 64\n');
// lines: [{ cp (side to move), pv }]
async function ana(fen, depth, mpv = 1) {
  const k = `${fen}|${depth}|${mpv}`; if (cache[k]) return cache[k];
  const best = {}; await new Promise((res) => { wait = (l) => { if (l.startsWith('bestmove')) { wait = null; return res(); } const m = / multipv (\d+) score (cp|mate) (-?\d+)( lowerbound| upperbound)?/.exec(l); if (!m || m[4] || !/ pv /.test(l)) return; best[m[1]] = { cp: m[2] === 'cp' ? +m[3] : Math.sign(+m[3] || -1) * (10000 - Math.abs(+m[3])), pv: l.split(' pv ')[1].split(' ').slice(0, 8) }; };
    sf.stdin.write(`setoption name MultiPV value ${mpv}\nposition fen ${fen}\ngo depth ${depth}\n`); });
  cache[k] = Object.values(best); if (++dirty % 100 === 0) save(); return cache[k];
}
const play = (g, u) => g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const maia = await loadMaia(), only = process.argv[2], T = JSON.parse(fs.readFileSync(ROOT + 'data/opening_tutorials.json')).courses, out = {};
for (const c of T) {
  if (only && c.name !== only) continue; const seen = new Set(), found = [];
  for (const ch of c.chapters) {
    const g = new Chess(), fens = [g.fen()];
    for (let i = 0; i < ch.moves.length; i++) {
      const fen = g.fen(), key = fen.split(' ').slice(0, 4).join(' ');
      if (i >= c.start && i <= 17 && g.turn() !== c.side && !seen.has(key)) {
        seen.add(key); const pk = 'm|' + key, probs = cache[pk] || (cache[pk] = (await maia.predict(fens, RATING, RATING)).moves.filter((m) => m.p >= MIN_P).map((m) => [m.uci, m.san, +m.p.toFixed(4)]));
        const [b] = await ana(fen, DEPTH);
        for (const [u, san, p] of probs) {
          if (u === b.pv[0]) continue; const h = new Chess(fen); play(h, u); if (h.game_over()) continue;
          const [a] = await ana(h.fen(), DEPTH); if (b.cp + a.cp < MIN_LOSS || a.cp < MIN_AFTER) continue;
          const L = await ana(h.fen(), DEEP, 3), [b2] = await ana(fen, DEEP); if (b2.cp + L[0].cp < MIN_LOSS || L[0].cp < MIN_AFTER) continue;
          const top = L[0].cp, gap = top > 9000 ? 0 : Math.max(35, Math.min(80, top * 0.15)), ok = L.filter((x) => top - x.cp <= gap);
          if (ok.length > 2 && L[2].cp > top - 25 && top < 200) continue;   // no clear answer to find: not a useful exercise
          const w = new Chess(h.fen()), line = []; for (const v of L[0].pv.slice(0, 5)) { const m = play(w, v); if (!m) break; line.push(m.san); }
          const bs = new Chess(fen), bm = play(bs, b2.pv[0]);
          found.push({ m: ch.moves.slice(0, i), bad: san, p: +(p * 100).toFixed(2), before: -b2.cp, after: top, should: bm.san, ok: ok.map((x) => x.pv[0]), line, w: p * Math.min(400, b2.cp + top) });
        }
      }
      g.move(ch.moves[i], { sloppy: true }); fens.push(g.fen());
    }
  }
  found.sort((x, y) => y.w - x.w); const pick = []; const used = new Set();
  for (const f of found) { const k = f.bad + f.line[0]; if (used.has(k + f.m.length)) continue; used.add(k + f.m.length); delete f.w; pick.push(f); if (pick.length >= PER) break; }
  pick.sort((x, y) => x.m.length - y.m.length); if (pick.length) out[c.name] = pick;
  console.log(`${c.name}: ${seen.size} positions, ${found.length} mistakes, kept ${pick.length}`); save();
}
sf.stdin.write('quit\n'); const f = ROOT + 'data/opening_mistakes.json';
let all = out; if (only && fs.existsSync(f)) all = { ...JSON.parse(fs.readFileSync(f)).courses, ...out };
fs.writeFileSync(f, JSON.stringify({ _about: `Built by tools/build_club_mistakes.mjs. p: how often Maia-3 expects a ${RATING}-rated player (Lichess blitz scale) to play the move, in percent. before/after: centipawns for you, before and after the mistake (Stockfish 19 lite, depth ${DEEP}). ok: answers about as good as the best one.`, rating: RATING, courses: all }));
console.log(Object.keys(all).length, 'openings,', Object.values(all).reduce((a, x) => a + x.length, 0), 'mistakes'); process.exit(0);
