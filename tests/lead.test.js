// Spam screening for the two public forms. Every name and address here is made up.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../api/lead.js'), 'utf8');
const lead = import('data:text/javascript,' + encodeURIComponent(source));
const env = { LEADS_URL: 'https://agent.invalid/leads', LEADS_SECRET: 'test' };
const every = ['Google listing improvements', 'Website refresh or new website', 'AI receptionist', 'Website care', 'Customer follow-up', 'Connected tools or reports', 'App or customer portal', 'Something else'];

function contact({ name = 'Dana Ruiz', email = 'dana@example.com', company = '', services = [], notes = '', ...rest } = {}) {
  return { name, email, company, message: `New project inquiry from ${name}\n\n— Notes —\n${notes || '—'}`, _hp: '', _elapsed_ms: 40000, extra: { services }, ...rest };
}
function start({ name = 'Dana Ruiz', email = 'dana@example.com', company = 'Ruiz Roofing', notes = '', businessType = '', ...rest } = {}) {
  return { name, email, company, message: 'New sign-up: Website care', _hp: '', _elapsed_ms: 40000, extra: { services: ['Website care'], notes, businessType }, ...rest };
}
async function send(payload, extraEnv = {}, holdFails = false) {
  let forwarded = null, held = null;
  const { handle } = await lead;
  const res = await handle(new Request('https://abacoadigital.com/api/lead', {
    method: 'POST', headers: { origin: 'https://abacoadigital.com', 'content-type': 'application/json' }, body: JSON.stringify(payload),
  }), { env: { ...env, ...extraEnv }, fetchImpl: async (url, init) => {
    if (url.endsWith('/held-leads')) {
      held = JSON.parse(init.body);
      if (holdFails) throw new Error('offline');
    } else forwarded = JSON.parse(init.body);
    return new Response('{"ok":true}');
  } });
  return { status: res.status, forwarded, held };
}

test('blocks the every-box-ticked bot, with prefilled, empty or random notes', async () => {
  const email = 'q.wer.t.y.u77@gmail.com';
  for (const payload of [
    contact({ name: 'Plord Kbxdqxh', email, services: every, notes: 'I am interested in a website.' }),
    contact({ name: 'Uavez Bnhklen', email, services: every, notes: 'Existing project support:' }),
    contact({ name: 'Hjamr Mnavo', email, company: 'Udqkyqgvtp LLC', services: every, notes: 'Free look requested\nTown: Ozzqvgvss\n\nNWkhyyzFSFnaqofHCAKeQfD' }),
    contact({ name: 'NNQJWdIEzLXlHjhUAd', services: every, notes: 'ecINxgJSBukmlfhr' }),
  ]) {
    const { status, forwarded } = await send(payload);
    assert.equal(status, 403, payload.name);
    assert.equal(forwarded, null);
  }
});

test('blocks gibberish on the sign-up form', async () => {
  assert.equal((await send(start({ name: 'mSKdyXHtVAjoiXjIQ', company: 'Bdalxzttbc LLC', notes: 'igTiMjNPijKqtVKQuO' }))).status, 403);
  assert.equal((await send(start({ name: 'Vqxlcxcn Jqpoo', email: 'q.wer.t.y.u77@gmail.com', company: 'Udqkyqgvtp LLC' }))).status, 403);
});

test('lets real customers through, including unusual ones', async () => {
  for (const payload of [
    contact(), start(),
    contact({ services: every, notes: 'Not sure yet, we need a bit of everything.' }),
    contact({ services: every }),
    contact({ name: 'Anna Goldschmidt', services: every.slice(0, 3) }),
    contact({ name: 'DeShawnMcKinneyJr', email: 'd.m.c.kinney@gmail.com' }),
    contact({ email: 'j.r.s.plumbing@gmail.com', services: every.slice(0, 5) }),
    contact({ name: 'Tom', _elapsed_ms: 900, notes: 'Please call me' }),
    start({ name: 'Krzysztof Szczepański', company: 'BCDFG LLC', email: 'k.s.z.c@gmail.com' }),
    start({ name: 'Anna Goldschmidt', company: 'Hirschsprung Heating' }),
    start({ name: 'Nguyen Thi Phuong', company: 'NTP Nails', email: 'n.t.p.nails@gmail.com' }),
    start({ company: 'Lynch Brothers AC', notes: 'Our site was built in 2014 by McDonaldWebDesign' }),
  ]) assert.equal((await send(payload)).status, 200, payload.name + ' / ' + payload.company);
});

test('needs the hidden field and timer, and never forwards them', async () => {
  const bare = contact(); delete bare._hp; delete bare._elapsed_ms;
  assert.equal((await send(bare)).status, 403);
  assert.equal((await send(bare, { REQUIRE_FORM_SIGNALS: '0' })).status, 200);
  assert.equal((await send(contact({ _hp: 'filled in' }))).status, 403);
  const { forwarded } = await send(contact());
  assert.ok(!('_hp' in forwarded) && !('_elapsed_ms' in forwarded));
});

test('keeps refused forms on the quiet list, never as a lead', async () => {
  const refused = contact({ name: 'Real Person', _hp: 'autofilled' });
  const { status, forwarded, held } = await send(refused);
  assert.equal(status, 403);
  assert.equal(forwarded, null);
  assert.equal(held.name, 'Real Person');
  assert.deepEqual(held.reasons, ['honeypot']);
  assert.ok(!('_hp' in held));
  assert.equal((await send(refused, {}, true)).status, 403);
  assert.equal((await send(contact())).held, null);
});
