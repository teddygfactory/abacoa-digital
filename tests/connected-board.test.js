const test = require('node:test'), assert = require('node:assert/strict');
global.window = {};
require('../assets/connected-board-data.js');
const businesses = global.window.connectedBoardData;
delete global.window;
const R = require('../assets/connected-board-rules.js');

test('open times: only that person’s visits count, on that day', () => {
  const busy = [[0, 9, 2, 0], [0, 9, 2, 1], [1, 9, 2, 2]];
  assert.equal(R.isFree(8, busy, [0, 10, 1, 0]), false);
  assert.equal(R.isFree(8, busy, [0, 10, 1, 2]), true);
  assert.equal(R.isFree(8, busy, [0, 11, 1, 0]), true, 'back to back is fine');
  assert.equal(R.isFree(8, busy, [0, 8, 1, 0]), true, 'ends as the next one starts');
  assert.equal(R.isFree(8, busy, [0, 7.5, 1, 2]), false, 'before opening');
  assert.equal(R.isFree(8, busy, [0, 15.5, 1, 2]), false, 'past closing');
});
test('open times: an hour is open while anyone is free, and closed when nobody is', () => {
  const two = [[0, 9, 1, 0], [0, 9, 1, 1]], now = [0, 7];
  assert.deepEqual(R.openTimes(8, 3, two, 0, now).find(x => x[0] === 9), [9, 2]);
  assert.equal(R.openTimes(8, 3, [...two, [0, 9, 1, 2]], 0, now).some(x => x[0] === 9), false);
  assert.deepEqual(R.openTimes(8, 3, [], 0, [0, 13]).map(x => x[0]), [14, 15]);
  assert.deepEqual(R.openTimes(8, 3, [], 0, [1, 8]), [], 'yesterday is gone');
});
test('open times: every hour offered is really free, for all sample businesses', () => {
  for (const [name, b] of Object.entries(businesses)) for (let d = 0; d < 5; d++) {
    const busy = [...b.events, ...b.visit.map(v => [...v, 0])], open = R.openTimes(b.from, b.crew.length, busy, d, [0, 8.7]);
    open.forEach(([t, c]) => assert.ok(!busy.some(e => e[0] === d && e[3] === c && e[1] < t + 1 && t < e[1] + e[2]), `${name} day ${d} at ${t}`));
  }
});
test('week view: visits at the same hour sit side by side and never cover each other', () => {
  assert.deepEqual(R.sideBySide([[0, 9, 2, 0], [0, 10, 1, 1], [0, 11, 1, 2], [1, 9, 2, 0]]), [[0, 2], [1, 2], [0, 1], [0, 1]]);
  assert.deepEqual(R.sideBySide([[0, 9, 3, 0], [0, 9, 1, 1], [0, 10, 1, 2]]), [[0, 2], [1, 2], [1, 2]]);
  assert.deepEqual(R.sideBySide([]), []);
});
test('screen links: names every object inherits are refused', () => {
  const linked = { email: 'inbox', reports: 'home' };
  assert.equal(R.lookup(linked, 'email'), 'inbox');
  for (const bad of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', '', 'nothing', null, undefined]) assert.equal(R.lookup(linked, bad), null, String(bad));
});

const shelf = () => { const kept = new Map(); return { getItem: k => kept.has(k) ? kept.get(k) : null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k), size: () => kept.size }; };
const picks = { name: 'Sunrise Air', apps: ['Gmail', 'Slack'] };
test('sign-up picks: only the link that carried them can read them', () => {
  const s = shelf(); R.savePicks(s, picks, 'a1', 1000);
  assert.deepEqual(R.readPicks(s, 'a1', 2000), picks);
  assert.deepEqual(R.readPicks(s, 'a1', 3000), picks, 'a reload keeps them');
  assert.equal(R.readPicks(s, null, 3000), null, 'a plain link brings nothing');
  assert.equal(s.size(), 0, 'and drops the old picks');
  R.savePicks(s, picks, 'b2', 1000); assert.equal(R.readPicks(s, 'a1', 2000), null);
});
test('sign-up picks: old, sent or damaged picks are not reused', () => {
  const s = shelf(); R.savePicks(s, picks, 'a1', 0);
  assert.equal(R.readPicks(s, 'a1', 31 * 60 * 1000), null, 'over half an hour');
  R.savePicks(s, picks, 'a1', 0); R.clearPicks(s); assert.equal(R.readPicks(s, 'a1', 1), null, 'after the form was sent');
  for (const bad of ['{', 'null', '5', '{"id":"a1","at":0,"apps":"Gmail"}', '{"id":"a1","at":0,"apps":[{}]}']) { s.setItem('abacoaStack', bad); assert.equal(R.readPicks(s, 'a1', 1), null, bad); }
});
