// My Chess Mentor: Stockfish wrapper. One worker, one job at a time.
// Scores are converted to White's point of view.
const PATH = 'vendor/stockfish/stockfish-19-lite-single.js';

export class Engine {
  constructor() {
    this.worker = new Worker(PATH);
    this.handlers = [];
    this.chain = Promise.resolve();
    this.worker.onmessage = (e) => {
      const line = String(e.data);
      this.handlers.slice().forEach((h) => h(line));
    };
    this.ready = this.raw('uci', /^uciok/).then(() => this.raw('isready', /^readyok/));
  }

  // Send a command and resolve on the first line that matches `done`.
  raw(cmd, done, collect) {
    return new Promise((resolve) => {
      const lines = [];
      const h = (line) => {
        if (collect) lines.push(line);
        if (done.test(line)) {
          this.handlers = this.handlers.filter((x) => x !== h);
          resolve(collect ? lines : line);
        }
      };
      this.handlers.push(h);
      this.worker.postMessage(cmd);
    });
  }

  // Queue a job so play and review never talk over each other.
  job(fn) {
    const run = this.chain.then(() => this.ready).then(fn);
    this.chain = run.catch(() => {});
    return run;
  }

  newGame() {
    return this.job(() => {
      this.worker.postMessage('ucinewgame');
      return this.raw('isready', /^readyok/);
    });
  }

  // opts: {depth, movetime, multipv, skill (0 to 20)}
  // opts.tag names the job, so halt(tag) ends only that one; opts.stale() skips it when nobody waits for it any more
  halt(tag) { if (this.tag === tag) this.worker.postMessage('stop'); }
  analyse(fen, opts = {}) {
    return this.job(async () => {
      if (opts.stale && opts.stale()) return { bestmove: null, lines: [] };
      this.tag = opts.tag || null;
      const multipv = opts.multipv || 1;
      this.worker.postMessage('setoption name Skill Level value ' + (opts.skill ?? 20));
      this.worker.postMessage('setoption name MultiPV value ' + multipv);
      this.worker.postMessage('position fen ' + fen);
      const go = opts.movetime ? 'go movetime ' + opts.movetime : 'go depth ' + (opts.depth || 12);
      const lines = await this.raw(go, /^bestmove/, true);
      this.tag = null;
      const whiteToMove = fen.split(' ')[1] === 'w';
      const best = {};
      for (const l of lines) {
        if (!l.startsWith('info') || !/ pv /.test(l) || !/ score /.test(l)) continue;
        const mp = +(l.match(/ multipv (\d+)/) || [0, 1])[1];
        const depth = +(l.match(/ depth (\d+)/) || [0, 0])[1];
        const sc = l.match(/ score (cp|mate) (-?\d+)/);
        if (!sc) continue;
        let v = +sc[2];
        if (!whiteToMove) v = -v;
        const pv = l.split(' pv ')[1].trim().split(/\s+/);
        if (!best[mp] || depth >= best[mp].depth) best[mp] = { depth, kind: sc[1], value: v, pv };
      }
      const bm = lines[lines.length - 1].split(/\s+/)[1];
      const out = Object.keys(best).sort((a, b) => a - b).map((k) => best[k]);
      return { bestmove: bm, lines: out };
    });
  }
}

// Win chance for White, 0 to 100, from a score (Lichess formula).
export function winPct(line) {
  if (!line) return 50;
  if (line.kind === 'mate') return line.value > 0 ? 100 : line.value < 0 ? 0 : 50;
  const cp = Math.max(-1000, Math.min(1000, line.value));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function scoreText(line) {
  if (!line) return '';
  if (line.kind === 'mate') return (line.value > 0 ? '#' : '#-') + Math.abs(line.value);
  const p = line.value / 100;
  return (p > 0 ? '+' : '') + p.toFixed(2);
}
