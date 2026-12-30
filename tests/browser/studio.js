// Local-only Stage 1 checks. Run with node tests/browser/studio.js and Playwright Chromium.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const root = path.resolve(__dirname, '../..');
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp',
  '.svg':'image/svg+xml', '.mp3':'audio/mpeg', '.mp4':'video/mp4', '.vtt':'text/vtt', '.png':'image/png', '.jpg':'image/jpeg' };

// Byte ranges let Chromium seek without reading each entire film.
const unavailable = new Set();
const server = http.createServer((req, res) => {
  let name = new URL(req.url, 'http://localhost').pathname;
  if (unavailable.has(path.basename(name))) {
    res.writeHead(404, { 'Cache-Control':'no-store' }); return res.end();
  }
  if (name === '/') name = '/index';
  if (!path.extname(name)) name += '.html';
  const file = path.join(root, name), type = types[path.extname(file)];
  if (req.method !== 'GET' || !type || !file.startsWith(root + path.sep) || !fs.existsSync(file)) {
    res.writeHead(404); return res.end();
  }
  const size = fs.statSync(file).size, range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const start = Number(range?.[1] || 0), end = Math.min(size - 1, Number(range?.[2] || size - 1));
  if (start > end) { res.writeHead(416); return res.end(); }
  res.writeHead(range ? 206 : 200, { 'Content-Type':type, 'Content-Length':end - start + 1, 'Accept-Ranges':'bytes',
    ...(range ? { 'Content-Range':'bytes ' + start + '-' + end + '/' + size } : {}) });
  fs.createReadStream(file, { start, end }).pipe(res);
});

const checks = [];
require('./visitor-checks')(check);
require('./combined-workflows')(check);
require('./connected-checks')(check);
require('./integration-checks')(check);
require('./phone-checks')(check);
function check(name, width, run, options = {}) { checks.push({ name, width, run, options }); }
async function fits(p) {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal scroll');
  assert.deepEqual(await p.locator('#nav :is(a,button):visible').evaluateAll(list => list.filter(el => {
    const box = el.getBoundingClientRect();
    return box.left < 0 || box.right > innerWidth || !el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  }).map(el => el.textContent)), []);
}
for (const width of [320,390,768,1100,1101,1440]) {
  check('Opening, globe and keyboard order', width, async (p, go, media) => {
    await go('/');
    await fits(p);
    const links = p.locator('.studio-preview a');
    assert.equal(await links.count(), 2);
    for (const link of await links.all()) {
      const box = await link.boundingBox();
      assert.ok(box.height >= 44 && box.y + box.height <= p.viewportSize().height, 'proof above fold');
    }
    if (width <= 1100) {
      const menu = p.locator('#navMenuToggle');
      await menu.press('Enter'); await p.keyboard.press('Tab');
      assert.ok(await p.locator('#mainNavLinks a').first().evaluate(el => el === document.activeElement));
      await p.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.ok(await menu.evaluate(el => el === document.activeElement));
    }
    const topics = p.locator('.neuron');
    assert.equal(await topics.count(), 9);
    for (const link of await topics.all()) {
      await link.focus();
      assert.equal(await p.locator('#globeCaption a').getAttribute('href'), await link.getAttribute('href'));
    }
    const collisions = await topics.evaluateAll(nodes => {
      const rects = nodes.map(n => n.getBoundingClientRect());
      return nodes.filter((el,i) => {
        const a = rects[i];
        return a.left < 0 || a.right > innerWidth || rects.some((b,j) => i !== j && a.left < b.right &&
          a.right > b.left && a.top < b.bottom && a.bottom > b.top);
      }).map(n => n.textContent);
    });
    assert.deepEqual(collisions, []);
    assert.deepEqual(media, []);
  });
}

