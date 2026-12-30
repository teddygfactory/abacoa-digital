// Browser checks for the See it work examples and the hand-off to the sign-up form. Needs Playwright with Chromium.
// Run from the repository: node tests/browser/see-it-work.js
// Nothing is sent: every request to /api/ is answered here.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  let name = decodeURIComponent(q.url.split('?')[0]);
  if (name === '/') name = '/index.html'; if (!path.extname(name)) name += '.html';
  const file = path.join(root, name);
  if (!file.startsWith(root) || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(r);
});
const checks = [];
const check = (name, run, width = 1440) => checks.push([name, run, width]);
const board = '#app-workbench ';
const click = (page, s) => page.evaluate(q => { const el = [...document.querySelectorAll(q)].find(x => x.offsetParent && !x.disabled); if (!el) throw new Error('Nothing to click: ' + q); el.click(); }, s);
const demo = async (page, base, query = '') => { await page.goto(base + '/see-it-work' + query, { waitUntil: 'domcontentloaded' }); await page.waitForSelector(board + '[data-node=calendar]', { state: 'attached' }); };
const names = ['ac', 'roof', 'salon', 'clean', 'law', 'groom', 'estate'];

check('Day and week views offer the same open times, for every business and day', async (page, base) => {
  await demo(page, base);
  for (const biz of names) {
    await click(page, `${board}[data-biz=${biz}]`); await click(page, board + '[data-node=calendar]');
    const read = async view => {
      await click(page, `${board}[data-act="cal:${view}"]`); await click(page, board + '[data-act=book]');
      const out = [];
      for (let d = 0; d < 5; d++) { const free = await page.locator(`${board}[data-act="bookday:${d}"]`).isEnabled(); if (free) await click(page, `${board}[data-act="bookday:${d}"]`); out.push(free ? await page.locator(board + '.cb-times button').allTextContents() : []); }
      await click(page, board + '[data-act=unbook]'); return out;
    };
    const day = await read('day'), week = await read('week');
    assert.deepEqual(week, day, biz); assert.ok(day.flat().length > 0, biz);
  }
});
check('A time is taken or free by the same rule when a visit is dragged in either view', async (page, base) => {
  // Monday: move the 9 AM tune-up (first person) onto 1 PM, when only the second person is busy. Both views must allow it.
  for (const view of ['day', 'week']) {
    await demo(page, base); await page.addStyleTag({ content: '.nav{display:none!important}html{scroll-behavior:auto!important}' });
    await click(page, board + '[data-node=calendar]'); await click(page, `${board}[data-act="cal:${view}"]`);
    if (view === 'day') await click(page, board + '.cb-month [data-act="day:0"]');
    await page.locator(board + '.cb-lanes').evaluate(el => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(950);
    const from = await page.locator(board + '.cb-lanes [data-act="event:0"]').boundingBox(), lanes = await page.locator(board + '.cb-lanes').boundingBox();
    await page.mouse.move(from.x + 12, from.y + 8); await page.mouse.down(); await page.mouse.move(from.x + 14, from.y + 8 + lanes.height / 2, { steps: 8 }); await page.mouse.up();
    assert.match(await page.locator(board + '.cb-peek').innerText(), /Monday, 1 PM/, view);
    const boxes = await page.evaluate(() => [0, 1].map(i => { const r = document.querySelector(`#app-workbench .cb-lanes [data-act="event:${i}"]`); r.style.transition = 'none'; const b = r.getBoundingClientRect(); return [b.left, b.right, b.width]; }));
    assert.ok(boxes[0][1] <= boxes[1][0] + 1 || boxes[1][1] <= boxes[0][0] + 1, view + ': the two visits cover each other ' + JSON.stringify(boxes));
  }
});
check('A time that person already has is refused in either view', async (page, base) => {
  // Tuesday at 1 PM the first person has a duct cleaning (visit 3).
  for (const [view, id] of [['day', 2], ['week', 0]]) {
    await demo(page, base); await page.addStyleTag({ content: '.nav{display:none!important}html{scroll-behavior:auto!important}' });
    await click(page, board + '[data-node=calendar]'); await click(page, `${board}[data-act="cal:${view}"]`);
    if (view === 'day') await click(page, board + '.cb-month [data-act="day:1"]');
    await page.locator(board + '.cb-lanes').evaluate(el => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(950);
    const from = await page.locator(`${board}.cb-lanes [data-act="event:${id}"]`).boundingBox(), to = await page.locator(board + '.cb-lanes [data-act="event:3"]').boundingBox();
    await page.mouse.move(from.x + 12, from.y + 8); await page.mouse.down(); await page.mouse.move(to.x + 14, to.y + 8, { steps: 8 }); await page.mouse.up();
    assert.equal(await page.locator(board + '.cb-toast').textContent(), 'That time is taken', view);
  }
});
// Every visit on the calendar, by person: no two may overlap, and none may sit on a time the story will use.
const clashes = (page, biz) => page.evaluate(biz => {
  const seen = [...document.querySelectorAll('#app-workbench .cb-lanes .is-loose')].map(el => ['--d', '--t', '--h', '--c'].map(k => +el.style.getPropertyValue(k)).concat(el.dataset.act));
  const b = window.connectedBoardData[biz], story = b.visit.map((v, i) => [v[0], v[1] - b.from, v[2], 0, 'story time ' + (i + 1)]), out = [];
  const meet = (x, y) => x[3] === y[3] && x[0] === y[0] && x[1] < y[1] + y[2] && y[1] < x[1] + x[2];
  seen.forEach((x, i) => [...seen.slice(i + 1), ...story].forEach(y => { if (meet(x, y)) out.push(x[4] + ' on ' + y[4]); }));
  return out;
}, biz);
check('A visit cannot be dragged onto the time the sample customer will book, before or after the story uses it', async (page, base) => {
  // Drag the technician's Tuesday 1 PM visit onto Tuesday 10 AM, at the start and after the customer has moved to Thursday.
  for (const chapter of [0, 1, 2]) for (const view of ['day', 'week']) {
    await demo(page, base); await page.addStyleTag({ content: '.nav{display:none!important}html{scroll-behavior:auto!important}' });
    await click(page, `${board}[data-chapter="${chapter}"]`); await click(page, board + '[data-node=calendar]'); await click(page, `${board}[data-act="cal:${view}"]`);
    if (view === 'day') await click(page, board + '.cb-month [data-act="day:1"]');
    await page.locator(board + '.cb-lanes').evaluate(el => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(950);
    const from = await page.locator(board + '.cb-lanes [data-act="event:3"]').boundingBox(), lanes = await page.locator(board + '.cb-lanes').boundingBox();
    await page.mouse.move(from.x + 12, from.y + 8); await page.mouse.down(); await page.mouse.move(from.x + 14, from.y + 8 - lanes.height * 3 / 8, { steps: 8 }); await page.mouse.up();
    assert.equal(await page.locator(board + '.cb-toast').textContent(), 'Keep that time open for Dana', `${view}, chapter ${chapter}`);
    assert.deepEqual(await clashes(page, 'ac'), [], `${view}, chapter ${chapter}`);
  }
});
check('Moving visits with the buttons never double-books anyone, for every business', async (page, base) => {
  await demo(page, base);
  let moved = 0;
  // Choosing the business again puts every visit back, so each button starts from the sample week.
  for (const biz of names) for (const button of ['late', 'free']) {
    await click(page, `${board}[data-biz=${biz}]`); await click(page, board + '[data-node=calendar]');
    const count = await page.locator(board + '.cb-lanes .is-loose').count();
    for (let id = 0; id < count; id++) {
      await click(page, `${board}.cb-lanes [data-act="event:${id}"]`); await click(page, `${board}[data-act="${button}:${id}"]`);
      assert.deepEqual(await clashes(page, biz), [], `${biz}, visit ${id}, ${button}`); moved += await page.locator(`${board}[data-act="tell:${id}"]`).count();
    }
  }
  assert.ok(moved > 80, 'visits really moved: ' + moved);
});
check('A link with an inherited name opens the usual first screen', async (page, base) => {
  for (const [tool, title] of [['constructor', 'Dashboard'], ['toString', 'Dashboard'], ['__proto__', 'Dashboard'], ['crm', 'Customers'], ['email', 'Mail']]) {
    await demo(page, base, '?tool=' + tool); assert.equal(await page.locator(board + '[data-title]').textContent(), title, tool);
    assert.equal(await page.locator(board + '.cb-screen > .is-on').count(), 1, tool);
  }
});
const pickThenGo = async (page, base) => { await demo(page, base); await click(page, board + '[data-slot=chat]'); await click(page, board + '[data-set="chat:slack"]'); await page.locator(board + '.cb-name input').fill('Sunrise Air'); await page.evaluate(() => document.querySelector('#app-workbench a[data-ask]').click()); await page.waitForURL(/\/start\?offer=custom/); };
check('Picks reach the sign-up form once, and never a later visit', async (page, base) => {
  await pickThenGo(page, base); const url = page.url();
  assert.match(await page.inputValue('#details'), /Slack/); assert.equal(await page.inputValue('#business'), 'Sunrise Air');
  await page.selectOption('#offer', 'listing'); assert.equal(await page.inputValue('#details'), '', 'the note leaves with the service');
  await page.goto(base + '/start?offer=custom'); assert.equal(await page.inputValue('#details'), ''); assert.equal(await page.inputValue('#business'), '');
  await page.goto(url); assert.equal(await page.inputValue('#details'), '', 'an old link after a new visit');
});
check('Picks are gone after the form is sent', async (page, base) => {
  await page.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }));
  await pickThenGo(page, base); const url = page.url();
  for (const [id, v] of [['name', 'Test Person'], ['email', 'test@example.com'], ['phone', '5615550100']]) await page.fill('#' + id, v);
  await page.click('#btnSubmit'); await page.waitForSelector('#success.active');
  await page.goto('about:blank'); await page.goto(url); assert.equal(await page.inputValue('#details'), ''); assert.equal(await page.inputValue('#business'), '');
});
check('The owner’s day link does not carry picks from the workspace', async (page, base) => {
  await pickThenGo(page, base); await demo(page, base); await click(page, '#owner-day [data-at="5"]'); await page.evaluate(() => document.querySelector('#owner-day .is-front a').click());
  await page.waitForURL(/\/start\?offer=custom$/); assert.equal(await page.inputValue('#details'), '');
});
check('The systems map opens and explains all six systems', async (page, base) => {
  await demo(page, base); await page.click('.system-explainer summary');
  const seen = new Set();
  for (const id of ['systemIntake', 'systemAssistant', 'systemCrm', 'systemCalendar', 'systemTeam', 'systemInsights']) {
    await page.click('#' + id); assert.equal(await page.getAttribute('#' + id, 'aria-selected'), 'true', id); assert.equal(await page.getAttribute('#systemMapPanel', 'aria-labelledby'), id);
    seen.add(await page.locator('#systemMapPanel').innerText());
  }
  assert.equal(seen.size, 6);
});
for (const width of [320, 390, 768, 1024, 1440]) check(`No page errors or sideways scrolling at ${width} px`, async (page, base) => {
  for (const address of ['/see-it-work', '/start?offer=custom', '/services']) { await page.goto(base + address, { waitUntil: 'load' }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), address); }
}, width);

