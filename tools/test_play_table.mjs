// The clock, winning on time, draw offers and the piece choice (js/play_table.js). Run: node tools/test_play_table.mjs
import assert from 'node:assert';
import { Clock, clockText, clkTag, canMate, acceptsDraw, promotes, parseTime } from '../js/play_table.js';
import { clocks } from '../js/review.js';
let t = 0; const c = new Clock(parseTime('60+2'), () => t);
t = 9000; assert.equal(c.time('w'), 60000, 'the first move is free');
c.press('w'); assert.equal(c.time('w'), 62000); assert.equal(c.run, 'b'); t += 5000; assert.equal(c.time('b'), 55000);
c.press('b'); assert.equal(c.time('b'), 57000); c.pause(); t += 99999; assert.equal(c.time('w'), 62000, 'a paused clock stands still'); c.resume(); t += 1000; assert.equal(c.time('w'), 61000);
const d = Clock.load(JSON.parse(JSON.stringify(c.save())), () => t); assert.equal(d.time('w'), 61000); d.resume(); t += 62000; assert.equal(d.flag(), 'w');
assert.equal(clockText(61000), '1:01'); assert.equal(clockText(9400), '0:09.4'); assert.equal(clockText(3600000), '1:00:00');
assert.ok(!canMate('8/8/8/8/8/2k5/8/K6R w - - 0 1', 'b')); assert.ok(canMate('8/8/8/8/8/2k5/8/K6R w - - 0 1', 'w')); assert.ok(!canMate('8/8/8/8/8/2k5/8/K6N w - - 0 1', 'w'));
assert.ok(!acceptsDraw(50, 4, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w').yes); assert.ok(acceptsDraw(50, 60, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w').yes); assert.ok(!acceptsDraw(80, 60, 'x').yes);
const g = { get: (s) => (s === 'a7' ? { type: 'p' } : null), moves: () => [{ to: 'a8' }] }; assert.ok(promotes(g, 'a7', 'a8')); assert.ok(!promotes(g, 'a6', 'a7'));
const spent = clocks(`[TimeControl "60+0"]\n\n1. e4 {${clkTag(60000)}} e5 {${clkTag(58500)}} 2. Nf3 {${clkTag(55000)}} Nc6 {${clkTag(50000)}} *`); assert.ok(spent.length === 4 && Math.abs(spent[2] - 5) < 0.2, JSON.stringify(spent));
console.log('play table: all passed');
