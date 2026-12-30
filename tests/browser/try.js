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
const checks = [], check = (name, run, { width = 1360, voices = both, touch = false } = {}) => checks.push([name, run, width, voices, touch]);
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const say = async (page, text) => { await page.fill('#tryInput', text); await page.press('#tryInput', 'Enter'); };
const choose = (page, i) => page.locator('#tryChoices button').nth(i).click();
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
check('Start over goes back, and the last button opens the receptionist waitlist', async page => {
  await page.click('#trySample'); await page.click('#tryRestart'); assert.equal(await page.locator('#trySetup').isVisible(), true);
  await page.click('#trySample'); await finish(page); assert.match(await page.locator('#tryDone .btn-primary').innerText(), /waitlist/i); assert.equal(await page.locator('#tryDone .btn-primary').getAttribute('href'), '/start?offer=receptionist');
});
for (const width of [390, 1440]) {
  check('Mixed urgency asks again and the confirmed answer reaches the message at ' + width + ' px', async page => {
    for (const [reply, pick] of [['Not urgent, but today if possible', 0], ['It is not urgent, but today if possible', 1]]) {
      await page.click('#tryStart'); await say(page, 'Repair my fence'); await say(page, reply);
      assert.equal(await page.innerText('#tryStep'), 'Question 2 of 5'); assert.match(await page.innerText('#tryLine'), /priority/i);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'tryLine');
      await choose(page, pick); await say(page, 'Sam'); await choose(page, 0); await say(page, 'Friday');
      assert.equal(await page.innerText('#tryMsgFirst'), pick ? 'Can wait its turn' : 'Call this one first');
      await page.click('#tryWords summary'); assert.ok((await page.innerText('#tryLog')).includes(reply));
      assert.equal(await page.locator('#tryLog p').count(), 13); assert.ok(await fits(page)); await page.click('#tryOver');
    }
  }, { width });
  check('Requesting a person keeps the name and time open, with no callback number at ' + width + ' px', async page => {
    await page.check('[name=tryKind][value=salon]'); await page.click('#tryStart');
    await choose(page, 1); await choose(page, 1);
    await say(page, width === 390 ? 'Can I speak to a person?' : 'Please connect me with someone');
    assert.equal(await page.innerText('#tryStep'), 'Question 3 of 5'); assert.match(await page.innerText('#tryLine'), /can’t transfer/);
    await page.getByRole('button', { name: 'Skip my name' }).click();
    assert.equal(await page.isVisible('#tryForm'), false); await choose(page, 1);
    await say(page, width === 390 ? 'Get me a person' : 'A human please'); assert.equal(await page.innerText('#tryStep'), 'Question 5 of 5');
    assert.match(await page.innerText('#tryLine'), /try us again/); await choose(page, 1);
    const rows = await page.locator('#tryMsgRows dd').allInnerTexts();
    assert.deepEqual(rows, ['Not given', 'Not given', 'I need to move my appointment', 'No, anyone is fine', 'Tomorrow morning']);
    assert.equal(await page.innerText('#tryMsgNotes'), 'Asked to speak with a person.');
    assert.doesNotMatch(await page.innerText('.try-msg'), /Call back|555-0142/); assert.ok(await fits(page));
    await page.click('#tryOver'); await page.click('#tryStart'); await finish(page);
    assert.equal(await page.isVisible('#tryMsgNotes'), false); assert.match(await page.innerText('.try-msg'), /555-0142/);
  }, { width, voices: [] });
  check('Priority stays visible without a callback task at ' + width + ' px', async page => {
    for (const withheld of [true, false]) {
      await page.click('#trySample'); await choose(page, 0); await choose(page, 0); await choose(page, 0);
      await choose(page, withheld ? 1 : 0);
      if (withheld) await choose(page, 1); else await say(page, width === 390 ? 'Please don’t call this number' : 'Please don’t call me back');
      const message = await page.innerText('.try-msg');
      assert.match(message, /priority/i); assert.doesNotMatch(message, /Call this one first|Call back|555-0142/);
      assert.match(message, withheld ? /Will try again/ : /No callback requested/);
      assert.ok(await fits(page)); await page.click('#tryOver');
    }
  }, { width });
}
check('See it work links here', async (page, base) => { await page.goto(base + '/see-it-work', { waitUntil: 'domcontentloaded' }); assert.equal(await page.locator('.demo-index a[href="/try"]').count(), 1); });