// Start a real drag before cancelling it. Observing the persisted state after
// a redraw distinguishes an accidental commit from a temporary preview.
async function dragAcross(page, item, target, cancel) {
  const from = await item.boundingBox();
  await page.evaluate(() => window.addEventListener('pointerdown', e => { window.dragId = e.pointerId; }, { once: true, capture: true }));
  await page.mouse.move(from.x + 12, from.y + 8); await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 8 });
  const preview = page.locator(board + ':is(.is-dragged, .is-lifted)');
  assert.equal(await preview.count(), 1, 'actual drag began');
  const interrupt = delta => preview.evaluate((el, delta) => el.dispatchEvent(new PointerEvent('pointercancel', {
    pointerId: window.dragId + delta, pointerType: 'mouse', bubbles: true
  })), delta);
  if (cancel) await interrupt(0);
  else {
    await interrupt(1);
    assert.equal(await preview.count(), 1, 'another pointer must not end this drag');
  }
  await page.mouse.up();
  assert.equal(await page.locator(board + ':is(.is-dragged, .is-lifted, .is-clash, .is-over)').count(), 0);
}

for (const cancel of [true, false]) {
  for (const view of ['day', 'week']) check(view + (cancel ? ' cancellation restores the original visit' : ' drag ignores another pointer and commits on release'), async (page, base) => {
    await demo(page, base);
    await click(page, board + '[data-node=calendar]');
    const setView = name => click(page, board + '[data-act="cal:' + name + '"]');
    await setView(view);
    if (view === 'day') await click(page, board + '.cb-month [data-act="day:0"]');
    const lanes = page.locator(board + '.cb-lanes'), item = lanes.locator('[data-act="event:0"]');
    await lanes.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(600);
    const from = await item.boundingBox(), box = await lanes.boundingBox();
    const read = () => item.evaluate(el => ['--d', '--t', '--c'].map(k => el.style.getPropertyValue(k)).concat(el.querySelector('small').textContent, el.classList.contains('is-late')));
    const original = await read();
    assert.equal(original[3], '9 AM');
    await dragAcross(page, item, { x: from.x + 14, y: from.y + 8 + box.height / 2 }, cancel);
    const expected = cancel ? original : [original[0], String(+original[1] + 4), original[2], '1 PM', true];
    assert.deepEqual(await read(), expected);
    if (cancel) assert.equal(await page.isVisible(board + '.cb-peek'), false);
    await setView(view === 'day' ? 'week' : 'day'); await setView(view);
    assert.deepEqual(await read(), expected);
  });

  check(cancel ? 'Customer cancellation preserves the original stage' : 'Customer drag ignores another pointer and commits on release', async (page, base) => {
    await demo(page, base); await click(page, board + '[data-node=customers]');
    const setLayout = value => click(page, board + '[data-act="layout:' + value + '"]');
    await setLayout('board');
    const first = page.locator(board + '.is-card').first();
    await first.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(600);
    const id = await first.getAttribute('data-act');
    const stage = () => page.locator(board + '.is-card[data-act="' + id + '"]').evaluate(el => el.closest('[data-lane]').dataset.lane);
    const original = await stage(), next = original === '0' ? '1' : '0';
    const column = await page.locator(board + '[data-lane="' + next + '"]').boundingBox();
    await dragAcross(page, first, { x: column.x + column.width / 2, y: (await first.boundingBox()).y + 14 }, cancel);
    assert.equal(await stage(), cancel ? original : next);
    await setLayout('table'); await setLayout('board');
    assert.equal(await stage(), cancel ? original : next);
  });
}

