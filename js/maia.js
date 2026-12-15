// My Chess Mentor: the human-like opponent. Runs Maia-3 (University of Toronto CSSLab, AGPL-3.0, 5M model converted to
// half precision) in the browser with ONNX Runtime Web (MIT). The model predicts the move a player of a given rating
// would make. Board encoding and move vocabulary follow the reference implementation (maia3, and the MIT maia3-js
// port by Cem Unuvar). Files are downloaded once and kept in the browser's Cache Storage.
const BASE = 'vendor/';
const FILES = { ort: BASE + 'onnxruntime/ort.wasm.min.mjs', wasm: BASE + 'onnxruntime/ort-wasm-simd-threaded.wasm', model: BASE + 'maia3/maia3_5m_fp16.onnx' };
const CACHE = 'mcm-maia-v1', HIST = 8, NUM = 4352, PROMO = ['q', 'r', 'b', 'n'], CH = { P: 0, N: 1, B: 2, R: 3, Q: 4, K: 5, p: 6, n: 7, b: 8, r: 9, q: 10, k: 11 };

// Board part of a FEN as a 64-entry array, a1 = 0 ... h8 = 63, mirrored (ranks flipped, colours swapped) when asked.
function squares(fen, mirror) {
  const rows = fen.split(' ')[0].split('/'), out = new Array(64).fill(null);
  rows.forEach((row, i) => { let f = 0; const rank = 7 - i; for (const c of row) { if (c >= '1' && c <= '8') { f += +c; continue; } const r = mirror ? 7 - rank : rank, p = mirror ? (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()) : c; out[r * 8 + f] = p; f++; } });
  return out;
}
// 64 x (8 slots x 12 channels). boards: FENs oldest first, current last; each slot mirrored by its own side to move;
// fewer than 8 are left-padded with the earliest one (as the reference does).
export function tokens(fens) {
  const list = fens.slice(-HIST), slots = [...Array(HIST - list.length).fill(list[0]), ...list];
  const out = new Float32Array(64 * HIST * 12);
  slots.forEach((fen, s) => { const sq = squares(fen, fen.split(' ')[1] === 'b'); sq.forEach((p, i) => { if (p) out[i * HIST * 12 + s * 12 + CH[p]] = 1; }); });
  return out;
}
const sqIdx = (s) => (+s[1] - 1) * 8 + 'abcdefgh'.indexOf(s[0]);
export function moveIndex(uci) {
  if (uci.length === 5) return 4096 + 32 * 'abcdefgh'.indexOf(uci[0]) + 4 * 'abcdefgh'.indexOf(uci[2]) + PROMO.indexOf(uci[4]);
  return sqIdx(uci.slice(0, 2)) * 64 + sqIdx(uci.slice(2, 4));
}
const mirrorUci = (u) => u[0] + (9 - +u[1]) + u[2] + (9 - +u[3]) + u.slice(4);

async function cachedBytes(url, onProgress, part) {
  let cache = null; try { cache = await caches.open(CACHE); const hit = await cache.match(url); if (hit) return hit.arrayBuffer(); } catch (e) { /* no Cache Storage: plain download */ }
  const r = await fetch(url); if (!r.ok) throw new Error('Could not download ' + url + ' (' + r.status + ')');
  const total = +r.headers.get('content-length') || 0, reader = r.body.getReader(), chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; if (onProgress) onProgress(part, got, total); }
  const buf = new Uint8Array(got); let o = 0; chunks.forEach((c) => { buf.set(c, o); o += c.length; });
  if (cache) { try { await cache.put(url, new Response(buf.slice())); } catch (e) { /* storage full: keep going */ } }
  return buf.buffer;
}

export class Maia {
  constructor() { this.session = null; this.loading = null; }
  // onProgress(part, bytes, total): part is 'runtime' or 'model'.
  load(onProgress) {
    if (!this.loading) this.loading = (async () => {
      const ort = await import('../' + FILES.ort);
      const wasm = await cachedBytes(FILES.wasm, onProgress, 'runtime');
      ort.env.wasm.wasmBinary = wasm; ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL(BASE + 'onnxruntime/', location.href).href;
      const model = await cachedBytes(FILES.model, onProgress, 'model');
      this.ort = ort;
      this.session = await ort.InferenceSession.create(new Uint8Array(model), { graphOptimizationLevel: 'basic', executionProviders: ['wasm'] });
      return this;
    })().catch((e) => { this.loading = null; throw e; });
    return this.loading;
  }
  // fens: positions oldest first, current last. Returns moves with probabilities (legal only) and win/draw/loss.
  async predict(fens, selfElo, oppoElo) {
    const ort = this.ort, cur = fens[fens.length - 1], g = new Chess(cur), black = cur.split(' ')[1] === 'b';
    const legal = g.moves({ verbose: true }).map((m) => { const u = m.from + m.to + (m.promotion || ''); return { uci: u, san: m.san, idx: moveIndex(black ? mirrorUci(u) : u) }; });
    if (!legal.length) return null;
    const feeds = { tokens: new ort.Tensor('float32', tokens(fens), [1, 64, 96]), self_elo: new ort.Tensor('int64', BigInt64Array.from([BigInt(Math.round(selfElo))]), [1]), oppo_elo: new ort.Tensor('int64', BigInt64Array.from([BigInt(Math.round(oppoElo))]), [1]) };
    const out = await this.session.run(feeds), lm = out.logits_move.data, lv = out.logits_value.data;
    const mx = Math.max(...legal.map((m) => lm[m.idx]));
    let sum = 0; legal.forEach((m) => { m.logit = lm[m.idx]; m.p = Math.exp(m.logit - mx); sum += m.p; }); legal.forEach((m) => { m.p /= sum; });
    const vm = Math.max(lv[0], lv[1], lv[2]), e = [0, 1, 2].map((i) => Math.exp(lv[i] - vm)), es = e[0] + e[1] + e[2];
    return { moves: legal.sort((a, b) => b.p - a.p), wdl: { loss: e[0] / es, draw: e[1] / es, win: e[2] / es } };
  }
  // Pick a move: the most likely one, or a sample from the predicted distribution (temperature 1) for variety.
  static choose(pred, sample) {
    if (!sample) return pred.moves[0];
    let r = Math.random(), acc = 0;
    for (const m of pred.moves) { acc += m.p; if (r <= acc) return m; }
    return pred.moves[0];
  }
}
