const test = require('node:test');
const assert = require('node:assert/strict');
const { analyze, scenarios } = require('../workflow-engine');
const { initial, apply, describe, restore, times, targets, budgets, owners } = require('../assets/connected-record');
const reply = { target:targets[0], budget:budgets[0] };
const qualified = apply(initial(), 'edit', reply);
const booked = apply(qualified, 'book', { slot:times[0] });
const assigned = apply(booked, 'assign', { owner:owners[0] });

test('Intake retains each preset and cites a phrase in the request', () => {
  for (const [key, expected] of Object.entries({ calls:'Voice agent', followup:'Workflow automation', knowledge:'Private AI' })) {
    const { message } = scenarios[key], result = analyze(message);
    assert.equal(result.service, expected);
    assert.ok(message.includes(result.reasoning.match(/“(.+?)”/)[1]));
  }
});
test('Blank labels cannot consume another line or produce a ready lead', () => {
  const result = analyze('Name: \r\nEmail: sam@example.com\r\nI want a website.\r\nBudget: $3,000\r\nTimeline:\r\nNot yet.');
  assert.equal(result.name, null);
  assert.equal(result.timeline, null);
  assert.equal(result.email, 'sam@example.com');
  assert.equal(result.suggested_action, 'qualify');
  assert.equal(analyze(scenarios.calls.message.replace('Email: maya@example.com','')).suggested_action, 'qualify');
});
test('Negative, ambiguous and incidental keywords do not win a route', () => {
  for (const text of ['I need a website. I do not want a voice agent.', 'I don’t want a voice agent, but I need a website.', 'Please build a website without a voice agent.', 'I want a website instead of a voice agent.']) {
    assert.equal(analyze(text).service, 'Web or app build');
  }
  for (const text of ['Name: Website\nEmail: voice@example.com', 'I do not want a voice agent.', 'I need a voice agent and a website.']) assert.equal(analyze(text).service, null);
});
test('Declined lists and negative predicates never produce a ready lead', () => {
  for (const goal of ['Do not build a website, portal or mobile app.', 'A voice agent would not help us.', 'A portal won’t solve this.', 'We already have a website. We do not need a voice agent.']) {
    const result = analyze('Name: Sam\nEmail: sam@example.com\nBudget: $4,000\nTimeline: May\n' + goal);
    assert.equal(result.service, null);
    assert.equal(result.suggested_action, 'qualify');
  }
});
test('No reply blocks booking and assignment until qualification', () => {
  const held = apply(initial(), 'hold');
  assert.equal(describe(held).stage, 'Awaiting reply');
  assert.throws(() => apply(held, 'book', { slot:times[0] }));
  assert.throws(() => apply(held, 'edit', { budget:budgets[1] }));
  assert.throws(() => apply(qualified, 'assign', { owner:owners[0] }));
  assert.equal(apply(held, 'edit', reply).hold, false);
});
test('One meeting per ID, busy and unsupported times cannot replace it', () => {
  assert.throws(() => apply(assigned, 'book', { slot:times[2] }));
  for (const slot of [times[0], times[1], 'Friday', '']) assert.throws(() => apply(assigned, 'move', { slot }));
  assert.equal(assigned.slot, times[0]);
  assert.equal(apply(assigned, 'edit', reply), assigned);
  assert.equal(apply(assigned, 'assign', { owner:owners[0] }), assigned);
});
test('Edit, move and reassignment retain one record. Cancellation releases the worker', () => {
  const updated = apply(assigned, 'edit', { ...reply, budget:budgets[1] });
  const moved = apply(updated, 'move', { slot:times[2] });
  assert.equal(moved.owner, owners[0]);
  const switched = apply(moved, 'assign', { owner:owners[1] });
  assert.equal(switched.id, initial().id);
  assert.equal(switched.slot, times[2]);
  assert.equal(switched.budget, budgets[1]);
  const end = apply(switched, 'cancel');
  assert.equal(end.owner, null);
  assert.equal(describe(end).booked, false);
  assert.match(end.log[0], /Jordan released/);
  assert.throws(() => apply(end, 'book', { slot:times[0] }));
});
test('Only validated sample events survive restore', () => {
  const raw = JSON.stringify([['edit',reply],['book',{ slot:times[0] }],['assign',{ owner:owners[0] }]]);
  assert.deepEqual(restore(raw), assigned);
  for (const invalid of ['bad JSON', '{}', '[["cancel"]]', raw.replace('Alex','<script>'), raw.replace('Six weeks', 'real client')]) assert.deepEqual(restore(invalid), initial());
});
