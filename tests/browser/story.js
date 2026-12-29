// Browser checks for the four-step story on the homepage.
// Needs Playwright with Chromium. Run from the repository: node tests/browser/story.js
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  let name = decodeURIComponent(q.url.split('?')[0]); if (name === '/') name = '/index'; if (!path.extname(name)) name += '.html';
  const file = path.join(root, name);
  if (!file.startsWith(root) || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(r);
});
const count = page => page.locator('#jrCount').textContent();
const checks = [], check = (name, run, { width = 1360, motion = 'reduce', js = true } = {}) => checks.push([name, run, width, motion, js]);
const text = (page, id) => page.locator('#' + id).innerText();
const waiting = page => page.locator('.jr-lines .is-waiting').count();
const part = page => page.locator('.jr-lines').boundingBox();

for (const width of [320, 390, 768, 1024, 1360]) check(`All four steps fit at ${width} px, with room to tap`, async page => {
  for (let i = 0; i < 4; i++) {
    await page.click('#jrTab' + i); assert.equal(await page.locator('.jr-panel:visible').count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page too wide on step ' + (i + 1));
    const cut = await page.evaluate(n => { const box = document.querySelector('#journey').getBoundingClientRect(), app = document.querySelector('#jrBoard').getBoundingClientRect(); return [...document.querySelectorAll(`#jrPanel${n} :is(h3,.jr-head,p,a,button,dt,dd,li,time,small,em)`)].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('[role=img]') && (r.right > box.right + 1 || r.left < box.left - 1 || (e.closest('#jrBoard') && r.right > app.right - 8) || !e.matches('.jr-map') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); }).map(e => e.textContent.slice(0, 40)); }, i);
    assert.deepEqual(cut, []);
    for (const b of await page.locator('.jr-panel:visible button:visible, .jr-nav :is(button, a):visible').all()) assert.ok((await b.boundingBox()).height >= 44, await b.innerText());
  }
}, { width });
check('Next, Back and the arrow keys move through the steps, and the last one ends at the sign-up form', async page => {
  for (const step of [2, 3, 4]) { await page.click('#jrNext'); assert.equal(await count(page), `Step ${step} of 4`); }
  assert.equal(await page.locator('#jrNext').isVisible(), false); assert.equal(await page.locator('#jrEnd').getAttribute('href'), '/start'); assert.equal(await page.locator('#jrEnd').isVisible(), true); assert.equal(await page.evaluate(() => document.activeElement.id), 'jrBack'); await page.click('#jrBack'); assert.equal(await count(page), 'Step 3 of 4');
  assert.equal(await page.locator('#jrNext').evaluate(b => b.getBoundingClientRect().height > 0), true); await page.focus('#jrTab2'); await page.keyboard.press('ArrowRight'); assert.equal(await page.evaluate(() => document.activeElement.id), 'jrTab3'); await page.keyboard.press('Home'); assert.equal(await count(page), 'Step 1 of 4'); assert.equal(await page.locator('#jrEnd').isVisible(), false);
});
check('The card keeps its size on a computer, so the buttons do not jump', async page => {
  const tall = []; for (let i = 0; i < 4; i++) { await page.click('#jrTab' + i); tall.push(Math.round((await page.locator('#journey').boundingBox()).height)); }
  assert.ok(Math.max(...tall) - Math.min(...tall) <= 4, tall.join());
});
check('The old and new website switch changes the listing too', async page => {
  await page.click('[data-site=before]'); assert.equal(await text(page, 'jrOpen'), 'Hours not listed'); assert.equal(await page.locator('.is-new.jr-site').getAttribute('aria-hidden'), 'true');
  await page.click('[data-site=after]'); assert.equal(await text(page, 'jrOpen'), 'Open · closes 6 PM'); assert.equal(await page.locator('.is-new.jr-site').getAttribute('aria-hidden'), 'false');
});
check('The board adds up after every step, and undo puts it back', async page => {
  await page.click('#jrTab2'); const read = async () => [await text(page, 'jrWaiting'), await text(page, 'jrVisits'), await text(page, 'jrSlotName')];
  assert.deepEqual(await read(), ['3', '3', 'Open']); await page.click('#jrDo'); assert.deepEqual(await read(), ['2', '4', 'Dana']);
  for (const [who, left] of [['luis', '1'], ['joan', '0']]) { await page.click(`[data-who=${who}]`); await page.click('#jrDo'); assert.deepEqual(await read(), [left, '4', 'Dana']); }
  await page.click('[data-who=dana]'); await page.click('#jrDo'); assert.deepEqual(await read(), ['1', '3', 'Open']);
});
check('The call plays one line at a time without changing size, and can be skipped or replayed', async page => {
  await page.click('#jrTab1'); await page.locator('#jrCall').scrollIntoViewIfNeeded(); await page.waitForTimeout(700); assert.equal(await waiting(page), 3);
  const size = await part(page); await page.waitForTimeout(8200); assert.equal(await waiting(page), 2);
  await page.click('#jrReplay'); assert.equal(await waiting(page), 0); assert.deepEqual(await part(page), size);
  await page.click('#jrReplay'); assert.equal(await waiting(page), 3); await page.click('#jrTab0'); assert.equal(await waiting(page), 0);
}, { motion: 'no-preference' });
check('The missed call can be seen beside the answered one', async page => {
  await page.click('#jrTab1'); assert.equal(await page.locator('#jrMissed').isVisible(), false);
  await page.click('[data-call=before]'); assert.equal(await page.locator('#jrMissed').isVisible(), true); assert.equal(await page.locator('.jr-lines').isVisible(), false); assert.match(await text(page, 'jrCallHead'), /rings out/);
  await page.click('[data-call=after]'); assert.equal(await page.locator('#jrMissed').isVisible(), false); assert.equal(await page.locator('.jr-lines').isVisible(), true); assert.match(await text(page, 'jrCallHead'), /picks up/);
});
for (const width of [1280, 1360, 1727]) check(`The second column lines up in every step at ${width} px`, async page => {
  const left = async s => Math.round((await page.locator(s).boundingBox()).x), seen = [];
  for (const [i, parts] of [['.jr-found .jr-switch', '#jrListing'], ['.jr-call .jr-switch', '.jr-lines'], ['.jr-today .jr-head'], ['.jr-finds']].entries()) { await page.click('#jrTab' + i); for (const s of [`#jrPanel${i} .jr-copy p`, ...parts]) seen.push(await left(s)); }
  assert.ok(Math.max(...seen) - Math.min(...seen) <= 1, seen.join());
}, { width });
check('On a phone the spot that fills is right under the button', async page => {
  await page.click('#jrTab2'); await page.click('#jrDo'); const a = await page.locator('#jrDo').boundingBox(), b = await page.locator('#jrSlot').boundingBox();
  assert.equal(await page.locator('.jr-day li:visible').count(), 1); assert.ok(b.y - a.y < 200); assert.equal(await text(page, 'jrSlotName'), 'Dana');
}, { width: 390 });
check('With nobody answering, Dana can’t be booked, and the only step is to see the answered call', async page => {
  await page.click('#jrTab1'); await page.click('[data-call=before]'); await page.click('#jrNext');
  const read = async () => [await text(page, 'jrWaiting'), await text(page, 'jrVisits'), await text(page, 'jrSlotName')];
  assert.match(await text(page, 'jrDo'), /See the call answered/); assert.match(await text(page, 'jrWhat'), /Nobody answered/); assert.match(await text(page, 'jrBoardHead'), /never reaches/);
  await page.click('#jrDo'); assert.deepEqual(await read(), ['3', '3', 'Open']); assert.equal(await count(page), 'Step 2 of 4');
  assert.equal(await page.locator('.jr-lines').isVisible(), true); assert.equal(await page.locator('[data-call=after]').getAttribute('aria-pressed'), 'true');
  await page.click('#jrTab2'); assert.equal(await text(page, 'jrDo'), 'Add Dana at 3:00 PM'); await page.click('#jrDo'); assert.deepEqual(await read(), ['2', '4', 'Dana']);
  await page.click('#jrTab1'); await page.click('[data-call=before]'); assert.deepEqual(await read(), ['3', '3', 'Open']); await page.click('#jrTab3'); assert.match(await text(page, 'jrMapHead'), /ring out/);
});
check('With less motion, the whole call is there at once', async page => { await page.click('#jrTab1'); await page.waitForTimeout(300); assert.equal(await waiting(page), 0); });
check('The dashboard picture opens the real demo, and every link leads somewhere', async (page, base) => {
  await page.click('#jrTab3'); assert.equal(await page.locator('.jr-map').getAttribute('href'), '/see-it-work#owner-dashboard');
  await page.waitForFunction(() => { const i = document.querySelector('.jr-map img'); return i.complete && i.naturalWidth > 0; });
  const links = await page.locator('#journey a').evaluateAll(all => all.map(a => a.getAttribute('href'))); assert.deepEqual([...new Set(links)].sort(), ['#receptionist', '/see-it-work#owner-dashboard', '/start', '/start?offer=custom', '/start?offer=listing', '/start?offer=refresh']);
  await page.goto(base + '/see-it-work', { waitUntil: 'domcontentloaded' }); assert.equal(await page.locator('#owner-dashboard').count(), 1);
});
check('Without JavaScript all four steps are there to read', async page => { assert.equal(await page.locator('.jr-panel:visible').count(), 4); assert.equal(await page.locator('.jr-lines li:visible').count(), 5); }, { js: false });

(async () => {
  await new Promise(done => server.listen(0, done)); const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(); let failed = 0;
  const queue = [...checks]; const work = async () => { for (let c; (c = queue.shift());) {
    const [name, run, width, motion, js] = c, context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: motion, javaScriptEnabled: js }), page = await context.newPage(), errors = [];
    page.setDefaultTimeout(9000); await context.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); page.on('pageerror', e => errors.push(e.message));
    try { await page.goto(base + '/', { waitUntil: 'domcontentloaded' }); await run(page, base); assert.deepEqual(errors, []); console.log('ok   ' + name); }
    catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 10).join('\n     ')); }
    await context.close(); } };
  await Promise.all([work(), work(), work()]); await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exit(failed ? 1 : 0);
})();
