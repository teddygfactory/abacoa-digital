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
    assert.match(await p.innerText('#replace'), /the message you edited/); await p.click('#replace [value=keep]'); await p.click('#reset'); await p.click('#tab-plan'); assert.equal(await p.inputValue('#message'), 'Mine');
    await p.click('#tab-find'); await p.click('[data-act=got]'); await p.click('#replace [value=replace]'); await p.waitForSelector('#tasks'); assert.match(await p.inputValue('#message'), /Sunny half of a duplex/);
  });
  await t.test('Bramble keeps an unread lease while the page is open, and never saves it', async () => {
    const p = await visit('bramble'); await p.click('#tab-lease'); await p.fill('#leaseText', lease); await p.click('#tab-plan'); await p.click('#tab-lease'); assert.equal(await p.inputValue('#leaseText'), lease);
    assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).includes('1,234')); await p.reload(); await p.click('#tab-lease'); assert.match(await p.inputValue('#leaseText'), /made-up sample/);
  });
  const found = { id: 'm1', mine: true, name: 'Blue door', rent: 1500, deposit: 900, fee: 45, beds: 2, pets: null, x: 1800, y: 2100 }, search = { ...mine, mine: [found, { ...found, id: 'm2', name: 'Red door' }], saved: ['loft', 'm1', 'm2'] };
  await t.test('a removed place comes back exactly, by keyboard, and is announced', async () => {
    const p = await visit('bramble', search); await p.click('.homes .open[data-id=m1]'); await p.focus('[data-act=drop]'); await p.keyboard.press('Enter');
    let s = await stored(p, 'bramble'); assert.deepEqual([s.mine.map(h => h.id), s.saved], [['m2'], ['loft', 'm2']]);
    assert.match(await p.innerText('.undo [role=status]'), /Blue door removed/); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.dataset.undo), 'run');
    await p.waitForTimeout(3200); assert.ok(await p.isVisible('.undo [data-undo=run]')); await p.keyboard.press('Enter');
    s = await stored(p, 'bramble'); assert.deepEqual([s.mine, s.saved], [search.mine, search.saved]); assert.match(await p.innerText('.panel'), /Blue door/); assert.ok(await p.evaluate(() => document.activeElement !== document.body)); assert.ok(!await p.isVisible('.undo [data-undo=run]')); assert.deepEqual(p.errors, []);
  });
  await t.test('undoing from another screen does not disturb it', async () => {
    const p = await visit('bramble', search); await p.click('.homes .open[data-id=m1]'); await p.click('[data-act=drop]'); await p.click('#tab-plan'); await p.click('[data-key=a-power]'); await p.fill('#message', 'Half written'); await undo(p);
    assert.equal(await p.inputValue('#message'), 'Half written'); assert.equal((await stored(p, 'bramble')).mine.length, 2);
  });

  const wallet = { cards: [{ id: 'a', name: 'Aqua', balance: 100.1, limit: 1000, apr: 20, dueDay: 9, min: 25, full: true, earned: 1.23, rates: { all: 2 }, color: 4 }, { id: 'b', name: 'Brick', balance: 40, limit: 900, apr: 22, dueDay: 20, min: 20, full: true, earned: 0, rates: { all: 1 }, color: 5 }], spent: { a: [['Corner store', 12.34, 3, 'other']] }, paid: { 'a:2027-01-09': true }, extra: 150, order: 'small', sample: false };
  const shopFor = async (p, amount) => { await p.click('#tab-pay'); await p.click('[data-id=market]'); await p.fill('[data-shop=amount]', amount); };
  await t.test('a removed Briar card comes back with its history and paid marks', async () => {
    const p = await visit('briar', wallet); await edit(p, 'a'); await p.click('#cardDialog [data-act=remove]'); const gone = await stored(p, 'briar'); assert.deepEqual([gone.cards.map(c => c.id), gone.spent], [['b'], {}]);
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
    for (const [name, saved, act] of [['bramble', search, async p => { await p.tap('.homes .open[data-id=m1]'); await p.tap('[data-act=drop]'); }], ['briar', wallet, async p => { await p.locator('[data-key=card-a]').tap({ position: { x: 20, y: 14 } }); await p.tap('#payCard button'); }]]) {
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
    await p.click('#reset'); assert.equal((await stored(p, 'bramble')).cash, '4000', 'Start over asks first'); await p.click('#reset'); await home(p, 'duplex'); assert.equal(await p.inputValue('#cash'), ''); assert.deepEqual(p.errors, []);
  });
  await t.test('cash to move in: exact, cents, zero, empty and odd amounts', async () => {
    const p = await visit('bramble'); await home(p, 'duplex');
    for (const [cash, says] of [['3740', /covers it, with nothing left/], ['3740.5', /\$0\.50 left/], ['0', /\$3,740 short/], ['-1', /^$/], ['999999', /\$996,259 left/], ['1e30', /^$/], ['', /^$/]]) { await p.fill('#cash', cash); assert.match(await answer(p), says, cash); }
    await p.click('.panel .heart'); await p.click('[data-act=back]'); await p.click('[data-act=compare]'); assert.doesNotMatch(await p.innerText('.versus'), / left| short/);
  });
  await t.test('cash to move in: a suspicious listing is never made to look safe, and your own places work', async () => {
    const p = await visit('bramble', { ...search, cash: '2500' }); await home(p, 'cottage'); assert.match(await answer(p), /Check this listing before you pay/); assert.ok(await p.evaluate(() => document.querySelector('.mismatch').compareDocumentPosition(document.getElementById('cash')) & 4), 'the warning comes first');
    await home(p, 'm1'); assert.match(await answer(p), /\$55 left/); await p.click('[data-act=drop]'); await undo(p); assert.match(await answer(p), /\$55 left/);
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
});
