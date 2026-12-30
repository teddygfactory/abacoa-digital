const { test } = require('node:test');
const assert = require('node:assert/strict');
const S = require('../assets/try-scenarios.js');
const T = require('../assets/try-call.js');

function run(state, ...actions) {
  for (const action of actions) {
    const before = JSON.stringify(state);
    const updated = S.advance(state, action);
    assert.notEqual(updated, state, state.step + ' must accept ' + action);
    assert.equal(JSON.stringify(state), before, 'replay must not mutate an earlier state');
    assert.equal(updated.id, state.id);
    assert.equal(updated.log.length, state.log.length + 2);
    if (S.view(updated).line) assert.deepEqual(updated.log.at(-1), ['AI receptionist', S.view(updated).line]);
    state = updated;
  }
  return state;
}

for (const kind of Object.keys(T.KINDS)) {
  const start = key => S.start(kind, '', key);
  test(kind + ' · all six unanswered calls are empty and preserve existing appointments', () => {
    assert.equal(Object.keys(S.names).length, 6);
    for (const scenario of Object.keys(S.names)) {
      const initial = start(scenario);
      assert.equal(initial.business, T.KINDS[kind].sample);
      const missed = run(initial, 'miss');
      assert.equal(missed.booking, scenario === 'move' ? S.original : null);
      assert.equal(missed.captured, false);
      assert.equal(missed.log.some(([who]) => who === 'Caller' || who === 'AI receptionist'), false);
      assert.deepEqual(S.notifications(missed), []);
      for (const key of ['answer','check','slot0','confirm','assign1']) assert.equal(S.advance(missed,key),missed);
      assert.deepEqual(start(scenario),initial);
    }
  });
  test(kind + ' · missed call, booking and move need confirmation before one assignment', () => {
    for (const scenario of ['missed','book','move']) for (const permission of ['allow','decline']) {
      const initial = start(scenario), original = scenario === 'move' ? S.original : null;
      const captured = run(initial, 'answer', scenario === 'missed' ? 'schedule' : 'explain', permission);
      assert.equal(captured.step, 'captured');
      assert.deepEqual(S.notifications(captured), []);
      assert.equal(S.advance(captured, 'confirm'), captured);
      const proposal = run(captured, 'check', 'slot0');
      assert.equal(proposal.booking, original);
      assert.deepEqual(S.notifications(proposal), []);
      const revise = run(proposal, 'change');
      assert.equal(revise.pending, null);
      assert.equal(revise.booking, original);
      for (const index of [0,1]) {
        const selection = run(revise, 'slot' + index);
        const booked = run(selection, 'confirm');
        assert.equal(booked.booking, ['Tuesday, 10:30 AM','Wednesday, 2:00 PM'][index]);
        assert.equal(booked.pending, null);
        assert.equal(S.notifications(booked).length, 1);
        assert.match(S.notifications(booked)[0].title, /Unassigned/);
        assert.equal(S.advance(booked, 'confirm'), booked);
        const done = run(booked, 'assign' + index);
        assert.equal(done.worker, S.settings[kind].team[index]);
        const alerts = S.notifications(done);
        assert.equal(alerts.length, 2);
        assert.equal(alerts[0].to, 'Owner');
        assert.ok(alerts[1].to.includes(done.worker));
        assert.ok(alerts[0].title.includes(done.worker));
        for (const alert of alerts) {
          assert.ok(alert.label.includes(initial.id) && alert.label.includes(S.caller));
          assert.ok(alert.detail.includes(booked.booking));
          assert.equal(alert.contact.includes(T.SAMPLE_NUMBER), permission === 'allow');
        }
        assert.equal(alerts[0].detail,alerts[1].detail);
        for (const key of ['assign0','assign1','confirm','change','miss']) assert.equal(S.advance(done,key),done);
        assert.deepEqual(start(scenario),initial);
      }
    }
  });
  test(kind + ' · full calendar or refusal at either decision never changes the calendar', () => {
    for (const scenario of ['book','move','missed']) {
      const s = run(start(scenario), 'answer', scenario === 'missed' ? 'schedule' : 'explain', 'decline');
      for (const actions of [['full'], ['check','pass'], ['check','slot1','pass']]) {
        const end = run(s,...actions);
        assert.equal(end.booking, scenario === 'move' ? S.original : null);
        assert.equal(end.pending, null);
        assert.equal(end.worker, null);
        assert.equal(S.notifications(end).length, 1);
        assert.match(S.notifications(end)[0].contact, /No callback requested/);
        assert.equal(S.advance(end,'confirm'), end);
        assert.deepEqual(S.view(end).choices, []);
      }
    }
  });
  test(kind + ' · routine, urgent, price and person requests honor callback choice', () => {
    for (const scenario of ['missed','urgent','question','human']) for (const consent of ['allow','decline']) {
      const result = run(start(scenario), 'answer','explain',consent);
      assert.equal(result.step,'message');
      const [alert] = S.notifications(result);
      assert.equal(alert.title.includes('Priority'), scenario === 'urgent');
      assert.equal(alert.title.includes('Person requested'), scenario === 'human');
      assert.equal(alert.contact.includes(T.SAMPLE_NUMBER),consent === 'allow');
      assert.equal(result.booking,null);
      if (scenario === 'question') {
        assert.match(JSON.stringify(result.log),/verified price/);
        assert.doesNotMatch(JSON.stringify(result.log),/\$\d/);
      }
      if (consent === 'decline') assert.doesNotMatch(JSON.stringify(result.log), /555-0142/);
    }
  });
  test(kind + ' · asking for a person supersedes scheduling, keeps urgency and makes no transfer', () => {
    for (const scenario of ['book','move','urgent','missed','question']) {
      const result = run(start(scenario),'answer','person','decline');
      assert.match(JSON.stringify(result.log), /can’t transfer/);
      assert.equal(result.booking, scenario === 'move' ? S.original : null);
      const [alert] = S.notifications(result);
      assert.match(alert.title, /Person requested/);
      assert.equal(alert.title.includes('Priority'), scenario === 'urgent');
      assert.equal(S.advance(result,'check'),result);
      assert.equal(S.advance(result,'assign0'),result);
    }
  });
}
test('The guided sample reuses the original name limit and safe business fallback', () => {
  const initial = S.start('constructor', 'x'.repeat(200), 'constructor');
  assert.equal(initial.kind,'other');
  assert.equal(initial.business.length,50);
  assert.equal(initial.scenario,'missed');
  assert.equal(S.advance(initial,'constructor'),initial);
});
