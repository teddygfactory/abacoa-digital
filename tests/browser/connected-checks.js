// Registered by studio.js to reuse its local-only server and request guard.
const assert = require('node:assert/strict');

module.exports = function connectedChecks(check) {
  const entry = '/see-it-work#connected-inquiry';
  for (const width of [320, 390, 768, 1440]) {
    check('One inquiry across eight views, reload, conflict, discard, cancel and replay', width, async (p, go) => {
      const requests = [];
      p.on('request', r => { if (r.method() !== 'GET' || r.url().includes('/api/')) requests.push(r.method()); });
      const click = selector => width <= 390 ? p.tap(selector) : p.click(selector);
      const act = action => click(`[data-sam="${action}"]`);
      const tab = name => click(`[data-workspace="${name}"]`);
      const choose = (key, index) => p.selectOption('#sam-' + key, { index });
      const read = () => p.innerText('#samRecord');
      const count = async n => {
        await tab('reports');
        assert.equal(await p.innerText('.report-stats>div:last-child strong'), String(n));
        assert.equal(await p.innerText('.report-bar:last-child strong'), String(n));
      };
      await go(entry);
      await act('hold');
      assert.match(await read(), /Awaiting reply/);
      assert.equal(await p.locator('[data-sam=book]').count(), 0);
      await act('edit');
      await choose('target', 1);
      await act('save');
      assert.match(await read(), /Choose a launch/);
      await tab('notes');
      assert.equal(await p.inputValue('#sam-target'), 'Six weeks');
      await choose('budget', 1);
      await act('save');
      assert.match(await p.innerText('.sheet-active'), /Qualified/);
      await act('book');
      await choose('slot', 1);
      await act('save');
      await act('assign');
      await choose('owner', 2);
      await act('save');
      assert.match(await p.innerText('.sam-phone'), /Jordan’s phone/);
      await act('move');
      await choose('slot', 2);
      await act('save');
      assert.match(await read(), /conflicts/);
      await choose('slot', 3);
      await act('discard');
      assert.match(await read(), /Tue 10:00 AM/);
      await act('move');
      await choose('slot', 4);
      await act('save');
      assert.equal(await p.locator('.is-booked').count(), 1);
      await act('edit');
      await choose('budget', 2);
      await act('save');
      await p.reload();
      for (const tool of ['email','sheet','crm','notes','calendar','projects','phone','reports']) {
        await tab(tool);
        assert.match(await read(), /SAM-104[\s\S]*\$8,000 · Thu 3:00 PM ET · Jordan/);
        assert.match(await p.innerText('#handoffData'), /SAM-104.*Next:/);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await count(1);
      await click('#workspaceReplay');
      assert.match(await p.innerText('#tourHint'), /Motion paused/);
      await click('#workspaceNext');
      const panel = await p.locator('#workspacePanel').boundingBox();
      assert.ok(panel.y + panel.height > 0 && panel.y < p.viewportSize().height);
      assert.equal(await p.getAttribute('[data-workspace=sheet]', 'aria-selected'), 'true');
      await click('#workspacePrev');
      await count(1);
      await act('cancel');
      await act('discard');
      await count(1);
      await act('cancel');
      await act('save');
      await count(0);
      await tab('phone');
      assert.match(await p.innerText('.sam-phone'), /Jordan released/);
      await tab('calendar');
      assert.equal(await p.locator('.is-booked').count(), 0);
      await p.reload();
      assert.match(await read(), /Cancelled/);
      await act('reset');
      await act('save');
      assert.match(await read(), /Owner review/);
      assert.equal(await p.evaluate(() => sessionStorage.getItem(ConnectedRecord.key)), null);
      assert.deepEqual(requests, []);
    });
  }

  for (const width of [390, 412]) check('Repeat taps cannot confirm cancellation or reset', width, async (p, go) => {
    await go(entry);
    await p.tap('[data-sam=edit]');
    await p.selectOption('#sam-target', { index:1 });
    await p.selectOption('#sam-budget', { index:2 });
    await p.tap('[data-sam=save]');
    await p.tap('[data-sam=book]');
    await p.selectOption('#sam-slot', { index:1 });
    await p.tap('[data-sam=save]');
    await p.tap('[data-sam=assign]');
    await p.selectOption('#sam-owner', { index:1 });
    await p.tap('[data-sam=save]');
    for (const action of ['cancel', 'reset']) {
      const trigger = p.locator('[data-sam=' + action + ']');
      await trigger.evaluate(el => el.scrollIntoView({ block:'center' }));
      const {x,y,width:w,height:h} = await trigger.boundingBox();
      const repeat = () => p.touchscreen.tap(x + (width === 390 ? 28 : w / 2), y + h / 2);
      await repeat();
      await repeat();
      assert.match(await p.innerText('#samRecord'), /Assigned/);
      await p.reload();
      assert.match(await p.innerText('#samRecord'), /Assigned/);
    }
  }, { hasTouch:true, viewport:{ width, height:844 } });

  check('One-town sample has an explanation and the next question still works', 390, async (p, go) => {
    await p.clock.setFixedTime(new Date(2026, 11, 2, 12));
    await go('/see-it-work#owner-dashboard');
    const ask = async text => {
      await p.fill('.ab-ask form input', text);
      await p.press('.ab-ask form input', 'Enter');
      return p.innerText('.ab-a.is-live:not(.ab-wait)');
    };
    assert.match(await ask('Which town is best for Electrical this month?'), /too few towns/);
    assert.match(await ask('How many calls?'), /calls came in/);
  });

  check('Deep link, keyboard and storage fallback', 390, async (p, go) => {
    await p.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw Error('off'); } }));
    await go('/see-it-work?tool=calendar#connected-inquiry');
    assert.equal(await p.getAttribute('#appCalendarTab', 'aria-selected'), 'true');
    await p.press('#appCalendarTab','ArrowRight');
    assert.equal(await p.getAttribute('#appProjectsTab', 'aria-selected'), 'true');
    await p.press('#appProjectsTab','End');
    assert.equal(await p.getAttribute('#samInquiry', 'href'), '/contact?interest=reports');
    await p.click('[data-sam=hold]');
    assert.match(await p.innerText('#samRecord'), /Awaiting reply[\s\S]+until reload/);
  });

  check('Play, pause, resume and inspect do not mutate the record', 1440, async (p, go) => {
    await go(entry);
    const selected = () => p.getAttribute('[data-workspace][aria-selected=true]', 'data-workspace');
    await p.click('#workspacePlay');
    await p.waitForSelector('#appSheetTab[aria-selected=true]');
    await p.click('#workspacePlay');
    await p.waitForTimeout(5100);
    assert.equal(await selected(), 'sheet');
    await p.click('#workspacePlay');
    await p.waitForSelector('#appCrmTab[aria-selected=true]');
    await p.click('[data-handoff-step="6"]');
    assert.equal(await selected(), 'phone');
    assert.match(await p.innerText('#workspacePlay'), /Play/);
    assert.equal(await p.evaluate(() => sessionStorage.getItem(ConnectedRecord.key)), null);
  }, { reducedMotion:'no-preference' });

  check('Edited intake cites evidence and stays separate from Sam', 390, async (p, go) => {
    await go(entry);
    await p.click('.demo-index a[href="#intake"]');
    assert.ok(await p.isVisible('#workflowInput'));
    await p.fill('#workflowInput', 'Name:\nEmail: test@example.com\nI need a website. I do not want a voice agent.\nBudget: $3,000\nTimeline: next month');
    await p.click('#workflowRun');
    assert.equal(await p.innerText('#workflowName'), 'Not provided');
    assert.match(await p.innerText('#workflowReason'), /“website” suggest Web or app build/);
    assert.match(await p.innerText('#workflowMissing'), /name/);
    assert.doesNotMatch(await p.innerText('#workspacePanel'), /test@example/);
  });

  for (const width of [390, 1440]) check('Map scope, unsupported periods and same-window estimates', width, async (p, go) => {
    await p.clock.setFixedTime(new Date(2026, 11, 29, 12));
    await go('/see-it-work#owner-dashboard');
    const ask = async text => {
      await p.fill('.ab-ask form input', text);
      await p.press('.ab-ask form input', 'Enter');
      return p.innerText('.ab-a.is-live:not(.ab-wait)');
    };
    await p.click('.ab-dates [data-range="90"]');
    await p.click('.ab-svcs [data-svc="Cooling"]');
    assert.match(await ask('How many cooling calls?'), /260 cooling calls came in/);
    const result = await ask('How many calls did I miss?');
    assert.match(result, /Cooling · All towns · Sep 30 2026 – Dec 28 2026/);
    assert.match(result, /58 of 260/);
    for (const q of ['How many missed calls today?', 'Missed calls for 7 days', 'Calls in December 2020', 'Which service is most profitable?', 'How many calls next 90 days?', 'How many missed calls next January?', 'How many calls did I miss in Miami?', 'How many plumbing and electrical calls did I miss?']) {
      assert.match(await ask(q), /Outside this sample/);
      assert.ok(await p.isVisible('.ab-svcs [data-svc="Cooling"][aria-pressed=true]'));
      assert.ok(await p.isVisible('.ab-dates [data-range="90"][aria-pressed=true]'));
    }
    const ranked = await ask('What should I fix first in Jupiter in December for all services?');
    assert.match(ranked, /All services · Jupiter · Dec 1 2026 – Dec 28 2026/);
    assert.match(ranked, /\$1,356/);
    const explanation = await ask('Why?');
    assert.match(explanation, /9 missed out of 54 calls/);
    assert.match(await ask('How many calls did I miss?'), /9 of 54/);
    assert.match(await ask('How many calls did we answer?'), /45 calls answered/);
    assert.match(await ask('Who should I call back?'), /9 missed callers/);
    await ask('What if I answered more calls for all services?');
    assert.equal(await p.inputValue('.is-live .ab-slide input'), '50');
    await ask('What if I answered 33% of missed calls?');
    assert.equal(await p.inputValue('.is-live .ab-slide input'), '33');
    assert.match(await ask('How many missed calls May 2025?'), /May 1 2025 – May 31 2025/);
    assert.match(await ask('How many calls in December 2025?'), /Dec 1 2025 – Dec 31 2025/);
    await p.click('.ab-dates [data-range="730"]');
    assert.match(await ask('How many calls?'), /Jan 1 2025 – Dec 28 2026/);
    assert.match(await ask('Who has gone quiet for plumbing across all towns in the last 12 months?'), /\$70,332/);
    assert.ok(await p.isVisible('.ab-dates [data-range="365"][aria-pressed=true]'));
  });
};
