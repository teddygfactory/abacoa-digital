const test = require('node:test'), assert = require('node:assert/strict');
const Kit = require('../assets/products/common.js'), B = require('../assets/products/briar-logic.js');
const M = require('../assets/products/bramble-logic.js'), P = require('../assets/products/polish-logic.js');
const S = require('../assets/products/samples.js'), H = require('../assets/products/homes.js'), fs = require('node:fs');
const D = (y, m, d) => new Date(y, m - 1, d);

test('due dates: today counts, months roll over, the 31st falls back', () => {
  assert.equal(Kit.iso(B.nextDue(24, D(2026, 12, 24))), '2026-12-24');
  assert.equal(Kit.iso(B.nextDue(5, D(2026, 12, 24))), '2027-01-05');
  assert.equal(Kit.iso(B.nextDue(31, D(2027, 2, 3))), '2027-02-28');
  assert.equal(Kit.iso(B.nextDue(31, D(2028, 2, 3))), '2028-02-29');
  assert.equal(Kit.daysBetween(D(2027, 3, 13), D(2027, 3, 15)), 2);
  assert.match(B.rule(31), /BYMONTHDAY=28,29,30,31;BYSETPOS=-1/);
});
test('payoff matches the closed-form loan formula', () => {
  const card = { id: 'a', name: 'A', balance: 1000, apr: 24, min: 50, limit: 2000 };
  const r = B.payoff([card], 0, 'rate', true);
  assert.equal(r.months, Math.ceil(-Math.log(1 - 1000 * 0.02 / 50) / Math.log(1.02)));
  assert.equal(B.payoff([{ ...card, min: 20 }], 0, 'rate', true).months, null);
  assert.equal(B.payoff([{ ...card, apr: 0 }], 0, 'rate', true).months, 20);
  assert.equal(B.payoff([{ ...card, apr: 0 }], 0, 'rate', true).interest, 0);
});
test('paying extra never costs more, and highest rate first is never dearer', () => {
  for (const extra of [0, 25, 100, 400]) {
    const a = B.plan(S.cards, extra, 'rate'), b = B.plan(S.cards, extra, 'small');
    assert.ok(a.plan.interest <= a.minimum.interest); assert.ok(a.plan.interest <= b.plan.interest + 0.05);
  }
});
test('calendar file is well formed', () => {
  const f = Kit.calendar([{ id: 'x', date: D(2027, 1, 5), title: 'Pay Harbor; minimum $25, or more', rule: 'FREQ=MONTHLY;BYMONTHDAY=5', alarmDays: 3, note: 'é'.repeat(90) }]);
  assert.match(f, /SUMMARY:Pay Harbor\\; minimum \$25\\, or more\r\n/); assert.match(f, /TRIGGER:-P3D/);
  f.split('\r\n').forEach(l => assert.ok(Buffer.byteLength(l) <= 75));
});
test('payment check: one banned method stops, clean answers never read as safe', () => {
  const good = { method: 'no', seen: 'yes', owner: 'yes', away: 'no', price: 'no', rush: 'no', duplicate: 'no', lease: 'yes' };
  assert.equal(M.check(good).level, 'clear'); assert.equal(M.check({ ...good, method: 'yes' }).level, 'stop');
  assert.equal(M.check({ ...good, seen: 'no' }).level, 'pause'); assert.equal(M.check({ ...good, seen: 'unsure' }).level, 'pause');
  assert.equal(M.check({ ...good, seen: '' }).level, 'open');
});
const val = (t, id) => t.find(x => x.id === id).value;
test('lease reader: sample', () => {
  const t = M.readLease(S.lease.replace('{start}', 'February 1, 2027').replace('{end}', 'January 31, 2028').replace('{rent}', '$1,850').replace('{deposit}', '$2,100'));
  assert.equal(val(t, 'rent'), '$1,850'); assert.equal(val(t, 'deposit'), '$2,100'); assert.equal(val(t, 'late'), '$75');
  assert.equal(val(t, 'notice'), '60 days'); assert.equal(val(t, 'entry'), '24 hours'); assert.equal(val(t, 'early'), null);
  assert.equal(val(t, 'term'), 'February 1, 2027 to January 31, 2028');
  assert.match(t.find(x => x.id === 'utilities').quote, /electricity and internet/);
  assert.equal(M.compare(t, S.move).find(x => x.id === 'deposit').same, false);
});
test('lease reader: differently worded lease', () => {
  const t = M.readLease(`This Agreement shall commence on 03/01/2027 and shall terminate on 02/29/2028. The Resident shall pay rent in the amount of $2,325 per month on or before the 1st. If payment is not received by the 4th at 5 p.m. a late charge equal to 5% of the rent will be assessed. Resident has deposited $1,500 as a security deposit. Management may enter the apartment after giving 12 hours notice. No pets are permitted. Resident may terminate this lease early by paying an early termination fee of two months' rent.`);
  assert.equal(val(t, 'rent'), '$2,325'); assert.equal(val(t, 'deposit'), '$1,500'); assert.equal(val(t, 'late'), '5%');
  assert.equal(val(t, 'entry'), '12 hours'); assert.equal(val(t, 'pets'), 'Not allowed'); assert.match(val(t, 'early'), /two months/);
  assert.equal(val(t, 'notice'), null); assert.equal(val(t, 'term'), '03/01/2027 to 02/29/2028'); assert.equal(val(t, 'insurance'), null);
});
test('numbers', () => {
  assert.deepEqual(P.numbers('five hundred copies'), ['500']); assert.deepEqual(P.numbers('$2,400 and 2.4k'), ['2400']);
  assert.deepEqual(P.numbers('twenty four boxes at 7:30'), ['7:30', '24']); assert.deepEqual(P.numbers('one thing'), []);
  assert.deepEqual(P.numbers('two thousand three hundred fifty'), ['2350']);
});
const run = (n, t) => P.check(n, t).notes.map(x => x.status + ':' + x.flags.map(f => f.id).join('+'));
test('Polish: sample meeting', () => {
  const r = P.check(S.notes, S.transcript);
  assert.deepEqual(r.notes.map(x => x.flags.map(f => f.id).join('+')), ['hedge', '', 'number+owner', 'question', '', 'missing']);
  assert.deepEqual(r.missed.map(x => x.time), ['00:32', '00:35']);
});
test('Polish: reads a .vtt file', () => {
  const r = P.parseTranscript('WEBVTT\n\n1\n00:00:04.000 --> 00:00:07.000\n<v Ana Ruiz>I will send the quote.</v>\n\n2\n00:01:08.000 --> 00:01:09.000\nBen: Thanks.');
  assert.deepEqual(r.map(x => [x.speaker, x.time]), [['Ana Ruiz', '00:04'], ['Ben', '01:08']]);
});
module.exports = { run };

