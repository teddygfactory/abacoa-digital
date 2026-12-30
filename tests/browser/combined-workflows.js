// Run by studio.js with a local browser and sample data.
const assert = require('node:assert/strict');

module.exports = function combinedWorkflows(check) {
  for (const width of [320, 390, 768, 1366]) {
    check('Selecting Team phone brings the preview into view and preserves a draft', width, async (p, go) => {
      const choose = selector => width <= 390 ? p.tap(selector) : p.click(selector);
      await go('/see-it-work#connected-inquiry');
      await choose('[data-sam=edit]');
      await p.selectOption('#sam-target', { index:1 });
      await p.selectOption('#sam-budget', { index:2 });
      await choose('[data-sam=save]');
      await choose('[data-sam=book]');
      await p.selectOption('#sam-slot', { index:1 });
      await choose('[data-sam=save]');
      await choose('[data-sam=assign]');
      await p.selectOption('#sam-owner', { index:2 });
      await choose('[data-sam=save]');
      const checkPhone = async () => {
        if (width === 1366) await p.locator('[data-workspace=phone]').evaluate(tab => {
          // Reproduce choosing the tab while only the top of the workbench is on screen.
          scrollBy({ top:tab.getBoundingClientRect().bottom - innerHeight + 14, behavior:'instant' });
        });
        await choose('[data-workspace=phone]');
        const heading = await p.locator('.sam-phone h4').boundingBox();
        assert.ok(heading.y >= 65 && heading.y + heading.height <= p.viewportSize().height,
          'team result ends at ' + (heading.y + heading.height));
        assert.match(await p.innerText('.sam-phone'), /Jordan.*Tue 10:00 AM/s);
      };
      await checkPhone();
      if (width === 1366) {
        await p.setViewportSize({width:1024, height:600});
        await choose('[data-workspace=projects]');
        await p.locator('[data-workspace=projects]').evaluate(tab => {
          tab.focus({preventScroll:true});
          scrollBy({ top:tab.getBoundingClientRect().bottom - innerHeight + 14, behavior:'instant' });
        });
        for (const key of ['ArrowRight','Enter']) {
          await p.keyboard.press(key);
          assert.ok(await p.evaluate(() => {
            const tab = document.querySelector('[data-workspace=phone]');
            return tab === document.activeElement &&
              tab.getBoundingClientRect().top >= document.querySelector('#nav').getBoundingClientRect().bottom &&
              document.querySelector('.sam-phone h4').getBoundingClientRect().bottom <= innerHeight;
          }), 'Team phone tab and result stay visible after ' + key);
        }
        await p.setViewportSize({width, height:900});
      }
      await choose('[data-sam=move]');
      await p.selectOption('#sam-slot', {index:4});
      await choose('[data-workspace=notes]');
      await checkPhone();
      assert.equal(await p.inputValue('#sam-slot'), 'Thu 3:00 PM');
      assert.match(await p.innerText('#samRecord'), /Tue 10:00 AM ET · Jordan/);
    });

    check('Workspace, Sam and intake have distinct entry points and actions', width, async (p, go) => {
      await go('/see-it-work');
      for (const id of ['connected-tools', 'connected-inquiry', 'owner-dashboard', 'intake']) {
        assert.equal(await p.locator('.demo-index a[href="#' + id + '"]').count(), 1, id);
      }
      await p.click('.demo-index a[href="#connected-tools"]');
      const board = '#app-workbench ';
      if (await p.isVisible(board + '[data-swap]')) await p.click(board + '[data-swap]');
      await p.click(board + '[data-node=inbox]');
      const inquiry = id => p.getAttribute(id, 'href');
      assert.equal(await inquiry('#workspaceInquiry'), '/contact?interest=followup');
      await p.click('#connected-tools a[href="#connected-inquiry"]');
      await p.click('[data-workspace=reports]');
      assert.equal(await inquiry('#samInquiry'), '/contact?interest=reports');
      assert.equal(await inquiry('#workspaceInquiry'), '/contact?interest=followup');
      await p.click('[data-sam=hold]');
      await p.click('[data-workspace=calendar]');
      assert.equal(await inquiry('#samInquiry'), '/contact?interest=operations');
      await p.click('.demo-index a[href="#intake"]');
      assert.ok(await p.isVisible('#workflowInput'));
      assert.doesNotMatch(await p.inputValue('#workflowInput'), /SAM-104/);
      await p.click('.demo-index a[href="#connected-inquiry"]');
      assert.match(await p.innerText('#samRecord'), /Awaiting reply/);
      assert.equal(await inquiry('#workspaceInquiry'), '/contact?interest=followup');
      assert.deepEqual(await p.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
        return ids.filter((id, index) => ids.indexOf(id) !== index);
      }), []);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    });

    check('Business map shortcuts land on the map and question field', width, async (p, go) => {
      await go('/see-it-work#owner-dashboard');
      await p.waitForSelector('.ab-ask form input');
      for (const [button, selector] of [['map', '.ab-map canvas'], ['ask', '.ab-ask form input']]) {
        const jump = p.locator('[data-map-jump=' + button + ']');
        assert.equal(await jump.count(), 1);
        await jump.press('Enter');
        const target = p.locator(selector);
        assert.ok(await target.evaluate(el => document.activeElement === el));
        const box = await target.boundingBox();
        assert.ok(box.y + box.height > 75 && box.y < p.viewportSize().height - 44);
      }
    });

    check('Home opens Sam directly and only the inquiry topic reaches the form', width, async (p, go) => {
      await go('/');
      const link = p.locator('a[href="/see-it-work#connected-inquiry"]');
      assert.equal(await link.count(), 1);
      await link.click();
      const section = p.locator('#connected-inquiry');
      // Wait for navigation and native fragment scrolling in WebKit before measuring.
      await p.waitForURL('**/see-it-work#connected-inquiry');
      await p.waitForFunction(() => {
        const y = document.querySelector('#connected-inquiry summary')?.getBoundingClientRect().top;
        return y >= 60 && y < 300;
      });
      const title = await section.locator('summary').boundingBox();
      assert.ok(title.y >= 60 && title.y < 300, 'heading visible below navigation at ' + title.y);
      const reply = await p.locator('[data-sam=edit]').boundingBox();
      assert.ok(reply.y + reply.height <= p.viewportSize().height, 'first action ends at ' + (reply.y + reply.height));
      await p.click('[data-workspace=email]');
      await p.click('#samInquiry');
      assert.equal(await p.inputValue('#agentTopic'), 'followup');
      assert.doesNotMatch(await p.inputValue('#agentBrief'), /SAM-104|Jordan|second location/i);
      await p.click('#agentForm');
      await p.waitForURL('**/contact?interest=followup');
      assert.doesNotMatch(await p.inputValue('#details'), /SAM-104|Jordan|second location/i);
    });
  }
};
