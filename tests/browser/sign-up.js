// Browser checks for signing up and asking for help, on every page and four screen widths.
// Needs Playwright with Chromium. Run from the repository: node tests/browser/sign-up.js
// Nothing is sent: /api/ answers are made up here, and any other outside request that could carry data fails the check.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  let name = decodeURIComponent(q.url.split('?')[0]); if (name === '/') name = '/index'; if (!path.extname(name)) name += '.html';
  const file = path.join(root, name);
  if (!file.startsWith(root) || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(r);
});
const checks = [], check = (name, run, width = 1360) => checks.push([name, run, width]);
const pages = ['', 'services', 'see-it-work', 'work', 'about', 'contact', 'start', 'pay', 'privacy', 'terms', 'try'];
const open = (page, base, to) => page.goto(base + '/' + to, { waitUntil: 'domcontentloaded' });

for (const width of [320, 390, 768, 1120, 1360]) check(`Sign up is in the header of every page at ${width} px, and nothing is cut off`, async (page, base) => {
  for (const name of pages) {
    await open(page, base, name); const button = page.locator('.nav .nav-cta');
    assert.equal(await button.innerText(), 'Sign up', name); assert.equal(await button.getAttribute('href'), '/#pricing', name);
    const box = await button.boundingBox(); assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.height >= 40, `${name}: ${JSON.stringify(box)}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' is too wide');
    if (width < 1100) {
      await page.locator('#navMenuToggle').click(); assert.equal(await page.locator('.nav-more a').count(), 2);
      for (const link of await page.locator('.nav-more a').all()) assert.equal(await link.isVisible(), true, name);
    } else { assert.equal(await page.locator('.nav-demo').isVisible(), true, name); assert.equal(await page.locator('.nav-more').first().isVisible(), false, name); }
  }
}, width);
check('Every section that ends without a way forward now has the same two', async (page, base) => {
  const pair = [['Sign up', '/#pricing'], ['Not sure yet? We’ll help you pick', '/start?offer=help']];
  const read = q => page.evaluate(s => { const el = document.querySelector(s); return el && [...el.querySelectorAll('.next-step a')].map(a => [a.textContent, a.getAttribute('href')]); }, q);
  await open(page, base, ''); for (const id of ['see-the-difference', 'your-say', 'system-film', 'what-we-build', 'your-business']) assert.deepEqual(await read('#' + id), pair, id);
  for (const name of ['services', 'see-it-work', 'work', 'about']) { await open(page, base, name); assert.deepEqual(await read('main > .closing:last-child'), pair, name); }
});
check('Every link inside the site leads somewhere', async (page, base) => {
  const seen = new Map(); for (const name of pages) { await open(page, base, name); for (const h of await page.evaluate(() => [...document.querySelectorAll('a[href]')].filter(a => a.origin === location.origin && !a.hasAttribute('data-pay') && a.getAttribute('href') !== '#').map(a => a.pathname + a.hash))) seen.set(h, name || 'home'); }
  const lost = [];
  for (const [to, from] of seen) { const [where, id] = to.split('#'), file = path.join(root, where === '/' ? 'index.html' : path.extname(where) ? where : where + '.html'); if (!fs.existsSync(file) || id && id !== 'demo' && !fs.readFileSync(file, 'utf8').includes(`id="${id}"`)) lost.push(`${to} from ${from}`); }
  assert.deepEqual(lost, []);
  for (const name of ['briar', 'bramble', 'polish']) { await open(page, base, name + '#demo'); await page.waitForFunction(() => !location.hash); }
});
check('Someone who is not sure can ask for help with only a name and an email', async (page, base) => {
  const sent = []; await page.route('**/api/lead', r => { sent.push(r.request().postDataJSON()); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await open(page, base, 'start?offer=receptionist'); await page.fill('#business', 'Typed first'); await page.click('[data-help]');
  assert.match(page.url(), /offer=help$/); assert.equal(await page.evaluate(() => document.activeElement.id), 'name'); for (const id of ['business', 'bizType', 'site', 'day', 'time']) assert.equal(await page.isVisible('#' + id), false, id);
  await page.click('#btnSubmit'); assert.equal(await page.locator('.has-error').count(), 2, 'name and email are still needed'); assert.equal(sent.length, 0);
  await page.fill('#name', 'Sam Sample'); await page.fill('#email', 'sam@example.com'); await page.click('#btnSubmit'); await page.waitForSelector('#success.active');
  assert.equal(sent.length, 1); assert.equal(sent[0].company, '', 'a hidden field is not sent'); assert.deepEqual(sent[0].extra.services, ['Not sure yet']); assert.equal(sent[0].extra.term, 'help request'); assert.match(sent[0].message, /^Help request: not sure what to pick\nPrice shown: none\nPayment: none taken/); assert.match(await page.locator('#oDone').innerText(), /good place to start/);
});
check('Picking a product again brings the full form back', async (page, base) => {
  await open(page, base, 'start?offer=help'); assert.equal(await page.isVisible('[data-help]'), false); await page.selectOption('#offer', 'listing');
  assert.equal(await page.isVisible('#business'), true); assert.equal(await page.isVisible('[data-help]'), true); assert.equal(await page.innerText('#psAmt'), '$297'); assert.equal(await page.innerText('#btnSubmitLabel'), 'Sign up');
  await page.fill('#name', 'Sam'); await page.fill('#email', 'sam@example.com'); await page.click('#btnSubmit'); assert.equal(await page.locator('.has-error #business').count(), 1);
});
check('Changing the choice while a form is sending can’t change what was sent or what is confirmed', async (page, base) => {
  const sent = []; let release; const held = new Promise(done => { release = done; });
  await page.route('**/api/lead', async r => { sent.push(r.request().postDataJSON()); await held; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await open(page, base, 'start?offer=help'); await page.fill('#name', 'Sam Sample'); await page.fill('#email', 'sam@example.com'); await page.click('#btnSubmit');
  await page.waitForFunction(() => document.getElementById('offer').disabled); await page.evaluate(() => { const p = document.getElementById('offer'); p.value = 'listing'; p.dispatchEvent(new Event('change')); });
  assert.equal(await page.inputValue('#offer'), 'help'); release(); await page.waitForSelector('#success.active');
  assert.equal(sent.length, 1); assert.equal(sent[0].extra.term, 'help request'); assert.match(await page.locator('#oDone').innerText(), /good place to start/); assert.doesNotMatch(await page.locator('#oDone').innerText(), /payment/i);
});
check('Asking for help while a call request is sending still confirms the call request', async (page, base) => {
  const sent = []; let release; const held = new Promise(done => { release = done; });
  await page.route('**/api/lead', async r => { sent.push(r.request().postDataJSON()); await held; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await open(page, base, 'start?offer=custom'); for (const [id, v] of [['name', 'Sam Sample'], ['business', 'Sample Air'], ['email', 'sam@example.com'], ['phone', '5615550100']]) await page.fill('#' + id, v);
  await page.click('#btnSubmit'); await page.waitForFunction(() => document.getElementById('offer').disabled);
  await page.locator('[data-help]').evaluate(a => a.click()); assert.match(page.url(), /offer=custom/); release(); await page.waitForSelector('#success.active');
  assert.equal(sent.length, 1); assert.equal(sent[0].extra.term, 'call request'); assert.match(await page.locator('#oDone').innerText(), /custom tools call/);
});
check('A note added for a ticked choice leaves when that choice is unticked, unless it was edited', async (page, base) => {
  const box = v => page.locator(`input[name="mainfix"][value="${v}"]`);
  await open(page, base, 'contact?interest=website'); assert.equal(await box('Website refresh or new website').isChecked(), true); assert.match(await page.inputValue('#details'), /interested in a website/);
  await box('Website refresh or new website').setChecked(false, { force: true }); await box('AI receptionist').setChecked(true, { force: true }); assert.equal(await page.inputValue('#details'), '');
  await box('Website refresh or new website').setChecked(true, { force: true }); assert.match(await page.inputValue('#details'), /interested in a website/);
  await page.fill('#details', 'I am interested in a website, and a phone line.'); await box('Website refresh or new website').setChecked(false, { force: true }); assert.equal(await page.inputValue('#details'), 'I am interested in a website, and a phone line.');
});
for (const width of [320, 1360]) check(`Both forms offer a call, an email or a reply at ${width} px`, async (page, base) => {
  for (const name of ['start', 'contact']) {
    await open(page, base, name); const ways = page.locator('.help-ways a'); assert.equal(await ways.count(), 3);
    assert.deepEqual(await ways.evaluateAll(all => all.map(a => a.getAttribute('href').split('?')[0])), ['tel:+15615897339', 'mailto:hello@abacoadigital.com', '/start']);
    for (const way of await ways.all()) assert.ok((await way.boundingBox()).height >= 44); assert.match(await page.locator('.help-row').innerText(), /AI receptionist answers[\s\S]*phone provider may keep audio/);
  }
  assert.equal(await page.locator('input[value="Not sure yet"]').count(), 1);
}, width);

(async () => {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), queue = [...checks]; let failed = 0;
  const worker = async () => {
    for (let next; (next = queue.shift());) {
      const [name, run, width] = next, context = await browser.newContext({ viewport: { width, height: 900 } }), page = await context.newPage(), errors = [];
      page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', r => { const q = r.request(), here = q.url().startsWith(base); if (q.method() !== 'GET' || !here && !['image', 'font', 'stylesheet'].includes(q.resourceType())) { errors.push('Tried to reach ' + q.url()); return r.abort(); } return here ? r.continue() : r.abort(); });
      try { await run(page, base); assert.deepEqual(errors, []); console.log('ok   ' + name); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message.slice(0, 600)}`); }
      await context.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exitCode = failed ? 1 : 0;
})();