test('card picker: paid-in-full cards first, then reward, never one without room', () => {
  const day = D(2026, 12, 24), top = (cards, kind, n) => B.pick(cards, kind, n, day)[0];
  assert.equal(top(S.cards, 'travel', 312).card.id, 'harbor'); /* Nightjar pays more but carries a balance */
  assert.equal(top(S.cards.concat(S.gallery[0]), 'groceries', 84.2).card.id, 'cedar');
  const full = S.cards.map(c => ({ ...c, balance: c.id === 'harbor' ? c.limit : c.balance }));
  assert.notEqual(top(full, 'dining', 20).card.id, 'harbor'); assert.equal(top(S.cards, 'dining', 99999).fits, false);
  const p = B.pick(S.cards, 'travel', 100, day).find(x => x.card.id === 'nightjar');
  assert.equal(p.reward, 4); assert.ok(Math.abs(p.interest - 100 * 0.2749 / 12) < 1e-9);
});
test('choosing a home: asks before replacing your own plan or answers', () => {
  const fresh = { plan: { place: 'Sample', rent: 1, deposit: 1, moveIn: '2027-01-13' }, done: ['verify'], extra: [], planned: false, answered: false, answers: {}, about: '', saved: [], mine: [], sample: true }, home = H[1];
  assert.equal(M.planFrom(fresh, home, '2027-01-17').plan.place, home.name);
  const old = M.restore({ plan: { place: 'Mine', rent: 1700, deposit: 900, moveIn: '2027-03-01' }, done: ['lease'], extra: [{ id: 'x' }], answers: { seen: 'yes' }, sample: false }, fresh), copy = JSON.stringify(old);
  assert.equal(M.planFrom(old, home, '2027-01-17'), null); assert.equal(M.checkFrom(old, home, []), null); assert.equal(JSON.stringify(old), copy);
  const next = M.planFrom(old, home, '2027-01-17', true); assert.equal(next.plan.rent, home.rent); assert.deepEqual([next.done, next.extra, next.planned], [[], [], true]); assert.deepEqual(next.answers, { seen: 'yes' });
  assert.equal(M.restore(JSON.parse(JSON.stringify({ ...fresh, saved: ['loft'], sample: false })), fresh).planned, false); assert.equal(M.restore(null, fresh), fresh);
});
test('bonus rates: what the form shows is exactly what is saved', () => {
  const two = { all: 1, groceries: 4, home: 3 }; assert.deepEqual(B.bonuses(two), [['groceries', 4], ['home', 3]]);
  assert.deepEqual(B.ratesFrom(1, B.bonuses(two)).rates, two); assert.deepEqual(B.ratesFrom(1, [['', 4], ['home', 3]]).rates, { all: 1, home: 3 });
  assert.deepEqual(B.ratesFrom(1, [['groceries', 0], ['', '']]).rates, { all: 1 }); assert.equal(B.ratesFrom(1, [['gas', 2], ['gas', 3]]).twice, 'gas');
  for (const c of S.cards.concat(S.gallery)) assert.deepEqual(B.ratesFrom(c.rates.all, B.bonuses(c.rates)).rates, c.rates);
});
test('rental search: filters, move-in cost, distance, and only the copied listing is flagged', () => {
  assert.ok(H.filter(h => M.matches(h, { max: 2500, beds: 0, pets: false })).every(h => h.rent <= 2500));
  assert.deepEqual(H.filter(h => M.matches(h, { max: 2500, beds: 2, pets: true })).map(h => h.id), ['duplex', 'porch', 'cottage'].filter(i => H.find(h => h.id === i).beds >= 2));
  assert.equal(M.upfront(H[0]), 1850 + 1850 + 60); assert.equal(M.miles({ x: 0, y: 0 }, { x: 0, y: 1609.344 }).toFixed(3), '5.000');
  assert.deepEqual(H.filter(h => M.inspect(h, H).length).map(h => h.id), ['cottage']);
  assert.deepEqual(M.inspect(H.find(h => h.id === 'cottage'), H).map(f => f.id), ['duplicate', 'price']);
  assert.equal(M.inspect({ id: 'mine', rent: 900, deposit: 0, beds: 2 }, H)[0].id, 'price');
  for (const h of H) { h.photos.forEach(p => assert.ok(fs.existsSync(`assets/products/homes/${p[0]}.webp`), p[0])); if (h.look) assert.ok(fs.existsSync(`assets/products/homes/${h.look}-360.webp`)); }
});
test('meeting audio: one cue per spoken sentence, in order, matching the printed times', () => {
  const rows = P.parseTranscript(S.transcript); assert.equal(rows.length, S.cues.length);
  S.cues.forEach(([a, b], i) => { assert.ok(b > a && (!i || a >= S.cues[i - 1][1])); });
  rows.forEach((r, i) => { if (!i || rows[i - 1].time !== r.time) assert.equal(r.time, '00:' + String(Math.floor(S.cues[i][0])).padStart(2, '0')); });
});
test('cash to move in: what is left, what is short, and no answer without a usable amount', () => {
  const by = id => H.find(h => h.id === id), left = (cash, id) => M.leftover(cash, by(id));
  assert.equal(left('4000', 'duplex'), 260); assert.equal(left('4000', 'loft'), -150); assert.equal(left('3740', 'duplex'), 0);
  assert.equal(left('3740.10', 'duplex'), 0.1); assert.equal(left('3739.99', 'duplex'), -0.01); assert.equal(left('0', 'duplex'), -3740);
  for (const none of ['', '  ', null, undefined, 'abc', '-5', 'Infinity', '1e30']) assert.equal(left(none, 'duplex'), null, String(none));
  assert.equal(M.leftover('2500', { rent: 1500, deposit: 900, fee: 45 }), 55);
});
test('short on cash: part of the deposit later, weeks to save, and homes that fit', () => {
  const by = id => H.find(h => h.id === id);
  assert.deepEqual(M.split('4000', by('loft')), { now: 1900, later: 150, next: 2200 }); assert.deepEqual(M.split('2100', by('loft')), { now: 0, later: 2050, next: 4100 });
  assert.equal(M.split('2099', by('loft')), null, 'rent and fees are not covered'); assert.equal(M.split('4150', by('loft')), null); assert.equal(M.split('', by('loft')), null);
  const s = M.split('3999.9', by('loft')); assert.deepEqual(s, { now: 1899.9, later: 150.1, next: 2200.1 }); assert.equal(Math.round((2050 + 50 + s.now) * 100), 399990);
  assert.equal(M.weeks(150, '50'), 3); assert.equal(M.weeks(150, '49.99'), 4); assert.equal(M.weeks(150, '1000'), 1); for (const none of ['', '0', '-5', 'abc', null]) assert.equal(M.weeks(150, none), null);
  assert.deepEqual(M.within('4000', by('loft'), H, H).map(h => h.id), ['duplex', 'courtyard']); assert.ok(!M.within('99999', by('loft'), H, H).some(h => h.id === 'cottage' || h.id === 'loft'), 'never the suspicious listing or the same home');
  assert.deepEqual(M.within('6000', by('bluedoor'), H, H).map(h => h.id), ['porch', 'duplex', 'loft'], 'homes with enough bedrooms first, then the closest rent'); assert.deepEqual(M.within('100', by('loft'), H, H), []);
});