for (const edited of ['neither', 'name', 'note', 'both']) check('Leaving Custom clears only untouched picks, edited ' + edited, async (page, base) => {
  await pickThenGo(page, base);
  const url = page.url(), name = ['name','both'].includes(edited) ? 'Edited business' : '', note = ['note','both'].includes(edited) ? 'My edited request' : '';
  await page.reload();
  assert.match(await page.inputValue('#details'), /Slack/);
  assert.equal(await page.inputValue('#business'), 'Sunrise Air');
  if (name) await page.fill('#business', name);
  if (note) await page.fill('#details', note);
  await page.selectOption('#offer', 'listing');
  assert.deepEqual([await page.inputValue('#business'), await page.inputValue('#details')], [name, note]);
  assert.equal(new URL(page.url()).searchParams.has('picks'), false);
  await page.goto(url);
  assert.deepEqual([await page.inputValue('#business'), await page.inputValue('#details')], ['', '']);
});

// Delay the only request until after both a second submit and a queued offer change.
async function pendingOffer(page, base, useHelp) {
  const sent = [];
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('**/api/lead', route => { sent.push(route.request().postDataJSON()); release(route); });
  await page.goto(base + '/start?offer=custom');
  await page.evaluate(() => {
    window.eventsSeen = [];
    window.posthog = { capture: (name, props) => window.eventsSeen.push([name, props.offer]) };
  });
  for (const [id, text] of [['business', 'Sample Only'], ['name', 'Avery Test'], ['email', 'avery@example.com'], ['phone', '2025550118']]) await page.fill('#' + id, text);
  await page.click('#btnSubmit');
  const route = await pending;
  const locked = await page.isDisabled('#offer');
  await page.evaluate(help => {
    document.querySelector('#contactForm').requestSubmit();
    if (help) document.querySelector('[data-help]').click();
    else {
      const select = document.querySelector('#offer');
      select.value = 'listing';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, useHelp);
  await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  await page.waitForSelector('#success.active');
  assert.deepEqual(sent.map(body => body.extra.plan), ['Custom tools']);
  assert.match(await page.innerText('#oDone'), /custom tools call/i);
  assert.deepEqual(await page.evaluate(() => eventsSeen), [['consultation_requested', 'custom']]);
  assert.equal(locked, true);
  assert.equal(await page.inputValue('#offer'), 'custom');
  assert.equal(new URL(page.url()).searchParams.get('offer'), 'custom');
  assert.equal(await page.isVisible('#payLink'), false);
}
check('A delayed custom request cannot become a listing sign-up', (page, base) => pendingOffer(page, base, false));
check('A pending custom request keeps its offer even when Help is clicked', (page, base) => pendingOffer(page, base, true));
check('Help removes untouched workspace picks while keeping the edited note', async (page, base) => {
  await pickThenGo(page, base);
  assert.equal(await page.inputValue('#business'), 'Sunrise Air');
  await page.fill('#details', 'My own description');
  await page.click('[data-help]');
  assert.equal(await page.inputValue('#business'), '');
  assert.equal(await page.inputValue('#details'), 'My own description');
  assert.equal(await page.inputValue('#offer'), 'help');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('abacoaStack')), null);
});