for (const width of [390,1440]) {
  const hit = async link => width === 390 ? link.tap() : link.press('Enter');
  check('One activation to a working map', width, async (p, go) => {
    await go('/');
    await hit(p.locator('.studio-preview a').first());
    await p.waitForURL('**/see-it-work#owner-dashboard');
    const missed = p.locator('[data-lens="hot"]');
    await hit(missed);
    assert.equal(await missed.getAttribute('aria-pressed'), 'true');
  });
  check('Film jump, deliberate play, captions and chapters', width, async (p, go, media) => {
    await go('/');
    await hit(p.locator('.studio-preview a[href="#system-film"]'));
    await p.waitForURL('**/#system-film');
    const video = p.locator('#elliotFilm');
    await p.waitForFunction(() => {
      const b = document.querySelector('#elliotFilm').getBoundingClientRect();
      return b.top >= document.querySelector('#nav').offsetHeight && b.bottom <= innerHeight;
    });
    assert.deepEqual(media, []);
    assert.ok(await video.evaluate(v => v.paused && v.preload === 'none'));
    await hit(p.locator('[data-film-seek="34.4"]'));
    await p.waitForFunction(() => {
      const v = document.querySelector('#elliotFilm');
      return !v.paused && !v.seeking && v.currentTime >= 34.4 && v.textTracks[0].activeCues?.[0]?.startTime === 34.4;
    });
    assert.match(await video.evaluate(v => v.textTracks[0].activeCues[0].text), /inquiry/);
    assert.equal(await video.evaluate(v => v.textTracks[0].cues.length), 24);
  });
  check('Scope by Play, separate dialogue and descriptions, chat clearance', width, async (p, go, media) => {
    await go('/see-it-work?story=home#system-film');
    await fits(p);
    await p.locator('#storyHomeMedia').evaluate(e => e.scrollIntoView());
    assert.match(await p.innerText('#filmScope'), /Fictional example.*quoted separately.*choose the time/s);
    assert.ok(await p.locator('#filmScope').evaluate(e => e.getBoundingClientRect().bottom <= document.querySelector('#elliotFilm').getBoundingClientRect().top));
    assert.ok(await p.locator('#chatDock').evaluate(e => e.getBoundingClientRect().bottom <= document.querySelector('#nav').getBoundingClientRect().bottom));
    assert.deepEqual(media, []);
    await hit(p.locator('#filmPlay'));
    await p.waitForFunction(() => document.querySelector('#elliotFilm').currentTime > 0);
    const v = p.locator('#elliotFilm');
    await v.evaluate(el => { el.pause(); el.currentTime = 13.5; });
    await p.waitForFunction(() => {
      const v = document.querySelector('#elliotFilm');
      return !v.seeking && v.textTracks[0].activeCues?.length;
    });
    assert.deepEqual(await v.evaluate(el => [...el.textTracks].map(t => t.kind)), ['captions','descriptions']);
    assert.equal(await v.evaluate(el => el.textTracks[0].cues.length), 14);
    assert.match(await v.evaluate(el => el.textTracks[0].activeCues[0].text), /Maya: Our AC/);
    await hit(p.locator('#chatDock'));
    await p.locator('#studioChat[open]').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('#studioChat[open]').waitFor({ state:'hidden' });
    await p.locator('.story-film-extras > summary').click();
    await p.locator('.film-dialogue summary').click();
    assert.match(await p.innerText('.film-dialogue'), /Team, get rolling/);
  });
  check('Six matching service clips stay idle until requested and pause on close', width, async (p, go, media) => {
    await go('/services#service-analytics');
    await fits(p);
    const clips = p.locator('.service-film video');
    assert.deepEqual(await clips.evaluateAll(els => els.map(e => e.poster.split('/').pop())), ['website.webp','calls.webp','followup.webp','tools.webp','insights.webp','found.webp']);
    assert.deepEqual(media, []);
    for (const v of await clips.all()) {
      await v.evaluate(el => { el.closest('details').open = true; });
      await v.waitFor();
      await v.scrollIntoViewIfNeeded();
      assert.ok(await v.evaluate(el => el.paused && el.preload === 'none' && el.controls && el.poster
        .replace(/\/(followup|insights)\.webp$/, '/$1-web.webp')
        .replace('.webp','.mp4') === el.querySelector('source').src));
      // An unsupported source must fail the check instead of leaving play() pending forever.
      await v.evaluate(async el => {
        let timer;
        try {
          await Promise.race([el.play(), new Promise((_,reject) => {
            timer = setTimeout(() => reject(new Error('Playback stalled: ' + el.currentSrc)), 9000);
          })]);
        } finally { clearTimeout(timer); }
      });
      await v.evaluate(el => { el.closest('details').open = false; });
      await p.waitForFunction(el => el.paused, await v.elementHandle());
    }
  });
}
check('Preserve link focus when Menu becomes a desktop list', 768, async (p, go) => {
  await go('/');
  await p.locator('#navMenuToggle').press('Enter');
  await p.keyboard.press('Tab');
  await p.keyboard.press('Tab');
  const second = p.locator('#mainNavLinks a').nth(1);
  assert.ok(await second.evaluate(e => e === document.activeElement));
  await p.setViewportSize({width:1200,height:900});
  await p.waitForFunction(() => !document.querySelector('.nav-actions #mainNavLinks'));
  assert.ok(await second.evaluate(e => e === document.activeElement));
});
check('Moving to the selected caption preserves its destination', 1440, async (p, go) => {
  await go('/');
  await p.locator('.neuron[href="/services#service-analytics"]').hover();
  const link = p.locator('#globeCaption a');
  await link.hover();
  assert.equal(await link.getAttribute('href'), '/services#service-analytics');
  await link.click();
  await p.waitForURL('**/services#service-analytics');
  assert.ok(await p.isVisible('#service-analytics[open]'));
});
for (const [width,height] of [[667,375],[844,390]]) {
  for (const [url,chapter] of [['/',34.4],['/see-it-work?story=home#system-film',25.333]]) {
    check('Landscape chapter keeps captions and native controls visible ' + url, width, async (p, go) => {
      await p.setViewportSize({ width, height });
      await go(url);
      if (url === '/') await p.locator('.studio-preview a[href="#system-film"]').tap();
      else await p.locator('.story-film-extras > summary').tap();
      await p.locator('[data-film-seek="' + chapter + '"]').tap();
      await p.waitForFunction(at => {
        const v = document.querySelector('#elliotFilm');
        return !v.paused && !v.seeking && v.currentTime >= at;
      }, chapter);
      const bounds = await p.locator('#elliotFilm').boundingBox();
      const nav = await p.locator('#nav').boundingBox();
      assert.ok(bounds.y >= nav.y + nav.height && bounds.y + bounds.height <= height, JSON.stringify(bounds));
    }, { hasTouch:true });
  }
}
check('Reduced motion suppresses all nine home clips', 390, async (p, go, media) => {
  await go('/');
  const cards = p.locator('.clip-card');
  assert.equal(await cards.count(), 9);
  for (const card of await cards.all()) await card.focus();
  assert.deepEqual(media, []);
});
check('Pause motion stops the active clip and prevents another', 1440, async (p, go) => {
  await go('/');
  const cards = p.locator('.clip-card');
  await cards.first().focus();
  await p.waitForFunction(() => !!document.querySelector('.clip-video.is-playing'));
  await p.locator('#motionToggle').evaluate(el => el.click());
  await cards.nth(1).focus();
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('video')].every(v => v.paused)));
}, { reducedMotion:'no-preference' });
check('Native controls, transcript and real links without scripts', 320, async (p, go) => {
  await go('/');
  assert.equal(await p.locator('.neuron:visible').count(), 9);
  assert.equal(await p.locator('.studio-preview a:visible').count(), 2);
  await go('/see-it-work?story=home#system-film');
  assert.ok(await p.isVisible('#filmScope'));
  assert.ok(await p.isVisible('#elliotFilm[controls]'));
  await p.locator('.story-film-extras > summary').click();
  await p.locator('.film-dialogue summary').click();
  assert.ok(await p.isVisible('.film-dialogue p'));
}, { javaScriptEnabled:false });

(async () => {
  const browser = await chromium.launch({ args:['--mute-audio'] });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  let passed = 0;
  try {
    for (const {name, width, run, options} of checks) {
      const context = await browser.newContext({ viewport:{width,height:width === 320 ? 640 : width === 390 ? 844 : 900},
        reducedMotion:'reduce', hasTouch:width <= 390, serviceWorkers:'block', ...options });
      const p = await context.newPage(), media = [], errors = [];
      p.setDefaultTimeout(9000);
      p.on('pageerror', e => errors.push(e.message));
      await p.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== base || url.pathname.startsWith('/api/') || route.request().method() !== 'GET') return route.abort();
        if (url.pathname.endsWith('.mp4')) media.push(url.pathname);
        return route.continue();
      });
      try {
        await run(p, uri => p.goto(base + uri), media, unavailable);
        assert.deepEqual(errors, []);
        console.log('ok', width, name); passed++;
      } catch (e) { console.error('FAIL', width, name, e); process.exitCode = 1; }
      finally { unavailable.clear(); await context.close(); }
    }
    console.log(passed + ' of ' + checks.length + ' passed');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
