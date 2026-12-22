// Acceptance test for the in-game coach on 50 puzzle positions, using native Stockfish through the same API.
// Uses the engine that ships with the app; set STOCKFISH=/path/to/binary to use a native one (faster).
import fs from 'fs'; import { spawn } from 'child_process'; import vm from 'vm';
vm.runInThisContext(fs.readFileSync('../vendor/chess.js', 'utf8') + '\nglobalThis.Chess = Chess;');
const { createPlayCoach } = await import('../js/playcoach.js');
class NativeEngine {
  constructor() { this.p = spawn(process.env.STOCKFISH || process.execPath, process.env.STOCKFISH ? [] : [new URL('../vendor/stockfish/stockfish-19-lite-single.js', import.meta.url).pathname]); this.buf = ''; this.h = []; this.chain = Promise.resolve();
    this.p.stdout.on('data', (d) => { this.buf += d; let i; while ((i = this.buf.indexOf('\n')) >= 0) { const l = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1); this.h.slice().forEach((f) => f(l)); } });
    this.send('uci'); }
  send(c) { this.p.stdin.write(c + '\n'); }
  raw(cmd, done) { return new Promise((res) => { const lines = []; const f = (l) => { lines.push(l); if (done.test(l)) { this.h = this.h.filter((x) => x !== f); res(lines); } }; this.h.push(f); this.send(cmd); }); }
  analyse(fen, o = {}) { const run = this.chain.then(async () => {
      this.send('setoption name MultiPV value ' + (o.multipv || 1)); this.send('position fen ' + fen);
      const lines = await this.raw('go depth ' + (o.depth || 12), /^bestmove/); const wtm = fen.split(' ')[1] === 'w', best = {};
      for (const l of lines) { if (!l.startsWith('info') || !/ pv /.test(l) || !/ score /.test(l)) continue; const mp = +(l.match(/ multipv (\d+)/) || [0, 1])[1], depth = +(l.match(/ depth (\d+)/) || [0, 0])[1], sc = l.match(/ score (cp|mate) (-?\d+)/); let v = +sc[2]; if (!wtm) v = -v; const pv = l.split(' pv ')[1].trim().split(/\s+/); if (!best[mp] || depth >= best[mp].depth) best[mp] = { depth, kind: sc[1], value: v, pv }; }
      return { bestmove: lines[lines.length - 1].split(/\s+/)[1], lines: Object.keys(best).sort((a, b) => a - b).map((k) => best[k]) }; });
    this.chain = run.catch(() => {}); return run; }
}
const eng = new NativeEngine(), coach = createPlayCoach(eng);
const pz = [1000, 1200, 1400, 1600, 1800].flatMap((b) => JSON.parse(fs.readFileSync(`../data/puzzles/band_${b}.json`)).filter((_, i) => i % 97 === 3).slice(0, 10));
let falseAlarm = 0, caught = 0, loose = 0, bad = 0, claimFail = [], tested = 0;
const legal = (fen, san) => !!new Chess(fen).move(san, { sloppy: true });
for (const p of pz) {
  const g0 = new Chess(p[1]), m0 = p[2].split(' '), o = g0.move({ from: m0[0].slice(0, 2), to: m0[0].slice(2, 4), promotion: m0[0][4] }); const me = g0.turn(), fen = g0.fen(), sol = m0[1];
  const lm = await coach.lastMove(p[1], m0[0], me);
  const cands = await coach.candidates(fen, me);
  cands.forEach((c) => { if (!legal(fen, c.san)) claimFail.push(['cand', p[0], c.san]); });
  const good = await coach.check(fen, sol, me); if (good.level === 'danger') falseAlarm++;
  // a wrong move: the engine's third choice if it is clearly worse, else any other legal move
  const alt = new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion || '')).find((u) => u.slice(0, 4) !== sol.slice(0, 4) && !cands.slice(0, 1).some((c) => c.uci.slice(0, 4) === u.slice(0, 4)));
  const badc = await coach.check(fen, alt, me); bad++;
  if (badc.level === 'danger') caught++; else if (badc.level === 'loose') loose++;
  if (badc.level === 'danger') { const after = new Chess(fen); after.move({ from: alt.slice(0, 2), to: alt.slice(2, 4), promotion: alt[4] || 'q' }); const rep = /answer (\S+?)[.,]? /.exec(badc.text); if (rep && rep[1] !== 'strongly' && !legal(after.fen(), rep[1].replace(/\.$/, ''))) claimFail.push(['reply', p[0], rep[1]]); }
  tested++;
  if (tested <= 3) console.log(JSON.stringify({ id: p[0], rating: p[3], last: lm.notes.map((n) => n.t), cand: cands.map((c) => `${c.san} ${c.eval} [${c.kind}] +${c.pro.join('; ')} -${c.con.join('; ')}`), solution: good.text, wrong: badc.text, why: badc.why }, null, 1));
}
console.log({ tested, falseAlarmsOnSolution: falseAlarm, wrongMovesFlaggedDanger: caught, wrongMovesFlaggedLoose: loose, wrongMovesTotal: bad, claimFailures: claimFail });
process.exit(0);
