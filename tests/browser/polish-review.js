// node --test tests/browser/polish-review.js
// Set POLISH_BROWSER to webkit or firefox to exercise another installed engine.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const engine = process.env.POLISH_BROWSER || 'chromium';
const root = path.join(__dirname,'../..');
const base = 'http://127.0.0.1:41803';
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.mp3':'audio/mpeg' };
let browser;
before(async () => { browser = await require('playwright')[engine].launch(); });
after(async () => { await browser?.close(); });

async function visit(t, width = 1440, audio = true) {
  const ctx = await browser.newContext({ viewport:{ width, height:width === 320 ? 720 : 844 }, reducedMotion:'reduce', hasTouch:width < 800 });
  const page = await ctx.newPage(), errors = [], unexpected = [];
  page.setDefaultTimeout(6500);
  page.on('pageerror', e => errors.push(e.message));
  // All requests are intercepted, including the initial page. No server or external network.
  await ctx.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== base || req.method() !== 'GET') {
      if (!['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)) unexpected.push(req.method() + ' ' + url.origin);
      return route.abort();
    }
    const file = path.join(root,url.pathname === '/polish' ? 'polish.html' : url.pathname);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || (!audio && file.endsWith('.mp3'))) return route.fulfill({status:404});
    const body = fs.readFileSync(file), contentType = types[path.extname(file)];
    const range = /^bytes=(\d+)-(\d*)/.exec(req.headers().range || '');
    if (!range) return route.fulfill({ body, contentType });
    const start = +range[1], end = range[2] ? Math.min(+range[2],body.length-1) : body.length-1;
    return route.fulfill({ status:206, headers:{'accept-ranges':'bytes','content-range':'bytes ' + start + '-' + end + '/' + body.length}, body:body.subarray(start, end+1),contentType });
  });
  t.after(async () => { await ctx.close(); assert.deepEqual(errors,[]); assert.deepEqual(unexpected,[]); });
  await page.goto(base + '/polish');
  await page.waitForSelector('#tryFriday');
  await page.evaluate(() => { Kit.copy = async text => { window.lastCopy = text; return true; }; });
  return page;
}

