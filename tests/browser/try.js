// Browser checks for the sample receptionist call on /try.
// Needs Playwright with Chromium. Run from the repository: node tests/browser/try.js
// The voice is a stand-in that records what would be spoken, so this does not prove how a real voice sounds.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  let name = decodeURIComponent(q.url.split('?')[0]); if (!path.extname(name)) name += '.html';
  const file = path.join(root, name);
  if (!file.startsWith(root) || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(r);
});
const fakeVoice = voices => {
  window.spoken = []; window.stopped = 0;
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, pending: false, getVoices: () => voices, cancel() { this.speaking = false; window.stopped++; }, speak(u) { this.speaking = true; window.spoken.push([u.text, u.voice.name]); u.onstart && u.onstart(); } } });
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
};
const both = [{ name: 'Online', lang: 'en-US', localService: false }, { name: 'Device', lang: 'en-US', localService: true }];
const checks = [], check = (name, run, { width = 1360, voices = both } = {}) => checks.push([name, run, width, voices]);
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const finish = async page => { while (await page.locator('#tryCall').isVisible()) { await page.locator('#tryChoices button').first().click(); await page.waitForTimeout(120); } };

for (const width of [320, 390, 768, 1360]) check(`A whole call works with taps at ${width} px, and nothing is cut off`, async page => {
  assert.ok(await fits(page), 'setup too wide');
  await page.fill('#tryName', 'Harbor Pools and Patio Construction of North County'); await page.click('#tryStart');
  for (let i = 1; i <= 5; i++) {
    assert.equal(await page.locator('#tryStep').innerText(), `Question ${i} of 5`); assert.ok(await fits(page), 'too wide');
    for (const b of await page.locator('#tryCall button:visible').all()) assert.ok((await b.boundingBox()).height >= 44, await b.innerText());
    await page.locator('#tryChoices button').first().click();
  }
  assert.match(await page.locator('#tryMsgTitle').innerText(), /Harbor Pools/); assert.ok(await fits(page));
}, { width });
check('A whole call works by typing and with the keyboard only', async page => {
  await page.focus('#tryName'); await page.keyboard.type('Pat’s Plants'); await page.keyboard.press('Enter');
  for (const text of ['Do you deliver?', 'no rush', 'This is Lee']) { await page.fill('#tryInput', text); await page.keyboard.press('Enter'); }
  assert.equal(await page.locator('#tryForm').isVisible(), false, 'no typing at the phone number'); await page.locator('#tryChoices button').first().focus(); await page.keyboard.press('Enter');
  await page.fill('#tryInput', 'Friday'); await page.keyboard.press('Enter');
  const text = await page.locator('.try-msg').innerText(); for (const part of ['Do you deliver?', 'Lee', '555-0142', 'Friday', 'Can wait its turn']) assert.ok(text.includes(part), part);
});
check('Each line is spoken once, only with a voice on the device', async page => {
  assert.equal(await page.evaluate(() => spoken.length), 0, 'silent until started'); await page.click('#trySample'); await finish(page);
  const spoken = await page.evaluate(() => window.spoken); assert.equal(spoken.length, 6); assert.ok(spoken.every(s => s[1] === 'Device'));
});
check('Sound off stops the voice and stays off; Hear it again turns it back on', async page => {
  await page.click('#trySample'); const before = await page.evaluate(() => stopped); await page.click('#trySound');
  assert.ok(await page.evaluate(() => stopped) > before); await page.locator('#tryChoices button').first().click(); await page.waitForTimeout(120); assert.equal(await page.evaluate(() => spoken.length), 1);
  await page.click('#tryAgain'); await page.waitForTimeout(120); assert.equal(await page.evaluate(() => spoken.length), 2); assert.equal(await page.locator('#trySound').innerText(), 'Turn sound off');
});
check('With no voice on the device it says so, speaks nothing and still finishes', async page => {
  await page.click('#trySample'); assert.equal(await page.locator('#tryNoVoice').isVisible(), true); assert.equal(await page.locator('#trySound').isVisible(), false);
  await finish(page); assert.equal(await page.evaluate(() => spoken.length), 0); assert.equal(await page.locator('#tryDone').isVisible(), true);
}, { voices: both.slice(0, 1) });
check('Typed code is shown as plain text', async page => {
  await page.fill('#tryName', '<img src=x onerror=window.bad=1>'); await page.click('#tryStart'); await page.fill('#tryInput', '<b>hi</b>'); await page.click('#tryForm button'); await finish(page);
  assert.equal(await page.evaluate(() => window.bad), undefined); assert.equal(await page.locator('.try-card img, .try-msg b').count(), 0); assert.match(await page.locator('.try-msg').innerText(), /<b>hi<\/b>/);
});
check('The page holds still between questions, and the first answer is in view', async page => {
  await page.click('#trySample'); assert.ok(await page.locator('#tryChoices button').first().evaluate(b => b.getBoundingClientRect().bottom <= innerHeight)); const y = await page.evaluate(() => scrollY);
  for (let i = 0; i < 3; i++) { await page.locator('#tryChoices button').first().click(); assert.equal(await page.evaluate(() => scrollY), y); }
});
check('Start over goes back, and the last button opens the receptionist sign-up', async page => {
  await page.click('#trySample'); await page.click('#tryRestart'); assert.equal(await page.locator('#trySetup').isVisible(), true);
  await page.click('#trySample'); await finish(page); assert.equal(await page.locator('#tryDone .btn-primary').getAttribute('href'), '/start?offer=receptionist');
});
check('See it work links here', async (page, base) => { await page.goto(base + '/see-it-work', { waitUntil: 'domcontentloaded' }); assert.equal(await page.locator('.demo-index a[href="/try"]').count(), 1); });

(async () => {
  await new Promise(done => server.listen(0, done)); const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(); let failed = 0;
  for (const [name, run, width, voices] of checks) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' }), page = await context.newPage(), sent = [], errors = [];
    page.setDefaultTimeout(8000); await page.addInitScript(fakeVoice, voices);
    await context.route('**/*', route => { const r = route.request(); if (r.url().startsWith(base) && r.method() === 'GET') return route.continue(); if (!/fonts\.(googleapis|gstatic)\.com/.test(r.url())) sent.push(r.method() + ' ' + r.url()); return route.abort(); });
    page.on('pageerror', e => errors.push(e.message));
    try { await page.goto(base + '/try', { waitUntil: 'load' }); await run(page, base); assert.deepEqual(sent, [], 'nothing leaves the page'); assert.deepEqual(errors, []); console.log('ok   ' + name); }
    catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ')); }
    await context.close();
  }
  await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exit(failed ? 1 : 0);
})();
