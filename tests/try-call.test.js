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

test('specific negatives stay routine, without losing explicit requests for priority', () => {
  for (const reply of ['I would not call it urgent', 'I wouldn’t call it urgent', 'I do not need it as soon as possible',
    'I don’t need it right away', 'It isn’t really urgent', 'No rush at all', 'I do not need to be seen soon', 'No deadline this week',
    'I do not need this as soon as possible', 'I would not say it is urgent',
    'I do not need this fixed today', 'I don’t need an appointment today', 'I don’t need anyone out here right away']) {
    const call = run('home', '', 'Repair my fence', reply);
    assert.equal(call.step, 'name', reply); assert.equal(call.urgent, false, reply);
  }
  for (const reply of ['I can’t wait', 'Yes, urgent, but not an emergency', 'Yes, as soon as possible', 'I need help tonight']) {
    const call = run('home', '', 'Repair my fence', reply);
    assert.equal(call.step, 'name', reply); assert.equal(call.urgent, true, reply);
  }
});

test('mixed answers keep the same question until clarified, preserving the transcript and both choices', () => {
  for (const reply of ['Not urgent, but today if possible', 'It is not urgent, but today if possible', 'Yes, but it can wait', 'No, actually it is urgent', 'No, it’s urgent']) {
    const mixed = run('home', '', 'Repair my fence', reply);
    assert.equal(mixed.step, 'detail', reply); assert.equal(mixed.answers.detail, undefined);
    assert.match(mixed.line, /priority/i); assert.equal(mixed.log.at(-1).text, reply);
    const again = T.answer(mixed, 'I’m not sure'); assert.equal(again.step, 'detail');
    assert.equal(T.answer(again, 'I have a question').step, 'detail');
    for (const pick of [0, 1]) {
      const answer = T.choices(again)[pick], next = T.answer(again, answer);
      assert.equal(next.urgent, pick === 0); assert.equal(next.step, 'name'); assert.equal(next.answers.detail, answer);
    }
  }
  assert.equal(run('salon', '', 'Haircut', 'I usually see Dana today').urgent, false);
});

test('a person request leaves each pending field open, even when repeated', () => {
  let call = T.start('home');
  for (const [key, value] of [['reason','Repair my fence'], ['detail','Yes'], ['name','Sam'], ['number','Use the pretend number'], ['time','Friday']]) {
    assert.equal(call.step, key);
    if (key !== 'reason') {
      for (const text of ['Can I speak to a person?', 'Can I talk with a human?', 'A live agent please', 'Can I speak to an agent?', 'Transfer me please',
        'Please connect me with someone', 'I want to speak to a live representative', 'Get me a person',
        'Can I get a person?', 'Could I have an agent?', 'I would like a representative',
        'Can I speak to the owner?', 'May I talk with the front desk?']) {
        call = T.answer(call, text);
        assert.equal(call.step, key); assert.equal(call.answers[key], undefined);
        assert.match(call.line, /person/); assert.match(call.line, /can’t transfer/);
      }
    }
    call = T.answer(call, value);
  }
  assert.equal(call.step, 'done'); assert.equal(call.flags.length, 1); assert.equal(call.urgent, true);
  assert.equal(call.answers.name, 'Sam'); assert.equal(call.answers.time, 'Friday');
  assert.equal(call.log.filter(entry => entry.text === 'Can I speak to a person?').length, 4);
});

test('a human request can be the reason and can finish anonymously without a callback', () => {
  const call = run('clinic', '', 'Can I speak with someone?', 'No', 'Skip my name', 'I’d rather not say', 'Tomorrow morning');
  const msg = T.message(call);
  assert.equal(call.step, 'done'); assert.match(msg.notes.join(), /person/);
  assert.equal(call.answers.name, 'Not given'); assert.equal(call.answers.number, 'Not given');
  assert.deepEqual(msg.rows.at(-1), ['Will try again', 'Tomorrow morning']);
  assert.doesNotMatch(msg.first, /call this one first/i);
  assert.equal(run('salon', '', 'Haircut', 'No', 'I’d rather not say').answers.name, 'Not given');
  assert.equal(run('home', '', 'I don’t need to speak to a person').flags.length, 0);
  assert.equal(run('home', '', 'I don’t need to speak to the owner').flags.length, 0);
  assert.equal(run('home', '', 'I am a machine operator').flags.length, 0);
});

