// Check the opening explanations on real opening lines: every move explained, no errors, the key ideas found.
// Run from the tools folder: node test_opening_explain.mjs
import fs from 'fs'; import vm from 'vm';
vm.runInThisContext(fs.readFileSync('../vendor/chess.js', 'utf8') + '\nglobalThis.Chess = Chess;');
const X = await import('../js/opening_explain.js');
const lines = {
  ponziani: 'e4 e5 Nf3 Nc6 c3 Nf6 d4 Nxe4 d5 Ne7 Nxe5 Ng6 Nxg6 hxg6 Bd3',
  caro_advance: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6 c3',
  kings_gambit: 'e4 e5 f4 exf4 Nf3 g5',
  french: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6',
  qgd: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7',
  scandi: 'e4 d5 exd5 Qxd5 Nc3 Qa5',
};
let n = 0, empty = 0;
for (const [k, s] of Object.entries(lines)) {
  const g = new Chess(); console.log('\n==', k);
  for (const san of s.split(' ')) {
    const e = X.explain(g.fen(), san); n++; if (!e.pros.length && !e.cons.length) empty++;
    console.log(san.padEnd(6), '+', e.pros.join(' | ').slice(0, 230)); if (e.cons.length) console.log('      -', e.cons.join(' | ').slice(0, 230));
    g.move(san);
  }
}
console.log(`\n${n} moves explained, ${empty} with nothing found`);
