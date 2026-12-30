// Stage 6: actual handoffs between the public pages, under studio.js's local server.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');

module.exports = function integrationChecks(check) {
  const selected = (p, key) => p.getAttribute('[data-' + key + '][aria-selected=true]', 'data-' + key);
  const tapOrEnter = (p, width) => async selector => {
    const link = p.locator(selector).first();
    if (width < 500) await link.tap();
    else { await link.focus(); await link.press('Enter'); }
  };
  const position = async (p, selector) => {
    await p.waitForFunction(sel => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      const bottom = document.querySelector('#nav')?.getBoundingClientRect().bottom || 0;
      return r && r.top >= bottom - 1 && r.top < innerHeight * 0.6;
    }, selector);
  };
  for (const width of [390, 1440]) {
    check('Film to Sam to dashboard inquiry retains the selected tool and excludes sample details', width, async (p, go) => {
      const hit = tapOrEnter(p, width), sent = [];
      await p.route('**/api/lead', r => {
        sent.push(r.request().postDataJSON());
        return r.fulfill({ json: { ok:true } });
      });
      await go('/');
      await hit('.studio-preview a[href="#system-film"]');
      await hit('#system-film .next-step a[href*="connected-tools"]');
      await p.waitForURL('**/see-it-work#connected-tools');
      await hit('#connected-tools .sam-link'); await p.waitForURL('**/see-it-work#connected-inquiry');
      assert.equal(await p.locator('[data-workspace]').count(), 8);
      await hit('[data-workspace=reports]');
      assert.equal(new URL(p.url()).searchParams.get('samView'), 'reports');
      await p.reload();
      assert.equal(await selected(p,'workspace'), 'reports');
      await hit('#samInquiry');
      assert.equal(await p.inputValue('#agentTopic'), 'reports');
      await hit('#agentForm'); await p.waitForURL('**/contact?interest=reports');
      assert.match(await p.inputValue('#details'), /dashboard/);
      await p.fill('#name','Pat Example'); await p.fill('#email','pat@example.com');
      assert.equal(sent.length, 0);
      await hit('#btnSubmit'); await p.waitForSelector('#success.active');
      assert.equal(sent.length, 1);
      assert.deepEqual(sent[0].extra.services, ['Connected tools or reports']);
      assert.doesNotMatch(JSON.stringify(sent), /SAM-104|second location|budget and timing/i);
    });

    check('Appointment story to salon call, no answer and an independent team example', width, async (p, go) => {
      const hit = tapOrEnter(p, width);
      await go('/#your-business');
      await hit('a[href*="story=appointments"]');
      await p.waitForURL('**/see-it-work?story=appointments#system-film');
      assert.equal(await selected(p,'story'), 'appointments');
      await hit('#storyExample'); await p.waitForURL('**/try?business=salon');
      assert.equal(await p.inputValue('[name=tryKind]:checked'),'salon');
      assert.ok(await p.isVisible('#trySetup'));
      await p.fill('#tryName','Sample Salon'); await hit('[data-scenario=missed]');
      assert.ok(!await p.isVisible('#scWorkflow'));
      await p.waitForTimeout(440); await hit('[data-action=miss]');
      assert.match(await p.innerText('#scTitle'), /Nobody answered/);
      assert.equal(await p.locator('#scInbox article').count(), 0);
      assert.equal(await p.getAttribute('#scNext','href'), '/start?offer=receptionist');
      assert.match(await p.innerText('#scNext'),/waitlist/i);
      await hit('#scWorkflow'); await p.waitForURL('**/see-it-work#connected-inquiry');
      assert.doesNotMatch(await p.innerText('#samRecord'), /Sample Salon/);
      assert.match(await p.innerText('#samRecord'), /SAM-104/);
    });

    check('The professional story opens Sam’s inbox and preserves changes on reload', width, async (p, go) => {
      const hit = tapOrEnter(p, width);
      await go('/see-it-work?story=home&tool=crm#system-film');
      await hit('[data-story=professional]');
      assert.equal(await p.getAttribute('#storyInquiry','href'), '/start?offer=followup');
      await hit('#storyExample'); await position(p, '#connected-inquiry');
      assert.equal(await selected(p,'workspace'), 'email');
      assert.equal(await p.getAttribute('#samInquiry','href'), '/contact?interest=followup');
      await hit('[data-workspace=reports]'); await p.reload();
      assert.equal(await selected(p,'story'), 'professional');
      assert.equal(await selected(p,'workspace'), 'reports');
      assert.equal(await p.getAttribute('#samInquiry','href'), '/contact?interest=reports');
    });

    check('Demo index to Apps follows the product order, then returns to the gallery', width, async (p, go) => {
      const hit = tapOrEnter(p,width);
      await go('/see-it-work');
      assert.deepEqual(await p.locator('.demo-paths a').evaluateAll(links => links.map(e => e.getAttribute('href'))),
        ['/try','#connected-tools','#owner-dashboard','/work']);
      await hit('.demo-paths a[href="/work"]'); await p.waitForURL('**/work');
      const apps = ['polish','bramble','briar'];
      assert.deepEqual(await p.locator('.proto').evaluateAll(list => list.map(e => e.id)), apps);
      if (width < 500) { await hit('.example-index a[href="#polish"]'); await position(p, '#polish'); }
      await hit('.proto .example-actions a[href="/polish"]');
      for (const app of apps) {
        await p.waitForURL('**/' + app);
        assert.equal(await p.getAttribute('.site nav a:last-child','href'), '/contact?topic=' + app);
        assert.equal(await p.getAttribute('.pitch-actions .btn','href'), '/contact?interest=build-' + app);
        await hit('nav.next a:last-child');
      }
      await p.waitForURL('**/work');
    });

    check('Form rejection, offline, invalid body and retry leave the visitor in control', width, async (p, go) => {
      for (const [route, expected] of [['/contact?interest=build-polish','App or customer portal'],['/start?offer=help','Not sure yet']]) {
        const sent = [];
        const mock = r => {
          sent.push(r.request().postDataJSON());
          if (sent.length === 1) return r.fulfill({ status:200, json:{ ok:false } });
          if (sent.length === 2) return r.abort('internetdisconnected');
          if (sent.length === 3) return r.fulfill({ status:200, contentType:'text/html', body:'<p>Offline</p>' });
          if (sent.length === 4) return r.fulfill({ status:503, json:{ok:false} });
          return r.fulfill({ json:{ok:true} });
        };
        await p.route('**/api/lead', mock); await go(route);
        await p.fill('#name','Pat Example'); await p.fill('#email','pat@example.com');
        for (let i = 0; i < 4; i++) {
          await p.click('#btnSubmit');
          await p.waitForFunction(() => document.activeElement.id === 'deliveryNotice');
          assert.ok(await p.isVisible('#draftEmail')); assert.ok(!await p.isVisible('#success.active'));
          assert.equal(await p.inputValue('#email'),'pat@example.com');
          assert.ok(await p.isEnabled('#btnSubmit')); assert.equal(sent.length, i+1);
          assert.ok(p.url().endsWith(route));
        }
        await p.fill('#name','Pat Edited'); await p.click('#btnSubmit');
        await p.waitForSelector('#success.active'); assert.ok(!await p.isVisible('#deliveryNotice'));
        assert.equal(sent.length, 5); assert.equal(sent[4].name,'Pat Edited');
        assert.deepEqual(sent[4].extra.services,[expected]);
        await p.unroute('**/api/lead', mock);
      }
    });
  }

  check('Film failure leaves caption text accessible and a deliberate retry restores playback', 390, async (p, go, media, unavailable) => {
    const mp4 = '**/abacoa-digital-90s-web-1080p.mp4';
    unavailable.add(path.basename(mp4));
    await p.route(mp4, r => r.abort()); await go('/#system-film'); await p.tap('#filmPlay');
    await p.waitForSelector('.media-notice:visible');
    await p.tap('#studioTranscript summary');
    const vtt = fs.readFileSync(path.join(root,'assets/abacoa-digital-90s.vtt'),'utf8');
    const captionText = vtt.split(/\r?\n/).filter(l => l && !l.includes('-->') && l !== 'WEBVTT').join(' ');
    assert.equal((await p.locator('#studioTranscript p').allInnerTexts()).join(' '), captionText);
    unavailable.delete(path.basename(mp4));
    await p.unroute(mp4); await p.tap('#filmPlay');
    await p.waitForFunction(() => document.getElementById('elliotFilm').currentTime > 0);
    assert.ok(!await p.isVisible('.media-notice'));
  });

  check('A missing clip leaves the service example and its destination usable', 320, async (p, go, media, unavailable) => {
    unavailable.add('calls.mp4');
    await p.route('**/clips/calls.mp4', r => r.abort());
    await go('/services#service-voice');
    await p.locator('#service-voice video').evaluate(v => v.load());
    await p.waitForSelector('#service-voice .media-notice:visible');
    await p.tap('#service-voice a[href="/try"]'); await p.waitForURL('**/try');
    assert.ok(await p.isVisible('#trySetup'));
  });

  check('Older map, demo and workspace bookmarks reach visible content', 390, async (p, go) => {
    for (const [id, target] of [['deskPanel','owner-dashboard'],['explore-more','demo-index'],['connected-tools','connected-tools']]) {
      await go('/#' + id);
      await p.waitForURL('**/see-it-work#' + target);
      await position(p, '#' + target);
    }
    await go('/see-it-work?story=constructor&tool=invalid#system-film');
    assert.equal(await selected(p,'story'),'home');
    assert.equal(await selected(p,'workspace'),'email');
    await go('/try?business=invalid'); assert.equal(await p.inputValue('[name=tryKind]:checked'), 'home');
  });

  check('Back and Forward restore the story, team view and inquiry without changing Sam', 390, async (p, go) => {
    await go('/see-it-work');
    await p.tap('.demo-index a[href="#connected-inquiry"]');
    await p.tap('[data-workspace=reports]');
    const reports = p.url();
    await p.goBack();
    await p.waitForFunction(() => location.hash === '');
    assert.equal(await selected(p, 'workspace'), 'email');
    assert.equal(await p.getAttribute('#samInquiry', 'href'), '/contact?interest=operations');
    await p.goForward(); await p.waitForURL(reports);
    assert.equal(await selected(p, 'workspace'), 'reports');
    assert.equal(await p.getAttribute('#samInquiry', 'href'), '/contact?interest=reports');
    await p.tap('.demo-index a[href="#system-film"]'); await p.tap('[data-story=professional]');
    const professional = p.url();
    await p.goBack(); await p.waitForURL(reports);
    assert.equal(await selected(p, 'story'), 'home');
    assert.equal(await p.getAttribute('#storyInquiry','href'), '/start?offer=workflows');
    await p.goForward(); await p.waitForURL(professional);
    assert.equal(await selected(p, 'story'), 'professional');
    assert.equal(await p.getAttribute('#storyInquiry','href'), '/start?offer=followup');
    assert.match(await p.innerText('#samRecord'), /SAM-104/);
  });

  for (const width of [320,390,1440]) check('Board view, Sam’s topic and reload stay independent', width, async (p, go) => {
    const href = s => p.getAttribute(s, 'href');
    const tool = () => new URL(p.url()).searchParams.get('tool');
    const verifyScreen = async name => {
      assert.equal(await p.getAttribute('#app-workbench','data-screen'),name);
      assert.equal(await href('#workspaceInquiry'),'/contact?interest=followup');
    };
    await go('/see-it-work?tool=reports#app-workbench');
    if (width <= 390) {
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(300);
      await position(p, '#app-workbench .cb-scene');
    }
    assert.equal(await href('#workspaceInquiry'),'/contact?interest=reports');
    await p.click('#app-workbench [data-node=inbox]');
    await verifyScreen('inbox');
    assert.equal(tool(),'email');
    await p.click('.sam-link');
    await p.waitForURL('**#connected-inquiry');
    assert.equal(await href('#samInquiry'),'/contact?interest=operations');
    assert.equal(new URL(p.url()).searchParams.has('tool'),false);
    await p.goBack(); await p.waitForSelector('#app-workbench .cb-scene:visible'); await verifyScreen('inbox');
    await p.reload(); await verifyScreen('inbox');
    await go('/see-it-work#software-in-use');
    await p.locator('#software-in-use a[data-workspace-link=crm]:visible').first().click();
    assert.equal(tool(),'crm');
    await verifyScreen('customers');
    await p.reload(); await verifyScreen('customers');
    await p.goBack(); await p.waitForURL('**/see-it-work#software-in-use');
    await p.waitForSelector('#software-in-use:visible');
  });

  // Route the real form body through our edge function. Only the upstream service is fake.
  for (const width of [390,1440]) check('Lead proxy passes through refusal, then accepts one corrected request per form', width, async (p, go) => {
    const source = fs.readFileSync(path.join(root,'api/lead.js'),'utf8');
    const {handle} = await import('data:text/javascript,' + encodeURIComponent(source));
    const env = {LEADS_URL:'https://agent.invalid/leads', LEADS_SECRET:'local-fixture'};
    const sent = [], replies = [];
    await p.route('**/api/lead', async route => {
      const body = route.request().postData();
      const request = new Request('https://www.abacoadigital.com/api/lead', {
        method:'POST', headers:{origin:'https://www.abacoadigital.com','content-type':'application/json'}, body
      });
      const result = await handle(request, {env, fetchImpl:async (url, init) => {
        sent.push([url, JSON.parse(init.body)]);
        return Response.json({ok:sent.length % 2 === 0});
      }});
      const reply = await result.text();
      replies.push([result.status, JSON.parse(reply).ok]);
      await route.fulfill({status:result.status,contentType:'application/json',body:reply});
    });
    for (const [url, service] of [['/contact?interest=build-briar','App or customer portal'],['/start?offer=help','Not sure yet']]) {
      const count = sent.length;
      await go(url);
      await p.fill('#name','Avery Example');
      await p.fill('#email','avery@example.com');
      await p.click('#btnSubmit');
      await p.waitForSelector('#deliveryNotice:visible');
      assert.ok(!await p.isVisible('#success.active'));
      assert.equal(await p.inputValue('#email'),'avery@example.com');
      assert.equal(sent.length,count+1);
      await p.fill('#name','Avery Revised');
      await p.click('#btnSubmit');
      await p.waitForSelector('#success.active');
      assert.equal(sent.length,count+2);
      assert.deepEqual(replies.slice(count),[[200,false],[200,true]]);
      const [dest, entry] = sent.at(-1);
      assert.equal(dest,env.LEADS_URL);
      assert.equal(entry.name,'Avery Revised');
      assert.equal(entry.email,'avery@example.com');
      assert.deepEqual(entry.extra.services,[service]);
      assert.ok(!('_hp' in entry || '_elapsed_ms' in entry));
      assert.doesNotMatch(entry.message,/SAM-104|Sample Salon|Lantern & Lark/);
    }
  });
  check('Demo directory uses separate rows for headings and descriptions on a narrow phone', 320, async (p,go) => {
    await go('/see-it-work');
    const paths = p.locator('.demo-paths a');
    assert.equal(await paths.count(),4);
    for (const card of await paths.all()) assert.ok(await card.evaluate(a => {
      const heading = a.querySelector('strong').getBoundingClientRect(), detail = a.querySelector('span').getBoundingClientRect();
      return heading.width > 100 && heading.bottom <= detail.top && detail.right <= innerWidth;
    }));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),320);
  });

  check('A stalled request releases both forms after 25 seconds without an automatic resend', 390, async (p,go) => {
    await p.clock.install();
    for (const page of ['/contact?interest=build-briar','/start?offer=help']) {
      let calls = 0, release;
      const held = new Promise(resolve => { release = resolve; });
      const pause = async route => {
        calls++;
        await held;
        await route.abort().catch(() => {});
      };
      await p.route('**/api/lead',pause);
      try {
        await go(page);
        await p.fill('#name','Avery Example');
        await p.fill('#email','avery@example.com');
        const request = p.waitForRequest('**/api/lead');
        await p.click('#btnSubmit'); await request;
        await p.clock.fastForward(16000);
        assert.ok(await p.isDisabled('#btnSubmit'));
        await p.clock.fastForward(10000);
        await p.waitForSelector('#deliveryNotice:visible');
        assert.ok(await p.isEnabled('#btnSubmit'));
        assert.ok(await p.isVisible('#draftEmail'));
        assert.ok(!await p.isVisible('#success.active'));
        assert.equal(await p.inputValue('#email'),'avery@example.com');
        assert.equal(calls,1);
      } finally {
        release();
        await p.unroute('**/api/lead',pause);
      }
    }
  });
  check('A selected tool remains visible after rotating in both directions', 390, async (p,go) => {
    await go('/see-it-work?tool=reports#app-workbench');
    const scene = '#app-workbench .cb-scene';
    await position(p,scene);
    for (const viewport of [{width:844,height:390},{width:390,height:844}]) {
      await p.setViewportSize(viewport);
      await position(p,scene);
      assert.equal(await p.getAttribute('#workspaceInquiry','href'),'/contact?interest=reports');
    }
  });

  check('All fourteen entry pages expose reachable navigation and unique IDs', 320, async (p, go) => {
    const pages = fs.readdirSync(root).filter(n => n.endsWith('.html'));
    assert.ok(pages.length >= 14);
    for (const file of pages) {
      const slug = file.replace('.html','');
      await go(slug === 'index' ? '/' : '/' + slug);
      const report = await p.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
        return { duplicates:ids.filter((id,i) => ids.indexOf(id) !== i), overflow:document.documentElement.scrollWidth - innerWidth };
      });
      assert.deepEqual(report, {duplicates:[], overflow:0}, file);
      assert.equal(await p.locator('h1').count(), 1, file);
      const apps = p.locator('#mainNavLinks a[href="/work"], .site nav a[href="/work"]');
      assert.match(await apps.textContent(), /work/i, file);
      if (await p.isVisible('#navMenuToggle')) await p.tap('#navMenuToggle');
      assert.ok(await apps.isVisible(), file);
    }
  });
};
