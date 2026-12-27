// Browser checks for the Sheet screen: one missed call, from the first ring to a booked visit, and every screen it reaches.
// Needs Playwright with Chromium. Run from the repository: node tests/browser/connected-sheet.js
// Nothing is sent: any request to another host, or to /api/, is blocked and fails the check.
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
const B = '#app-workbench ', KIM = 'r9';

const press = (page, act) => page.evaluate(a => { const el = [...document.querySelectorAll(`#app-workbench [data-act="${a}"], #app-workbench [data-node="${a}"]`)].find(x => !x.disabled); if (!el) throw new Error('Nothing to press: ' + a); el.click(); }, act);
const cell = (id, field) => `${B}[data-cell="${id}:${field}"]`;
const set = async (page, id, field, value) => { await page.evaluate(([q, v]) => { const el = document.querySelector(q); if (!el) throw new Error('No cell: ' + q); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, [cell(id, field), value]); await page.waitForTimeout(40); };
const toast = page => page.locator(B + '.cb-toast').textContent();
const text = (page, screen) => page.evaluate(k => document.querySelector(`#app-workbench [data-screen=${k}]`).textContent.replace(/\s+/g, ' '), screen);
const value = (page, id, field) => page.locator(cell(id, field)).inputValue();
const chosen = (page, id, field) => page.locator(cell(id, field)).evaluate(el => el.selectedOptions[0].textContent);
const sum = (page, name) => page.locator(`${B}[data-sum="${name}"]`).textContent();
const stat = async (page, label) => +(await page.evaluate(l => [...document.querySelectorAll('#app-workbench .cb-stat')].find(x => x.textContent.includes(l)).querySelector('b').textContent, label));
const entries = page => page.locator(B + '.cb-trail li').count();
const events = page => page.evaluate(() => [...document.querySelectorAll('#app-workbench .cb-lanes .is-loose')].map(el => ['--d', '--t', '--h', '--c'].map(k => +el.style.getPropertyValue(k))));
// Everything a refused change could have touched.
const world = async page => JSON.stringify([await events(page), await page.evaluate(() => ['home', 'customers', 'team'].map(k => document.querySelector(`#app-workbench [data-screen=${k}]`).textContent)), await page.evaluate(() => [...document.querySelectorAll('#app-workbench [data-cell]')].map(el => el.value)), await entries(page)]);
const open = async (page, base, query = '') => { await page.goto(base + '/see-it-work' + query, { waitUntil: 'domcontentloaded' }); await page.waitForSelector(B + '[data-node=sheet]', { state: 'attached' }); await page.addStyleTag({ content: '.nav{display:none!important}html{scroll-behavior:auto!important}' }); if (!query) await press(page, 'sheet'); };
const bookKim = async page => { await press(page, 'missed'); await set(page, KIM, 'status', 'Qualified'); await set(page, KIM, 'crew', '1'); await set(page, KIM, 'time', '0:15'); };

check('The missed call goes from a new row to a booked visit, and every screen follows', async (page, base) => {
  await open(page, base);
  const visits = await stat(page, 'Visits this week'), asks = await stat(page, 'New requests'), customers = await text(page, 'customers');
  await press(page, 'missed');
  assert.equal(await value(page, KIM, 'name'), 'Kim Adler'); assert.equal(await value(page, KIM, 'status'), 'New'); assert.equal(await sum(page, 'rows'), '9');
  assert.equal(await stat(page, 'New requests'), asks + 1); assert.equal(await stat(page, 'Waiting on you'), 1); assert.equal(await text(page, 'customers'), customers, 'a call is not a customer yet');
  assert.match(await page.locator(B + '.cb-trail li').first().innerText(), /Kim Adler called[\s\S]*Missed call from Kim Adler/);

  await set(page, KIM, 'status', 'Qualified');
  assert.match(await text(page, 'customers'), /Kim Adler.*New request/); assert.equal(await stat(page, 'Waiting on you'), 0); assert.equal(await sum(page, 'Qualified'), '2');
  await set(page, KIM, 'crew', '1');
  assert.match(await page.locator(B + '.cb-trail li').first().innerText(), /You picked Ana for Kim Adler[\s\S]*Nobody was notified/); assert.equal(await stat(page, 'Visits this week'), visits, 'not booked yet');

  await set(page, KIM, 'time', '0:15');
  assert.equal(await value(page, KIM, 'status'), 'Booked'); assert.equal(await chosen(page, KIM, 'time'), 'Mon 3 PM');
  assert.deepEqual((await events(page)).at(-1), [0, 7, 1, 1], 'on the calendar, Monday 3 PM, Ana');
  assert.equal(await stat(page, 'Visits this week'), visits + 1); assert.match(await text(page, 'customers'), /Kim Adler.*Booked, Mon 3 PM/);
  assert.match(await text(page, 'team'), /Ana has this one\..*No cold air.*Kim Adler.*Monday, 3 PM to 4 PM/); assert.match(await text(page, 'home'), /Kim Adler/);
  assert.equal(await entries(page), 4); assert.match(await page.locator(B + '.cb-trail li').first().innerText(), /Mon 8:16 AM[\s\S]*You booked Kim Adler with Ana, Mon 3 PM[\s\S]*Ana has the job/);
  await page.evaluate(() => document.querySelector('#app-workbench [data-bell]').click()); assert.match(await page.locator(B + '.cb-alerts').innerText(), /Ana has the job with Kim Adler[\s\S]*Missed call from Kim Adler/);
});
check('Playing the same call twice does not add a second row', async (page, base) => {
  await open(page, base); await press(page, 'missed');
  await page.evaluate(() => { const again = document.createElement('button'); again.dataset.act = 'missed'; document.querySelector('#app-workbench .cb-main').append(again); }); await press(page, 'missed');
  assert.equal(await sum(page, 'rows'), '9'); assert.equal(await entries(page), 1); assert.match(await toast(page), /already in row 10/);
});
check('A booking that clashes is refused from the sheet with the reason, and nothing changes', async (page, base) => {
  await open(page, base); await press(page, 'missed'); await set(page, KIM, 'status', 'Qualified'); await set(page, KIM, 'crew', '0');
  for (const [time, why] of [['0:9', 'Luis is with Helen then'], ['1:14', 'Luis is with Theo then'], ['1:10', 'Luis’s Tue 10 AM is kept for Dana'], ['3:14', 'Luis’s Thu 2 PM is kept for Dana']]) {
    const before = await world(page); assert.match(await page.locator(`${cell(KIM, 'time')} option[value="${time}"]`).textContent(), /busy/);
    await set(page, KIM, 'time', time); assert.equal(await toast(page), why); assert.equal(await world(page), before, time);
  }
  // Someone else who is already busy can't be handed a booked visit either.
  await set(page, KIM, 'time', '0:14'); const before = await world(page); await set(page, KIM, 'crew', '1'); assert.equal(await toast(page), 'Ana is with Bayside Cafe then'); assert.equal(await world(page), before);
});
check('Statuses that can’t be true yet are refused with the reason', async (page, base) => {
  await open(page, base); await press(page, 'missed');
  for (const [to, why] of [['Booked', /Qualified first/], ['Done', /after the visit/]]) { const before = await world(page); await set(page, KIM, 'status', to); assert.match(await toast(page), why); assert.equal(await world(page), before); }
  const before = await world(page); await set(page, 'r1', 'status', 'New'); assert.match(await toast(page), /follows the visit/); assert.equal(await world(page), before);
  await set(page, KIM, 'status', 'Not a fit'); assert.equal(await sum(page, 'Not a fit'), '2');
});
check('Moving or reassigning on the calendar changes the row, and the other way round', async (page, base) => {
  await open(page, base); await bookKim(page); const id = (await events(page)).length - 1;
  // Drag Kim's visit from Monday to Friday, one hour earlier, in the week view.
  await press(page, 'calendar'); await page.locator(B + '.cb-lanes').evaluate(el => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(950);
  const from = await page.locator(`${B}.cb-lanes [data-act="event:${id}"]`).boundingBox(), lanes = await page.locator(B + '.cb-lanes').boundingBox();
  await page.mouse.move(from.x + 12, from.y + 8); await page.mouse.down(); await page.mouse.move(from.x + 12 + lanes.width * .8, from.y + 8 - lanes.height / 8, { steps: 8 }); await page.mouse.up();
  assert.equal(await chosen(page, KIM, 'time'), 'Fri 2 PM'); assert.match(await text(page, 'customers'), /Kim Adler.*Booked, Fri 2 PM/); assert.match(await page.locator(B + '.cb-trail li').first().textContent(), /moved Kim Adler to Fri 2 PM with Ana/);
  // And back from the sheet: a new person, then a new time.
  await set(page, KIM, 'crew', '0'); assert.deepEqual((await events(page))[id], [4, 6, 1, 0]);
  await set(page, KIM, 'time', '2:9'); assert.deepEqual((await events(page))[id], [2, 1, 1, 0]); assert.match(await text(page, 'home'), /Kim Adler/);
  // A sample customer who was there all along moves the same way.
  await set(page, 'r1', 'time', '0:11'); assert.deepEqual((await events(page))[0], [0, 3, 1.5, 0]); assert.match(await text(page, 'customers'), /Helen Ortega.*?Booked, Mon 11 AM/);
});
check('Telling people about a new time really posts it in the team chat', async (page, base) => {
  await open(page, base); await set(page, 'r1', 'time', '0:11'); const n = await entries(page); assert.doesNotMatch(await text(page, 'team'), /Luis has this one/);
  await press(page, 'event:0'); await press(page, 'tell:0'); await page.waitForTimeout(2300);
  assert.match(await text(page, 'team'), /Luis has this one\..*Tune-up.*Helen Ortega.*Monday, 11 AM to 12:30 PM/); assert.equal(await entries(page), n + 1);
});
check('Someone who books online gets a row, a customer status and an entry', async (page, base) => {
  await open(page, base); await press(page, 'book'); await page.evaluate(() => document.querySelector('#app-workbench .cb-times button').click());
  const name = (await toast(page)).replace(' booked online', ''); assert.equal(await sum(page, 'rows'), '9'); assert.equal(await value(page, 'r9', 'name'), name); assert.equal(await value(page, 'r9', 'status'), 'Booked');
  assert.match(await text(page, 'customers'), new RegExp(name + '.*?Booked,')); assert.match(await page.locator(B + '.cb-trail li').first().textContent(), /booked online with/);
});
check('A changed name, job or value reaches the other screens, and totals always match the rows', async (page, base) => {
  await open(page, base);
  const matches = async () => { const rows = await page.evaluate(() => [...document.querySelectorAll('#app-workbench .cb-cells tbody tr')].map(r => [r.querySelector('[data-cell$=":value"]').value, r.querySelector('[data-cell$=":status"]').value])); assert.equal((await sum(page, 'total')).replace(/\D/g, ''), String(rows.reduce((n, r) => n + +r[0].replace(/\D/g, ''), 0))); for (const s of ['New', 'Qualified', 'Booked', 'Done', 'Not a fit']) assert.equal(await sum(page, s), String(rows.filter(r => r[1] === s).length), s); };
  await matches(); await bookKim(page); await matches();
  await set(page, KIM, 'name', 'Kim & Jo <b>Adler</b>'); await set(page, KIM, 'need', 'Ice on the unit');
  assert.match(await text(page, 'calendar'), /Ice on the unit.*Kim & Jo <b>Adler<\/b>/, 'shown as typed, never as code'); assert.match(await text(page, 'customers'), /Kim & Jo/);
  await set(page, 'r1', 'name', 'Helen Park'); for (const screen of ['calendar', 'customers', 'inbox', 'invoices']) { assert.match(await text(page, screen), /Helen Park/, screen); }
  for (const [typed, shown] of [['$1,250', '$1,250'], ['', '$0'], ['95', '$95']]) { await set(page, KIM, 'value', typed); assert.equal(await value(page, KIM, 'value'), shown); await matches(); }
  for (const [field, bad] of [['value', 'lots'], ['value', '-5'], ['value', '9999999'], ['name', '   '], ['need', '']]) { const before = await world(page); await set(page, KIM, field, bad); assert.equal(await world(page), before, field + ' ' + bad); }
  await matches();
});
check('Every change adds one entry, with who, when and who was told', async (page, base) => {
  await open(page, base); let n = 0;
  for (const step of [() => press(page, 'missed'), () => set(page, KIM, 'value', '300'), () => set(page, KIM, 'status', 'Qualified'), () => set(page, KIM, 'crew', '2'), () => set(page, KIM, 'time', '0:10'), () => set(page, KIM, 'time', '0:11'), () => set(page, 'r6', 'status', 'Not a fit')]) {
    await step(); assert.equal(await entries(page), ++n);
    const top = await page.locator(B + '.cb-trail li').first().evaluate(li => [li.querySelector('time').textContent, li.querySelector('b').textContent, li.querySelector('small').textContent]); assert.match(top[0], /^Mon 8:\d\d AM$/); assert.ok(top[1] && top[2]);
  }
  await set(page, KIM, 'value', '300'); assert.equal(await entries(page), n, 'typing the same thing is not a change');
});
check('Rows turn to Done as the week moves on, and the customer story still runs to the end', async (page, base) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page, base); await bookKim(page);
  for (let i = 0; i < 7; i++) { await page.evaluate(() => { const el = document.querySelector('#app-workbench [data-go]'); if (el.hidden || el.disabled) throw new Error('The story stopped'); el.click(); }); await page.waitForFunction(() => !document.querySelector('#app-workbench').classList.contains('is-busy')); }
  assert.equal(await page.locator(B + '[data-again]').isVisible(), true); assert.equal(await value(page, KIM, 'status'), 'Done'); assert.equal(await page.locator(cell(KIM, 'time')).isDisabled(), true);
  assert.match(await page.locator(B + '.is-story').textContent(), /Dana Ruiz.*Done/); assert.match(await page.locator(B + '.cb-trail li').first().textContent(), /Dana paid \$285/);
  await page.evaluate(() => document.querySelector('#app-workbench [data-again]').click()); assert.equal(await page.locator(B + '.cb-cells tbody tr').count(), 8, 'starting over clears the changes');
});
check('The sheet works by keyboard alone', async (page, base) => {
  await open(page, base); await page.focus(B + '[data-act=missed]'); await page.keyboard.press('Enter');
  const at = () => page.evaluate(() => document.activeElement.dataset.cell || document.activeElement.dataset.act);
  assert.equal(await at(), KIM + ':status'); await page.keyboard.press('q'); await page.keyboard.press('Tab'); await page.waitForTimeout(80);
  assert.equal(await value(page, KIM, 'status'), 'Qualified'); await page.focus(cell(KIM, 'crew')); await page.keyboard.press('a'); await page.keyboard.press('Tab'); await page.waitForTimeout(80); assert.equal(await chosen(page, KIM, 'crew'), 'Ana');
  await page.focus(cell('r1', 'value')); await page.keyboard.press('Control+a'); await page.keyboard.type('500'); await page.keyboard.press('Enter'); await page.waitForTimeout(80); assert.equal(await value(page, 'r1', 'value'), '$500'); assert.equal(await at(), 'r2:value', 'Enter goes to the next row');
  await page.keyboard.type('12'); await page.keyboard.press('Escape'); assert.equal(await value(page, 'r2', 'value'), '$480', 'Escape puts it back');
  await page.keyboard.press('Tab'); await page.waitForTimeout(80); assert.equal(await at(), 'r2:status', 'the focus is never lost');
});
check('Only the sample business that has a sheet shows one, and old spreadsheet links open it', async (page, base) => {
  await open(page, base, '?tool=sheet'); assert.equal(await page.locator(B + '[data-title]').textContent(), 'Sheet'); assert.match(await page.locator(B + '.is-story').textContent(), /Dana Ruiz.*Booked/);
  for (const biz of ['roof', 'salon', 'clean', 'law', 'groom', 'estate']) { await page.evaluate(b => document.querySelector(`#app-workbench [data-biz=${b}]`).click(), biz); assert.equal(await page.locator(B + '[data-node=sheet]').isVisible(), false, biz); assert.equal((await text(page, 'sheet')).trim(), '', biz); assert.equal(await page.locator(B + '[data-screen=sheet]').getAttribute('class') || '', '', biz); }
  await page.evaluate(() => document.querySelector('#app-workbench [data-biz=ac]').click()); assert.equal(await page.locator(B + '[data-node=sheet]').isVisible(), true);
});
for (const width of [320, 390, 768, 1360]) check(`The whole path works by hand at ${width} px, with nothing cut off`, async (page, base) => {
  await open(page, base); await page.locator(B + '[data-act=missed]').click();
  for (const [field, choice] of [['status', 'Qualified'], ['crew', '1'], ['time', '0:15']]) { await page.locator(cell(KIM, field)).selectOption(choice); await page.waitForTimeout(80); }
  assert.match(await page.locator(B + '.cb-hint').innerText(), /Kim is booked/); await page.locator(B + '.cb-hint [data-act^="event:"]').click(); assert.match(await page.locator(B + '.cb-peek').innerText(), /No cold air[\s\S]*Monday, 3 PM to 4 PM/);
  await press(page, 'sheet'); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (width < 600) { assert.ok(await page.evaluate(() => { const box = document.querySelector('#app-workbench .cb-ledger'); return box.scrollWidth <= box.clientWidth + 1; })); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#app-workbench .cb-ledger :is(button,input,select)')].filter(el => el.offsetParent && el.getBoundingClientRect().height < 43.5).map(el => el.dataset.act || el.dataset.cell)), [], 'easy to tap'); }
}, width);

(async () => {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), queue = [...checks]; let failed = 0;
  const worker = async () => {
    for (let next; (next = queue.shift());) {
      const [name, run, width] = next, context = await browser.newContext({ viewport: { width, height: 900 } }), page = await context.newPage(), errors = [];
      page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
      // Pictures and fonts already load from outside. Nothing else may, and nothing may be sent.
      await page.route('**/*', r => { const q = r.request(), here = q.url().startsWith(base); if (q.method() !== 'GET' || here && q.url().includes('/api/') || !here && !['image', 'font', 'stylesheet'].includes(q.resourceType())) { errors.push('Tried to reach ' + q.url()); return r.abort(); } return here ? r.continue() : r.abort(); });
      try { await run(page, base); assert.deepEqual(errors, []); console.log('ok   ' + name); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message.slice(0, 600)}`); }
      await context.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exitCode = failed ? 1 : 0;
})();
