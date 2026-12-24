(function () {
  'use strict';
  const { esc, money, short, when, plural, iso } = Kit, L = BriarLogic, view = document.getElementById('view'), dialog = document.getElementById('cardDialog');
  const saved = Kit.store('abacoa-briar-1');
  const fresh = () => ({ cards: Samples.cards.map(c => ({ ...c })), paid: {}, extra: 100, order: 'rate', sample: true });
  let state = saved.load(), tab = 'cards', editing = null;
  if (!state || !Array.isArray(state.cards)) state = fresh();
  const today = () => Kit.startOfDay(new Date());
  const keep = () => { saved.save(state); label(); };
  const label = () => { document.getElementById('dataLabel').textContent = Kit.flags.touring ? 'Demo' : state.sample ? 'Sample data' : 'Your cards, saved in this browser'; };

  /* The wallet is stacked like a real one: the card due next sits in front. */
  const cards = () => {
    const t = L.totals(state.cards), up = L.upcoming(state.cards, today(), state.paid), due = up.filter(u => !u.paid && u.days <= 30);
    const strip = up.filter(u => u.days <= 30);
    return `<div class="sums"><div><b class="num">${money(t.balance)}</b><span class="sub">owed on ${plural(state.cards.length, 'card')}</span></div>
      <div><b class="num">${money(t.limit - t.balance)}</b><span class="sub">left to use of ${money(t.limit)} (${Math.round(t.used)}% used)</span></div>
      <div><b class="num">${money(due.reduce((n, u) => n + Math.min(u.card.min, u.card.balance), 0))}</b><span class="sub">minimums due in 30 days</span></div></div>
      <div class="wallet">${up.slice().reverse().map(u => { const c = u.card; return `<button class="plastic f${c.color % 4}" data-act="edit" data-id="${esc(c.id)}" data-key="card-${esc(c.id)}">
        <span class="row"><b>${esc(c.name)}</b><span class="num">${money(c.balance)}</span></span><span><strong>${u.paid ? 'Marked paid' : 'Due ' + short(u.due)}</strong>${money(c.limit - c.balance)} left of ${money(c.limit)} · ${c.apr}% APR</span>
        <span class="row"><span>${esc(c.rewards)}</span><span class="edit">Edit</span></span></button>`; }).join('')}
        <button class="add" data-act="add" data-key="add">+ Add a card</button></div>
      ${strip.length ? `<div class="strip"><h2>The next 30 days</h2><div class="days">${lanes(strip)}
        <span class="tick" style="left:0">Today</span><span class="tick" style="left:50%">${short(Kit.addDays(today(), 15))}</span><span class="tick" style="left:100%">${short(Kit.addDays(today(), 30))}</span></div></div>` : ''}`;
  };
  /* Cards due close together share one marker so names never overlap. */
  const lanes = strip => {
    const groups = [];
    for (const u of strip) { const g = groups[groups.length - 1]; if (g && u.days - g[0].days < 6) g.push(u); else groups.push([u]); }
    return groups.map(g => `<div class="dot${g.every(u => u.paid) ? ' paid' : ''}" style="left:${Math.min(94, Math.max(6, g[0].days / 30 * 100))}%"><b>${g.length > 2 ? plural(g.length, 'card') : g.map(u => esc(u.card.name.length > 12 ? u.card.name.slice(0, 11) + '…' : u.card.name)).join(', ')}</b><span>${short(g[0].due)}${g.length > 1 && +g[g.length - 1].due !== +g[0].due ? ' to ' + short(g[g.length - 1].due) : ''}</span><i></i></div>`).join('');
  };
  const dates = () => `<div class="row"><h2>What to pay, in order</h2><button class="btn quiet" data-act="calendar" data-key="calendar">Add all to my calendar</button></div>
    <ul class="list">${L.upcoming(state.cards, today(), state.paid).map(u => `<li><span class="when">${short(u.due)}<br><span class="sub">${when(u.days)}</span></span>
      <span class="grow"><b>${esc(u.card.name)}</b><br><span class="sub num">${money(Math.min(u.card.min, u.card.balance))} minimum · ${money(u.card.balance)} balance</span></span>
      <label class="tickbox"><input type="checkbox" data-act="paid" data-key="paid-${esc(u.card.id)}" data-id="${esc(u.card.id + ':' + iso(u.due))}" ${u.paid ? 'checked' : ''}>Paid</label></li>`).join('')}</ul>
    <p class="sub" style="margin-top:16px">The calendar file repeats every month and reminds you three days ahead. Marking a card paid here doesn’t send a payment.</p>`;
  const stretch = n => n == null ? 'Never' : n < 12 ? plural(n, 'month') : plural(Math.floor(n / 12), 'year') + (n % 12 ? ', ' + plural(n % 12, 'month') : '');
  const result = () => {
    const p = L.plan(state.cards, state.extra, state.order), now = today();
    const longest = Math.max(1, ...p.plan.cards.map(c => c.month || 0));
    if (!p.plan.cards.length) return '<p class="note">Nothing owed. There’s nothing to plan.</p>';
    if (p.plan.months == null) return '<p class="note"><b>These payments don’t cover the interest.</b><br>The balance would keep growing. Raise the extra amount or check the minimums you entered.</p>';
    const save = p.minimum.interest == null ? null : p.minimum.interest - p.plan.interest;
    return `<p class="big">${stretch(p.plan.months)}</p><p class="sub">until every card is at zero, with ${money(p.plan.interest)} in interest</p>
      ${save == null ? '<p class="note" style="margin-top:14px">With minimums alone, at least one balance never reaches zero.</p>' : `<p class="note" style="margin-top:14px">Minimums alone would take ${stretch(p.minimum.months)} and cost ${money(p.minimum.interest)} in interest.${save >= 1 ? ` This plan costs <b>${money(save)} less</b>.` : ''}</p>`}
      <div style="display:grid;gap:14px;margin-top:20px">${p.plan.cards.slice().sort((a, b) => a.month - b.month).map(c => `<div><div class="row"><b>${esc(c.name)}</b><span class="sub">paid off ${new Date(now.getFullYear(), now.getMonth() + c.month, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span></div><div class="span"><i style="width:${c.month / longest * 100}%"></i></div></div>`).join('')}</div>`;
  };
  const payoff = () => `<div class="split"><div><h2>Pay it off sooner</h2><p class="sub" style="margin:6px 0 20px">Choose what you could pay each month on top of the minimums.</p>
      <label for="extra"><span class="row"><span>Extra each month</span><b class="num big" id="extraNow">${money(state.extra)}</b></span></label><input type="range" id="extra" min="0" max="1000" step="10" value="${state.extra}" data-key="extra">
      <fieldset class="seg" style="margin-top:22px"><legend>Put the extra toward</legend>
        <label><input type="radio" name="order" value="rate" data-key="o1" ${state.order === 'rate' ? 'checked' : ''}><span><b>The highest interest rate first</b><br><span class="sub">Costs the least</span></span></label>
        <label><input type="radio" name="order" value="small" data-key="o2" ${state.order === 'small' ? 'checked' : ''}><span><b>The smallest balance first</b><br><span class="sub">Clears one card sooner</span></span></label></fieldset>
      <p class="sub" style="margin-top:20px">This is an estimate. It assumes no new purchases, a rate that doesn’t change, and today’s minimum staying the same. It isn’t financial advice.</p></div>
      <div id="planResult" aria-live="polite">${result()}</div></div>`;
  const draw = key => Kit.draw(view, state.cards.length || tab === 'cards' ? { cards, dates, payoff }[tab]() : '<p>Add a card first, and it will show up here.</p>', key);

  const open = card => {
    editing = card; const f = dialog.querySelector('form'); f.reset(); document.getElementById('cardTitle').textContent = card ? 'Edit ' + card.name : 'Add a card';
    if (card) for (const k of ['name', 'balance', 'limit', 'apr', 'min', 'dueDay', 'rewards']) f.elements[k].value = card[k];
    dialog.querySelector('[data-act=remove]').hidden = !card; if (Kit.flags.touring) { dialog.show(); document.activeElement.blur(); } else dialog.showModal();
  };
  dialog.querySelector('form').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target.elements, n = k => Math.max(0, parseFloat(f[k].value) || 0);
    const card = { name: f.name.value.trim(), balance: n('balance'), limit: n('limit'), apr: n('apr'), min: n('min'), dueDay: Math.min(31, Math.max(1, Math.round(n('dueDay')))), rewards: f.rewards.value.trim() };
    if (!card.name) return;
    if (editing) Object.assign(editing, card); else state.cards.push({ id: 'c' + Date.now().toString(36), color: state.cards.length, ...card });
    const key = 'card-' + (editing || state.cards[state.cards.length - 1]).id;
    state.sample = false; keep(); dialog.close(); draw(key); Kit.say(card.name + ' saved.');
  });
  dialog.addEventListener('click', e => {
    const act = e.target.dataset.act;
    if (act === 'cancel') dialog.close();
    if (act === 'remove' && editing) { state.cards = state.cards.filter(c => c !== editing); state.sample = false; keep(); dialog.close(); draw('add'); Kit.say(editing.name + ' removed.'); }
  });
  view.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    if (b.dataset.act === 'add') open(null);
    if (b.dataset.act === 'edit') open(state.cards.find(c => c.id === b.dataset.id));
    if (b.dataset.act === 'calendar') {
      Kit.download('card-due-dates.ics', Kit.calendar(state.cards.map(c => ({ id: 'briar-' + c.id, date: L.nextDue(c.dueDay, today()), title: 'Pay ' + c.name, note: 'Minimum was ' + money(c.min) + ' when you saved this. Check your statement for the current amount.', rule: L.rule(c.dueDay), alarmDays: 3 }))), 'text/calendar');
      Kit.say(Kit.flags.touring ? 'Outside the demo, this downloads a calendar file.' : 'Calendar file downloaded. Open it to add the dates.');
    }
  });
  view.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.act === 'paid') { if (t.checked) state.paid[t.dataset.id] = true; else delete state.paid[t.dataset.id]; keep(); }
    if (t.name === 'order') { state.order = t.value; keep(); document.getElementById('planResult').innerHTML = result(); }
  });
  view.addEventListener('input', e => {
    if (e.target.id !== 'extra') return;
    state.extra = +e.target.value; document.getElementById('extraNow').textContent = money(state.extra); document.getElementById('planResult').innerHTML = result(); keep();
  });
  const go = Kit.tabs(name => { tab = name; draw(); });
  document.getElementById('reset').addEventListener('click', () => { if (!state.sample && !armed()) return; saved.clear(); state = fresh(); label(); go('cards'); Kit.say('Back to the sample cards.'); });
  let arm = 0; const armed = () => { if (Date.now() - arm < 5000) { arm = 0; return true; } arm = Date.now(); Kit.say('This erases your cards. Press again to confirm.'); return false; };
  label(); draw();

  let kept = null;
  const soon = Kit.addDays(today(), 9);
  Kit.tour({
    relabel: label,
    outro: { title: 'Four cards, one list, nothing missed', text: 'A statement became a card, a due date, a reminder and a payoff plan.' },
    begin() { if (!kept) kept = { state, tab }; if (dialog.open) dialog.close(); state = fresh(); label(); go('cards'); },
    end() { if (dialog.open) dialog.close(); state = kept.state; const t = kept.tab; kept = null; label(); go(t); },
    steps: [
      { title: 'A new statement arrives', text: 'You already carry three cards. Now a fourth one wants a payment, on its own date.', prop: `<div class="paper"><b>Cedar card statement</b><dl><dt>Balance</dt><dd>$640</dd><dt>Minimum</dt><dd>$30</dd><dt>Due</dt><dd>${short(soon)}</dd></dl></div>`,
        async run(t) { await t.look('.plastic:nth-last-of-type(2)'); } },
      { title: 'Add it to the wallet', text: 'A nickname and the numbers from the statement are enough. Briar never asks for the card number.',
        async run(t) { await t.click('.add'); for (const [k, v] of [['name', 'Cedar'], ['balance', '640'], ['limit', '3000'], ['apr', '22.9'], ['min', '30'], ['dueDay', String(soon.getDate())]]) await t.type('#cardDialog [name=' + k + ']', v); await t.click('#cardDialog .btn:not(.quiet)'); await t.look('.wallet'); } },
      { title: 'See what to pay first', text: 'All four due dates are now in one list, soonest at the top.',
        async run(t) { await t.click('#tab-dates'); await t.look('.list li:first-child'); } },
      { title: 'Set the reminders', text: 'One tap makes a calendar file for every card. It repeats each month and warns you three days ahead.', prop: '<div class="paper"><b>Calendar reminder</b><p>In 3 days: pay the card due next</p></div>',
        async run(t) { await t.click('[data-act=calendar]'); await t.wait(700); await t.click('.list li:first-child input'); } },
      { title: 'Plan the way out', text: 'Slide the extra payment up and watch the finish date and the interest drop.',
        async run(t) { await t.click('#tab-payoff'); await t.slide('#extra', 250); await t.look('#planResult'); } }
    ]
  });
})();
