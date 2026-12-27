const test = require('node:test'), assert = require('node:assert/strict');
global.window = {};
require('../assets/connected-board-data.js');
const businesses = global.window.connectedBoardData;
delete global.window;
const S = require('../assets/connected-board-sheet.js'), R = require('../assets/connected-board-rules.js');
const { rows: sample, call } = businesses.ac.sheet;

test('sheet: the same missed call adds one row, however often it plays', () => {
  const { rows } = S.start(sample), first = S.addCall(rows, call), again = S.addCall(rows, call);
  assert.equal(first.added, true); assert.equal(again.added, false); assert.equal(first.row, again.row);
  assert.equal(rows.length, sample.length + 1); assert.equal(first.row.status, 'New');
  assert.equal(new Set(rows.map(r => r.id)).size, rows.length, 'every row has its own id');
});
test('sheet: changing one visitor’s rows leaves the sample alone', () => {
  const a = S.start(sample), before = JSON.stringify(sample);
  a.rows[0].name = 'Someone else'; S.addCall(a.rows, call);
  assert.equal(JSON.stringify(sample), before); assert.equal(S.start(sample).rows.length, sample.length);
});
test('sheet: the status follows the calendar once there is a visit', () => {
  assert.equal(S.status({ status: 'Qualified' }, false), 'Qualified');
  assert.equal(S.status({ status: 'Qualified', visit: 0 }, false), 'Booked');
  assert.equal(S.status({ status: 'Qualified', visit: 0 }, true), 'Done');
});
test('sheet: a status is refused with a reason when it can’t be true yet', () => {
  const fresh = { status: 'New' }, good = { status: 'Qualified' }, set = { status: 'Qualified', visit: 3 };
  for (const to of ['New', 'Qualified', 'Not a fit']) { assert.equal(S.refuse(fresh, to), ''); assert.equal(S.refuse(good, to), ''); }
  assert.match(S.refuse(fresh, 'Booked'), /Qualified first/); assert.match(S.refuse(good, 'Booked'), /person and a time/);
  assert.match(S.refuse(good, 'Done'), /after the visit/); assert.match(S.refuse(set, 'New'), /follows the visit/);
  assert.ok(S.refuse(good, 'constructor'));
});
test('sheet: values accept money the way people type it and refuse the rest', () => {
  for (const [text, n] of [['250', 250], ['$1,250', 1250], [' $ 95.40 ', 95], ['', 0], ['  ', 0], ['999999', 999999]]) assert.equal(S.readValue(text), n, text);
  for (const text of ['abc', '-5', '1e9', '12,5', '1000000', '5 dollars', 'NaN', '=1+1']) assert.equal(S.readValue(text), null, text);
});
test('sheet: totals match the rows', () => {
  const s = S.summary([{ status: 'New', value: 100 }, { status: 'New', value: 0 }, { status: 'Done', value: 250 }]);
  assert.deepEqual(s, { counts: { New: 2, Qualified: 0, Booked: 0, Done: 1, 'Not a fit': 0 }, total: 350, rows: 3 });
  assert.equal(S.summary([]).total, 0);
});
test('sheet: a clash names the visit in the way, by the same rule as the calendar', () => {
  const busy = businesses.ac.events;
  for (let d = 0; d < 5; d++) for (let t = 8; t <= 15; t += .5) for (let c = 0; c < 3; c++) assert.equal(S.clash(busy, [d, t, 1, c]) === null, R.isFree(8, busy, [d, t, 1, c]), `${d} ${t} ${c}`);
  assert.equal(S.clash(busy, [0, 9, 1, 0])[4], 'Tune-up'); assert.equal(S.clash(busy, [0, 10.5, 1, 0]), null);
});
test('sheet: every sample row that points at a visit points at that customer’s visit', () => {
  const b = businesses.ac;
  for (const r of sample) {
    if (r.person !== undefined) assert.equal(r.name, b.people[r.person][0]);
    if (r.visit !== undefined) { assert.equal(b.events[r.visit][5], r.person, r.name); assert.equal(b.events[r.visit][4], r.need, r.name); }
    assert.ok(S.statuses.includes(r.status) && Number.isInteger(r.value), r.name);
  }
  assert.equal(new Set([...sample.map(r => r.name), call.name, b.full]).size, sample.length + 2, 'no two rows share a name');
});
