const assert = require('node:assert/strict');

module.exports = function visitorChecks(check) {
  for (const width of [320, 390, 768, 966, 1366]) {
    const tap = (p, s) => width <= 390 ? p.tap(s) : p.click(s);
    const fits = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const map = async (p, go) => {
      await p.clock.setFixedTime(new Date(2026, 11, 29, 12));
      await go('/see-it-work#owner-dashboard');
      await p.waitForSelector('.ab-map canvas');
    };
    check('App gallery offers Sam before the three app cards', width, async (p, go) => {
      await go('/#example-work');
      const link = p.locator('.inquiry-example');
      const bounds = await link.boundingBox();
      assert.ok(bounds.y + bounds.height <= (await p.locator('#sample-polish').boundingBox()).y);
      assert.ok(bounds.y + bounds.height <= p.viewportSize().height);
      assert.equal(await link.getAttribute('href'), '/see-it-work#connected-inquiry');
      await fits(p);
    });
    check('Map dates and service choices stay with the map and reset together', width, async (p, go) => {
      await map(p, go);
      const tiles = await p.locator('.ab-tiles').boundingBox();
      const holder = await p.locator('#analyticsDemo').boundingBox();
      assert.ok(tiles.width > holder.width * .6);
      const filters = p.locator('.ab-filters'), canvas = p.locator('.ab-map canvas');
      const box = await filters.boundingBox(), at = await canvas.boundingBox();
      assert.ok(Math.abs(at.y - box.y - box.height) < 32 && box.width >= at.width - 4);
      await tap(p, '[data-map-jump=map]');
      assert.ok((await filters.boundingBox()).y >= 64);
      await tap(p, '.ab-dates [data-range="90"]');
      await tap(p, '.ab-svcs [data-svc="Cooling"]');
      assert.match(await p.innerText('.ab-current'), /Cooling.*90 days/);
      assert.equal(await p.locator('.ab-hello:visible').count(), 0);
      await tap(p, '[data-reset-scope]');
      assert.equal(await p.getAttribute('.ab-dates [data-range="365"]', 'aria-pressed'), 'true');
      assert.equal(await p.locator('.ab-svcs [aria-pressed=true]').count(), 0);
      await fits(p);
    });
    check('Missed calls lead with counts, then an editable estimate', width, async (p, go) => {
      await map(p, go);
      await tap(p, '.ab-dates [data-range="90"]');
      await tap(p, '.ab-svcs [data-svc="Cooling"]');
      const input = p.locator('.ab-ask form input');
      await input.fill('How many calls did I miss?');
      await input.press('Enter');
      const live = p.locator('.ab-a.is-live:not(.ab-wait)');
      assert.match(await live.locator('strong').first().innerText(), /^58 of 260 .*missed/i);
      assert.match(await live.innerText(), /estimate/i);
      const slider = live.locator('input[type=range]');
      await slider.press('Home');
      assert.equal(await live.locator('output').innerText(), '$0');
      assert.match(await live.locator('strong').first().innerText(), /^58 of 260/);
      await tap(p, '[data-to-filters]');
      assert.ok(await p.locator('.ab-filters').evaluate(el => document.activeElement === el));
      await tap(p, '[data-reset-scope]');
      assert.equal(await p.locator('.ab-a.is-live').count(), 0);
      await fits(p);
    });
    check('Map findings highlight their pins with keyboard and pointer and open the right town', width, async (p, go) => {
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await map(p, go);
      const card = p.locator('[data-find="1"]');
      await card.focus();
      await p.waitForSelector('[data-find="1"].is-linked', {timeout: 1500});
      assert.match(await card.innerText(), /Riviera Beach/);
      if (width >= 966) {
        const pin = await p.locator('.ab-map canvas').evaluate(el => {
          const ctx = el.getContext('2d'), { width:w, height:h } = el;
          const pixels = ctx.getImageData(0,0,w,h).data;
          // Locate the coral Tequesta marker in the rendered map.
          for (let i=0; i<pixels.length; i+=4) {
            if (pixels[i]===255 && pixels[i+1]===153 && pixels[i+2]===125)
              return {x:(i/4 % w)*el.clientWidth/w, y:Math.floor(i/4/w)*el.clientHeight/h+10};
          }
        });
        assert.ok(pin);
        await p.locator('.ab-map canvas').hover({position:pin});
        await p.waitForSelector('[data-find="0"].is-linked', {timeout: 1500});
        assert.equal(await p.locator('.ab-find.is-linked').count(), 1);
        await p.mouse.move(4,4);
        assert.ok(await card.evaluate(el => el.classList.contains('is-linked')));
      }
      if (width <= 390) await card.tap();
      else await card.press('Enter');
      assert.match(await p.locator('.ab-a.is-live:not(.ab-wait)').innerText(), /Riviera Beach/);
      await fits(p);
    });
    check('Intake review and return preserve the inquiry and retire stale drafts', width, async (p, go) => {
      await go('/see-it-work#intake');
      const msg = 'Name:\nEmail: example@example.com\nA website for a second location.';
      await p.fill('#workflowInput', msg);
      await tap(p, '#workflowRun');
      assert.equal(await p.locator('#workflowReview:visible').count(), 1);
      await p.press('#workflowReview', 'Enter');
      assert.ok(await p.locator('#workflowNext').evaluate(el => document.activeElement===el));
      assert.ok((await p.locator('#workflowReason').boundingBox()).y < p.viewportSize().height - 60);
      await tap(p, '#workflowEdit');
      assert.ok(await p.locator('#workflowInput').evaluate(el => document.activeElement===el));
      assert.equal(await p.inputValue('#workflowInput'), msg);
      await p.fill('#workflowInput', ' ');
      assert.ok(await p.isHidden('#workflowReview') && await p.isHidden('#workflowOutput'));
      await tap(p, '#workflowRun');
      assert.ok(await p.isHidden('#workflowReview'));
      await fits(p);
    });
  }
};
