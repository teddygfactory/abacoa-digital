// Browser checks for the pace of the connected workspace: one thing moves at a time, and each step stays up long enough to read.
// Needs Playwright with Chromium. Run from the repository: node tests/browser/pace.js
// The page's clock is stepped by hand, so a tour of over a minute is checked in a few seconds.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  let name = decodeURIComponent(q.url.split('?')[0]); if (!path.extname(name)) name += '.html';
  const file = path.join(root, name);
  if (!file.startsWith(root) || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(r);
});
const checks = [], check = (name, run, width = 1360) => checks.push([name, run, width]);
const B = '#app-workbench ';

const open = async (page, base, stepped = true) => {
  if (stepped) await page.clock.install();
  await page.goto(base + '/see-it-work', { waitUntil: 'domcontentloaded' }); await page.waitForSelector(B + '[data-go]', { state: 'attached' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  if (stepped) await page.clock.pauseAt(Date.now() + 60000);
};
const press = (page, what) => page.evaluate(q => { const el = document.querySelector('#app-workbench ' + q); if (el.hidden || el.disabled || el.closest('[hidden]')) throw new Error('Not there to press: ' + q); el.click(); }, what);
const seen = page => page.evaluate(() => {
  const r = document.querySelector('#app-workbench'), on = q => r.querySelector(q), low = [...r.querySelectorAll('.cb-cue :is(.cb-go,[data-hold])')].filter(el => el.offsetParent).map(el => Math.round(el.getBoundingClientRect().bottom + scrollY));
  return { busy: r.classList.contains('is-busy'), view: r.dataset.view, screen: r.dataset.screen, who: on('[data-who]').textContent, say: on('[data-say]').textContent, texts: on('.cb-chat').querySelectorAll('p:not(.is-typing)').length, held: Boolean(on('.cb-visit')), low: Math.max(...low) };
});

for (const width of [390, 1360]) check(`At ${width} px every caption stays up long enough to read, and only one thing changes at a time`, async (page, base) => {
  await open(page, base); let stops = 0;
  for (let tap = 0; tap < 7; tap++) {
    await press(page, '[data-go]');
    let was = await seen(page), said = 0, moved = -1000, t = 0; const low = was.low;
    for (; was.busy; t += 100) {
      assert.ok(t < 30000, 'the tour never ended'); await page.clock.runFor(100);
      const now = await seen(page), screen = now.screen !== was.screen || now.view !== was.view;
      if (now.say !== was.say) { assert.ok(t - said >= (was.who.match(/^You|^Back|^Now/) ? 2000 : 3400), `"${was.say}" was up for only ${t - said} ms`); said = t; stops++; }
      if (screen) { assert.ok(t - moved >= 2000, `two screens within ${t - moved} ms`); moved = t; if (now.busy) assert.notEqual(now.who, was.who, 'a new screen brings its own caption'); }
      if (now.texts !== was.texts) { assert.ok(!screen || !now.busy, 'a text lands while the screen is still'); assert.ok(t - moved >= 1000 || moved < 0, 'a text lands after the screen settles'); }
      assert.ok(Math.abs(now.low - low) <= 2, `the buttons moved by ${now.low - low} px`); was = now;
    }
  }
  assert.ok(stops >= 15, 'every step was seen'); assert.equal(await page.locator(B + '[data-again]').isVisible(), true);
}, width);

check('Pause holds a step for as long as wanted, Play goes on, and Next moves one step', async (page, base) => {
  await open(page, base); await press(page, '[data-go]'); await page.clock.runFor(2600); const first = await seen(page); assert.match(first.who, /1 of 2/);
  await press(page, '[data-hold]'); assert.equal(await page.locator(B + '[data-hold]').innerText(), 'Play'); await page.clock.runFor(60000); assert.deepEqual(await seen(page), first, 'nothing moves while it is paused');
  await press(page, '[data-hold]'); assert.equal(await page.locator(B + '[data-hold]').innerText(), 'Pause'); await page.clock.runFor(4500); assert.match((await seen(page)).who, /2 of 2/);
  await press(page, '[data-hold]'); await press(page, '[data-on]'); await page.clock.runFor(100); assert.equal((await seen(page)).busy, false); assert.equal(await page.locator(B + '.cb-ride').isVisible(), false);
  await press(page, '[data-go]'); await page.clock.runFor(700); await press(page, '[data-hold]'); await press(page, '[data-on]'); await page.clock.runFor(100); assert.match((await seen(page)).who, /Calendar, 2 of 3/);
  await page.clock.runFor(60000); const calendar = await seen(page); assert.match(calendar.who, /2 of 3/, 'still paused after Next'); assert.equal(calendar.held, true, 'the visit is on the calendar, not left half done'); assert.equal(calendar.texts, 2, 'the reply arrived');
});
check('A double click on the start button does not skip the first step', async (page, base) => {
  await open(page, base); await press(page, '[data-go]'); await page.clock.runFor(150); await press(page, '[data-on]'); await page.clock.runFor(100); const now = await seen(page); assert.equal(now.who, 'You’re the customer'); assert.equal(now.busy, true);
});
check('Opening another screen stops the tour, and nothing changes afterwards', async (page, base) => {
  await open(page, base); await press(page, '[data-go]'); await page.clock.runFor(3000); await press(page, '[data-node=team]');
  const now = await seen(page); assert.equal(now.busy, false); assert.equal(now.screen, 'team'); await page.clock.runFor(30000); assert.deepEqual(await seen(page), now); assert.equal(await page.locator(B + '.is-now[data-node]').count(), 0);
});
check('The tour works by keyboard, and the focus is never lost', async (page, base) => {
  await open(page, base); await page.focus(B + '[data-go]'); await page.keyboard.press('Enter'); const at = () => page.evaluate(() => Object.keys(document.activeElement.dataset)[0]); assert.equal(await at(), 'on');
  for (let i = 0; i < 3; i++) { await page.clock.runFor(700); await page.keyboard.press('Enter'); await page.clock.runFor(50); } assert.equal((await seen(page)).busy, false); assert.equal(await at(), 'go');
});
check('With reduced motion there is nothing to wait for, so there is no Pause', async (page, base) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page, base, false); await press(page, '[data-go]'); assert.equal(await page.locator(B + '.cb-ride').isVisible(), false);
  await page.waitForFunction(() => !document.querySelector('#app-workbench').classList.contains('is-busy'), null, { timeout: 1000 });
});
check('On a phone the sheet never rushes its rows past: a long way fades in, a short way glides', async (page, base) => {
  await open(page, base, false); await press(page, '[data-node=sheet]'); await page.evaluate(() => document.querySelector('#app-workbench .cb-device').scrollIntoView({ block: 'center' }));
  const watch = run => page.evaluate(async code => {
    const box = document.querySelector('#app-workbench .cb-ledger'), from = box.scrollTop, seen = []; new Function(code)(); const now = document.querySelector('#app-workbench .cb-ledger'), fades = now.getAnimations().length;
    for (let i = 0; i < 60; i++) { await new Promise(requestAnimationFrame); seen.push(now.scrollTop); }
    return { from, end: seen.at(-1), places: new Set(seen).size, fades };
  }, run);
  const put = (id, field, value) => `const el = document.querySelector('#app-workbench [data-cell="${id}:${field}"]'); el.value = '${value}'; el.dispatchEvent(new Event('change', { bubbles: true }));`;
  const down = await watch(`document.querySelector('#app-workbench [data-act=missed]').click()`); assert.ok(down.end - down.from > 900, JSON.stringify(down)); assert.equal(down.places, 1); assert.equal(down.fades, 1);
  const near = await watch(`document.querySelector('#app-workbench .cb-ledger').scrollTop -= 200; document.querySelector('#app-workbench [data-act="cell:r9:status"]').click()`); assert.equal(near.end, down.end); assert.ok(near.places > 2, JSON.stringify(near)); assert.equal(near.fades, 0);
  await watch(put('r9', 'status', 'Qualified')); await watch(put('r9', 'crew', '1')); const up = await watch(put('r9', 'time', '0:15')); assert.equal(up.end, 0); assert.ok(up.places <= 2, JSON.stringify(up));
}, 390);

(async () => {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), queue = [...checks]; let failed = 0;
  const worker = async () => {
    for (let next; (next = queue.shift());) {
      const [name, run, width] = next, context = await browser.newContext({ viewport: { width, height: 900 } }), page = await context.newPage(), errors = [];
      page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', r => { const q = r.request(), here = q.url().startsWith(base); if (q.method() !== 'GET' || here && q.url().includes('/api/') || !here && !['image', 'font', 'stylesheet'].includes(q.resourceType())) { errors.push('Tried to reach ' + q.url()); return r.abort(); } return here ? r.continue() : r.abort(); });
      try { await run(page, base); assert.deepEqual(errors, []); console.log('ok   ' + name); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message.slice(0, 600)}`); }
      await context.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exitCode = failed ? 1 : 0;
})();
