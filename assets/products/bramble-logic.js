/* Bramble: move-in plan, payment warning signs, lease reader. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./common.js'));
  else root.BrambleLogic = make(root.Kit);
})(this, function (Kit) {
  'use strict';
  /* before = days ahead of move-in that a task should be finished. */
  const TASKS = [
    { id: 'verify', before: 21, title: 'Confirm who you are paying', ask: 'Before I pay anything, could you confirm the exact name on the account and the payment methods you accept?' },
    { id: 'lease', before: 20, title: 'Read and sign the lease', ask: 'Could you send me the full lease so I can read it before I sign?' },
    { id: 'copy', before: 17, title: 'Get the lease signed by both sides', ask: 'Could you send me the copy of the lease with both signatures?' },
    { id: 'deposit', before: 14, title: 'Pay the deposit and get a receipt', ask: 'Could you send me a receipt that shows the deposit amount and the date you received it?' },
    { id: 'insurance', before: 10, title: 'Set up renters insurance', ask: 'How much renters insurance do you require, and where should I send the proof?' },
    { id: 'power', before: 9, title: 'Start electric and water', ask: 'Which utilities do I set up myself, and what date should each one start?' },
    { id: 'internet', before: 8, title: 'Book internet installation', ask: 'Which internet providers serve the building, and does the installer need access from you?' },
    { id: 'mail', before: 7, title: 'Change your mailing address', ask: 'Could you confirm the full mailing address, including the unit number, and where the mailbox is?' },
    { id: 'movers', before: 6, title: 'Reserve the elevator or parking', ask: 'Do I need to reserve an elevator, a loading spot or parking for move-in day?' },
    { id: 'keys', before: 4, title: 'Set a time for the keys', ask: 'What time can I pick up the keys, and what should I bring with me?' },
    { id: 'photos', before: 0, title: 'Photograph every room', ask: 'Is there a move-in condition form I should fill out? I would like to send you dated photos.' }
  ];
  const schedule = (moveIn, tasks, today) => tasks.map(t => {
    const due = Kit.addDays(moveIn, -t.before);
    return Object.assign({}, t, { due, days: Kit.daysBetween(today, due) });
  }).sort((a, b) => a.due - b.due);
  const message = (plan, task) => {
    const where = plan.place ? ' at ' + plan.place : '';
    const date = Kit.fromIso(plan.moveIn);
    return 'Hi, I’m moving in' + where + (date ? ' on ' + Kit.long(date) : '') + '. ' + (task.ask || 'I have a question about this: ' + task.title + '.') + ' Thank you.';
  };

  /* Warning signs from the FTC's rental listing scam guidance. risky = the answer that raises a flag. */
  const CHECKS = [
    { id: 'method', q: 'Were you told to pay by wire transfer, gift card or cryptocurrency?', risky: 'yes', stop: true, why: 'The FTC says never to pay for a rental this way. The money is very hard to get back.', next: 'Do not send it. Ask for a method that leaves a record and can be disputed.' },
    { id: 'seen', q: 'Have you, or someone you trust, been inside the home?', risky: 'no', why: 'Excuses about showing a home are a common sign of a fake listing.', next: 'See it in person first, or send someone you know.' },
    { id: 'owner', q: 'Have you checked that this person owns or manages the home?', risky: 'no', why: 'Scammers copy real listings and pose as the owner or agent.', next: 'Look up the owner in county property records, or call the management company on the number from its own website.' },
    { id: 'away', q: 'Does the owner say they are out of the country or unable to meet?', risky: 'yes', why: 'The FTC lists this as a warning sign.', next: 'Ask to meet a local manager, then check that manager with the company directly.' },
    { id: 'price', q: 'Is the rent far below similar homes nearby?', risky: 'yes', why: 'A very low price is often the bait.', next: 'Compare it with a few listings of the same size in the same area.' },
    { id: 'rush', q: 'Are you being pushed to pay right away?', risky: 'yes', why: 'Pressure is meant to stop you from checking.', next: 'Take the time to check. A real landlord can wait for you to read the lease.' },
    { id: 'duplicate', q: 'Did you find the same address listed under another name, or listed for sale?', risky: 'yes', why: 'One home under two names often means one of the ads is copied.', next: 'Call the company named in the other listing and ask whether the home is for rent.' },
    { id: 'lease', q: 'Do you have a written lease that names the person you are paying?', risky: 'no', why: 'Without it, you can’t show what the money was for.', next: 'Get the lease first, and match the name on it to the name on the payment.' }
  ];
  const check = answers => {
    const flags = CHECKS.filter(c => answers[c.id] === c.risky);
    const unsure = CHECKS.filter(c => answers[c.id] === 'unsure');
    const left = CHECKS.filter(c => !answers[c.id]).length;
    let level = 'open';
    if (flags.some(f => f.stop) || flags.length >= 3) level = 'stop';
    else if (flags.length || unsure.length) level = 'pause';
    else if (!left) level = 'clear';
    return { flags, unsure, left, level };
  };

  /* Rental search. Distances are straight lines: map steps are 5 metres. */
  const miles = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 5 / 1609.344;
  const matches = (h, f) => (!f.max || h.rent <= f.max) && (!f.beds || h.beds >= f.beds) && (!f.pets || h.pets === true);
  const pennies = n => Math.round((Number(n) || 0) * 100);
  const upfront = h => (pennies(h.rent) + pennies(h.deposit) + pennies(h.fee) + pennies(h.moving)) / 100;
  const monthly = h => (pennies(h.rent) + pennies(h.recurring)) / 100;
  /* What is left of the visitor's cash after move-in costs, or null when they haven't typed a usable amount. */
  const leftover = (cash, h) => {
    const n = String(cash == null ? '' : cash).trim() ? Number(cash) : NaN;
    return Kit.validAmount(cash) ? (Math.round(n * 100) - Math.round(upfront(h) * 100)) / 100 : null;
  };
  // Only count complete weeks. Never treat future savings as cash available today.
  const forecast = (plan, cash, weekly, today) => {
    const balance = leftover(cash, plan), move = Kit.fromIso(plan.moveIn);
    const deposits = move ? Math.max(0, Math.floor(Kit.daysBetween(today, move) / 7)) : 0;
    const weeklyCents = Kit.validAmount(weekly) ? pennies(weekly) : 0;
    const projected = balance == null ? null : (pennies(balance) + deposits * weeklyCents) / 100;
    return { balance, deposits, projected, total: upfront(plan), monthly: monthly(plan) };
  };
  const middle = list => { const a = list.slice().sort((x, y) => x - y), m = a.length >> 1; return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : null; };
  /* What looks odd about a listing next to the others: reused photos, and a rent far below homes with as many bedrooms. */
  const inspect = (home, all) => {
    // A fictional price distribution is not market evidence for someone's own rental.
    if (home.mine) return [];
    const others = all.filter(h => !h.mine && h.id !== home.id), out = [];
    const pics = (home.photos || []).map(p => p[0]), twin = others.find(h => (h.photos || []).some(p => pics.includes(p[0])));
    if (twin) out.push({ id: 'duplicate', twin: twin.id, text: 'The same photos are on “' + twin.name + '” for ' + Kit.money(twin.rent) + ' a month.' });
    const like = others.filter(h => h.beds >= home.beds && h.beds <= home.beds + 1), mid = middle(like.map(h => h.rent));
    if (like.length > 1 && home.rent < mid * 0.6) out.push({ id: 'price', text: 'Similar homes here rent for about ' + Kit.money(Math.round(mid / 50) * 50) + '. This one asks ' + Kit.money(home.rent) + '.' });
    /* Only the higher rent of two listings with the same photos is treated as the original. */
    return twin && twin.rent < home.rent ? out.filter(f => f.id !== 'duplicate') : out;
  };

  /*
   * When the cash falls short. split: pay less of the deposit now and the rest with next month's rent. It only
   * works if the cash covers the first month and the fee. next is what that second month would cost.
   */
  const cents = n => Math.round(n * 100) / 100;
  const split = (cash, h) => {
    const n = leftover(cash, h), later = n == null ? 0 : -n, deposit = Number(h.deposit) || 0;
    return later > 0 && later <= deposit ? { now: cents(deposit - later), later, next: cents(monthly(h) + later) } : null;
  };
  const weeks = (gap, weekly) => Kit.validAmount(weekly, 0.01) ? Math.ceil(Math.round(gap * 100) / Math.round(Number(weekly) * 100)) : null;
  /* Up to three other homes the cash does cover: enough bedrooms first, then the closest rent. Suspicious ones are left out. */
  const within = (cash, home, some, all) => some.filter(h => h.id !== home.id && leftover(cash, h) >= 0 && leftover(cash, h) != null && !inspect(h, all).length)
    .sort((a, b) => (b.beds >= home.beds) - (a.beds >= home.beds) || Math.abs(a.rent - home.rent) - Math.abs(b.rent - home.rent)).slice(0, 3);

  /*
   * Choosing a home may replace the sample plan, never the visitor's own without a yes.
   * planned and answered mark work the visitor did. Older saves have no marks, so they count as the visitor's.
   */
  const restore = (saved, fresh) => {
    if (!saved || !saved.plan || !Array.isArray(saved.done)) return fresh;
    const current = { ...fresh, planned: !saved.sample, answered: Object.keys(saved.answers || {}).length > 0, ...saved, plan:{ ...fresh.plan, ...saved.plan } };
    for (const key of ['cash', 'weekly']) if (!Kit.validAmount(current[key])) current[key] = '';
    for (const key of ['rent', 'deposit']) {
      if (!Kit.validAmount(current.plan[key])) current.plan[key] = fresh.plan[key];
    }
    for (const key of ['fee', 'moving', 'recurring']) {
      if (key in current.plan && !Kit.validAmount(current.plan[key])) current.plan[key] = 0;
    }
    if (!Kit.fromIso(current.plan.moveIn)) current.plan.moveIn = fresh.plan.moveIn;
    return current;
  };
  const planFrom = (state, home, moveIn, agreed) => state.planned && !agreed ? null
    : { ...state, plan: { place: home.name, rent: home.rent, deposit: home.deposit, fee: home.fee || 0,
      moving: home.moving || 0, recurring: home.recurring || 0, moveIn },
      listing: { id: home.id, name: home.name, rent: home.rent, deposit: home.deposit }, done: [], extra: [], planned: true };
  const checkFrom = (state, home, odd, agreed) => {
    if (state.answered && !agreed) return null;
    const answers = { ...(home.heard || {}) }; odd.forEach(o => { answers[o.id] = 'yes'; });
    return { ...state, about: home.name, checkId: home.id, answers, answered: false };
  };

  /* Lease reader: finds common terms by wording and always shows the sentence it used. */
  const sentences = text => String(text).replace(/\r/g, '').split(/\n\s*\n|\n(?=\s*(?:\d+[.)]|[A-Z][A-Z ]{3,}))/)
    .flatMap(p => p.replace(/\s+/g, ' ').trim()
      .replace(/\b(a|p)\.m\./gi, '$1m').replace(/\b(No|Mr|Mrs|Ms|Dr|St|Apt|Inc|Sec)\./g, '$1\u2024').replace(/(^|\s)(\d{1,2})\.\s/g, '$1$2\u2024 ')
      .split(/(?<=[.;!?])\s+(?=[A-Z("“\d])/))
    .map(s => s.replace(/\u2024/g, '.').trim()).filter(s => s.length > 8 && /[a-z]/.test(s)); /* skip headings in capitals */
  const dollars = s => (s.match(/\$\s?[\d,]+(?:\.\d{2})?/g) || []).map(x => parseFloat(x.replace(/[$,\s]/g, '')));
  const MONTHS = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
  const dates = s => s.match(new RegExp(MONTHS + '\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}|\\b\\d{1,2}/\\d{1,2}/\\d{2,4}\\b', 'gi')) || [];
  const dayCount = s => { const m = /\b(\d{1,3}|\w+)\s*(?:\((\d{1,3})\)\s*)?(?:calendar |business )?(days?|hours?)\b/i.exec(s); return m ? (m[2] || m[1]) + ' ' + m[3].toLowerCase() : ''; };
  const near = (s, re) => { /* the amount closest to the phrase that matters */
    const at = s.search(re); let best = null, gap = Infinity; const r = /\$\s?[\d,]+(?:\.\d{2})?/g; let m;
    while ((m = r.exec(s))) if (Math.abs(m.index - at) < gap) { gap = Math.abs(m.index - at); best = parseFloat(m[0].replace(/[$,\s]/g, '')); }
    return best;
  };
  const cash = n => n == null ? '' : Kit.money(n, n % 1 !== 0);
  // Bind rent and deposit to their own wording. "Nearest dollar" can select
  // the rent twice when both terms are in one sentence. Avoid guessing on a range.
  const amountFor = (sentence, term) => {
    const money = String.raw`(\$\s?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(?!\d|[.,]\d)`;
    const after = new RegExp(term + String.raw`\s*(?:(?:is|of|shall be|in the amount of|equals|will be|due)\s*)?[:=-]?\s*` + money, 'i');
    const before = new RegExp(money + String.raw`\s*(?:(?:as|for|in)\s+)?(?:a\s+|the\s+)?` + term, 'i');
    if (/\$[\d., ]+(?:or|to|[-–])\s*\$/i.test(sentence)) return '';
    const match = after.exec(sentence) || before.exec(sentence);
    if (!match) return '';
    const amount = match[1].replace(/[$,\s]/g, '');
    return Kit.validAmount(amount) ? cash(Number(amount)) : '';
  };
  const TERMS = [
    { id: 'rent', label: 'Monthly rent', find: [/monthly rent[^.]*\$/i, /\brent\s+(?:in the amount of\s+|is\s+)?\$[^;]*(?:per|each|a) month/i, /\brent\s*[:=]\s*\$/i, /\$[\d,.]+\s+(?:in |for )?monthly rent/i], not: /pet rent/i, value: s => amountFor(s, '\\b(?:monthly )?rent\\b'), ask: 'What is the exact monthly rent, and what does it include?' },
    { id: 'deposit', label: 'Security deposit', find: [/security deposit[^.]*\$/i, /\$[^.]*security deposit/i, /security deposit/i], value: s => amountFor(s, '\\bsecurity deposit\\b'), ask: 'How much is the deposit, and when is it returned?' },
    { id: 'term', label: 'Lease dates', find: [/(?:begin|commenc|start)[^.]*(?:end|expir|terminat)/i, /term of (?:this|the) lease/i], value: s => dates(s).slice(0, 2).join(' to '), ask: 'What are the exact start and end dates?' },
    { id: 'late', label: 'Late fee', find: [/late (?:fee|charge)[^.]*[$%]/i, /[$%][^.]*late (?:fee|charge)/i, /late (?:fee|charge)/i], value: s => { const n = near(s, /late/i); const p = /\d+(?:\.\d+)?\s?%/.exec(s); return n != null ? cash(n) : p ? p[0] : ''; }, ask: 'When is rent late, and how much is the fee?' },
    { id: 'notice', label: 'Notice to move out', find: [/(?:days?|months?)[^.]*notice[^.]*(?:vacat|renew|move|terminat|end)/i, /(?:vacat|renew|move out|terminat)[^.]*(?:days?|months?)[^.]*notice/i], not: /enter|early terminat|early-terminat/i, value: dayCount, ask: 'How many days before the end date do I have to give notice?' },
    { id: 'renew', label: 'Automatic renewal', find: [/automatic(?:ally)? (?:renew|extend|convert)/i, /renews? automatically/i, /month-to-month/i], value: () => 'Mentioned', ask: 'What happens on the end date if nobody does anything?' },
    { id: 'early', label: 'Leaving early', find: [/early terminat/i, /terminate[^.]*(?:before|prior to) the (?:end|expiration)/i, /(?:break|buy ?out)[^.]*lease/i], value: s => { const n = near(s, /terminat|fee/i); const m = /\b(one|two|three|\d+)\s*(?:\(\d+\)\s*)?months?['’]?\s*(?:of )?rent/i.exec(s); return n != null ? cash(n) : m ? m[0] : 'Mentioned'; }, ask: 'What would it cost to leave before the lease ends?' },
    { id: 'insurance', label: 'Renters insurance', find: [/rent(?:er|al)['’]?s?['’]? (?:liability )?insurance/i, /liability (?:insurance|coverage)/i], value: s => cash(near(s, /insurance|coverage/i)) || 'Mentioned', ask: 'Is renters insurance required, and how much?' },
    { id: 'utilities', label: 'Utilities', find: [/utilit(?:y|ies)/i, /(?:electric|water)[^.]*(?:responsib|pay)/i, /(?:responsib|pays?\b)[^.]*(?:electric|water|internet|trash)/i], value: () => 'Mentioned', ask: 'Which utilities do I pay for?' },
    { id: 'entry', label: 'Landlord entry', find: [/(?:landlord|owner|manage|agent)[^.]*\benter\b/i, /right of entry/i], value: s => dayCount(s) || 'Mentioned', ask: 'How much notice will I get before someone enters?' },
    { id: 'pets', label: 'Pets', find: [/\b(?:pets?|animals?)\b/i], value: s => { const d = dollars(s); return d.length ? d.map(cash).join(' and ') : /\bno pets?\b|not (?:allowed|permitted)|prohibited/i.test(s) ? 'Not allowed' : 'Mentioned'; }, ask: 'Are pets allowed, and what do they cost?' }
  ];
  const readLease = text => {
    const all = sentences(text);
    return TERMS.map(t => {
      let hit = null;
      for (const re of t.find) { hit = all.find(s => re.test(s) && !(t.not && t.not.test(s))); if (hit) break; }
      const value = hit && t.value(hit);
      return { id: t.id, label: t.label, ask: t.ask, quote: hit || null, value: hit ? value || 'Mentioned' : null };
    });
  };
  const compare = (terms, plan) => ['rent', 'deposit'].map(id => {
    const t = terms.find(x => x.id === id), lease = t && t.quote ? dollars(t.value)[0] : null, mine = Number(plan[id]);
    return lease == null || !Kit.validAmount(plan[id]) ? null : { id, label: t.label, lease, mine, same: Math.abs(lease - mine) < 0.005 };
  }).filter(Boolean);
  return { restore, planFrom, checkFrom, miles, matches, upfront, monthly, forecast, leftover, split, weeks, within, inspect, TASKS, CHECKS, TERMS, schedule, message, check, readLease, compare, sentences };
});
