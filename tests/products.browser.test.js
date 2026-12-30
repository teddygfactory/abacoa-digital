/*
 * Runs the real pages in a browser. Needs Playwright (any recent version) with Chromium:
 * node --test tests/products.browser.test.js
 * Without Playwright these tests are skipped, not passed.
 */
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
let chromium; try { ({ chromium } = require('playwright')); } catch (_) {}
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
let server, browser, base;

test('Product Studio in a browser', { skip: chromium ? false : 'Playwright is not installed' }, async t => {
  server = http.createServer((req, res) => {
    if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
    const name = decodeURIComponent(req.url.split('?')[0]), file = path.join(root, path.extname(name) ? name : name + '.html');
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    // A seekable recording needs byte ranges, including on this test server.
    const size = fs.statSync(file).size, range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    const start = range ? Number(range[1]) : 0, end = range && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end) { res.writeHead(416); return res.end(); }
    res.writeHead(range ? 206 : 200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1,
      ...(range ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size } : {})
    });
    fs.createReadStream(file, { start, end }).pipe(res);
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

  /* Safe drafts and undo: nothing a visitor typed or removed is lost without a way back. */
  const undo = p => p.click('.undo.on [data-undo=run]'), lease = 'Rent is $1,234 per month, due on the 1st.';
  await t.test('Bramble keeps each edited message through ticks, tabs and other tasks', async () => {
    const p = await visit('bramble'); await p.click('#tab-plan'); await p.click('[data-key=a-power]'); await p.fill('#message', 'My power question');
    await p.click('.task:has([data-id=mail]) .tickbox'); await p.click('[data-key=a-keys]'); assert.notEqual(await p.inputValue('#message'), 'My power question'); await p.fill('#message', 'My key question');
    await p.click('#tab-pay'); await p.click('#tab-plan'); assert.equal(await p.inputValue('#message'), 'My key question');
    await p.click('[data-key=a-power]'); assert.equal(await p.inputValue('#message'), 'My power question');
    await p.fill('[data-plan=rent]', '1700'); await p.keyboard.press('Tab'); assert.equal(await p.inputValue('#message'), 'My power question');
    await p.fill('#message', ''); await p.click('[data-key=a-power]'); assert.match(await p.inputValue('#message'), /^Hi, I’m moving in/, 'an emptied message goes back to the suggested one'); assert.deepEqual(p.errors, []);
  });
  await t.test('edited messages are not erased by a new home or Start over without asking', async () => {
    const p = await visit('bramble'); await p.click('#tab-plan'); await p.fill('#message', 'Mine'); await pick(p, 'duplex');
    assert.match(await p.innerText('#replace'), /the message you edited/); await p.click('#replace [value=keep]'); await p.click('#reset'); await p.click('#replace [value=keep]'); await p.click('#tab-plan'); assert.equal(await p.inputValue('#message'), 'Mine');
    await p.click('#tab-find'); await p.click('[data-act=got]'); await p.click('#replace [value=replace]'); await p.waitForSelector('#tasks'); assert.match(await p.inputValue('#message'), /Sunny half of a duplex/);
  });
  await t.test('Bramble keeps an unread lease while the page is open, and never saves it', async () => {
    const p = await visit('bramble'); await p.click('#tab-lease'); await p.fill('#leaseText', lease); await p.click('#tab-plan'); await p.click('#tab-lease'); assert.equal(await p.inputValue('#leaseText'), lease);
    assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes('1,234')); await p.reload(); await p.click('#tab-lease'); assert.match(await p.inputValue('#leaseText'), /made-up sample/);
  });
  const found = { id: 'm1', mine: true, name: 'Blue door', rent: 1500, deposit: 900, fee: 45, beds: 2, pets: null, x: 1800, y: 2100 }, search = { ...mine, mine: [found, { ...found, id: 'm2', name: 'Red door' }], saved: ['loft', 'm1', 'm2'] };
  await t.test('a removed place comes back exactly, by keyboard, and is announced', async () => {
    const p = await visit('bramble', search); await p.click('.homes .open[data-id=m1]'); await p.focus('[data-act=drop]'); await p.keyboard.press('Enter');
    await p.waitForSelector('#replace [value=replace]:enabled'); await p.focus('#replace [value=replace]'); await p.keyboard.press('Enter'); await p.waitForSelector('.undo.on [data-undo=run]');
    let s = await stored(p, 'bramble'); assert.deepEqual([s.mine.map(h => h.id), s.saved], [['m2'], ['loft', 'm2']]);
    assert.match(await p.innerText('.undo [role=status]'), /Blue door removed/); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.dataset.undo), 'run');
    await p.waitForTimeout(3200); assert.ok(await p.isVisible('.undo [data-undo=run]')); await p.keyboard.press('Enter');
    s = await stored(p, 'bramble'); assert.deepEqual([s.mine, s.saved], [search.mine, search.saved]); assert.match(await p.innerText('.panel'), /Blue door/); assert.ok(await p.evaluate(() => document.activeElement !== document.body)); assert.ok(!await p.isVisible('.undo [data-undo=run]')); assert.deepEqual(p.errors, []);
  });
  await t.test('undoing from another screen does not disturb it', async () => {
    const p = await visit('bramble', search); await p.click('.homes .open[data-id=m1]'); await p.click("[data-act=drop]"); await p.click('#replace [value=replace]'); await p.waitForSelector('.undo.on [data-undo=run]'); await p.click('#tab-plan'); await p.click('[data-key=a-power]'); await p.fill('#message', 'Half written'); await undo(p);
    assert.equal(await p.inputValue('#message'), 'Half written'); assert.equal((await stored(p, 'bramble')).mine.length, 2);
  });

  const wallet = { cards: [{ id: 'a', name: 'Aqua', balance: 100.1, limit: 1000, apr: 20, dueDay: 9, min: 25, full: true, earned: 1.23, rates: { all: 2 }, color: 4 }, { id: 'b', name: 'Brick', balance: 40, limit: 900, apr: 22, dueDay: 20, min: 20, full: true, earned: 0, rates: { all: 1 }, color: 5 }], spent: { a: [['Corner store', 12.34, 3, 'other']] }, paid: { 'a:2027-01-09': true }, extra: 150, order: 'small', sample: false };
  const shopFor = async (p, amount) => { await p.click('#tab-pay'); await p.click('[data-id=market]'); await p.fill('[data-shop=amount]', amount); };
  await t.test('a removed Briar card comes back with its history and paid marks', async () => {
    const p = await visit('briar', wallet); await edit(p, 'a'); await p.click('#cardDialog [data-act=remove]'); await p.click('#walletConfirm [value=replace]'); await p.waitForSelector('.undo.on [data-undo=run]'); const gone = await stored(p, 'briar'); assert.deepEqual([gone.cards.map(c => c.id), gone.spent], [['b'], {}]);
    await undo(p); assert.deepEqual(await stored(p, 'briar'), wallet); assert.match(await p.innerText('.ledger'), /Corner store/); assert.deepEqual(p.errors, []);
  });
  await t.test('a purchase and a payment each undo to the cent', async () => {
    const p = await visit('briar', wallet); await shopFor(p, '33.33'); await p.click('[data-act=tap]'); let a = (await stored(p, 'briar')).cards[0]; assert.deepEqual([a.balance, a.earned], [133.43, 1.9]);
    await undo(p); assert.deepEqual(await stored(p, 'briar'), wallet); assert.equal(await p.inputValue('[data-shop=amount]'), '33.33');
    await p.click('#tab-cards'); await p.locator('[data-key=card-a]').click({ position: { x: 20, y: 14 } }); await p.fill('#payCard input', '50.05'); await p.click('#payCard button'); assert.equal((await stored(p, 'briar')).cards[0].balance, 50.05);
    await undo(p); assert.deepEqual(await stored(p, 'briar'), wallet); assert.deepEqual(p.errors, []);
  });
  await t.test('undo only reverses the last change, and later settings stay', async () => {
    const p = await visit('briar', wallet); await shopFor(p, '10'); await p.click('[data-act=tap]'); await p.click('[data-act=again]'); await p.click('[data-id=market]'); await p.fill('[data-shop=amount]', '20'); await p.click('[data-act=tap]');
    await p.click('#tab-payoff'); await p.check('[name=order][value=rate]'); await undo(p); const s = await stored(p, 'briar'); assert.equal(s.cards[0].balance, 110.1); assert.equal(s.order, 'rate'); assert.equal(s.spent.a.length, 2);
    await p.click('#tab-pay'); assert.equal(await p.inputValue('[data-shop=amount]'), '20'); await p.click('[data-act=shops]'); await shopFor(p, '5'); await p.click('[data-act=tap]'); await p.click('[data-act=see]'); await p.click('[data-act=edit]'); await p.fill('#cardDialog [name=balance]', '300'); await save(p); assert.ok(!await p.isVisible('.undo [data-undo=run]'), 'an older undo cannot overwrite a newer edit');
  });
  await t.test('a typed amount survives a tab change, and a finished purchase does not linger', async () => {
    const p = await visit('briar'); await shopFor(p, '200'); await p.click('#tab-dates'); await p.click('#tab-pay'); assert.equal(await p.inputValue('[data-shop=amount]'), '200');
    await p.click('[data-act=tap]'); await p.click('#tab-dates'); await p.click('#tab-pay'); assert.ok(await p.isVisible('.shops'));
  });

  const notes = 'Luis will bring the tall ladder.\nPriya will order forty tiles.\nDana will paint the fence green.', talk = '[00:00] Luis: I will bring the tall ladder tomorrow.\n[00:05] Priya: Maybe I could order thirty tiles.\n[00:09] Dana: The fence can wait.\n[00:14] Luis: I will sweep the garage floor.';
  const own = async p => { await p.click('[data-act=back]'); await p.fill('#notes', notes); await p.fill('#script', talk); await p.click('[data-act=check]'); }, pills = p => p.$$eval('.claim .pill', a => a.map(x => x.textContent));
  await t.test('Polish asks before erasing your own meeting', async () => {
    const p = await visit('polish'); await own(p); await p.click('[data-key=n0]'); await p.click('[data-act=remove]'); const was = await p.innerText('#view');
    await p.click('#reset'); await p.click('#erase [value=keep]'); assert.equal(await p.innerText('#view'), was); await p.click('#reset'); await p.keyboard.press('Escape'); assert.equal(await p.innerText('#view'), was);
    await p.click('#reset'); await p.click('#erase [value=replace]'); await p.waitForSelector('#dataLabel:text("Sample meeting")'); assert.match(await p.innerText('#view'), /Harbor Point/);
    await p.click('[data-act=back]'); await p.fill('#notes', 'Typed, not checked yet'); await p.click('#reset'); await p.click('#erase [value=keep]'); assert.equal(await p.inputValue('#notes'), 'Typed, not checked yet'); assert.deepEqual(p.errors, []);
  });
  await t.test('Start over on the untouched sample meeting does not ask', async () => { const p = await visit('polish'); await p.click('#reset'); assert.ok(!await p.isVisible('#erase')); });
  await t.test('Polish keeps decisions on unchanged notes after a recheck', async () => {
    const p = await visit('polish'); await own(p); await p.click('[data-key=n0]'); await p.click('[data-act=edit]'); await p.fill('#edit', 'Luis brings the ladder at 9.'); await p.click('[data-act=save]'); await p.click('[data-key=n1]'); await p.click('[data-act=keep]'); await p.click('[data-key=n2]'); await p.click('[data-act=remove]'); await p.click('[data-act=add]');
    assert.deepEqual(await pills(p), ['Edited', 'Kept', 'Removed']);
    await p.click('[data-act=back]'); await p.fill('#notes', 'Someone will buy lunch.\n' + notes.replace('fence green', 'fence blue')); await p.click('[data-act=check]');
    assert.deepEqual((await pills(p)).slice(1, 3), ['Edited', 'Kept']); assert.ok(['Check', 'Not found'].includes((await pills(p))[3])); assert.match(await p.innerText('.final'), /Luis brings the ladder at 9\.[\s\S]*sweep the garage/);
  });
  await t.test('a note kept as written is checked again when the transcript behind it changes, and another meeting starts clean', async () => {
    const p = await visit('polish'); await own(p); await p.click('[data-key=n1]'); await p.click('[data-act=keep]'); await p.click('[data-key=n2]'); await p.click('[data-act=remove]');
    await p.click('[data-act=back]'); await p.fill('#script', talk.replace('thirty', 'ninety')); await p.click('[data-act=check]'); assert.deepEqual((await pills(p)).slice(1), ['Check', 'Removed']);
    await p.click('[data-act=back]'); await p.fill('#script', '[00:00] Omar: The boat is ready.\n[00:04] Omar: I will fuel the boat.'); await p.click('[data-act=check]'); assert.ok(!(await pills(p)).includes('Removed'));
  });

  await t.test('undo works by touch on a phone, and fits a 320 px screen', async () => {
    for (const [name, saved, act] of [['bramble', search, async p => { await p.tap('.homes .open[data-id=m1]'); await p.tap("[data-act=drop]"); await p.tap('#replace [value=replace]'); await p.waitForSelector('.undo.on [data-undo=run]'); }], ['briar', wallet, async p => { await p.locator('[data-key=card-a]').tap({ position: { x: 20, y: 14 } }); await p.tap('#payCard button'); }]]) {
      const c = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p = await c.newPage(); p.setDefaultTimeout(5000); await c.route(u => u.origin !== base, r => r.abort());
      await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, ['abacoa-' + name + '-1', JSON.stringify(saved)]); await p.goto(base + '/' + name); await act(p);
      for (const b of await p.$$('.undo button')) { const r = await b.boundingBox(); assert.ok(r.width >= 44 && r.height >= 44 && r.x >= 0 && r.x + r.width <= 320, name + ' button size'); }
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320)); await p.tap('.undo [data-undo=run]'); const s = await stored(p, name); if (name === 'briar') assert.deepEqual(s, wallet); else assert.deepEqual(s.mine, search.mine);
    }
  });
  await t.test('all three guided demos run to the end and put everything back', async () => {
    for (const [name, before, after] of [
      ['bramble', async p => { await p.click('#tab-lease'); await p.fill('#leaseText', lease); await p.click('#tab-plan'); await p.fill('#message', 'Mine'); }, async p => { assert.equal(await p.inputValue('#message'), 'Mine'); await p.click('#tab-lease'); assert.equal(await p.inputValue('#leaseText'), lease); }],
      ['briar', async p => { await shopFor(p, '12'); await p.click('[data-act=tap]'); await p.click('[data-act=again]'); await shopFor(p, '200'); }, async p => { assert.equal(await p.inputValue('[data-shop=amount]'), '200'); await undo(p); assert.deepEqual((await stored(p, 'briar')).cards.map(c => c.balance), [1180, 416, 2895]); }],
      ['polish', async p => { await own(p); await p.click('[data-key=n0]'); await p.click('[data-act=remove]'); }, async p => assert.equal((await pills(p))[0], 'Removed')]
    ]) {
      const p = await visit(name); await before(p); const was = await stored(p, name); await p.click('[data-tour] >> nth=0');
      for (let i = 1; i <= 5; i++) { await p.waitForFunction(n => document.querySelector('.dock-count').textContent.startsWith('Step ' + n), i); await p.waitForTimeout(700); await p.click('.dock [data-do=next]'); }
      await p.waitForFunction(() => /That’s the demo/.test(document.querySelector('.dock-count').textContent)); assert.ok(!await p.isVisible('.undo [data-undo=run]'), 'no undo offer from the demo'); await p.click('.dock [data-do=next]'); assert.deepEqual(await stored(p, name), was); await after(p); assert.deepEqual(p.errors, []);
    }
  });

  /* One amount, one answer: does the visitor's cash cover moving in? */
  const answer = p => p.innerText('#cashAnswer'), home = async (p, id) => { await p.click('#tab-find'); if (await p.isVisible('.panel [data-act=back]')) await p.click('.panel [data-act=back]'); await p.click(`.homes .open[data-id=${id}]`); };
  await t.test('cash to move in: the same answer on each home and in the comparison, kept after a reload', async () => {
    const p = await visit('bramble'); await home(p, 'duplex'); assert.equal(await answer(p), ''); await p.click('.panel .heart'); await p.fill('#cash', '4000'); assert.match(await answer(p), /You’d have \$260 left/);
    await home(p, 'loft'); assert.equal(await p.inputValue('#cash'), '4000'); assert.match(await answer(p), /You’re \$150 short/); await p.click('.panel .heart');
    await p.click('[data-act=back]'); await p.click('[data-act=compare]'); const row = await p.innerText('.versus tr:has(th:text("To move in"))'); assert.match(row, /\$3,740\s+\$260 left/); assert.match(row, /\$4,150\s+\$150 short/);
    await p.click('#tab-plan'); await p.reload(); await home(p, 'duplex'); assert.match(await answer(p), /\$260 left/);
    await p.click('#reset'); assert.equal((await stored(p, 'bramble')).cash, '4000', 'Start over asks first'); await p.click('#replace [value=replace]'); await home(p, 'duplex'); assert.equal(await p.inputValue('#cash'), ''); assert.deepEqual(p.errors, []);
  });
  await t.test('cash to move in: exact, cents, zero, empty and odd amounts', async () => {
    const p = await visit('bramble'); await home(p, 'duplex');
    for (const [cash, says] of [['3740', /covers it, with nothing left/], ['3740.5', /\$0\.50 left/], ['0', /\$3,740 short/], ['-1', /^$/], ['999999', /\$996,259 left/], ['1e30', /^$/], ['', /^$/]]) { await p.fill('#cash', cash); assert.match(await answer(p), says, cash); }
    await p.click('.panel .heart'); await p.click('[data-act=back]'); await p.click('[data-act=compare]'); assert.doesNotMatch(await p.innerText('.versus'), / left| short/);
  });
  await t.test('cash to move in: a suspicious listing is never made to look safe, and your own places work', async () => {
    const p = await visit('bramble', { ...search, cash: '2500' }); await home(p, 'cottage'); assert.match(await answer(p), /Check this listing before you pay/); assert.ok(await p.evaluate(() => document.querySelector('.mismatch').compareDocumentPosition(document.getElementById('cash')) & 4), 'the warning comes first');
    await home(p, 'm1'); assert.match(await answer(p), /\$55 left/); await p.click("[data-act=drop]"); await p.click('#replace [value=replace]'); await p.waitForSelector('.undo.on [data-undo=run]'); await undo(p); assert.match(await answer(p), /\$55 left/);
    await p.focus('#cash'); await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type('2445'); assert.match(await answer(p), /nothing left/); assert.equal(await p.getAttribute('#cashAnswer', 'role'), 'status'); assert.equal(await p.evaluate(() => document.activeElement.id), 'cash');
  });

  const way = (p, id) => p.click(`[data-way=${id}] summary`), rows = p => p.$$eval('#ways details', a => a.map(d => d.dataset.way + (d.open ? '*' : '')));
  await t.test('short on cash: options appear closed, one opens at a time, and they go when the cash is enough', async () => {
    const p = await visit('bramble'); await home(p, 'loft'); assert.deepEqual(await rows(p), []); await p.fill('#cash', '4000'); assert.deepEqual(await rows(p), [], 'nothing jumps in while typing'); await p.waitForSelector('#ways details'); assert.deepEqual(await rows(p), ['split', 'save', 'homes']);
    await way(p, 'split'); assert.match(await p.innerText('[data-way=split]'), /\$1,900 of the deposit now[\s\S]*\$150[\s\S]*\$2,200/); await way(p, 'save'); assert.deepEqual(await rows(p), ['split', 'save*', 'homes']);
    await p.fill('#weekly', '50'); assert.match(await p.innerText('#weekAnswer'), /3 weeks/); await p.fill('#cash', '4100'); assert.match(await p.innerText('#weekAnswer'), /1 week\b/); assert.deepEqual(await rows(p), ['split', 'save*', 'homes'], 'the open one stays open');
    await p.fill('#cash', '4150'); assert.deepEqual(await rows(p), []); await p.fill('#cash', '2000'); await p.waitForSelector('#ways details'); assert.deepEqual(await rows(p), ['save*'], 'rent and fees are not covered, and nothing else fits');
    await p.reload(); await home(p, 'loft'); await way(p, 'save'); assert.equal(await p.inputValue('#weekly'), '50'); assert.deepEqual(p.errors, []);
  });
  await t.test('short on cash: homes that fit follow the filters and open, and the message is ready to copy', async () => {
    const p = await visit('bramble', { ...mine, cash: '4000' }); await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); await home(p, 'loft'); await way(p, 'split'); await p.click('[data-act=copySplit]'); await p.waitForSelector('.toast.on');
    assert.match(await p.evaluate(() => navigator.clipboard.readText()), /White brick loft[\s\S]*\$1,900[\s\S]*\$150/); await way(p, 'homes'); assert.match(await p.innerText('[data-way=homes]'), /duplex[\s\S]*\$260 left[\s\S]*Courtyard[\s\S]*No pets[\s\S]*\$240 left/);
    await p.click('[data-act=back]'); await p.check('.filters [name=pets]'); await home(p, 'loft'); await way(p, 'homes'); assert.doesNotMatch(await p.innerText('[data-way=homes]'), /Courtyard/); await p.click('[data-way=homes] [data-id=duplex]'); assert.match(await answer(p), /\$260 left/); assert.deepEqual(await rows(p), []);
  });
  await t.test('short on cash: a suspicious listing never gets help paying for it', async () => {
    const p = await visit('bramble', { ...mine, cash: '2100', mine: [{ ...found, rent: 1500, deposit: 300, fee: 0 }] }); await home(p, 'cottage'); assert.match(await answer(p), /\$100 short/); assert.deepEqual(await rows(p), ['homes']);
  });
  await t.test('short on cash: works from the keyboard', async () => {
    const p = await visit('bramble', { ...mine, cash: '4000' }); await home(p, 'loft'); await p.focus('#cash'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); assert.deepEqual(await rows(p), ['split*', 'save', 'homes']); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'copySplit');
  });

  const flight = async (p, m) => { await p.click('#tab-pay'); await p.click('[data-act=shop][data-id=' + await p.getAttribute('.shops button:has-text("Skiff Airways")', 'data-id') + ']'); if (m) await p.check(`[name=months][value="${m}"]`); }, says = p => p.innerText('.real');
  await t.test('pay it off later: the flight gives each answer, and the cheapest card is marked', async () => {
    const p = await visit('briar'); await flight(p); assert.equal(await says(p), 'With Harbor, you’d come out $4.68 ahead.'); assert.match(await p.innerText('.rank >> nth=0'), /Harbor\s+Best fit/);
    await p.check('[name=months][value="3"]'); assert.equal(await says(p), 'With Harbor, it would cost you about $5.32 extra.'); assert.match(await p.innerText('.rank >> nth=0'), /Nightjar\s+Costs least/);
    await p.check('[name=use][value=nightjar]'); assert.equal(await says(p), 'With Nightjar, it would cost you about $1.81 extra.');
    await p.check('[name=use][value=harbor]'); await p.check('[name=months][value="12"]'); assert.equal(await says(p), 'With Harbor, it would cost you about $27.83 extra.'); assert.match(await p.innerText('.rank >> nth=0'), /Harbor\s+Costs least/);
    await p.check('[name=months][value="0"]'); await p.check('[name=use][value=nightjar]'); assert.equal(await says(p), 'With Nightjar, you’d come out about $5.33 ahead.'); assert.deepEqual(p.errors, []);
  });
  await t.test('pay it off later: odd amounts, a tab change, and a new shop starts on the next bill', async () => {
    const p = await visit('briar'); await flight(p, 3); const amount = '[data-shop=amount]';
    for (const n of ['', '0', '-5']) { await p.fill(amount, n); assert.equal(await p.locator('.real').count(), 0); assert.ok(await p.isDisabled('[data-act=tap]')); }
    await p.fill(amount, '99999'); assert.equal(await p.locator('.real').count(), 0); assert.match(await p.innerText('#options h3'), /No card has room/);
    await p.fill(amount, '0.01'); assert.match(await says(p), /nothing extra/); await p.fill(amount, '2500'); assert.doesNotMatch(await p.innerText('.rank >> nth=0'), /Harbor/);
    await p.fill(amount, '312'); assert.match(await says(p), /Nightjar.*\$1\.81 extra/); await p.click('#tab-dates'); await p.click('#tab-pay'); assert.ok(await p.isChecked('[name=months][value="3"]')); assert.match(await says(p), /\$1\.81 extra/);
    await p.click('[data-act=shops]'); await p.click('[data-id=market]'); assert.ok(await p.isChecked('[name=months][value="0"]')); assert.deepEqual(p.errors, []);
  });
  await t.test('pay it off later: paying records only the purchase and its reward, and undo restores both', async () => {
    const p = await visit('briar', wallet); await shopFor(p, '33.33'); await p.check('[name=months][value="12"]'); await p.check('[name=use][value=a]'); await p.click('[data-act=tap]');
    const a = (await stored(p, 'briar')).cards[0]; assert.deepEqual([a.balance, a.earned], [133.43, 1.9]);
    await undo(p); assert.deepEqual(await stored(p, 'briar'), wallet); assert.ok(await p.isChecked('[name=months][value="12"]')); assert.deepEqual(p.errors, []);
  });
  await t.test('pay it off later: works from the keyboard, keeps focus, and is announced', async () => {
    const p = await visit('briar'); await flight(p); await p.focus('[name=months][value="0"]'); await p.keyboard.press('ArrowRight');
    assert.equal(await p.evaluate(() => document.activeElement.value), '3'); assert.match(await says(p), /\$5\.32 extra/); await p.keyboard.press('ArrowRight'); assert.match(await says(p), /\$27\.83 extra/);
    assert.ok(await p.evaluate(() => document.querySelector('.real').closest('[aria-live=polite]'))); assert.equal(await p.innerText('.spread legend'), 'When would you pay it off?');
  });

  const recording = async () => {
    const p = await visit('polish');
    await p.addInitScript(() => {
      const Native = window.Audio;
      window.Audio = class extends Native { constructor(...args) { super(...args); window.audioProbe = this; } };
    });
    await p.reload(); await p.waitForFunction(() => audioProbe.duration > 40);
    return p;
  };
  const position = p => p.evaluate(() => audioProbe.currentTime);
  const choose = (p, i) => p.click('[data-key=n' + i + ']');
  await t.test('Moment: every matched note cues its first line and announces its time silently', async () => {
    const p = await recording();
    for (let i = 0; i < await p.locator('[data-act=pick]').count(); i++) {
      const before = await position(p); await choose(p, i);
      const target = await p.evaluate(() => {
        const line = document.querySelector('.line.hit'), box = document.querySelector('.script');
        if (!line) return null;
        const r = line.getBoundingClientRect(), b = box.getBoundingClientRect();
        return { time: Samples.cues[+line.dataset.i][0], visible: r.top >= b.top - 1 && r.bottom <= b.bottom + 1 };
      });
      assert.ok(await p.evaluate(() => audioProbe.paused));
      if (!target) { assert.equal(await position(p), before); assert.equal(await p.locator('.moment').count(), 0); continue; }
      assert.ok(Math.abs(await position(p) - target.time) < .5 && target.visible);
      assert.ok(Math.abs(Number(await p.inputValue('#seek')) - target.time) < .5);
      assert.equal(await p.innerText('.moment'), 'Said at ' + await p.innerText('#clock'));
      assert.equal(await p.getAttribute('[data-act=pick][aria-expanded=true]', 'aria-describedby'), 'moment');
    }
  });
  await t.test('Moment: selecting while playing neither jumps nor stops, Hear still plays the excerpt', async () => {
    const p = await recording(); await choose(p, 1); assert.ok(await position(p) > 12);
    await p.click('.player .go'); await p.waitForFunction(() => !audioProbe.paused); const before = await position(p);
    await choose(p, 4); assert.ok(await p.evaluate(() => !audioProbe.paused));
    assert.ok(Math.abs(await position(p) - before) < 2); await p.click('[data-act=hear]');
    await p.waitForFunction(() => audioProbe.currentTime > 38); assert.deepEqual(p.errors, []);
  });
  await t.test('Moment: keyboard selection and Space work without autoplay at four widths', async () => {
    const p = await recording();
    for (const width of [320, 390, 768, 1366]) {
      await p.setViewportSize({ width, height: 880 }); await p.focus('[data-key=n0]');
      for (let j = 0; j < 10 && !(await p.evaluate(() => document.activeElement.dataset.key === 'n1')); j++) await p.keyboard.press('Tab');
      await p.keyboard.press('Enter'); assert.equal(await p.innerText('.moment'), 'Said at 0:13');
      assert.ok(await p.evaluate(() => audioProbe.paused && document.documentElement.scrollWidth <= innerWidth));
      await p.keyboard.press('Space'); await p.waitForFunction(() => !audioProbe.paused && audioProbe.currentTime >= 13);
      await p.keyboard.press('Space'); await p.waitForFunction(() => audioProbe.paused);
    }
  });
  await t.test('Moment: no match, missing recording and untimed text never fabricate a time', async () => {
    const p = await recording(); await choose(p, 1); const first = await position(p); assert.ok(first > 13);
    await choose(p, 5); assert.equal(await position(p), first); assert.ok(!await p.isVisible('.moment'));
    await own(p); await choose(p, 0); assert.ok(!await p.isVisible('.moment') && !await p.isVisible('#seek'));
    await p.click('[data-act=back]'); await p.fill('#script', talk.replace(/\[\d\d:\d\d\] /g, ''));
    const file = p.waitForEvent('filechooser'); await p.click('[data-act=record]'); await (await file).setFiles(path.join(root, 'assets/products/audio/meeting.mp3'));
    await p.click('[data-act=check]'); await choose(p, 1); assert.ok(!await p.isVisible('.moment')); assert.equal(await position(p), 0);
  });
  await t.test('Moment: imported WebVTT cues the local file, and a tour restores the position', async () => {
    const p = await recording(); await p.click('[data-act=back]'); await p.fill('#notes', 'Luis will bring the tall ladder.');
    const file = p.waitForEvent('filechooser'); await p.click('[data-key=f2]');
    await (await file).setFiles({ name: 'sample.vtt', mimeType: 'text/vtt', buffer: Buffer.from('WEBVTT\n\n00:00:06.000 --> 00:00:09.000\nLuis: I will bring the tall ladder.\n') });
    await p.waitForFunction(() => document.querySelector('#script').value.includes('WEBVTT'));
    const local = p.waitForEvent('filechooser'); await p.click('[data-act=record]'); await (await local).setFiles(path.join(root, 'assets/products/audio/meeting.mp3'));
    await p.click('[data-act=check]'); await p.waitForFunction(() => audioProbe.readyState >= 1); await choose(p, 0);
    assert.ok(Math.abs(await position(p) - 6) < .5); assert.equal(await p.innerText('.moment'), 'Said at 0:06');
    await p.click('[data-tour] >> nth=0'); await p.keyboard.press('Escape');
    await p.waitForFunction(() => audioProbe.readyState >= 1 && Math.abs(audioProbe.currentTime - 6) < .5);
    assert.equal(await p.innerText('.moment'), 'Said at 0:06'); assert.ok(await p.evaluate(() => audioProbe.paused));
  });

  await t.test('Reason: explain the sample flight and recompute the recommendation when terms change', async () => {
    const p = await visit('briar'); await flight(p);
    const reason = () => p.textContent('.pick-reason', { timeout: 1000 });
    assert.match(await reason(), /Harbor.*balance.*Nightjar.*\$12\.48.*\$7\.15/);
    await p.check('[name=months][value="3"]'); assert.match(await reason(), /Nightjar.*interest/i);
    await p.check('[name=use][value=harbor]'); assert.match(await reason(), /Nightjar/);
    await p.check('[name=months][value="12"]'); assert.match(await reason(), /Harbor/);
    await p.fill('[data-shop=amount]', '0'); assert.equal(await p.locator('.pick-reason').count(), 0);
    await p.fill('[data-shop=amount]', '99999'); assert.ok(!await p.isVisible('.pick-reason')); assert.deepEqual(p.errors, []);
  });

  await t.test('Pins: hover and keyboard focus link the same home in both directions without opening it', async () => {
    const p = await visit('bramble'); await p.click('#tab-find');
    const row = '.listing[data-id=duplex]', pin = '.pin[data-id=duplex]';
    await p.hover(row + ' .open'); assert.ok(await p.isVisible(pin + '.linked'));
    await p.hover('.filters'); assert.ok(!await p.isVisible('.pin.linked'));
    await p.focus(pin); assert.ok(await p.isVisible(row + '.linked')); assert.ok(!await p.isVisible('.panel [data-act=back]'));
    await p.keyboard.press('Enter'); assert.ok(await p.isVisible(pin + '.on')); assert.equal(await p.getAttribute(pin, 'aria-current'), 'true');
    const detail = await p.innerText('.panel h2'); await p.click('.panel [data-act=back]');
    await p.focus(row + ' .open'); assert.ok(await p.isVisible(pin + '.linked')); await p.keyboard.press('Enter');
    assert.equal(await p.innerText('.panel h2'), detail); assert.ok(await p.isVisible('.credit')); assert.deepEqual(p.errors, []);
  });

  await t.test('Search: find transcript lines, wrap in either direction and clear without seeking or losing the note', async () => {
    const p = await recording(); await choose(p, 1); const before = await position(p);
    await p.fill('#findLine', 'PERMIT', { timeout: 1000 }); assert.equal(await p.innerText('#matches'), '1 of 3');
    const active = () => p.getAttribute('.line.search-current', 'data-i');
    const first = await active(); await p.press('#findLine', 'Shift+Enter'); assert.equal(await p.innerText('#matches'), '3 of 3');
    assert.notEqual(await active(), first); await p.press('#findLine', 'Enter'); assert.equal(await active(), first);
    await p.click('[aria-label="Next match"]'); assert.equal(await p.innerText('#matches'), '2 of 3');
    await p.fill('#findLine', '<img src=x>'); assert.equal(await p.innerText('#matches'), 'No matches'); assert.ok(!await p.isVisible('.script img'));
    await p.fill('#findLine', 'county'); await p.press('#findLine', 'Escape'); assert.equal(await p.inputValue('#findLine'), '');
    assert.equal(await p.locator('.line.search-current').count(), 0); assert.equal(await position(p), before);
    assert.ok(await p.evaluate(() => audioProbe.paused)); assert.ok(await p.isVisible('[data-key=n1][aria-expanded=true]'));
    await own(p); await p.fill('#findLine','ladder'); assert.equal(await p.innerText('#matches'), '1 of 1');
    await p.reload(); assert.equal(await p.inputValue('#findLine'), ''); assert.deepEqual(p.errors, []);
  });

  await t.test('Controls: shared navigation and touch controls have a visible focus ring and room to tap', async () => {
    for (const name of ['bramble', 'polish', 'briar']) {
      const p = await visit(name);
      for (const width of [320, 390, 768, 1366]) {
        await p.setViewportSize({ width, height: 860 });
        const small = await p.evaluate(() => [...document.querySelectorAll('.site nav a,#reset,.btn,[data-tour],.pin,.tabs button,.player button,#seek')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 44).map(e => e.id || e.className));
        assert.deepEqual(small, [], name + ' at ' + width);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
      assert.ok(await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'));
      assert.deepEqual(p.errors, []); await p.context().close();
    }
  });
  await t.test('Controls: destructive dialogs describe the consequence and Escape returns to the opener', async () => {
    const p = await visit('polish'); await own(p); await p.click('#reset'); await p.waitForSelector('#erase[open]');
    assert.ok(await p.evaluate(() => document.getElementById(document.querySelector('#erase').getAttribute('aria-describedby'))?.textContent.includes('removes')));
    await p.keyboard.press('Escape'); assert.equal(await p.evaluate(() => document.activeElement.id), 'reset');
    assert.ok(await p.isVisible('[data-act=pick]'));
  });

  await t.test('Showcase: example gallery follows the hero and each local preview can be replayed', async () => {
    const p = await visit('index');
    assert.equal(await p.locator('.hero a[href="#example-work"]').count(), 1);
    assert.equal(await p.locator('.hero + #example-work').count(), 1);
    for (const path of ['index', 'work']) {
      if (path === 'work') await p.goto(base + '/work');
      for (const app of ['polish', 'bramble', 'briar']) {
        const scene = p.locator('.example-' + app);
        await scene.locator('[data-preview]').click();
        assert.equal(await scene.getAttribute('data-frame'), '1');
        await scene.locator('[data-preview]').click();
        assert.equal(await scene.getAttribute('data-frame'), '0');
      }
    }
    assert.deepEqual(p.errors, []);
  });
  await t.test('Briar: cheapest and selected stay distinct and the timeline responds to payments', async () => {
    const p = await visit('briar');
    await p.click('#tab-pay'); await p.click('[data-id=air]'); await p.check('[name=months][value="3"]');
    assert.equal(await p.locator('.rank .chosen').count(), 1);
    assert.match(await p.innerText('.rank:has(.chosen)'), /Harbor/);
    await p.click('[data-act=best]');
    assert.match(await p.innerText('.paynow'), /Nightjar/);
    await p.click('#tab-payoff');
    const before = await p.getAttribute('.projection','aria-label');
    await p.press('#extra','End');
    assert.notEqual(await p.getAttribute('.projection','aria-label'), before);
    assert.deepEqual(p.errors, []);
  });
  await t.test('Bramble: no pin or Work label covers another on the initial map', async () => {
    const p = await visit('bramble');
    for (const width of [320,390,768,1366]) {
      await p.setViewportSize({width,height:844});
      await p.reload(); await p.waitForSelector('.pin'); await p.waitForTimeout(320);
      const collisions = await p.evaluate(() => {
        const marks = [...document.querySelectorAll('.pins > *')].filter(x => getComputedStyle(x).visibility !== 'hidden');
        const boxes = marks.map(m => m.getBoundingClientRect());
        return [marks.length, boxes.some((a,i) => boxes.slice(i+1).some(b => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom))];
      });
      assert.deepEqual(collisions, [9,false], 'map at ' + width);
    }
  });
  await t.test('Bramble: keyboard gallery, return focus and saved budget workspace', async () => {
    const p = await visit('bramble');
    await p.click('.listing[data-id=duplex] .open');
    assert.equal(await p.locator('[data-act=expand]').count(), 1);
    await p.click('[data-act=expand]');
    const photo = await p.getAttribute('#roomViewer img','src');
    await p.keyboard.press('ArrowRight');
    assert.notEqual(await p.getAttribute('#roomViewer img','src'), photo);
    await p.keyboard.press('Escape'); assert.ok(await p.locator('[data-act=expand]').evaluate(el => document.activeElement === el));
    await p.fill('#cash','4000'); await p.click('.panel .heart'); await p.click('.panel [data-act=back]');
    await p.click('.listing[data-id=loft] .heart'); await p.click('[data-act=saved]');
    assert.match(await p.innerText('.budget-list'), /\$260 left/);
    assert.match(await p.innerText('.budget-list'), /\$150 short/);
    await p.fill('#savedCash','4150'); assert.match(await p.innerText('.budget-list'), /Nothing left/);
    await p.reload(); await p.click('[data-act=saved]'); assert.equal(await p.inputValue('#savedCash'), '4150');
    await p.click('.budget-row [data-id=loft].link');
    await p.click('.panel [data-act=back]');
    assert.ok(await p.isVisible('#savedCash'));
    await p.click('.panel [data-act=back]');
    assert.equal(await p.locator('.homes .listing').count(), 8);
    assert.deepEqual(p.errors, []);
  });
  await t.test('Polish: preserve search position through note changes and clear it on reset', async () => {
    const p = await visit('polish');
    await p.fill('#findLine','permit'); await p.press('#findLine','Enter');
    await p.click('[data-key=n1]'); await p.click('[data-key=n0]');
    assert.equal(await p.inputValue('#findLine'),'permit');
    assert.equal(await p.innerText('#matches'),'2 of 3');
    await p.click('#reset'); assert.equal(await p.inputValue('#findLine'),'');
  });
  await t.test('Polish: waveform cue is silent, player follows on phones, summary reflects edits', async () => {
    const p = await visit('polish'); await p.setViewportSize({width:390,height:844});
    assert.ok(await p.locator('.wave-cues button').count() > 1);
    await p.click('.wave-cues [data-n="1"]');
    assert.equal(await p.innerText('#clock'),'0:13'); assert.ok(!await p.isVisible('.player.on'));
    await p.locator('[data-key=n1]').evaluate(e=>e.scrollIntoView({block:'center'}));
    await p.waitForTimeout(160);
    const b = await p.locator('.player').boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= 844);
    await p.click('[data-key=n0]'); await p.click('[data-act=edit]'); await p.fill('#edit','Check the permit on Friday.');
    await p.click('[data-act=save]'); assert.match(await p.innerText('.final li.revised'),/Check the permit on Friday/);
    assert.deepEqual(p.errors, []);
  });

  await t.test('Portfolio: Home and Work lead to all three working prototypes and their tours', async () => {
    const p = await visit('work');
    for (const page of ['index', 'work']) {
      await p.goto(base + '/' + page);
      const area = page === 'work' ? '#work' : '#example-work';
      for (const name of ['briar', 'bramble', 'polish']) {
        const open = p.locator(area + ' a[href="/' + name + '"]').first();
        assert.ok(await open.isVisible(), page+' links to '+name);
        if (page === 'work') assert.ok(await p.isVisible(area + ' a[href="/' + name + '#demo"]'));
        await open.click(); await p.waitForSelector('#app'); assert.ok(await p.isVisible('a[href="/work"]'));
        await p.goBack();
      }
      for (const width of [320,390,768,1366]) {
        await p.setViewportSize({width,height:900}); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      assert.deepEqual(p.errors, []);
    }
  });
  await t.test('Portfolio: a shared Polish demo link cannot initiate audio on page load', async () => {
    const p = await visit('polish');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.addInitScript(() => { window.playAttempts = 0; HTMLMediaElement.prototype.play = () => { window.playAttempts++; return Promise.reject(new Error('Test only')); }; });
    await p.goto(base + '/polish?example=1#demo'); await p.waitForSelector('.dock:not([hidden])'); await p.waitForTimeout(450);
    assert.equal(await p.evaluate(() => window.playAttempts), 0);
    await p.keyboard.press('Escape'); await p.click('[data-tour] >> nth=0'); await p.waitForFunction(() => window.playAttempts > 0); await p.keyboard.press('Escape');
  });

  const topOf = (p, selector) => p.locator(selector).first().evaluate(e => e.getBoundingClientRect().top);
  const narrow = (p, width = 390) => p.setViewportSize({ width, height: 844 });
  await t.test('Visitor: free review and apps precede media and the sample call opens directly', async () => {
    const p = await visit('index');
    for (const w of [320, 390, 1366]) {
      await narrow(p, w);
      const links = p.locator('.hero-actions').first().locator('a');
      assert.match(await links.first().innerText(), /free business review/i);
      assert.equal(await links.first().getAttribute('href'), '/contact?topic=fresh-eyes');
      assert.match(await links.nth(1).innerText(), /Try our three apps/);
      const box = await links.nth(1).boundingBox();
      assert.ok(box.y + box.height <= Math.min(844, await topOf(p, '.studio-preview')));
      assert.ok(await p.isVisible('.hero-copy [href="/try"]'));
    }
    await p.click('.hero-examples');
    assert.deepEqual(await p.locator('#example-work .example-index a').allTextContents(), ['Polish','Bramble','Briar']);
    for (const id of ['polish','bramble','briar']) assert.equal(await p.locator('#sample-'+id).count(), 1);
  });
  await t.test('Visitor: Work offers meaningful jumps and a first-screen Try action on phones', async () => {
    const p = await visit('work');
    assert.deepEqual(await p.locator('.example-index a').allTextContents(), ['Meeting notes','Rental search','Card costs']);
    for (const w of [320,390,768,1366]) {
      await narrow(p,w);
      const b = await p.locator('#polish .example-actions a').first().boundingBox();
      assert.ok(b.y + b.height <= 844, w + ' Try Polish fits the opening screen');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  });
  await t.test('Visitor: next links follow Work and finish at the gallery', async () => {
    const p = await visit('polish');
    for (const dest of ['/bramble','/briar','/work']) {
      const link = p.locator('nav.next a').last();
      assert.equal(await link.getAttribute('href'), dest);
      await link.click();
      assert.equal(new URL(p.url()).pathname, dest);
    }
  });
  for (const name of ['Polish','Bramble','Briar']) await t.test('Visitor: '+name+' business inquiry is distinct from availability', async () => {
    const p = await visit(name.toLowerCase());
    const biz = p.locator('.biz .pitch a').first();
    assert.equal(await biz.innerText(), 'Discuss a similar project');
    await biz.click(); await p.waitForLoadState("domcontentloaded");
    const purpose = { Polish:'a review tool for drafts', Bramble:'a customer progress portal', Briar:'a due-date tracker' };
    assert.equal((await p.inputValue('#details')).trim(), 'I’d like to build '+purpose[name]+' like '+name+' for my business.');
    assert.equal(await p.locator('[name=mainfix]:checked').inputValue(), 'App or customer portal');
    await p.fill('#details','Our own project');
    await p.click('#moreServices');
    await p.locator('[name=mainfix]').first().check();
    assert.equal(await p.inputValue('#details'),'Our own project');
    await p.goBack(); await p.click('a.product-updates'); await p.waitForLoadState('domcontentloaded');
    assert.equal((await p.inputValue('#details')).trim(),'Please tell me when '+name+' is ready.');
    assert.deepEqual(p.errors, []);
  });
  await t.test('Visitor: the Friday cue and mobile note show the actual condition without autoplay', async () => {
    const p = await recording(); await narrow(p,320);
    await p.click('[data-key=cue1]'); assert.equal(await p.innerText('#clock'),'0:13');
    await p.click('[data-key=cue0]');
    assert.equal(await p.innerText('#moment'),'Said at 0:06');
    assert.match(await p.innerText('.line.hit >> nth=0'), /if the permit clears/);
    assert.ok(Math.abs(await position(p)-6.34)<0.1);
    assert.match(await p.innerText('.current-note'),/job starts Friday.*permit clears/s);
    assert.ok(await p.evaluate(() => audioProbe.paused));
    await p.click('[data-act=context]'); assert.ok(Math.abs(await position(p)-1.21)<0.1);
    assert.ok(await p.evaluate(() => audioProbe.paused));
    await p.click('[data-act=hear]');
    await p.waitForFunction(() => !audioProbe.paused && audioProbe.currentTime >= 6);
  });
  await t.test('Visitor: sample rental comparison changes neither saved homes nor the current search', async () => {
    const p = await visit('bramble'); await narrow(p);
    assert.ok(await p.isVisible('#compareSample'));
    await p.click('.listing[data-id=loft] .heart'); await p.selectOption('.filters [name=max]', '2500');
    const previous = await stored(p,'bramble');
    await p.click('#compareSample');
    assert.match(await p.innerText('#sampleComparison'),/\$260 left.*\$150 short/s);
    await p.fill('#sampleCash','4150'); assert.match(await p.innerText('#sampleComparison'),/Nothing left/);
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.activeElement.id),'compareSample');
    assert.deepEqual(await stored(p,'bramble'),previous);
    assert.equal(await p.inputValue('.filters [name=max]'),'2500');
    assert.ok(await p.isVisible('.listing[data-id=loft]'));
  });
  await t.test('Visitor: phone map and list shortcuts preserve the open home and selected photo', async () => {
    const p = await visit('bramble'); await narrow(p,320);
    assert.ok(await p.isVisible('.map-switch'));
    await p.click('.pin[data-id=duplex]');
    await p.click('.thumbs button >> nth=1');
    const photo = await p.getAttribute('#shot img','src');
    await p.click('[data-jump=map]'); await p.click('[data-jump=list]');
    assert.equal(await p.getAttribute('#shot img','src'),photo);
    assert.ok(await p.locator('[data-jump=list]').evaluate(e => {
      const r = e.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width/2, r.bottom - 4) === e;
    }));
    assert.match(await p.innerText('.panel'),/Sunny half of a duplex/);
    assert.ok(await topOf(p,'.panel') >= 40 && await topOf(p,'.panel') < 110);
  });
  await t.test('Visitor: wallet is first and has no inner scroll or covered switch on narrow screens', async () => {
    for (const width of [320,390]) {
      const p = await visit('briar'); await narrow(p,width);
      assert.ok(await topOf(p,'.wallet') < await topOf(p,'.steps'));
      assert.ok(await topOf(p,'.wallet') < 650);
      await flight(p,3);
      assert.ok(await p.locator('#view').evaluate(e => e.scrollHeight <= e.clientHeight + 1));
      assert.ok(await p.locator('[data-act=best]').evaluate(e => {
        const r=e.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight && [1,r.height-1].every(y => e.contains(document.elementFromPoint(r.x+r.width/2,r.y+y)));
      }));
      assert.ok(await p.isChecked('[name=use][value=harbor]'));
      await p.click('[data-act=best]'); assert.ok(await p.isChecked('[name=use][value=nightjar]'));
    }
  });
  await t.test('Visitor: sample purchase compares both net costs and recalculates the difference', async () => {
    const p = await visit('briar'); await flight(p,3);
    assert.match(await p.innerText('#options'),/Sample purchase.*Harbor.*\$5\.32.*Nightjar.*\$1\.81.*\$3\.51 less/s);
    await p.fill('[data-shop=amount]','0');
    assert.doesNotMatch(await p.innerText('#options'),/\$3\.51 less/);
  });

  await t.test('Focus: incidental pointer crossings during a scroll do not override keyboard selection', async () => {
    const p = await visit('bramble'); await p.setViewportSize({ width: 390, height: 844 });
    await p.focus('.listing[data-id=duplex] .open');
    await p.locator('.listing[data-id=porch]').dispatchEvent('pointerover', { pointerType: 'mouse' });
    assert.equal(await p.getAttribute('.pin.linked','data-id'), 'duplex');
    await p.hover('.listing[data-id=porch] .open'); assert.equal(await p.getAttribute('.pin.linked','data-id'), 'porch');
    await p.focus('.pin[data-id=duplex]'); assert.equal(await p.getAttribute('.listing.linked','data-id'), 'duplex');
  });

  await t.test('Briar: resume the flight, reject fractional cents, then undo the purchase across reload', async () => {
    const p = await visit('briar'), amount = '[data-shop=amount]';
    await narrow(p, 320); await p.click('#tryFlight');
    assert.match(await p.innerText('#options'), /\$3\.51 less/);
    await p.fill(amount, '12.999');
    assert.equal(await p.getAttribute(amount, 'aria-invalid'), 'true');
    assert.ok(await p.isDisabled('[data-act=tap]'));
    await p.fill(amount, '21.01'); await p.click('#tab-dates'); await p.click('#tryFlight');
    assert.equal(await p.inputValue(amount), '21.01');
    await p.click('[data-act=tap]');
    const after = await stored(p, 'briar');
    await undo(p); await p.reload();
    const before = await stored(p, 'briar');
    const total = w => w.cards.reduce((sum, card) => sum + Math.round(card.balance * 100), 0);
    assert.equal(total(after) - total(before), 2101);
    assert.deepEqual(p.errors, []);
  });

  await t.test('Briar: Escape cancels both removing the selected card and resetting the wallet', async () => {
    const p = await visit('briar', wallet);
    await edit(p, 'a'); await p.click('#cardDialog [data-act=remove]');
    assert.ok(await p.isVisible('#walletConfirm')); await p.keyboard.press('Escape');
    if (await p.isVisible('#cardDialog')) await p.keyboard.press('Escape');
    await p.click('#reset'); assert.ok(await p.isVisible('#walletConfirm')); await p.keyboard.press('Escape');
    assert.deepEqual(await stored(p, 'briar'), wallet);
    assert.deepEqual(p.errors, []);
  });

  await t.test('Bramble: preview savings independently, restore the last valid cash and rent', async () => {
    const p = await visit('bramble'); await narrow(p);
    await p.click('#compareSample'); await p.fill('#sampleWeekly', '25');
    assert.match(await p.innerText('.saving-time'), /6 weeks/);
    await p.click('[data-preview=loft]'); await p.fill('#cash', '4000'); await p.fill('#cash', '-1');
    assert.equal(await p.getAttribute('#cash', 'aria-invalid'), 'true');
    assert.equal((await stored(p, 'bramble')).cash, '4000');
    await p.locator('#cash').blur(); assert.equal(await p.inputValue('#cash'), '4000');
    await p.click('#tab-plan');
    const rent = p.locator('[data-plan=rent]'), prior = await rent.inputValue();
    await rent.fill('12.999'); await rent.blur();
    assert.equal(await rent.inputValue(), prior);
    await p.reload(); assert.equal((await stored(p, 'bramble')).cash, '4000');
    assert.deepEqual(p.errors, []);
  });

  await t.test('Bramble: unfinished tasks and lease text survive navigation and cancelled replacement in memory', async () => {
    const p = await visit('bramble'), title = 'Reserve the freight elevator', leaseDraft = 'Private landlord notes';
    await p.click('#tab-plan'); await p.fill('#addTask input', title);
    await p.click('#tab-lease'); await p.fill('#leaseText', leaseDraft);
    await p.click('#reset'); await p.keyboard.press('Escape');
    assert.equal(await p.inputValue('#leaseText'), leaseDraft);
    await pick(p, 'duplex'); assert.match(await p.innerText('#replace'), /unfinished task.*lease/);
    await p.keyboard.press('Escape'); await p.click('#tab-plan');
    assert.equal(await p.inputValue('#addTask input'), title);
    await p.click('#tab-lease'); assert.equal(await p.inputValue('#leaseText'), leaseDraft);
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /freight elevator|Private landlord/);
    assert.deepEqual(p.errors, []);
  });

  await t.test('Storage: failed writes cannot be presented as a saved wallet or rental search', async () => {
    for (const name of ['briar', 'bramble']) {
      const p = await visit(name);
      await p.addInitScript(() => { Storage.prototype.setItem = () => { throw Error('quota'); }; });
      await p.reload();
      if (name === 'briar') { await p.click('#tryFlight'); await p.click('[data-act=tap]'); }
      else await p.click('.listing[data-id=loft] .heart');
      assert.match(await p.innerText('#dataLabel'), /Not saved/);
      assert.equal(await stored(p, name), null);
      assert.deepEqual(p.errors, []);
    }
  });

  await t.test('Polish: draft survives note switches, the tour, and cancelling discard and reset', async () => {
    const p = await visit('polish'), draft = 'Friday depends on the permit.';
    await narrow(p); await p.click('#tryFriday'); assert.match(await p.innerText('#moment'), /0:06/);
    await p.click('[data-act=edit]'); await p.fill('#edit', draft);
    await p.click('[data-key=n2]'); assert.ok(await p.isDisabled('[data-act=copy]'));
    await p.click('[data-act=back]'); assert.equal(await p.inputValue('#edit'), draft);
    await p.click('[data-tour] >> nth=0'); await p.keyboard.press('Escape');
    await p.click('[data-act=cancel]'); await p.keyboard.press('Escape');
    await p.click('#reset'); await p.keyboard.press('Escape');
    assert.equal(await p.inputValue('#edit'), draft);
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /Friday depends/);
    assert.deepEqual(p.errors, []);
  });

  await t.test('Polish: copied notes preserve disputes without button labels, correction and undo recheck evidence', async () => {
    const p = await visit('polish');
    await p.evaluate(() => { Kit.copy = async text => { window.copied = text; return true; }; });
    await p.click('[data-act=back]'); await p.fill('#notes', 'The repair will cost $900.');
    await p.fill('#script', '[00:05] Dana: The repair will cost $500.\n[00:11] Luis: The truck will cost $900.');
    await p.click('[data-act=check]'); await p.click('[data-act=keep]'); await p.click('[data-act=copy]');
    assert.equal((await p.evaluate(() => window.copied)).trim(), '- The repair will cost $900. [check]');
    await p.click('.check-again'); await p.click('[data-act=undo]'); await p.click('[data-act=edit]');
    await p.fill('#edit', 'The repair will cost $500.'); await p.click('[data-act=save]');
    assert.doesNotMatch(await p.innerText('.final li'), /\[check\]/);
    await p.click('[data-act=undo]'); assert.match(await p.innerText('.final li'), /\[check\]/);
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /truck|repair/);
    assert.deepEqual(p.errors, []);
  });

  await t.test('Briar: reward, receipt and saved earnings agree on half cents and a penny due stays visible', async () => {
    const p = await visit('briar'); await flight(p);
    await p.fill('[data-shop=amount]', '19'); assert.match(await says(p), /\$0\.29 ahead/);
    await p.fill('[data-shop=amount]', '5'); await p.click('[data-act=tap]');
    assert.match(await p.innerText('.paid-ok'), /\$0\.08/);
    await p.click('[data-act=see]'); assert.match(await p.innerText('.trio'), /\$18\.28/);
    await p.fill('#payCard input', '420.99'); await p.click('#payCard button');
    await p.click('#tab-dates'); assert.match(await p.innerText('#view'), /\$0\.01 minimum · \$0\.01 balance/);
    assert.deepEqual(p.errors, []);
  });

  await t.test('Briar: an existing rewards note stays editable beside cash back rates', async () => {
    const data = structuredClone(wallet); data.cards[0].rewards = '2 miles per dollar';
    const p = await visit('briar', data); await edit(p, 'a');
    assert.equal(await p.inputValue('[name=rewards]'), '2 miles per dollar');
    await p.fill('[name=rewards]', 'Miles <bonus>'); await save(p);
    assert.match(await p.innerText('#view'), /Miles <bonus>/);
    await p.reload(); await edit(p, 'a');
    assert.equal(await p.inputValue('[name=rewards]'), 'Miles <bonus>');
    assert.deepEqual(await rates(p, 'a'), data.cards[0].rates);
    assert.deepEqual(p.errors, []);
  });

  await t.test('Bramble: removing a custom home through Saved also offers undo', async () => {
    const p = await visit('bramble', search); await narrow(p);
    await p.click('[data-act=saved]'); await p.click('.budget-row [data-id=m1].link');
    await p.click('[data-act=drop]'); await p.click('#replace [value=replace]');
    await undo(p);
    const restored = await stored(p, 'bramble');
    assert.deepEqual(restored.mine, search.mine); assert.deepEqual(restored.saved, search.saved);
    assert.ok(await p.isVisible('.budget-row [data-id=m1].link'));
    assert.deepEqual(p.errors, []);
  });

  await t.test('Phone: receipt, undo, rental details, move plan and warning open in the viewport', async () => {
    const visible = async (p, selector) => {
      const y = await topOf(p, selector);
      assert.ok(y >= 0 && y < 740, selector + ' at ' + y);
    };
    const p = await visit('briar'); await narrow(p);
    await p.click('#tryFlight'); await p.click('[data-act=best]'); await p.click('[data-act=tap]');
    await visible(p, '.paid-ok h2'); await undo(p); await visible(p, '[data-shop=amount]');
    const q = await visit('bramble'); await narrow(q);
    await q.click('.listing[data-id=cottage] .open'); await visible(q, '.panel [data-act=back]');
    await q.click('.panel [data-act=ask]'); await q.click('.panel [data-act=check]');
    await visible(q, '#verdict h2');
    await pick(q, 'loft'); await visible(q, '#view h2');
    assert.deepEqual([...p.errors, ...q.errors], []);
  });

  await t.test('Tours: personal shortcuts and reset wait for the original session to return', async () => {
    for (const [name, shortcut] of [['briar', '#tryFlight'], ['bramble', '#compareSample'], ['polish', '#tryFriday']]) {
      const p = await visit(name);
      if (name === 'briar') { await p.click('#tab-payoff'); await p.press('#extra', 'ArrowRight'); }
      const saved = await stored(p, name);
      await p.click('[data-tour] >> nth=0');
      assert.ok(await p.isDisabled('#reset')); assert.ok(await p.isDisabled(shortcut));
      await p.keyboard.press('Escape');
      assert.ok(!(await p.isVisible('dialog[open]')));
      assert.ok(await p.isEnabled('#reset')); assert.ok(await p.isEnabled(shortcut));
      assert.deepEqual(await stored(p, name), saved); assert.deepEqual(p.errors, []);
    }
  });

  await t.test('Bramble: a listing draft survives switching tabs and cancelling discard or reset', async () => {
    const p = await visit('bramble');
    await p.click('[data-act=mine]'); await p.click('[data-act=center]');
    await p.fill('#found [name=name]', 'Ember Court'); await p.fill('#found [name=rent]', '1620');
    await p.click('#tab-plan'); await p.click('#tab-find');
    assert.equal(await p.inputValue('#found [name=name]'), 'Ember Court');
    await p.click('[data-act=discardListing]'); await p.keyboard.press('Escape');
    await p.click('#reset'); await p.keyboard.press('Escape');
    assert.equal(await p.inputValue('#found [name=rent]'), '1620');
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /Ember Court/);
    await p.click('[data-act=discardListing]'); await p.click('#replace [value=replace]');
    await p.waitForSelector('[data-act=mine]'); assert.deepEqual(p.errors, []);
  });

  await t.test('Polish: an old time or a short unsupported amount in an edit remains disputed', async () => {
    const p = await visit('polish');
    for (const edit of ["Next week's meeting moves to 8.", "Next week's meeting moves to 7:30.\nBudget $40,000"]) {
      await p.click('[data-key=n4]'); await p.click('[data-act=edit]');
      await p.fill('#edit', edit); await p.click('[data-act=save]');
      await p.click('[data-key=n4]');
      assert.match(await p.innerText('.why'), edit.includes('Budget') ? /No line in the transcript/ : /note says 8.*7:30/);
      assert.match(await p.innerText('.final li.revised'), /\[check\]/);
      await p.click('[data-act=undo]');
    }
    assert.deepEqual(p.errors, []);
  });

  await t.test('Bramble: a zero deposit still conflicts with a lease requesting $250', async () => {
    const p = await visit('bramble'); await narrow(p, 320);
    await p.click('#tab-plan'); await p.fill('[data-plan=deposit]', '0'); await p.press('[data-plan=deposit]', 'Tab');
    await p.click('#tab-lease'); await p.click('[data-act=read]');
    assert.match(await p.innerText('.mismatch'), /\$250.*plan says \$0/);
    const y = await topOf(p, '.mismatch');
    assert.ok(y >= 0 && y < 600); assert.deepEqual(p.errors, []);
  });

  await t.test('Briar: long nicknames fit at 320px and Escape closes a tour editor before the tour', async () => {
    const data = structuredClone(wallet); data.cards[0].name = 'W'.repeat(24);
    const p = await visit('briar', data); await narrow(p, 320); await shopFor(p, '5');
    assert.match(await p.innerText('.paynow'), /W{24}/);
    assert.ok(await p.locator('.paynow').evaluate(b => b.scrollWidth <= b.clientWidth));
    await p.click('[data-tour] >> nth=0'); await p.waitForSelector('[data-key=card-cedar]');
    await edit(p, 'cedar'); await p.keyboard.press('Escape');
    assert.ok(!await p.isVisible('#cardDialog')); assert.ok(await p.isVisible('.dock-ctl'));
    await p.keyboard.press('Escape'); assert.ok(!await p.isVisible('.dock-ctl'));
    assert.equal(await p.inputValue('[data-shop=amount]'), '5');
    assert.deepEqual(await stored(p, 'briar'), data); assert.deepEqual(p.errors, []);
  });

  await t.test('Undo buttons stay inside a 320px screen after long card or listing names', async () => {
    const card = structuredClone(wallet), homes = structuredClone(search);
    card.cards[0].name = 'W'.repeat(24); homes.mine[0].name = 'W'.repeat(50);
    for (const [name, saved] of [['briar', card], ['bramble', homes]]) {
      const p = await visit(name, saved); await narrow(p, 320);
      if (name === 'briar') { await shopFor(p, '5'); await p.click('[data-act=tap]'); }
      else {
        await p.click('.homes .open[data-id=m1]'); await p.click('[data-act=drop]');
        await p.click('#replace [value=replace]');
      }
      const button = p.locator('.undo.on [data-undo=run]'); await button.waitFor();
      const box = await button.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= 320, name);
      await undo(p); assert.deepEqual(p.errors, []);
    }
  });

  await t.test('Bramble: photo buttons stay inside the listing without starting a guided tour', async () => {
    const p = await visit('bramble'); await narrow(p);
    await p.click('.listing[data-id=duplex] .open'); await p.click('[data-act=expand]');
    const photo = () => p.getAttribute('#roomViewer img', 'src'), first = await photo();
    await p.click('#roomViewer button:has-text("Next")'); assert.notEqual(await photo(), first);
    await p.click('#roomViewer button:has-text("Previous")'); assert.equal(await photo(), first);
    await p.click('#roomViewer [data-close]');
    assert.ok(await p.isVisible('[data-act=expand]'));
    assert.ok(!await p.isVisible('.dock-ctl'));
    assert.deepEqual(p.errors, []);
  });
});
