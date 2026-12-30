const test = require('node:test');
const assert = require('node:assert/strict');
const Kit = require('../assets/products/common');
const Briar = require('../assets/products/briar-logic');
const Bramble = require('../assets/products/bramble-logic');
const Polish = require('../assets/products/polish-logic');

test('Dollar inputs accept cents and reject rounding, negative, infinite and exponent inputs', () => {
  for (const valid of ['.01', '12', '12.00', '0.1', '99999.99']) assert.equal(Kit.validAmount(valid), true, valid);
  for (const invalid of ['', ' ', '12.999', '5e2', '-0.01', Infinity, '1000000000']) assert.equal(Kit.validAmount(invalid), false, String(invalid));
  assert.equal(Kit.validAmount('0', .01), false);
});
test('Briar allows the final cent without a floating point overrun', () => {
  const card = { balance:.1, limit:.3, full:true, apr:15, dueDay:10 };
  const fits = n => Briar.pick([card], 'travel', n, new Date())[0].fits;
  assert.equal(fits(.2), true);
  assert.equal(fits(.21), false);
});
test('Bramble keeps cash, savings and plan fields inside supported ranges', () => {
  const fresh = { plan:{ rent:1850, deposit:1200, moveIn:'2027-01-12' }, cash:'', weekly:'' };
  const bad = { plan:{ rent:-1, deposit:1300 }, cash:'30.333', weekly:'-50', done:['one'] };
  const restored = Bramble.restore(bad, fresh);
  assert.equal(restored.plan.rent, 1850);
  assert.equal(restored.plan.deposit, 1300);
  assert.equal(restored.cash, '');
  assert.equal(restored.weekly, '');
  assert.deepEqual(restored.done, ['one']);
  assert.equal(Bramble.leftover('12.999', {}), null);
  assert.equal(Bramble.weeks(20, '.001'), null);
});
test('Polish keeps an unrelated amount or date from clearing the warning', () => {
  const line = 'Dana: The repair will cost $500.';
  const unrelated = 'Luis: The truck will cost $900.';
  for (const transcript of [line, line + '\n' + unrelated, unrelated + '\n' + line, 'Dana: The repair will cost $500 and the truck will cost $900.']) {
    const result = Polish.check('The repair will cost $900.', transcript).notes[0];
    assert.ok(result.flags.some(flag => flag.id === 'number'), transcript);
  }
  const dates = 'Dana: Delivery is Tuesday.\nLuis: The invoice is due Monday.';
  assert.equal(Polish.check('Delivery is Monday.', dates).notes[0].flags[0].id, 'date');
  assert.equal(Polish.check('Delivery is Tuesday.', dates).notes[0].status, 'found');
  assert.equal(Polish.check('The repair will cost $500.', line).notes[0].status, 'found');
});

test('Polish separates superseded facts and adjacent expenses without splitting thousands', () => {
  for (const [line, supported, superseded] of [
    ["Let's move next week's meeting to 7:30 instead of 8.", "Next week's meeting moves to 7:30.", "Next week's meeting moves to 8."],
    ['Delivery is Tuesday instead of Monday.', 'Delivery is Tuesday.', 'Delivery is Monday.'],
    ['The repair will cost $2,400, the truck $900.', 'The repair will cost $2,400.', 'The repair will cost $900.']
  ]) {
    assert.equal(Polish.check(supported, 'Dana: ' + line).notes[0].status, 'found', supported);
    assert.equal(Polish.check(superseded, 'Dana: ' + line).notes[0].status, 'review', superseded);
  }
  for (const line of ['The meeting starts Monday.', 'The budget is $500.']) {
    assert.equal(Polish.check(line, 'Dana: ' + line).notes[0].status, 'found', line);
  }
});
