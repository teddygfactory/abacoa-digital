const { test } = require('node:test'), assert = require('node:assert/strict');
const T = require('../assets/try-call.js');
const run = (kind, name, ...said) => said.reduce((call, text) => T.answer(call, text), T.start(kind, name));

test('every kind of business reaches a full message using only the buttons', () => {
  for (const kind of Object.keys(T.KINDS)) for (const pick of [0, 1]) {
    let call = T.start(kind, '');
    for (const step of T.STEPS) { assert.equal(call.step, step); assert.ok(T.TIPS[step]); call = T.answer(call, T.choices(call)[pick]); }
    assert.equal(call.step, 'done');
    for (const [label, value] of T.message(call).rows) assert.ok(label && value, `${kind} ${label}`);
    assert.equal(call.log.length, 11);
  }
});
test('the business name is used, trimmed and capped, and falls back to a made-up one', () => {
  assert.match(T.start('home', '  Joe’s   Pools ').line, /calling Joe’s Pools\./);
  assert.equal(T.start('home', 'x'.repeat(200)).business.length, 50);
  assert.match(T.start('salon', '  ').line, /Sample Street Salon/);
  assert.equal(T.start('constructor', '').kind, 'other');
});
test('the greeting says it is an AI and that the call becomes text', () => assert.match(T.start('law', '').line, /AI assistant.*turned into text/));
test('it never makes up a price or an insurance answer', () => {
  for (const [said, note] of [['How much is a visit?', /price/], ['what are your rates', /price/], ['Do you take my insurance?', /insurance/]]) {
    const call = run('clinic', '', said); assert.match(call.line, /don’t want to guess/); assert.match(call.flags.join(), note); assert.doesNotMatch(call.line, /\$/);
  }
});
test('a possible emergency is told to call 911 and goes first, whatever comes after', () => {
  const call = run('home', '', 'I smell gas in the kitchen', 'No, it can wait', 'Sam', 'Use the pretend number', 'Any time');
  assert.match(run('home', '', 'I smell gas in the kitchen').line, /call 911/); assert.equal(T.message(call).first, 'Call this one first');
  assert.equal(run('home', '', 'I want a fire pit quote').urgent, false);
});
test('urgent answers are understood, and a no is not urgent', () => {
  for (const [said, urgent] of [['Yes, it’s urgent', true], ['asap please', true], ['No, it can wait', false], ['not urgent', false], ['no, not today', false], ['It is not urgent', false], ['It’s not an emergency', false], ['It isn\u2019t really urgent', false], ['No rush at all', false], ['Yes, urgent, but not an emergency', true], ['It’s an emergency', true]]) assert.equal(run('home', '', 'AC', said).urgent, urgent, said);
  assert.equal(run('salon', '', 'Haircut', 'Yes, I usually see Dana').urgent, false);
});
test('a typed name is tidied, and only the pretend number is ever kept', () => {
  assert.equal(run('law', '', 'Lease', 'No', 'My name is Ana').answers.name, 'Ana');
  assert.equal(run('law', '', 'Lease', 'No', 'Ana', '561 111 2222').answers.number, 'Not given');
});
test('empty answers change nothing, and a finished call stays finished', () => {
  const call = T.start('home', ''); assert.equal(T.answer(call, '   '), call);
  const done = run('home', '', 'a', 'b', 'c', 'd', 'e'); assert.equal(T.answer(done, 'more'), done);
});
