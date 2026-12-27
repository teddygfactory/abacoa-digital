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

(async () => {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(); let failed = 0;
  for (const [name, run, width] of checks) {
    const context = await browser.newContext({ viewport: { width, height: 900 } }), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try { await run(page, base); assert.deepEqual(errors, []); console.log('ok   ' + name); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); }
    await context.close();
  }
  await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exitCode = failed ? 1 : 0;
})();
