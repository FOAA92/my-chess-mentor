// Checks for the party minigames: rules run without errors, scores are sane, a stronger computer wins more,
// equal players are close to even (attacker wins ties). Run: node tools/test_party.mjs
import { simulate, GAMES } from '../js/party_games.js';
let bad = 0;
const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const rows = [];
for (const g of Object.keys(GAMES)) {
  const run = (a, b, n = 40) => { let w = 0, sa = 0, sb = 0; for (let s = 1; s <= n; s++) { const r = simulate(g, a, b, s * 7919); if (r.winner === 'att') w++; sa += r.scores[0]; sb += r.scores[1]; ok(r.scores.every((x) => x >= 0 && Number.isFinite(x)), g + ' score'); } return { w: w / n, sa: sa / n, sb: sb / n }; };
  const even = run(0.5, 0.5), strong = run(0.9, 0.2), weak = run(0.2, 0.9);
  rows.push([GAMES[g].name, even, strong, weak]);
  ok(even.sa + even.sb > 3, g + ' something happens');
  ok(strong.w > 0.65, g + ' strong attacker wins most');
  ok(weak.w < (g === 'bomb' || g === 'dig' ? 0.45 : 0.4), g + ' weak attacker loses most');   // bomb and dig keep some luck, as party games do
  ok(even.w > 0.3 && even.w < 0.8, g + ' even match is close');
}
for (const [n, e, s, w] of rows) console.log(`${n.padEnd(13)} even ${(e.w * 100).toFixed(2)}% (avg ${e.sa.toFixed(2)} to ${e.sb.toFixed(2)}) | strong vs weak ${(s.w * 100).toFixed(2)}% | weak vs strong ${(w.w * 100).toFixed(2)}%  (attacker win rates)`);
console.log(bad ? bad + ' checks failed' : 'all checks passed');
process.exit(bad ? 1 : 0);