test('danger stays flagged through a handoff, negative reply and withheld number', () => {
  const call = run('home', '', 'I smell gas', 'Can I talk to someone?', 'No, it can wait', 'Sam', 'I’d rather not say', 'Friday');
  const msg = T.message(call);
  assert.equal(call.urgent, true); assert.match(msg.first, /priority/i); assert.doesNotMatch(msg.first, /call this one first/i);
  assert.match(msg.notes.join(), /911/); assert.match(msg.notes.join(), /person/);
  assert.deepEqual(msg.rows.at(-1), ['Will try again', 'Friday']);
  assert.match(call.log[2].text, /call 911/);
});

test('a declined or withdrawn callback never produces a callback task, and the number step retains only sample data', () => {
  for (const reply of ['Please don’t call me back', 'No callback, please', 'Do not call me', 'Don’t call', 'No thanks', 'I don’t want to be called back',
    'Please don’t call this number', 'No need to call me back', 'I don’t want you to call me', 'Cancel the callback', 'No, thank you',
    'Please do not call at all', 'Please don’t call again', 'I would prefer not to be called', 'No more phone calls',
    'I do not consent to a callback', 'Don’t call this phone number', 'Please do not call me after all',
    'No reason to call me', 'There’s no reason for you to call back']) {
    const call = run('home', '', 'Fence', 'Yes', 'Sam', 'Use the pretend number', reply);
    assert.equal(call.step, 'done'); assert.match(T.message(call).first, /priority/i);
    assert.deepEqual(T.message(call).rows.at(-1), ['Follow-up', 'No callback requested'], reply);
    assert.equal(call.answers.time, undefined);
  }
  const withheld = run('home', '', 'Fence', 'Yes', 'Sam', '561 111 2222', 'Friday');
  assert.doesNotMatch(JSON.stringify(withheld), /561 111 2222/);
  assert.match(T.message(withheld).first, /priority/i);
  const accepted = run('home', '', 'Fence', 'Yes', 'Sam', 'Use the pretend number', 'Friday');
  assert.equal(T.message(accepted).first, 'Call this one first');
  assert.deepEqual(T.message(accepted).rows.at(-1), ['Call back', 'Friday']);
  const separate = run('home', '', 'Quote', 'I would not call it urgent', 'Sam', 'Use the pretend number', 'Not today, please call me tomorrow');
  assert.equal(T.message(separate).rows.at(-1)[0], 'Call back');
});

test('early refusal survives a handoff and never asks for a callback number', () => {
  const call = run('other', '', 'Question about an order', 'Yes', 'Please don’t call me back', 'Can I talk to someone?', 'Skip my name');
  assert.equal(call.step, 'done'); assert.match(T.message(call).notes.join(), /person/);
  assert.deepEqual(T.message(call).rows.at(-1), ['Follow-up', 'No callback requested']);
  assert.doesNotMatch(JSON.stringify(call.log), /pretend number|time for the team to call/);
});

test('service requests, callback limits and handoff requests stay distinct', () => {
  const start = run('home', '', 'I need someone to fix my AC', 'I need someone here today');
  assert.deepEqual(start.flags, []); assert.equal(start.urgent, true); assert.equal(start.step, 'name');
  for (const limit of ['Do not call me before noon', 'No calls before 10 please', 'Please don’t call until after lunch']) {
    const call = ['Sam', 'Use the pretend number', limit].reduce(T.answer, start);
    assert.deepEqual(T.message(call).rows.at(-1), ['Call back', limit]);
  }
  const clinic = run('clinic', '', 'I’m a new patient', 'I don’t need an appointment today');
  assert.equal(clinic.urgent, false); assert.equal(clinic.step, 'name');
});

test('declining urgency still allows a callback', () => {
  for (const reply of ['No rush to call me back', 'It is not urgent to call me back', 'I would not call this urgent', 'I would not call it an emergency']) {
    const call = run('home', '', 'AC', reply, 'Sam', 'Use the pretend number', 'After noon');
    assert.equal(call.step, 'done', reply); assert.equal(call.urgent, false, reply);
    assert.deepEqual(T.message(call).rows.at(-1), ['Call back', 'After noon'], reply);
  }
});

test('all five businesses retain both prepared paths, with and without permission to call', () => {
  for (const key of Object.keys(T.KINDS)) for (const priority of [true, false]) for (const number of [true, false]) {
    const kind = T.KINDS[key], call = run(key, '', kind.reasons[0], kind.details[priority ? 0 : 1], 'Sam', number ? 'Use the pretend number' : 'I’d rather not say', 'Friday');
    assert.equal(call.step, 'done');
    assert.equal(call.urgent, priority && key !== 'salon');
    assert.equal(T.message(call).first, call.urgent ? (number ? 'Call this one first' : 'Priority message') : 'Can wait its turn');
    assert.deepEqual(T.message(call).rows.at(-1), [number ? 'Call back' : 'Will try again', 'Friday']);
  }
});