for (const [width, height] of [[320,640], [360,667], [390,844], [1366,920]]) {
  check('A call is ready on the opening screen at ' + width + ' px', async page => {
    await page.setViewportSize({width, height});
    const first = page.locator('[data-scenario=missed]');
    const box = await first.boundingBox();
    assert.ok(box.y + box.height <= height, 'first choice ends at ' + (box.y + box.height) + ' of ' + height);
    assert.ok(await fits(page));
    await page.press('#scOwn','Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tryStart');
    assert.equal(await page.isVisible('#tryCall'),false);
    await page.click('#scChange');
    assert.equal(await page.evaluate(() => document.activeElement.value), 'home');
    await page.check('[value=salon]');
    await page.fill('#tryName','Sunshine Studio');
    await page.press('#scReady','Enter');
    assert.match(await page.innerText('#scKind'),/Salon or spa/);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.scenario),'missed');
    await first.press('Enter');
    assert.match(await page.innerText('#scBusiness'), /Sunshine Studio/);
    assert.match(await page.innerText('#scHint'), /stylist/);
    await page.press('#scBack','Enter');
    assert.equal(await page.inputValue('#tryName'),'Sunshine Studio');
    assert.match(await page.innerText('#scKind'),/Salon or spa/);
  }, {width, voices:[], touch:width < 500});
}

const launch = (page,key) => page.click('[data-scenario="' + key + '"]');
async function act(page,...steps) {
  for (const key of steps) {
    // These are separate decisions. Rapid duplicate taps have dedicated tests below.
    await page.waitForTimeout(420);
    await page.click('[data-action="' + key + '"]');
    assert.equal(await page.evaluate(() => document.activeElement.id),'scTitle');
    assert.ok(await fits(page),key);
  }
}
for (const width of [320,390,768,1440]) {
  check('Guided booking, assignment, replay and no answer at ' + width + ' px', async page => {
    await page.check('[name=tryKind][value=salon]');
    await page.fill('#tryName','Harbor Hair');
    assert.equal(await page.locator('[data-scenario]').count(),6);
    for (const button of await page.locator('[data-scenario]').all()) assert.ok((await button.boundingBox()).height >= 44);
    await launch(page,'missed');
    const id = await page.innerText('#scRef');
    await act(page,'answer');
    assert.match(await page.innerText('#scLine'),/Harbor Hair/);
    await act(page,'schedule','decline','check','slot0');
    assert.match(await page.innerText('#scFacts'),/No booking/);
    assert.equal(await page.locator('#scInbox article').count(),0);
    await act(page,'change','slot1','confirm');
    assert.equal(await page.locator('#scInbox article').count(),1);
    await act(page,'assign1');
    const alerts = await page.locator('#scInbox article').allInnerTexts();
    assert.equal(alerts.length,2);
    assert.match(alerts[1],/Robin Cole’s phone/);
    for (const text of alerts) {
      assert.ok(text.includes(id));
      assert.match(text,/Unsent preview/);
      assert.match(text,/Wednesday, 2:00 PM/);
      assert.match(text,/No callback requested/);
      assert.doesNotMatch(text,/Tuesday|555-0142/);
    }
    assert.equal(await page.getAttribute('#scNext','href'),'/start?offer=workflows');
    // On a tablet the summary can appear directly under the assignment button.
    // Opening the transcript is a new gesture after the double-tap window.
    await page.waitForTimeout(420);
    await page.click('#scWords summary');
    assert.ok(await page.isVisible('#scLog'), 'one deliberate press opens the transcript');
    const log = await page.innerText('#scLog');
    assert.match(log,/Tuesday, 10:30 AM/);
    assert.match(log,/Wednesday, 2:00 PM/);
    assert.match(log,/Assign to Robin Cole/);
    assert.ok(await fits(page));
    await page.click('#scReplay');
    assert.equal(await page.innerText('#scRef'),id);
    assert.equal(await page.locator('#scLog p').count(),1);
    assert.equal(await page.locator('#scInbox article').count(),0);
    await act(page,'miss');
    assert.match(await page.innerText('#scTitle'),/Nobody answered/);
    assert.equal(await page.locator('#scChoices button').count(),0);
    assert.doesNotMatch(await page.innerText('#scRecord'),/Jordan|Wednesday|Robin/);
    await page.click('#scBack');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.scenario),'missed');
    assert.equal(await page.inputValue('#tryName'),'Harbor Hair');
  }, { width, voices:[] });
}
check('A move keeps Monday through a full calendar and a rejected proposal', async page => {
  await launch(page,'move');
  for (const path of [['full'],['check','slot1','pass']]) {
    await act(page,'answer','explain','allow',...path);
    assert.match(await page.innerText('#scFacts'),/Monday, 9:00 AM/);
    assert.match(await page.innerText('#scInbox'),/Keep Monday/);
    assert.doesNotMatch(await page.innerText('#scInbox'),/Wednesday|Assigned/);
    await page.click('#scReplay');
  }
  await act(page,'answer','explain','allow','check','slot0','confirm','assign0');
  assert.match(await page.innerText('#scInbox'),/Moved from Monday/);
  const facts = await page.locator('#scFacts dd').allInnerTexts();
  assert.match(facts[0], /move my Monday appointment/);
  assert.equal(await page.locator('#scFacts dt').filter({ hasText:'Calendar' }).evaluate(dt=>dt.nextElementSibling.textContent), 'Tuesday, 10:30 AM');
}, {width:390});
check('Owner previews distinguish questions, priority, person and missed messages', async page => {
  for (const [key,term] of [['question','Confirm pricing'],['urgent','Priority'],['human','Person requested'],['missed','Message for review']]) {
    await launch(page,key);
    await act(page,'answer','explain','decline');
    assert.equal(await page.locator('#scInbox article').count(),1);
    assert.ok((await page.innerText('#scInbox')).includes(term));
    assert.doesNotMatch(await page.innerText('#scInbox'),/555-0142|appointment booked/i);
    assert.equal(await page.getAttribute('#scNext','href'),'/start?offer=receptionist');
    await page.click('#scBack');
  }
}, {width:320});
check('Guided keyboard call uses device-only voice, mute, repeat and fallback', async page => {
  const key = async selector => { await page.focus(selector); await page.keyboard.press('Enter'); };
  await page.uncheck('#tryRead');
  await key('[data-scenario=book]');
  await key('[data-action=answer]');
  assert.equal(await page.evaluate(()=>spoken.length),0);
  await key('#scAgain');
  assert.deepEqual(await page.evaluate(()=>spoken.map(s=>s[1])),['Device']);
  await key('#scSound');
  await key('[data-action=person]');
  assert.equal(await page.evaluate(()=>spoken.length),1);
  assert.match(await page.innerText('#scLine'),/can’t transfer/);
  await page.evaluate(()=>{ speechSynthesis.speak = u => u.onerror(); });
  await key('#scSound');
  await page.waitForSelector('#scSilent:visible');
  assert.equal(await page.isVisible('#scSound'),false);
  await key('[data-action=decline]');
  assert.match(await page.innerText('#scInbox'),/Person requested/);
  assert.equal(await page.locator('#scChoices button').count(),0);
}, {width:390});
check('A remote-only voice stays silent and guided names stay plain text', async page => {
  await page.fill('#tryName','<img src=x onerror=window.bad=1>');
  await launch(page,'book'); await act(page,'answer','explain','allow','check','slot0','confirm','assign0');
  await page.waitForTimeout(420);
  await page.click('#scWords summary');
  assert.match(await page.innerText('#scLog'),/<img src=x/);
  assert.equal(await page.locator('.try-wrap img').count(),0);
  assert.equal(await page.evaluate(()=>spoken.length),0);
  assert.equal(await page.evaluate(()=>window.bad),undefined);
  assert.ok(await fits(page));
}, {width:320, voices:both.slice(0,1)});

