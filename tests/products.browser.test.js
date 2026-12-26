/*
 * Runs the real pages in a browser. Needs Playwright (any recent version) with Chromium:
 * node --test tests/products.browser.test.js
 * Without Playwright these tests are skipped, not passed.
 */
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
let chromium; try { ({ chromium } = require('playwright')); } catch (_) {}
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
let server, browser, base;

test('Briar and Bramble in a browser', { skip: chromium ? false : 'Playwright is not installed' }, async t => {
  server = http.createServer((req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]), file = path.join(root, path.extname(name) ? name : name + '.html');
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch();
  t.after(async () => { await browser.close(); server.close(); });
  /* A fresh visitor, optionally with something already saved. Outside fonts are blocked so the run works offline. */
  const visit = async (name, saved) => {
    const c = await browser.newContext({ viewport: { width: 1360, height: 900 }, reducedMotion: 'reduce' }), p = await c.newPage(), errors = [];
    await c.route(u => u.origin !== base, r => r.abort()); p.setDefaultTimeout(5000); p.on('pageerror', e => errors.push(e.message)); p.errors = errors;
    if (saved) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, ['abacoa-' + name + '-1', JSON.stringify(saved)]);
    await p.goto(base + '/' + name); return p;
  };
  const stored = (p, name) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), 'abacoa-' + name + '-1');
  const mine = { plan: { place: 'My own place', rent: 1700, deposit: 900, moveIn: '2027-03-01' }, done: ['lease', 'copy'], extra: [{ id: 'x1', before: 3, title: 'Feed the cat' }], answers: {}, sample: false };
  const pick = async (p, id) => { await p.click('#tab-find'); await p.click(`.open[data-id=${id}]`); await p.click('[data-act=got]'); };

  await t.test('choosing a home never replaces a saved plan without asking', async () => {
    const p = await visit('bramble', mine), same = async () => { const s = await stored(p, 'bramble'); assert.deepEqual([s.plan, s.done, s.extra], [mine.plan, mine.done, mine.extra]); };
    await pick(p, 'duplex'); await same();
    assert.match(await p.innerText('#replace'), /My own place/); await p.click('#replace [value=keep]'); await same();
    await p.click('[data-act=got]'); await p.keyboard.press('Escape'); await same();
    await p.click('[data-act=got]'); await p.click('#replace [value=replace]'); await p.waitForSelector('#tasks');
    const s = await stored(p, 'bramble'); assert.equal(s.plan.place, 'Sunny half of a duplex'); assert.deepEqual([s.done, s.extra], [[], []]); assert.deepEqual(p.errors, []);
  });
  await t.test('an untouched sample plan is replaced without a question, and the next choice asks', async () => {
    const p = await visit('bramble'); await p.click('.listing .heart >> nth=0'); await pick(p, 'loft');
    assert.equal(await p.inputValue('[data-plan=place]'), 'White brick loft'); await pick(p, 'duplex'); assert.equal((await stored(p, 'bramble')).plan.place, 'White brick loft');
  });
  await t.test('ticking a task or adding one counts as your plan', async () => {
    for (const act of [q => q.click('.task:not(.done) .tickbox >> nth=0'), async q => { await q.fill('#addTask input', 'Buy boxes'); await q.keyboard.press('Enter'); }, q => q.fill('[data-plan=rent]', '1600').then(() => q.keyboard.press('Tab'))]) {
      const p = await visit('bramble'); await p.click('#tab-plan'); await act(p); const was = await stored(p, 'bramble'); await pick(p, 'duplex'); assert.deepEqual((await stored(p, 'bramble')).plan, was.plan); assert.ok(await p.isVisible('#replace'));
    }
  });
  await t.test('a pasted lease is not cleared without asking', async () => {
    const p = await visit('bramble'), mineText = 'Rent is $1,234 per month, due on the 1st.'; await p.click('#tab-lease'); await p.fill('#leaseText', mineText); await p.click('[data-act=read]'); await pick(p, 'duplex');
    assert.match(await p.innerText('#replace'), /the lease you pasted/); await p.click('#replace [value=keep]'); await p.click('#tab-lease'); await p.click('[data-act=again]'); assert.equal(await p.inputValue('#leaseText'), mineText);
  });
  await t.test('checking another home never replaces your own answers without asking', async () => {
    const p = await visit('bramble', { ...mine, answers: { seen: 'yes', lease: 'yes' } }); await p.click('.open[data-id=cottage]'); await p.click('[data-act=ask]'); await p.click('[data-act=check]');
    assert.deepEqual((await stored(p, 'bramble'))?.answers, { seen: 'yes', lease: 'yes' }); await p.click('#replace [value=keep]'); assert.deepEqual((await stored(p, 'bramble')).answers, { seen: 'yes', lease: 'yes' });
    await p.click('[data-act=check]'); await p.click('#replace [value=replace]'); await p.waitForSelector('#verdict'); assert.equal((await stored(p, 'bramble')).answers.method, 'yes');
  });

  const edit = async (p, id) => { await p.click('#tab-cards'); await p.locator(`[data-key=card-${id}]`).click({ position: { x: 20, y: 14 } }); await p.click('[data-act=edit]'); };
  const save = p => p.click('#cardDialog .btn:not(.quiet)'), rates = async (p, id) => (await stored(p, 'briar')).cards.find(c => c.id === id).rates;
  await t.test('removing or changing a bonus rate really removes the old one', async () => {
    const p = await visit('briar'); await p.click('.add'); await p.click('[data-id=cedar]'); assert.deepEqual(await rates(p, 'cedar'), { all: 1, groceries: 4, home: 3 });
    await edit(p, 'cedar'); assert.deepEqual(await p.$$eval('#cardDialog [name=kind]', a => a.map(x => x.value)), ['groceries', 'home'], 'every bonus is shown');
    await save(p); assert.deepEqual(await rates(p, 'cedar'), { all: 1, groceries: 4, home: 3 }, 'saving with no change keeps both');
    await p.click('[data-act=edit]'); await p.selectOption('#cardDialog [name=kind] >> nth=0', ''); await save(p); assert.deepEqual(await rates(p, 'cedar'), { all: 1, home: 3 });
    await p.click('[data-act=edit]'); await p.selectOption('#cardDialog [name=kind] >> nth=0', 'gas'); await save(p); assert.deepEqual(await rates(p, 'cedar'), { all: 1, gas: 3 });
    await p.click('[data-act=edit]'); await p.fill('#cardDialog [name=bonus] >> nth=0', ''); await save(p); assert.deepEqual(await rates(p, 'cedar'), { all: 1 });
    await p.click('#tab-pay'); await p.click('[data-id=market]'); assert.match(await p.innerText('.rank:has([value=cedar])'), /1% back/); await p.reload(); assert.deepEqual(await rates(p, 'cedar'), { all: 1 }); assert.deepEqual(p.errors, []);
  });
  await t.test('listing one category twice is refused, and nothing is saved', async () => {
    const p = await visit('briar'); await edit(p, 'harbor'); for (const i of [0, 1]) { await p.selectOption(`#cardDialog [name=kind] >> nth=${i}`, 'gas'); await p.fill(`#cardDialog [name=bonus] >> nth=${i}`, String(i + 2)); }
    await save(p); assert.ok(await p.isVisible('#cardDialog')); assert.equal(await stored(p, 'briar'), null);
  });
});