for (const edited of [false, true]) check(edited ? 'Switching interests preserves the visitor’s text' : 'Switching interests clears the abandoned website note', async (page, base) => {
  const sent = [];
  await page.route('**/api/lead', route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  await page.goto(base + '/contact?interest=website');
  const note = 'My own note about call handling';
  assert.match(await page.inputValue('#details'), /interested in a website/);
  if (edited) await page.fill('#details', note);
  await page.locator('.contact-choice').filter({ hasText: 'AI receptionist' }).click();
  if (!edited) assert.match(await page.inputValue('#details'), /interested in a website/);
  await page.locator('.contact-choice').filter({ hasText: 'Website refresh or new website' }).click();
  await page.fill('#name', 'Avery Test'); await page.fill('#email', 'avery@example.com');
  await page.click('#btnSubmit'); await page.waitForSelector('#success.active');
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].extra.services, ['AI receptionist']);
  assert.doesNotMatch(sent[0].message, /interested in a website/);
  assert.equal(await page.inputValue('#details'), edited ? note : '');
  if (edited) assert.ok(sent[0].message.includes(note));
}, 390);

(async () => {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(); let failed = 0;
  for (const [name, run, width] of checks) {
    const context = await browser.newContext({ viewport: { width, height: 900 } }), page = await context.newPage(), errors = [];
    page.setDefaultTimeout(8000);
    await context.route('**/*', route => {
      const req = route.request();
      return new URL(req.url()).origin === base && req.method() === 'GET' ? route.continue() : route.abort();
    });
    page.on('pageerror', e => errors.push(e.message));
    try { await run(page, base); assert.deepEqual(errors, []); console.log('ok   ' + name); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); }
    await context.close();
  }
  await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exitCode = failed ? 1 : 0;
})();