for (const [width, scenario] of [[1280,'book'], [390,'move']]) {
  check('A double activation cannot confirm a proposed ' + scenario + ' at ' + width + ' px', async page => {
    await launch(page,scenario);
    await act(page,'answer','explain','allow','check');
    await page.waitForTimeout(420);
    const button = page.locator('[data-action=slot0]');
    await button.scrollIntoViewIfNeeded();
    const { x, y, width:w, height:h } = await button.boundingBox();
    if (width === 390) {
      await page.touchscreen.tap(x + w / 2,y + h / 2);
      await page.waitForTimeout(80);
      await page.touchscreen.tap(x + w / 2,y + h / 2);
    } else {
      await page.mouse.dblclick(x + w / 2,y + h / 2,{ delay:50 });
    }
    assert.ok(await page.isVisible('[data-action=confirm]'), 'a repeated tap must leave the proposal for review');
    assert.equal(await page.locator('#scInbox article').count(),0);
    assert.doesNotMatch(await page.textContent('#scLog'), /Yes, (move|book) it/);
    await page.press('[data-action=confirm]','Enter');
    assert.equal(await page.locator('#scInbox article').count(),1, 'a deliberate keyboard confirmation works immediately');
  }, {width, voices:[], touch:width === 390});
}

(async () => {
  await new Promise(done => server.listen(0, done)); const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(); let failed = 0;
  for (const [name, run, width, voices, touch] of checks) {
    const context = await browser.newContext({ viewport: { width, height: touch ? 844 : 900 }, hasTouch:touch, reducedMotion: 'reduce' }), page = await context.newPage(), sent = [], errors = [];
    page.setDefaultTimeout(8000); await page.addInitScript(fakeVoice, voices);
    await context.route('**/*', route => {
      const r = route.request(), url = new URL(r.url());
      // WebKit exposes its local media blobs as requests. Accept only this test origin.
      if (r.method() === 'GET' && url.origin === base && ['http:', 'blob:'].includes(url.protocol)) return route.continue();
      if (!['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname) || r.method() !== 'GET') {
        sent.push(r.method() + ' ' + r.url());
      }
      return route.abort();
    });
    page.on('pageerror', e => errors.push(e.message));
    try { await page.goto(base + '/try', { waitUntil: 'load' }); await run(page, base); assert.deepEqual(sent, [], 'nothing leaves the page'); assert.deepEqual(errors, []); console.log('ok   ' + name); }
    catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').slice(0, 6).join('\n     ')); }
    await context.close();
  }
  await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exit(failed ? 1 : 0);
})();
