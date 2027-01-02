const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../assets/products/bramble-logic');
const Homes = require('../assets/products/homes');
const duplex = Homes.find(h => h.id === 'duplex');
const loft = Homes.find(h => h.id === 'loft');
const today = new Date(2027, 0, 1);

test('Bramble carries listing fees and keeps a snapshot independent of plan edits', () => {
  const s = B.planFrom({}, duplex, '2027-01-23');
  assert.equal(s.plan.fee, 40);
  assert.equal(B.upfront(s.plan), 3740);
  assert.equal(B.leftover(4000, s.plan), 260);
  s.plan.deposit = '1750';
  assert.equal(s.listing.deposit, 1500);
  assert.equal(B.leftover('4000', s.plan), 10);
});

test('Bramble estimates full weeks separately from current cash and handles past move dates', () => {
  const {plan} = B.planFrom({}, loft, '2027-01-22');
  assert.deepEqual(B.forecast(plan, '4000', '50', today), {
    total:4150, monthly:2050, deposits:3, balance:-150, projected:0
  });
  plan.moveIn = '2027-01-21';
  assert.equal(B.forecast(plan, 4000, 50, today).projected, -50);
  plan.moveIn = '2026-12-21';
  assert.equal(B.forecast(plan, 4000, 50, today).projected, -150);
  assert.equal(B.forecast(plan, '', 50, today).projected, null);
});

test('Bramble separates recurring costs and upfront extras to the cent', () => {
  const home = {rent:1500.75, deposit:300.35, fee:50.01, moving:149.90, recurring:199.99};
  const {plan} = B.planFrom({}, home, '2027-02-22');
  assert.equal(B.upfront(plan), 2001.01);
  assert.equal(B.monthly(plan), 1700.74);
  assert.equal(B.leftover(2001, plan), -0.01);
  assert.deepEqual(B.split('2001',plan), {now:300.34, later:0.01, next:1700.75});
});

test('Bramble excludes sample prices from personal listing checks and requires a confirmed pets policy', () => {
  const h = {id:'m1', mine:true, rent:600, beds:3, pets:null};
  assert.deepEqual(B.inspect(h, Homes), []);
  assert.equal(B.matches(h, {pets:true}), false);
  const cottage = Homes.find(x => x.id === 'cottage');
  assert.equal(B.check(B.checkFrom({}, cottage, B.inspect(cottage, Homes)).answers).level, 'stop');
});

test('Bramble keeps two amounts in one clause separate and avoids guessing on missing amounts', () => {
  for (const text of [
    'Monthly rent is $2,000.25 and the security deposit is $1,500.',
    'Security deposit: $1,500, monthly rent: $2,000.25.'
  ]) {
    const result = B.compare(B.readLease(text), duplex);
    assert.deepEqual(result.map(x => x.lease), [2000.25, 1500]);
  }
  for (const text of ['Utilities are $80 per month.', 'The security deposit is $1,000 to $1,500.', 'Monthly rent is $2,000.999.']) {
    assert.deepEqual(B.compare(B.readLease(text), duplex), []);
  }
});