test('pay it off later: interest, what is left of the reward, and the cheapest card', () => {
  const day = new Date(2026, 11, 27), on = (id, m) => B.pick(S.cards, 'travel', 312, day, m).find(p => p.card.id === id), net = (id, m) => B.cents(B.cents(on(id, m).reward) - on(id, m).interest), top = m => B.pick(S.cards, 'travel', 312, day, m)[0].card.id;
  assert.deepEqual([0, 3, 12].map(m => net('harbor', m)), [4.68, -5.32, -27.83]);
  assert.deepEqual([top(0), top(3), top(12)], ['harbor', 'nightjar', 'harbor']); assert.equal(net('nightjar', 3), -1.81);
  assert.ok(on('nightjar', 0).interest > 0, 'a card with a balance is never interest free');
  for (const s of S.shops) assert.deepEqual(B.pick(S.cards, s.kind, s.amount, day, 0), B.pick(S.cards, s.kind, s.amount, day));
  assert.equal(B.interestOver(0, 20, 3), 0); assert.equal(B.interestOver(100, 0, 12), 0); assert.equal(B.interestOver(0.01, 25, 12), 0);
  const full = B.pick([{ id: 'x', apr: 1, limit: 100, balance: 90, dueDay: 5, rates: { all: 5 } }, { id: 'y', apr: 30, limit: 9000, balance: 0, dueDay: 5, rates: { all: 0 } }], 'other', 50, day, 3);
  assert.deepEqual(full.map(p => p.card.id), ['y', 'x'], 'a card without room is never first');
});