for (const width of [320,390,768,1440]) test('Friday remains visible with the quote, actions and editor at ' + width, async t => {
  const p = await visit(t, width);
  await p.click('#tryFriday');
  for (const selector of ['.current-note [data-act=pick]', '.passage blockquote', '[data-act=edit]']) {
    const r = await p.locator(selector).boundingBox(), player = await p.locator('.player').boundingBox();
    assert.ok(r.y >= (width < 861 ? player.y + player.height - 1 : 0) && r.y + r.height <= p.viewportSize().height+1, selector + ' at ' + r.y);
  }
  await p.click('[data-act=edit]');
  await p.click('[data-act=suggest]');
  await p.waitForSelector('#feedback[data-warning=false]');
  assert.ok(await p.isDisabled('[data-act=download]'));
  await p.press('#edit','Control+Enter');
  assert.doesNotMatch(await p.innerText('.final li.revised'), /\[check\]/);
  await p.click('[data-filter=check]');
  assert.equal(await p.locator('.claim').count(),3);
  await p.click('[data-act=next]');
  assert.match(await p.innerText('.current-note'), /invoice/);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

test('Citations, saved file, search, undo and re-edit follow the corrected wording', async t => {
  const p = await visit(t);
  await p.click('[data-act=edit]');
  await p.fill('#edit','Priya will call the county about the permit this afternoon.');
  await p.click('[data-act=save]');
  await p.click('[data-key=n0]');
  assert.match(await p.innerText('.passage'),/Priya[\s\S]*0:13[\s\S]+county/);
  assert.match(await p.innerText('.line.hit'),/county/);
  await p.check('#sources');
  await p.click('[data-act=copy]');
  const copy = await p.evaluate(() => window.lastCopy);
  assert.match(copy,/^-[^\n]+\n  Priya · 0:13 — “I'll call/);
  const download = p.waitForEvent('download');
  await p.click('[data-act=download]');
  const file = await download;
  assert.equal(file.suggestedFilename(),'polish-notes.txt');
  assert.equal(fs.readFileSync(await file.path(),'utf8'),copy);
  await p.click('.final li.revised button');
  await p.click('[data-act=edit]');
  await p.fill('#edit','Hiring a second crew.');
  await p.click('[data-act=save]'); await p.click('[data-key=n0]');
  assert.equal(await p.locator('.moment,.line.hit').count(),0);
  await p.click('[data-act=undo]');
  assert.match(await p.innerText('.passage'),/permit clears/);
});

test('An unsupported paraphrase can be linked explicitly without clearing its warning', async t => {
  const p = await visit(t,390);
  await p.click('#import');
  await p.fill('#notes','Procurement accepted.');
  await p.fill('#script','[03:14] Ana: The purchase got the green light.');
  await p.click('[data-act=check]');
  await p.click('[data-act=search]');
  await p.fill('#findLine','purchase');
  await p.click('.search-current [data-act=attach]');
  assert.match(await p.innerText('.passage'),/03:14[\s\S]*green light/);
  assert.equal(await p.locator('.moment,.player').count(),0);
  await p.check('#sources'); await p.click('[data-act=copy]');
  assert.match(await p.evaluate(() => window.lastCopy),/\[check\]\n  Linked manually · Ana · 03:14/);
  await p.click('#import');
  await p.fill('#script','[03:14] Ana: The purchase is on hold.');
  await p.click('[data-act=check]');
  assert.doesNotMatch(await p.innerText('#view'),/green light/);
  assert.equal(await p.locator('.passage').count(),0);
  assert.equal(await p.evaluate(() => localStorage.length + sessionStorage.length),0);
});

test('Draft filters survive a tour and both forms of export wait for every draft', async t => {
  const p = await visit(t,390);
  await p.click('[data-act=edit]'); await p.fill('#edit','First private wording.');
  await p.click('[data-key=n2]'); await p.click('[data-act=edit]'); await p.fill('#edit','Second private wording.');
  await p.click('[data-key=n3]'); await p.click('[data-filter=drafts]');
  assert.equal(await p.locator('.claim').count(),2);
  await p.click('[data-tour]'); await p.keyboard.press('Escape');
  assert.equal(await p.inputValue('#edit'),'First private wording.');
  await p.click('[data-act=save]');
  for (const act of ['copy','download']) assert.ok(await p.isDisabled('[data-act='+act+']'));
  await p.click('[data-key=n2]'); await p.click('[data-act=cancel]'); await p.click('#erase [value=replace]');
  await p.waitForSelector('[data-act=copy]:enabled');
  assert.ok(await p.isEnabled('[data-act=download]'));
});

test('Missing audio and invalid files leave the transcript and review usable', async t => {
  const p = await visit(t,390,false);
  await p.waitForSelector('.nosound');
  assert.equal(await p.locator('.moment,[data-act=hear]').count(),0);
  assert.match(await p.innerText('.passage'),/permit clears/);
  await p.click('#import');
  await p.click('[data-act=check]');
  assert.ok(await p.isVisible('#issue-notes'));
  await p.fill('#notes','The quote totals $800.');
  await p.fill('#script','[00:14] Ravi: The quote totals $700.');
  const picker = p.waitForEvent('filechooser');
  await p.click('[data-act=record]');
  await (await picker).setFiles({ name:'broken.mp3', mimeType:'audio/mpeg', buffer:Buffer.from('broken') });
  await p.click('[data-act=check]'); await p.waitForSelector('.nosound');
  assert.match(await p.innerText('.passage'), /700/);
  await p.click('#import'); await p.click('[data-act=detach]'); await p.click('[data-act=check]');
  assert.match(await p.innerText('.nosound'),/Transcript only/);
});

test('Cancel import restores the review and a new transcript rechecks a saved edit', async t => {
  const p = await visit(t);
  await p.click('#import'); await p.fill('#notes','Delivery is Friday.');
  await p.click('[data-act=return]'); await p.click('#erase [value=replace]');
  assert.match(await p.innerText('.passage'),/permit clears/);
  await p.click('#import'); await p.fill('#notes','Delivery is Friday.');
  await p.fill('#script','[00:07] Ana: Delivery is Tuesday.');
  await p.click('[data-act=check]'); await p.click('[data-act=edit]');
  await p.fill('#edit','Delivery is Tuesday.'); await p.click('[data-act=save]');
  await p.click('#import'); await p.fill('#script','[00:21] Ben: Delivery is Thursday.');
  await p.click('[data-act=check]');
  assert.match(await p.innerText('.passage'), /Ben[\s\S]*00:21[\s\S]*Thursday/);
  assert.match(await p.innerText('.final li.revised'), /Tuesday\. \[check\]/);
  assert.doesNotMatch(await p.innerText('.passage'), /Ana/);
});

test('A short recording does not offer playback outside the file or for untimed claims', async t => {
  const p = await visit(t);
  await p.click('#import');
  await p.fill('#notes','The hotel is booked.\nThe train was late.\nThe rental is confirmed.');
  await p.fill('#script','[00:05] Lee: The hotel is booked.\n[02:34] Jo: The train was late.\nJia: The rental is confirmed.');
  const picker = p.waitForEvent('filechooser');
  await p.click('[data-act=record]');
  await (await picker).setFiles(path.join(root,'assets/products/audio/meeting.mp3'));
  await p.click('[data-act=check]');
  await p.waitForFunction(() => document.querySelector('#length')?.textContent.includes('0:44'));
  assert.equal(await p.locator('.time').count(),1);
  for (const index of [1,2]) {
    await p.click('[data-key=n'+index+']');
    assert.equal(await p.locator('.moment,[data-act=hear]').count(),0);
  }
});
