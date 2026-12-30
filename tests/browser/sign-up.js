// Browser checks for signing up and asking for help, on every page and five screen widths.
// Needs Playwright with Chromium. Run from the repository: node tests/browser/sign-up.js
// Nothing is sent: /api/ answers are made up here, and any other outside request that could carry data fails the check.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  let name = decodeURIComponent(q.url.split('?')[0]); if (name === '/') name = '/index'; if (!path.extname(name)) name += '.html';
  const file = path.join(root, name);
  if (!file.startsWith(root) || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(r);
});
const checks = [], check = (name, run, width = 1360) => checks.push([name, run, width]);
const pages = ['', 'services', 'see-it-work', 'work', 'about', 'contact', 'start', 'pay', 'privacy', 'terms', 'try'];
const open = (page, base, to) => page.goto(base + '/' + to, { waitUntil: 'domcontentloaded' });

for (const width of [320, 390, 768, 1120, 1360]) check(`Sign up is in the header of every page at ${width} px, and nothing is cut off`, async (page, base) => {
  for (const name of pages) {
    await open(page, base, name); const button = page.locator('.nav .nav-cta');
    assert.equal(await button.innerText(), 'Sign up', name); assert.equal(await button.getAttribute('href'), '/#pricing', name);
    const box = await button.boundingBox(); assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.height >= 40, `${name}: ${JSON.stringify(box)}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' is too wide');
    if (width < 1100) {
      await page.locator('#navMenuToggle').click(); assert.deepEqual(
        await page.locator('.nav-more a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
        ['/try', '/start?offer=help', 'tel:+15615897339'], name);
      for (const link of await page.locator('.nav-more a').all()) assert.equal(await link.isVisible(), true, name);
    } else { assert.equal(await page.locator('.nav-demo').isVisible(), true, name); assert.equal(await page.locator('.nav-more').first().isVisible(), false, name); }
  }
}, width);
for (const width of [320, 390, 1440]) check('Receptionist waitlist keeps booking separate and sends no order at ' + width, async (page, base) => {
  const leads = [];
  await page.route('**/api/lead', route => {
    leads.push(route.request().postDataJSON());
    return route.fulfill({json:{ok:leads.length === 2}});
  });
  await open(page,base,'');
  const plan = page.locator('#receptionist-plan');
  assert.match(await plan.innerText(), /waitlist/i);
  assert.doesNotMatch(await plan.innerText(), /sign up|pay now|starts with half/i);
  assert.equal(await plan.locator('.booking-option a').getAttribute('href'),'/start?offer=workflows');
  await plan.locator('.btn-primary').click();
  await page.waitForURL(base+'/start?offer=receptionist');
  const waitlist = async () => {
    assert.equal(await page.inputValue('#offer'),'receptionist');
    for (const id of ['#oEyebrow','#psName','#btnSubmitLabel','#offer option:checked'])
      assert.match(await page.textContent(id),/waitlist/i);
    assert.equal(await page.innerText('#psAmt'),'$299');
    assert.match(await page.innerText('#psSetup'), /\$750/);
    assert.equal(await page.locator('#phone').evaluate(el=>el.required),false);
  };
  await waitlist();
  await page.selectOption('#offer','listing');
  assert.equal(await page.innerText('#btnSubmitLabel'),'Sign up');
  await page.selectOption('#offer','receptionist');
  await waitlist();
  await page.fill('#name','Avery Example'); await page.fill('#email','avery@example.com');
  await page.fill('#business','Example Pool Care');
  await page.click('#btnSubmit'); await page.waitForSelector('#deliveryNotice:visible');
  assert.ok(!await page.isVisible('#success.active'));
  assert.equal(await page.inputValue('#business'),'Example Pool Care');
  await page.click('#btnSubmit'); await page.waitForSelector('#success.active');
  assert.equal(leads.length,2);
  for (const lead of leads) {
    assert.deepEqual(lead.extra.services,['AI receptionist']);
    assert.equal(lead.extra.plan,'AI receptionist');
    assert.equal(lead.extra.term,'waitlist');
    assert.match(lead.message,/^Waitlist request for AI receptionist/);
    assert.doesNotMatch(lead.message,/sign-up|send the agreement|secure payment/i);
  }
  assert.match(await page.innerText('#oDone'),/waitlist request/i);
  assert.doesNotMatch(await page.innerText('#oDone'),/sign-up|agreement|payment link/i);
  assert.ok(!await page.isVisible('#payLink') && !await page.isVisible('#bookingLink'));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  await open(page,base,'services');
  assert.match(await page.textContent('#service-voice .service-go a[href="/start?offer=receptionist"]'), /waitlist/i);
},width);

check('Every closing keeps pricing and help beside a specific next step', async (page, base) => {
  const pair = [['Pricing & sign-up', '/#pricing'], ['Help me choose', '/start?offer=help']];
  const checkLinks = async (section, label, destination) => {
    const links = page.locator(section + ' .next-step a');
    assert.deepEqual(await links.evaluateAll(list => list.map(a => [a.textContent, a.getAttribute('href')])),
      [[label + ' →', destination], ...pair], section);
    for (const link of await links.all()) assert.ok(await link.isVisible(), section);
  };
  await open(page, base, '');
  await checkLinks('#see-the-difference', 'Try the call in your browser', '/try');
  await checkLinks('#your-say', 'Try our sample business map', '/see-it-work#owner-dashboard');
  await checkLinks('#system-film', 'Follow a job across six tools', '/see-it-work#connected-tools');
  await checkLinks('#what-we-build', 'Compare services', '/services');
  await checkLinks('#your-business', 'Talk through your project', '/contact');
  for (const [name, label, destination] of [
    ['services', 'Request a consultation', '/start?offer=custom'],
    ['see-it-work', 'Discuss my workflow', '/contact?interest=operations'],
    ['work', 'Discuss a custom app', '/start?offer=apps'],
    ['about', 'Request my free look', '/contact?topic=fresh-eyes']
  ]) {
    await open(page, base, name);
    await checkLinks('main > .closing:last-child', label, destination);
  }
});
check('Every link inside the site leads somewhere', async (page, base) => {
  const seen = new Map(); for (const name of pages) { await open(page, base, name); for (const h of await page.evaluate(() => [...document.querySelectorAll('a[href]')].filter(a => a.origin === location.origin && !a.hasAttribute('data-pay') && a.getAttribute('href') !== '#').map(a => a.pathname + a.hash))) seen.set(h, name || 'home'); }
  const lost = [];
  for (const [to, from] of seen) { const [where, id] = to.split('#'), file = path.join(root, where === '/' ? 'index.html' : path.extname(where) ? where : where + '.html'); if (!fs.existsSync(file) || id && id !== 'demo' && !fs.readFileSync(file, 'utf8').includes(`id="${id}"`)) lost.push(`${to} from ${from}`); }
  assert.deepEqual(lost, []);
  for (const name of ['briar', 'bramble', 'polish']) { await open(page, base, name + '#demo'); await page.waitForFunction(() => !location.hash); }
});
check('Someone who is not sure can ask for help with only a name and an email', async (page, base) => {
  const sent = []; await page.route('**/api/lead', r => { sent.push(r.request().postDataJSON()); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await open(page, base, 'start?offer=receptionist'); await page.selectOption('#day', 'Thursday'); await page.selectOption('#time', 'Morning');
  await page.fill('#business', 'Typed first'); await page.click('[data-help]');
  assert.match(page.url(), /offer=help$/); assert.equal(await page.evaluate(() => document.activeElement.id), 'name'); for (const id of ['business', 'bizType', 'site', 'day', 'time']) assert.equal(await page.isVisible('#' + id), false, id);
  await page.click('#btnSubmit'); assert.equal(await page.locator('.has-error').count(), 2, 'name and email are still needed'); assert.equal(sent.length, 0);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto', 'validation must not animate the submit button away from a tap');
  await page.fill('#name', 'Sam Sample'); await page.fill('#email', 'sam@example.com'); await page.click('#btnSubmit'); await page.waitForSelector('#success.active');
  assert.doesNotMatch(sent[0].message, /Reach at:|Thursday|morning/);
  assert.equal(sent.length, 1); assert.equal(sent[0].company, '', 'a hidden field is not sent'); assert.deepEqual(sent[0].extra.services, ['Not sure yet']); assert.equal(sent[0].extra.term, 'help request'); assert.match(sent[0].message, /^Help request: not sure what to pick\nPrice shown: none\nPayment: none taken/); assert.match(await page.locator('#oDone').innerText(), /good place to start/);
});
check('Picking a product again brings the full form back', async (page, base) => {
  await open(page, base, 'start?offer=help'); assert.equal(await page.isVisible('[data-help]'), false); await page.selectOption('#offer', 'listing');
  assert.equal(await page.isVisible('#business'), true); assert.equal(await page.isVisible('[data-help]'), true); assert.equal(await page.innerText('#psAmt'), '$297'); assert.equal(await page.innerText('#btnSubmitLabel'), 'Sign up');
  await page.fill('#name', 'Sam'); await page.fill('#email', 'sam@example.com'); await page.click('#btnSubmit'); assert.equal(await page.locator('.has-error #business').count(), 1);
});
check('Changing the choice while a form is sending can’t change what was sent or what is confirmed', async (page, base) => {
  const sent = []; let release; const held = new Promise(done => { release = done; });
  await page.route('**/api/lead', async r => { sent.push(r.request().postDataJSON()); await held; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await open(page, base, 'start?offer=help'); await page.fill('#name', 'Sam Sample'); await page.fill('#email', 'sam@example.com'); await page.click('#btnSubmit');
  await page.waitForFunction(() => document.getElementById('offer').disabled); await page.evaluate(() => { const p = document.getElementById('offer'); p.value = 'listing'; p.dispatchEvent(new Event('change')); });
  assert.equal(await page.inputValue('#offer'), 'help'); release(); await page.waitForSelector('#success.active');
  assert.equal(sent.length, 1); assert.equal(sent[0].extra.term, 'help request'); assert.match(await page.locator('#oDone').innerText(), /good place to start/); assert.doesNotMatch(await page.locator('#oDone').innerText(), /payment/i);
});
check('Asking for help while a call request is sending still confirms the call request', async (page, base) => {
  const sent = []; let release; const held = new Promise(done => { release = done; });
  await page.route('**/api/lead', async r => { sent.push(r.request().postDataJSON()); await held; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await open(page, base, 'start?offer=custom'); for (const [id, v] of [['name', 'Sam Sample'], ['business', 'Sample Air'], ['email', 'sam@example.com'], ['phone', '5615550100']]) await page.fill('#' + id, v);
  await page.click('#btnSubmit'); await page.waitForFunction(() => document.getElementById('offer').disabled);
  const frozen = await page.locator('#phone, #details, #day').evaluateAll(fields => fields.map(field => field.disabled));
  await page.locator('[data-help]').evaluate(a => a.click()); assert.match(page.url(), /offer=custom/); release();
  assert.deepEqual(frozen, [true, true, true]); await page.waitForSelector('#success.active');
  assert.equal(sent.length, 1); assert.equal(sent[0].extra.term, 'call request'); assert.match(await page.locator('#oDone').innerText(), /custom tools call/);
});
check('A note added for a ticked choice leaves when that choice is unticked, unless it was edited', async (page, base) => {
  const box = v => page.locator(`input[name="mainfix"][value="${v}"]`);
  await open(page, base, 'contact?interest=website'); assert.equal(await box('Website refresh or new website').isChecked(), true); assert.match(await page.inputValue('#details'), /interested in a website/);
  await box('Website refresh or new website').setChecked(false, { force: true }); await box('AI receptionist').setChecked(true, { force: true }); assert.equal(await page.inputValue('#details'), '');
  await box('Website refresh or new website').setChecked(true, { force: true }); assert.match(await page.inputValue('#details'), /interested in a website/);
  await page.fill('#details', 'I am interested in a website, and a phone line.'); await box('Website refresh or new website').setChecked(false, { force: true }); assert.equal(await page.inputValue('#details'), 'I am interested in a website, and a phone line.');
});
for (const width of [320, 1360]) check(`Both forms offer a call, an email or a reply at ${width} px`, async (page, base) => {
  for (const name of ['start', 'contact']) {
    await open(page, base, name); const ways = page.locator('.help-ways a'); assert.equal(await ways.count(), 3);
    assert.deepEqual(await ways.evaluateAll(all => all.map(a => a.getAttribute('href').split('?')[0])), ['tel:+15615897339', 'mailto:hello@abacoadigital.com', '/start']);
    for (const way of await ways.all()) assert.ok((await way.boundingBox()).height >= 44); assert.match(await page.locator('.help-row').innerText(), /AI receptionist answers[\s\S]*phone provider may keep audio/);
  }
  assert.equal(await page.locator('input[value="Not sure yet"]').count(), 1);
}, width);

// Exercise the public entry points through a local, intercepted request. No lead leaves the browser.
async function mockLead(page) {
  const sent = [];
  await page.route('**/api/lead', route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  return sent;
}
async function submitOne(page, sent) {
  if (await page.isVisible('#name')) await page.fill('#name', 'Pat Example');
  await page.fill('#email', 'pat@example.com');
  assert.equal(sent.length, 0, 'review must not submit');
  await page.click('#btnSubmit');
  await page.waitForSelector('#success.active');
  assert.equal(sent.length, 1);
  return sent[0];
}
const checkedServices = page => page.locator('[name=mainfix]:checked').evaluateAll(inputs => inputs.map(input => input.value));
for (const product of ['Briar', 'Bramble', 'Polish']) {
  const slug = product.toLowerCase();
  for (const entry of ['pitch', 'tour', 'updates']) check(product + ' ' + entry + ' reaches the right inquiry', async (page, base) => {
    const sent = await mockLead(page), updates = entry === 'updates';
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, base, slug + (entry === 'tour' ? '#demo' : ''));
    if (entry === 'tour') {
      await page.waitForSelector('.dock:visible');
      for (let i = 0; i < 15 && !await page.isVisible('.dock-ask'); i++) await page.click('.dock [data-do=next]');
    }
    const link = page.locator({ pitch: '.pitch-actions .btn', tour: '.dock-ask', updates: '.product-updates' }[entry]);
    const dest = base + '/contact?' + (updates ? 'topic=' : 'interest=build-') + slug;
    assert.equal(await link.evaluate(a => a.href), dest);
    await link.click();
    await page.waitForURL(dest);
    const subject = updates ? product + ' availability' : 'Business app inspired by ' + product;
    const services = [updates ? subject : 'App or customer portal'];
    assert.equal(await page.innerText('#formTitle'), subject);
    assert.deepEqual(await checkedServices(page), services);
    const note = (await page.inputValue('#details')).trim();
    assert.ok(note.includes(product));
    assert.match(note, updates ? /^Please tell me when .+ is ready\.$/ : /^I’d like to build .+ for my business\.$/);
    assert.doesNotMatch(note, /\d|\$|@|\b(Dana|Harbor Point|Sam)\b/);
    const lead = await submitOne(page, sent);
    assert.deepEqual(lead.extra.services, services);
    assert.ok(lead.message.includes(subject) && lead.message.endsWith(note));
    assert.ok((await page.innerText('#success')).includes(subject));
    assert.doesNotMatch(lead.message, updates ? /Business app inspired|build / : /availability|when .+ is ready/);
  }, entry === 'tour' ? 390 : 1360);
}
for (const [section, key, label] of [
  ['software', 'apps', 'Custom app or portal'], ['leads', 'followup', 'Customer follow-up'],
  ['workflows', 'workflows', 'Connected workflows'], ['analytics', 'reports', 'Reports and dashboards'],
  ['story', 'reports', 'Reports and dashboards']
]) check(section + ' retains its quoted consultation from click through confirmation', async (page, base) => {
  const sent = await mockLead(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (section === 'story') {
    await open(page, base, '');
    await page.click('#jrTab3');
    await page.press('#jrEnd', 'Enter');
  } else {
    await open(page, base, 'services');
    const row = page.locator('#service-' + section);
    if (!await row.evaluate(el => el.open)) await row.locator('summary').click();
    await row.locator('.service-go a[href="/start?offer=' + key + '"]').click();
  }
  await page.waitForURL(base + '/start?offer=' + key);
  assert.equal(await page.inputValue('#offer'), key);
  assert.equal(await page.innerText('#psName'), label);
  assert.equal(await page.innerText('#psAmt'), 'Quoted');
  assert.equal(await page.innerText('#btnSubmitLabel'), 'Ask for a call');
  assert.equal(await page.inputValue('#details'), '');
  await page.fill('#business', 'Example Studio');
  await page.fill('#phone', '5615550100');
  const lead = await submitOne(page, sent);
  assert.deepEqual(lead.extra.services, [label]);
  assert.equal(lead.extra.plan, label);
  assert.equal(lead.extra.term, 'call request');
  assert.ok(lead.message.startsWith('Call request: ' + label + '\nPrice shown: Quoted'));
  assert.doesNotMatch(lead.message, /receptionist|Dana|\$299/i);
  assert.ok((await page.innerText('#oDone')).includes(label.toLowerCase()));
}, section === 'story' ? 1360 : 390);
check('Changing the need clears generated copy and keeps the visitor’s edits', async (page, base) => {
  const sent = await mockLead(page);
  await open(page, base, 'contact?interest=build-polish');
  const app = page.locator('input[value="App or customer portal"]');
  await app.uncheck({ force: true });
  assert.equal(page.url(), base + '/contact');
  assert.equal(await page.inputValue('#details'), '');
  assert.doesNotMatch(await page.innerText('#formTitle'), /Polish/);
  await app.check({ force: true });
  assert.match(page.url(), /interest=build-polish$/);
  await page.fill('#details', 'Please review our listing.');
  await app.uncheck({ force: true });
  await page.locator('input[value="Google listing improvements"]').check({ force: true });
  const lead = await submitOne(page, sent);
  assert.deepEqual(lead.extra.services, ['Google listing improvements']);
  assert.match(lead.message, /Please review our listing\.$/);
  assert.doesNotMatch(lead.message, /Polish|App or customer portal/);
});
check('A dashboard note is editable, private to the tab and used once', async (page, base) => {
  const sent = await mockLead(page), note = 'Track orders & returns, Friday #3';
  await open(page, base, 'see-it-work#owner-dashboard');
  await page.click('.map-more a');
  assert.equal(await page.inputValue('#agentTopic'), 'reports');
  await page.fill('#agentBrief', note);
  await page.selectOption('#agentTopic', 'calls');
  await page.selectOption('#agentTopic', 'reports');
  assert.equal(await page.inputValue('#agentBrief'), note);
  await page.press('#agentForm', 'Enter');
  await page.waitForURL(base + '/contact?interest=reports');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('abacoa.inquiry')), null);
  assert.equal(await page.inputValue('#details'), note);
  assert.deepEqual(await checkedServices(page), ['Connected tools or reports']);
  const lead = await submitOne(page, sent);
  assert.match(lead.message, /Project: Reports and dashboards/);
  assert.ok(lead.message.endsWith(note));
  // Start a new document. A fragment-only change would leave the submitted form in place.
  await open(page, base, 'work');
  await open(page, base, 'contact?interest=reports#review-note');
  assert.notEqual(await page.inputValue('#details'), note);
  assert.match(await page.innerText('#formNote'), /unavailable/);
}, 390);
check('A default note follows the selected topic and disappears when deselected', async (page, base) => {
  await open(page, base, 'see-it-work#connected-tools');
  assert.equal(await page.getAttribute('#workspaceInquiry', 'href'), '/contact?interest=operations');
  for (const [key, interest] of Object.entries({ email:'followup', crm:'followup', sheet:'operations', projects:'operations', notes:'operations', reports:'reports' })) {
    await open(page, base, 'see-it-work?tool=' + key + '#app-workbench');
    assert.equal(await page.getAttribute('#workspaceInquiry', 'href'), '/contact?interest=' + interest);
  }
  // The connected board replaced the original six tabs. Check its actual controls as well as deep links.
  for (const [key, interest] of Object.entries({ inbox:'followup', customers:'followup', calendar:'operations', team:'operations', flows:'operations', home:'reports' })) {
    await page.click('#app-workbench [data-node="' + key + '"]');
    assert.equal(await page.getAttribute('#workspaceInquiry', 'href'), '/contact?interest=' + interest);
  }
  await page.click('#workspaceInquiry');
  assert.equal(await page.inputValue('#agentTopic'), 'reports');
  await page.click('#agentForm');
  await page.waitForURL(base + '/contact?interest=reports');
  assert.match(await page.inputValue('#details'), /dashboard/);
  await page.locator('[name=mainfix]:checked').uncheck({ force: true });
  assert.equal(await page.inputValue('#details'), '');
  assert.equal(page.url(), base + '/contact');
});
check('A blocked transfer leaves the note in place with a copy option', async (page, base) => {
  await open(page, base, 'work');
  await page.click('[data-agent-topic=apps]');
  await page.fill('#agentBrief', 'My own text');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw Error('storage blocked'); }; });
  await page.click('#agentForm');
  assert.equal(page.url(), base + '/work');
  assert.match(await page.innerText('#agentDialogStatus'), /Copy note/);
  assert.equal(await page.inputValue('#agentBrief'), 'My own text');
  assert.ok(await page.isVisible('#agentCopy'));
}, 320);
check('Free look excludes hidden data and never assumes permission to ring', async (page, base) => {
  const sent = await mockLead(page);
  await open(page, base, '');
  const href = await page.getAttribute('.hero-actions a:first-child', 'href');
  assert.equal(href, '/contact?topic=fresh-eyes');
  await open(page, base, href.slice(1) + '&interest=build-briar');
  assert.equal(await page.isChecked('#ringOk'), false);
  assert.deepEqual(await checkedServices(page), []);
  await page.evaluate(() => { for (const id of ['details','name','phone']) document.getElementById(id).value = 'hidden draft'; });
  await page.fill('#business', 'Sample Shop');
  await page.fill('#town', 'Jupiter');
  const lead = await submitOne(page, sent);
  assert.equal(lead.name, 'Sample Shop');
  assert.equal(lead.extra.phone, '');
  assert.deepEqual(lead.extra.services, []);
  assert.match(lead.message, /Okay to ring once as a test: no$/);
  assert.doesNotMatch(lead.message, /hidden draft|Briar/i);
}, 390);

for (const typed of ['', 'Please connect the calendar.']) check('Remove canned chat text on deselection' + (typed ? ' and retain personal text' : ''), async (page, base) => {
  const sent = await mockLead(page);
  await open(page, base, 'see-it-work');
  await page.click('#chatDock');
  if (typed) {
    await page.fill('#chatInput', typed);
    await page.press('#chatInput', 'Enter');
  }
  await page.click('[data-chat-prompt=calls]');
  await page.click('#chatPrepare');
  await page.click('#agentForm');
  await page.waitForURL(base + '/contact?interest=calls');
  assert.match(await page.inputValue('#details'), /miss customer calls/);
  await page.locator('[name=mainfix]:checked').uncheck({ force: true });
  assert.equal((await page.inputValue('#details')).trim(), typed);
  await page.locator('input[value="Website care"]').check({ force: true });
  const lead = await submitOne(page, sent);
  assert.deepEqual(lead.extra.services, ['Website care']);
  assert.doesNotMatch(lead.message, /miss customer calls|AI receptionist/);
  if (typed) assert.ok(lead.message.endsWith(typed));
}, 390);
check('An expired transfer leaves room to re-enter the note without substituting any text', async (page, base) => {
  await open(page, base, 'work');
  await page.evaluate(() => sessionStorage.setItem('abacoa.inquiry', JSON.stringify({
    target:'/contact?interest=reports', text:'Expired example', expires:Date.now() - 1000
  })));
  await open(page, base, 'contact?interest=reports#review-note');
  assert.match(await page.innerText('#formNote'), /unavailable/);
  assert.doesNotMatch(await page.innerText('#formNote'), /go back/i);
  assert.equal(await page.inputValue('#details'), '');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('abacoa.inquiry')), null);
}, 320);
check('Existing client intent survives replacing the suggested support message', async (page, base) => {
  const sent = await mockLead(page);
  await open(page, base, 'work');
  await page.click('[data-agent-topic=apps]');
  await page.selectOption('#agentTopic', 'client');
  await page.fill('#agentBrief', 'Please get in touch');
  await page.click('#agentForm');
  await page.waitForURL(base + '/contact?topic=support');
  assert.match(await page.innerText('#formTitle'), /your project/);
  const lead = await submitOne(page, sent);
  assert.match(lead.message, /Existing project support/);
  assert.ok(lead.message.endsWith('Please get in touch'));
  assert.match(await page.innerText('#success p'), /Existing project support/);
});
check('Confirmation includes the app and additional service actually submitted', async (page, base) => {
  const sent = await mockLead(page);
  await open(page, base, 'contact?interest=build-briar');
  await page.click('#moreServices');
  await page.locator('input[value="AI receptionist"]').check();
  const lead = await submitOne(page, sent);
  assert.deepEqual(lead.extra.services, ['AI receptionist', 'App or customer portal']);
  const confirmation = await page.innerText('#success p');
  assert.match(confirmation, /AI receptionist/);
  assert.match(confirmation, /Business app inspired by Briar/);
});


for (const [width, height] of [[320,640], [390,844], [768,920], [1366,920]]) {
  check('Paths: the sample call is above the media at ' + width, async (page, base) => {
    await page.setViewportSize({width,height});
    await open(page,base,'');
    const call = page.locator('.hero-copy .sample-call');
    // Compare adjacent elements in the same frame after font selection.
    const box = await call.evaluate(async link => {
      await document.fonts.ready;
      const b = link.getBoundingClientRect(), preview = document.querySelector('.studio-preview');
      return { height:b.height, bottom:b.bottom, media:preview.getBoundingClientRect().top,
        links:[...preview.querySelectorAll('a')].map(a => a.getBoundingClientRect().bottom) };
    });
    assert.ok(box.height >= 44 && box.bottom <= height, 'sample call ends at ' + box.bottom);
    assert.ok(box.bottom <= box.media + 1, JSON.stringify(box));
    if (width === 320) assert.ok(box.links.length && box.links.every(bottom => bottom <= height), JSON.stringify(box));
    await call.press('Enter');
    await page.waitForURL(base+'/try');
    assert.ok(await page.isVisible('[data-scenario=missed]'));
  },width);
  check('Paths: Work opens an app brief beside the examples at ' + width, async (page, base) => {
    await open(page,base,'work');
    const link = page.locator('[data-agent-topic=apps]').first(), box = await link.boundingBox();
    assert.ok(box.height >= 44 && box.y + box.height <= (await page.locator('#polish').boundingBox()).y);
    assert.equal(await link.getAttribute('href'),'/contact?interest=apps');
    await link.press('Enter');
    assert.equal(await page.inputValue('#agentTopic'),'apps');
    await page.fill('#agentBrief','Review this project privately.');
    await page.click('#agentForm');
    await page.waitForURL(base+'/contact?interest=apps');
    assert.equal(await page.inputValue('#details'),'Review this project privately.');
    assert.ok((await page.locator('#details').boundingBox()).y < (await page.locator('#name').boundingBox()).y);
  },width);
  check('Paths: the project note precedes contact details at ' + width, async (page,base) => {
    await page.setViewportSize({width,height});
    for (const name of ['Briar','Bramble','Polish']) {
      await open(page,base,'contact?interest=build-'+name.toLowerCase());
      const note = await page.locator('#details').boundingBox();
      assert.ok(note.y < (await page.locator('#name').boundingBox()).y, 'project note at ' + note.y);
      assert.ok(note.y + (width===320?40:note.height) <= height, name + ' note at ' + note.y);
      assert.equal(await page.locator('[name=mainfix]:visible').count(),1);
      assert.equal(await page.locator('[name=mainfix]:checked').inputValue(),'App or customer portal');
      assert.ok((await page.inputValue('#details')).includes(name));
      assert.equal(await page.getAttribute('#moreServices','aria-expanded'),'false');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    }
  },width);
  check('Paths: separate message plan and custom scheduling at ' + width, async (page,base) => {
    await open(page,base,'#pricing');
    const plan=page.locator('#pricing article').filter({has:page.locator('a[href="/start?offer=receptionist"]')});
    assert.equal(await plan.locator('a[href="/start?offer=workflows"]').count(),1);
    assert.match(await plan.innerText(),/takes a message/i);
    assert.match(await plan.innerText(),/booking.*assignment.*quoted separately/is);
    assert.deepEqual(await plan.locator('dd').allTextContents(),['$299/month','$750once']);
    await plan.locator('a[href="/start?offer=workflows"]').click();
    await page.waitForURL(base+'/start?offer=workflows');
    assert.equal(await page.inputValue('#offer'),'workflows');
    assert.equal(await page.innerText('#psAmt'),'Quoted');
    assert.equal(await page.inputValue('#details'),'');
  },width);
}
check('Paths: toggling services keeps selected choices and edited project text', async(page,base)=>{
  const sent=await mockLead(page);
  await open(page,base,'contact?interest=build-briar');
  const more=page.locator('#moreServices');
  assert.equal(await more.count(),1);
  const primary=page.locator('input[value="App or customer portal"]');
  await primary.uncheck();
  assert.ok(await more.isHidden(), 'cannot collapse an empty selection');
  assert.ok(await page.locator('[name=mainfix]:visible').count()>1);
  assert.equal(await page.inputValue('#details'),'');
  await primary.check();
  await more.click();
  await more.press('Enter');
  assert.equal(await more.getAttribute('aria-expanded'),'true');
  await page.locator('input[value="AI receptionist"]').check();
  await more.click();
  assert.equal(await page.locator('[name=mainfix]:visible').count(),2);
  await page.fill('#details','Keep my own text');
  await page.locator('input[value="App or customer portal"]').uncheck();
  assert.equal(await more.getAttribute('aria-expanded'),'true');
  assert.equal(await page.inputValue('#details'),'Keep my own text');
  const lead=await submitOne(page,sent);
  assert.deepEqual(lead.extra.services,['AI receptionist']);
  assert.ok(lead.message.endsWith('Keep my own text'));
  assert.doesNotMatch(lead.message,/Briar/);
},390);


(async () => {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), queue = [...checks]; let failed = 0;
  const worker = async () => {
    for (let next; (next = queue.shift());) {
      const [name, run, width] = next, context = await browser.newContext({ viewport: { width, height: 900 } }), page = await context.newPage(), errors = [];
      page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
      await page.route('**/*', r => { const q = r.request(), here = q.url().startsWith(base); if (q.method() !== 'GET' || !here && !['image', 'font', 'stylesheet'].includes(q.resourceType())) { errors.push('Tried to reach ' + q.url()); return r.abort(); } return here ? r.continue() : r.abort(); });
      try { await run(page, base); assert.deepEqual(errors, []); console.log('ok   ' + name); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message.slice(0, 600)}`); }
      await context.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close(); server.close(); console.log(`${checks.length - failed} of ${checks.length} passed`); process.exitCode = failed ? 1 : 0;
})();
