// Registered by studio.js. Exercise the public navigation rather than switching CSS in a test.
const assert = require('node:assert/strict');

module.exports = function phoneChecks(check) {
  const visibleStart = async (p, selector) => p.waitForFunction(sel => {
    const el = document.querySelector(sel);
    if (!el || !el.getClientRects().length) return false;
    const top = el.getBoundingClientRect().top;
    return top >= document.querySelector('#nav').getBoundingClientRect().bottom - 1 && top < innerHeight * .5;
  }, selector);
  const fits = async p => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  const focused = (p, selector) => p.evaluate(sel => document.activeElement.matches(sel), selector);

  for (const width of [320, 390]) {
    check('Phone menu reaches the home sections and preserves access to every offer', width, async (p, go) => {
      await go('/');
      assert.equal(await p.locator('.page-shortcuts a').count(), 8);
      for (const id of ['your-say','what-we-build','system-film','receptionist','fresh-eyes']) {
        await p.tap('#navMenuToggle');
        await p.tap('.page-shortcuts a[href="#' + id + '"]');
        await visibleStart(p, '#' + id);
        assert.equal(await p.getAttribute('#navMenuToggle','aria-expanded'), 'false');
      }
      await p.tap('.look-sample summary');
      assert.ok(await p.isVisible('.look-page'));
      await go('/#working-together');
      await visibleStart(p, '#working-together');
      await p.waitForSelector('#working-together[open] .home-steps:visible');
      assert.equal(await p.locator('.home-steps li:visible').count(), 4);
      assert.ok(await p.locator('.price-grid .price-link:visible').count() >= 6);
      await fits(p);
    });

    check('One demo, next demo, directory and full-page reading retain the same intake draft', width, async (p, go) => {
      await go('/see-it-work');
      const sections = p.locator('main > section[id]:visible');
      assert.equal(await sections.count(), 0);
      await p.tap('.demo-paths a[href="#owner-dashboard"]');
      await visibleStart(p, '#owner-dashboard');
      assert.equal(await sections.count(), 1);
      await p.tap('.demo-pager a:last-child');
      await visibleStart(p, '#your-day');
      await p.tap('.demo-pager a:last-child');
      await visibleStart(p, '#connected-tools');
      await p.tap('.demo-index a[href="#intake"]');
      await visibleStart(p, '#intake');
      await p.fill('#workflowInput','Sample project only');
      await p.tap('.demo-pager a:first-child');
      await visibleStart(p, '#demo-index');
      await p.tap('#showAllDemos');
      assert.equal(await sections.count(), 9);
      assert.equal(await p.inputValue('#workflowInput'),'Sample project only');
      await p.tap('#showAllDemos');
      await p.tap('.demo-index a[href="#intake"]');
      await visibleStart(p, '#intake');
      assert.equal(await p.locator('#workflowInput:visible').count(), 1);
      assert.equal(await p.inputValue('#workflowInput'),'Sample project only');
      await fits(p);
    });

    check('Map, question and chart shortcuts put keyboard focus below the header', width, async (p, go) => {
      await go('/see-it-work#owner-dashboard');
      for (const [key, target] of [['map','.ab-map canvas'],['ask','.ab-ask form input'],['charts','.is-donut h3']]) {
        await p.tap('[data-map-jump="' + key + '"]');
        await p.waitForFunction(sel => {
          const r = document.querySelector(sel).getBoundingClientRect();
          return r.top >= document.querySelector('#nav').getBoundingClientRect().bottom - 1 && r.top < innerHeight - 44;
        }, target);
        assert.ok(await focused(p, target));
      }
      assert.ok(await p.isVisible('#chatDock'));
      await fits(p);
    });
  }

  check('Map question shortcut exits the tour and focuses a usable input', 320, async (p, go) => {
    await go('/see-it-work#owner-dashboard');
    await p.tap('.ab-start');
    await p.tap('.ab-story [data-act=next]');
    assert.ok(await p.isHidden('.ab-ask form input'));
    const filters = () => p.locator('.ab-filters [aria-pressed=true]').allTextContents();
    const selected = await filters();
    await p.tap('[data-map-jump=ask]');
    assert.deepEqual(await filters(), selected);
    assert.ok(await p.isVisible('.ab-ask form input:focus'));
    await p.fill('.ab-ask form input','How many calls?');
    await p.press('.ab-ask form input','Enter');
    await p.waitForSelector('.ab-a.is-live:not(.ab-wait)');
  });
  check('Changing examples stops the hidden board workflow', 390, async (p, go) => {
    await go('/see-it-work#connected-tools');
    await p.tap('#app-workbench [data-act=watch]');
    await p.waitForSelector('.cb-map.is-playing');
    await p.tap('#navMenuToggle');
    await p.tap('.page-shortcuts [href="#connected-inquiry"]');
    await p.waitForSelector('#connected-inquiry:visible');
    const stage = p.locator('#app-workbench .cb-stage header span').last();
    const before = await stage.textContent();
    assert.ok(before);
    await p.waitForTimeout(2500);
    assert.equal(await stage.textContent(), before);
    assert.equal(await p.locator('.cb-map.is-playing').count(),0);
  }, {reducedMotion:'no-preference'});

  check('Keyboard directory navigation supports all demos, history and wider windows', 390, async (p, go) => {
    await go('/see-it-work');
    await p.locator('.demo-more a[href="#system-film"]').press('Enter');
    for (const id of ['system-film','owner-dashboard','your-day','connected-tools','connected-inquiry','start-here','software-in-use','approach','assistant-demo']) {
      await visibleStart(p, '#' + id);
      assert.ok(await focused(p, '#' + id), id);
      assert.equal(await p.locator('main > section[id]:visible').count(), 1);
      const next = p.locator('.demo-pager a:last-child');
      if (id === 'assistant-demo') {
        // Simulate the second history event arriving after focus has moved.
        await next.focus();
        await p.evaluate(() => window.dispatchEvent(new HashChangeEvent('hashchange')));
        assert.ok(await focused(p, '.demo-pager a:last-child'), 'a late hashchange must not steal focus');
      }
      await next.press('Enter');
    }
    await visibleStart(p, '#system-film');
    await p.goBack(); await visibleStart(p,'#assistant-demo');
    await p.goForward(); await visibleStart(p,'#system-film');
    await p.setViewportSize({width:1280,height:850});
    await p.waitForFunction(() => !document.querySelector('.demo-pager'));
    assert.equal(await p.locator('main > section[id]:visible').count(), 9);
    await fits(p);
  });


  check('Back exits a full-screen map, unlocks scrolling and returns to a normal map', 390, async (p, go) => {
    await go('/see-it-work');
    await p.tap('.demo-paths a[href="#owner-dashboard"]');
    await p.tap('[data-act=big]');
    assert.ok(await p.evaluate(() => document.documentElement.classList.contains('ab-lock')));
    await p.goBack();
    await p.waitForFunction(() => !location.hash && !document.documentElement.classList.contains('ab-lock'));
    assert.ok(await p.isVisible('#navMenuToggle'));
    await p.evaluate(() => scrollTo(0,0));
    await p.mouse.wheel(0,350);
    await p.waitForFunction(() => scrollY > 30);
    await p.goForward(); await visibleStart(p, '#owner-dashboard');
    assert.equal(await p.getAttribute('[data-act=big]','aria-pressed'),'false');
  });

  check('Leaving a business story stops the running walkthrough', 390, async (p, go) => {
    await go('/see-it-work?story=appointments#system-film');
    await p.tap('#storyPlay');
    assert.match(await p.innerText('#storyPlay'), /Pause/);
    await p.tap('.demo-pager a:last-child');
    await visibleStart(p, '#owner-dashboard');
    assert.match(await p.textContent('#storyPlay'), /Play the workflow/);
  }, { reducedMotion:'no-preference' });

  check('Rotation keeps the active field, draft and single-demo preference', 390, async (p, go) => {
    const rotate = async (width, field) => {
      await p.setViewportSize({ width, height:width === 390 ? 844 : 390 });
      await p.waitForFunction(({field,width}) => {
        const el = document.querySelector(field), r = el.getBoundingClientRect();
        return innerWidth === width && el === document.activeElement && r.height > 0 &&
          r.top >= document.querySelector('#nav').getBoundingClientRect().bottom && r.bottom <= innerHeight;
      }, {field,width});
    };
    await go('/see-it-work#connected-inquiry');
    await p.tap('[data-sam=edit]');
    await p.selectOption('#sam-target', {index:1});
    await p.focus('#sam-target');
    await rotate(844,'#sam-target'); await rotate(390,'#sam-target');
    assert.equal(await p.inputValue('#sam-target'),'Six weeks');
    await p.tap('.demo-index a[href="#intake"]');
    await p.fill('#workflowInput','A fictional inquiry');
    await rotate(844,'#workflowInput'); await rotate(390,'#workflowInput');
    assert.equal(await p.inputValue('#workflowInput'),'A fictional inquiry');
    assert.equal(await p.locator('main > section[id]:visible').count(), 1);
    await p.setViewportSize({width:844,height:390});
    await go('/see-it-work');
    await p.click('.workflow-trial summary');
    await p.fill('#workflowInput','Landscape first');
    await rotate(390,'#workflowInput');
    assert.equal(await p.inputValue('#workflowInput'),'Landscape first');
  });

  check('Directory and details keep the full content with scripts disabled', 390, async (p, go) => {
    await go('/see-it-work#connected-tools');
    assert.equal(await p.locator('main > section[id]:visible').count(), 9);
    assert.ok(await p.isHidden('#showAllDemos'));
    await go('/');
    assert.ok(await p.isVisible('.look-page'));
    assert.ok(await p.isVisible('.home-steps'));
  }, { javaScriptEnabled:false });

  for (const width of [390,1440]) check('Work keeps three interactive previews within the preview image budget', width, async (p, go) => {
    const loaded = [], images = new Map();
    p.on('request', req => loaded.push(new URL(req.url()).pathname));
    p.on('response', r => {
      if (new URL(r.url()).pathname.startsWith('/assets/products/') && r.request().resourceType() === 'image')
        images.set(r.url(), Number(r.headers()['content-length']));
    });
    await go('/work');
    const previews = p.locator('.proto .example-art');
    assert.equal(await previews.count(), 3);
    for (const preview of await previews.all()) {
      await preview.scrollIntoViewIfNeeded();
      assert.ok(await preview.isVisible());
      for (const image of await preview.locator('img').all()) await image.evaluate(el => el.decode());
    }
    assert.ok(!loaded.some(x => /(?:business-stories|studio-experience|software-scenes|automation-story).css$|-preview.jpg$/.test(x)));
    const bytes = [...images.values()];
    assert.ok(bytes.length > 0 && bytes.every(n => n > 0) && bytes.reduce((a,b) => a+b,0) <= 120000, JSON.stringify([...images]));
  });
};
