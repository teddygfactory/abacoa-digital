(function () {
  'use strict';
  const { esc, money, short, when, plural, iso } = Kit, L = BriarLogic, view = document.getElementById('view'), dialog = document.getElementById('cardDialog');
  const saved = Kit.store('abacoa-briar-1');
  const fresh = () => ({ cards: Samples.cards.map(c => ({ ...c })), spent: JSON.parse(JSON.stringify(Samples.spent)), paid: {}, extra: 100, order: 'rate', sample: true });
  let state = saved.load(), tab = 'cards', editing = null, page = null, shop = null, choice = null, receipt = null;
  const undo = Kit.undoBar(view);
  state = state && Array.isArray(state.cards) ? { ...fresh(), spent: {}, ...state } : fresh();
  const today = () => Kit.startOfDay(new Date());
  const ask = Kit.asker('walletConfirm');
  let unsaved = false;
  const keep = () => { if (!Kit.flags.touring) unsaved = !saved.save(state); label(); };
  const label = () => { document.getElementById('dataLabel').textContent = Kit.flags.touring ? 'Demo' : unsaved ? 'Not saved · This tab only' : state.sample ? 'Made-up cards' : 'Your wallet, saved in this browser'; };

  /* Undo puts cards and purchases back as they were. Any newer change to them ends the offer, so it can't overwrite one. */
  const before = () => JSON.stringify({ cards: state.cards, spent: state.spent, sample: state.sample });
  const offer = (words, was, then) => undo.offer(words, () => { Object.assign(state, JSON.parse(was)); keep(); Kit.say('Undone.'); then(); });

  const cash = n => money(n, Math.round(n * 100) % 100 !== 0), kinds = L.KINDS;
  const back = c => { const r = c.rates || {}, best = Object.keys(r).filter(k => k !== 'all').sort((a, b) => r[b] - r[a])[0]; return best ? r[best] + '% back on ' + kinds[best] : r.all ? r.all + '% back on everything' : c.rewards || ''; };
  /* One card face, used in the wallet, the gallery and at checkout. */
  const face = (c, foot, attrs, tag = 'button') => `<${tag} class="plastic f${c.color % 6}" ${c.art ? `style="--art:url(/assets/products/cards/${c.art}.webp)"` : ''} ${attrs}><span class="row"><span><b>${esc(c.name)}</b>${c.bank ? `<small>${esc(c.bank)}</small>` : ''}</span><span class="num">${cash(c.balance)}</span></span><span class="chip" aria-hidden="true"></span><span class="row foot"><span>${foot}</span>${c.last ? `<span class="num">•••• ${esc(c.last)}</span>` : ''}</span></${tag}>`;
  const icons = { groceries: '<path d="M5 9h14l-1.500 10h-11zM8 9l3-5M16 9l-3-5"/>', dining: '<path d="M4 11h16a8 8 0 0 1-16 0zM8 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/>', gas: '<path d="M5 20V5h8v15M4 20h10M7 8h4M13 11h3v6a2 2 0 0 0 4 0V9l-3-3"/>', travel: '<path d="M3 14l18-8-6 14-3-6z"/>', home: '<path d="M14 6l4 4M4 20l9-9M12 5l3-2 6 6-2 3z"/>', other: '<path d="M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0"/>' };
  const icon = k => `<i class="kind k-${k}" aria-hidden="true"><svg viewBox="0 0 24 24">${icons[k].replace('1.500', '1.5')}</svg></i>`;
  const kindOf = name => (Samples.shops.find(s => s.name === name) || { kind: name === 'Low Tide Inn' ? 'travel' : 'other' }).kind;

  /* The wallet is stacked like a real one: the card due next sits in front. */
  const wallet = () => {
    const t = L.totals(state.cards), up = L.upcoming(state.cards, today(), state.paid), strip = up.filter(u => u.days <= 30), due = strip.filter(u => !u.paid);
    return `<div class="sums"><div><b class="num">${cash(t.balance)}</b><span class="sub">on ${plural(state.cards.length, 'card')}</span></div>
      <div><b class="num">${cash(t.limit - t.balance)}</b><span class="sub">left to use</span></div>
      <div><b class="num">${cash(due.reduce((n, u) => n + Math.min(u.card.min, u.card.balance), 0))}</b><span class="sub">due in 30 days</span></div></div>
      <div class="credit-line"><div class="row"><span>Credit used</span><b>${Math.round(t.used)}%</b></div><meter min="0" max="100" value="${Math.min(100, t.used)}" aria-label="Credit used"></meter></div>
      <div class="wallet">${up.slice().reverse().map(u => face(u.card, `<strong>${u.paid ? 'Marked paid' : 'Due ' + short(u.due)}</strong>${esc(back(u.card))}`, `data-act="card" data-id="${esc(u.card.id)}" data-key="card-${esc(u.card.id)}"`)).join('')}
        <button class="add" data-act="gallery" data-key="add">+ Add a card</button></div>
      ${strip.length ? `<div class="strip"><h2>The next 30 days</h2><div class="days">${lanes(strip)}
        <span class="tick" style="left:0">Today</span><span class="tick" style="left:50%">${short(Kit.addDays(today(), 15))}</span><span class="tick" style="left:100%">${short(Kit.addDays(today(), 30))}</span></div></div>` : ''}`;
  };
  const card = c => {
    const u = L.upcoming([c], today(), state.paid)[0], list = state.spent[c.id] || [];
    return `<button class="link" data-act="wallet" data-key="wallet">← Wallet</button><div class="solo">${face(c, `<strong>${u.paid ? 'Marked paid' : 'Due ' + short(u.due)}</strong>${esc(back(c))}`, '', 'div')}</div>
      <div class="trio"><div><b class="num">${cash(c.limit - c.balance)}</b><span class="sub">left to use</span></div><div><b class="num">${cash(Math.min(c.min, c.balance))}</b><span class="sub">minimum</span></div><div><b class="num">${money(c.earned || 0, true)}</b><span class="sub">earned back</span></div></div>
      ${c.rewards ? `<p class="sub" style="overflow-wrap:anywhere">Rewards note · ${esc(c.rewards)}</p>` : ''}
      <form id="payCard" class="payrow"><label>Record a payment ($)<input name="amount" type="number" min="0.01" step="0.01" max="${c.balance}" inputmode="decimal" value="${c.full ? c.balance : Math.min(c.min, c.balance)}" data-key="pay-amount"></label><button class="btn">Record</button></form>
      <h2>Purchases</h2>${list.length ? `<ul class="ledger">${list.map(x => `<li>${icon(x[3] || kindOf(x[0]))}<span><b>${esc(x[0])}</b><span class="sub">${x[2] === 0 ? 'Today' : short(Kit.addDays(today(), -x[2]))}</span></span><b class="num">${money(x[1], true)}</b></li>`).join('')}</ul>` : '<p class="sub">Nothing yet. Try the Pay tab.</p>'}
      <button class="btn quiet" data-act="edit" data-id="${esc(c.id)}" data-key="edit" style="margin-top:16px">Edit this card</button>`;
  };
  const gallery = () => {
    const left = Samples.gallery.concat(Samples.cards).filter(c => !state.cards.some(x => x.id === c.id));
    return `<button class="link" data-act="wallet" data-key="wallet">← Wallet</button><h2 style="margin:6px 0 4px">Pick a card to add</h2><p class="sub" style="margin-bottom:14px">These cards and banks are made up. Tap one to try it.</p>
      <div class="picks">${left.map(c => face({ ...c }, `<strong>${esc(back(c))}</strong>${c.apr}% APR`, `data-act="take" data-id="${c.id}" data-key="take-${c.id}"`)).join('')}</div><button class="add" data-act="add" data-key="own">Enter one of your own</button><p class="sub" style="margin-top:10px">Use a nickname. Briar never asks for a card number.</p>`;
  };
  const cards = () => { const c = page && state.cards.find(x => x.id === page); return page === 'gallery' ? gallery() : c ? card(c) : wallet(); };

  /* Pay: pick a made-up shop, see which card fits, and tap to pay. */
  const pays = p => p.rate ? `${p.rate}% back, about ${money(p.reward, true)}` : 'No rewards';
  const why = (p, kind) => !p.fits ? 'Not enough credit left for this.' : shop.months ? `${pays(p)}. Interest would be about ${money(p.interest, true)}.` : p.carries ? `${pays(p)}. But you carry a balance here, so interest could run about ${money(p.interest, true)} a month.` : `${pays(p)} on ${kinds[kind]}. Payment is due ${when(p.days)}.`;
  const amountOf = () => Kit.validAmount(shop.amount, 0.01, 99999) ? Number(shop.amount) : 0;
  const ranked = () => L.pick(state.cards, shop.kind, amountOf(), today(), shop.months);
  /* What the purchase really costs on the chosen card: the reward, less the interest. */
  const netReward = p => p.value;
  const real = p => {
    if (!p.fits || !amountOf()) return '';
    const net = netReward(p), about = p.interest ? 'about ' : '', on = 'With ' + esc(p.card.name) + ', ';
    return `<p class="real">${net > 0 ? `${on}you’d come out ${about}${money(net, true)} ahead.` : net < 0 ? `${on}it would cost you about ${money(-net, true)} extra.` : on + 'it costs nothing extra.'}</p>${shop.months && p.interest ? `<p class="sub">An estimate, with equal payments.${p.carries ? '' : ' Other purchases on this card could cost interest too.'}</p>` : ''}`;
  };
  const terms = [[0, 'Next bill'], [3, '3 months'], [12, '12 months']];
  const spread = () => `<fieldset class="spread"><legend>When would you pay it off?</legend><div>${terms.map(([n, words]) => `<label><input type="radio" name="months" value="${n}" data-key="m${n}" ${n === (shop.months || 0) ? 'checked' : ''}><span>${words}</span></label>`).join('')}</div></fieldset>`;
  const pickReason = ([first, ...others]) => {
    if (!amountOf() || !first.fits) return '';
    const name = esc(first.card.name), eligible = others.filter(p => p.fits);
    const rival = eligible.filter(p => p.carries && p.reward > first.reward).sort((a, b) => b.reward - a.reward)[0];
    let line;
    if (!eligible.length) line = name + ' is the only card with enough room.';
    else if (!shop.months && !first.carries && rival) {
      line = `${name} leads because we favor cards without a carried balance. ${esc(rival.card.name)} earns ${money(rival.reward, true)} but may cost about ${money(rival.interest, true)} in monthly interest.`;
    } else if (!shop.months && !first.carries && eligible.every(p => p.carries)) {
      line = name + ' is the only eligible card set to pay in full or starting without a balance.';
    } else {
      const next = eligible[0];
      line = first.value === next.value
        ? name + (first.days > next.days ? ' breaks a tie with a later due date.' : ' ties for first after estimated interest.')
        : name + ' ranks first for its reward after estimated interest.';
    }
    return '<p class="pick-reason">' + line + '</p>';
  };
  const switchOffer = (on, best) => {
    const canCompare = shop.months && on.fits;
    const difference = L.cents(netReward(best) - netReward(on));
    const cost = p => netReward(p) === 0 ? "Even" : money(Math.abs(netReward(p)), true) + (netReward(p) < 0 ? " extra" : " ahead");
    const pair = canCompare ? `<div class="net-pair">
      <div><span>${esc(on.card.name)} · Selected</span><b>${cost(on)}</b></div>
      <div><span>${esc(best.card.name)} · Lowest cost</span><b>${cost(best)}</b></div>
    </div>` : "";
    const message = canCompare && difference > 0 ? money(difference, true) + " less" : `${esc(on.card.name)} is still selected.`;
    return `<div class="pick-switch">${pair}<span>${message}</span>
      <button type="button" class="link" data-act="best">Use ${esc(best.card.name)}</button></div>`;
  };
  const options = () => {
    if (!amountOf()) return '<p class="field-issue" id="purchaseIssue">Enter $0.01 to $99,999 with up to two decimal places.</p><button class="btn paynow" data-act="tap" disabled>Enter a valid amount</button>';
    const all = ranked(), best = all[0], on = all.find(p => p.card.id === choice) || best, good = best.fits && (shop.months ? amountOf() > 0 : !best.carries);
    return `<p class="example-estimate">Sample purchase · Estimated costs</p>
      ${best !== on && good ? switchOffer(on, best) : ""}
      ${real(on)}<h3 style="margin:18px 0 8px">${!best.fits ? 'No card has room for this' : good && shop.months ? esc(best.card.name) + ' costs least' : good ? 'Use ' + esc(best.card.name) : 'Every card with room carries a balance'}</h3>${pickReason(all)}
      <div class="ranks">${all.map(p => `<label class="rank${p.fits ? '' : ' off'}"><input type="radio" name="use" value="${esc(p.card.id)}" data-key="use-${esc(p.card.id)}" ${p === on ? 'checked' : ''} ${p.fits ? '' : 'disabled'}><span class="mini f${p.card.color % 6}" ${p.card.art ? `style="--art:url(/assets/products/cards/${p.card.art}.webp)"` : ''}></span><span><b>${esc(p.card.name)}</b>${p === best && good ? ' <span class="pill found">' + (shop.months ? 'Costs least' : 'Best fit') + '</span>' : ''}${p === on ? ' <span class="chosen">Selected</span>' : ''}<span class="sub">${why(p, shop.kind)}</span></span></label>`).join('')}</div>
      <button class="btn paynow" data-act="tap" data-key="tap" ${on.fits && amountOf() ? '' : 'disabled'}>Pay ${money(amountOf(), true)} with ${esc(on.card.name)}</button><p class="sub" style="margin-top:8px;text-align:center">Pretend purchase. No money moves.</p>`;
  };
  const pay = () => {
    if (receipt) return `<div class="paid-ok"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="36"/><path d="M24 41l11 11 21-23"/></svg><h2>Paid with ${esc(receipt.card)}</h2><p class="big num">${money(receipt.amount, true)}</p><p>${esc(receipt.shop)}</p><p class="sub">${receipt.reward >= 0.005 ? `You earned ${money(receipt.reward, true)} back. ` : ''}The wallet and due dates are updated.</p><button class="btn" data-act="see" data-key="see">See the card</button><button class="btn quiet" data-act="again" data-key="again">Buy something else</button></div>`;
    if (shop) return `<button class="link" data-act="shops" data-key="shops">← Shops</button><div class="till">${icon(shop.kind)}<div>${shop.own ? `<h2>Somewhere else</h2>` : `<h2>${esc(shop.name)}</h2>`}<span class="sub">${kinds[shop.kind][0].toUpperCase() + kinds[shop.kind].slice(1)}</span></div></div>
      ${shop.own ? `<div class="fields" style="margin-top:12px"><label class="wide">Store<input data-shop="name" maxlength="30" value="${esc(shop.name)}" data-key="s-name"></label><label class="wide">What you’re buying<select data-shop="kind" data-key="s-kind">${Object.keys(kinds).map(k => `<option value="${k}" ${k === shop.kind ? 'selected' : ''}>${kinds[k]}</option>`).join('')}</select></label></div>` : ''}
      <label class="amount">Amount ($)<input data-shop="amount" type="number" min="0.01" max="99999" step="0.01" inputmode="decimal" value="${esc(shop.amount)}" data-key="s-amount" ${!amountOf() ? 'aria-invalid="true" aria-describedby="purchaseIssue"' : ''}></label>${spread()}<div id="options" aria-live="polite">${options()}</div>`;
    return `<h2>Where are you paying?</h2><p class="sub" style="margin:4px 0 14px">Made-up shops. Briar shows which of your cards fits best.</p><div class="shops">${Samples.shops.map(s => `<button data-act="shop" data-id="${s.id}" data-key="shop-${s.id}">${icon(s.kind)}<b>${esc(s.name)}</b><span class="sub num">${money(s.amount, true)}</span></button>`).join('')}</div><button class="add" data-act="shop" data-id="own" data-key="shop-own">Somewhere else</button>`;
  };
  /* Cards due close together share one marker so names never overlap. */
  const lanes = strip => {
    const groups = [];
    for (const u of strip) { const g = groups[groups.length - 1]; if (g && u.days - g[0].days < 6) g.push(u); else groups.push([u]); }
    return groups.map(g => `<div class="dot${g.every(u => u.paid) ? ' paid' : ''}" style="left:${Math.min(94, Math.max(6, g[0].days / 30 * 100))}%"><b>${g.length > 2 ? plural(g.length, 'card') : g.map(u => esc(u.card.name.length > 12 ? u.card.name.slice(0, 11) + '…' : u.card.name)).join(', ')}</b><span>${short(g[0].due)}${g.length > 1 && +g[g.length - 1].due !== +g[0].due ? ' to ' + short(g[g.length - 1].due) : ''}</span><i></i></div>`).join('');
  };
  const dates = () => `<div class="row"><h2>What to pay, in order</h2><button class="btn quiet" data-act="calendar" data-key="calendar">Add all to my calendar</button></div>
    <ul class="list">${L.upcoming(state.cards, today(), state.paid).map(u => `<li><span class="when">${short(u.due)}<br><span class="sub">${when(u.days)}</span></span>
      <span class="grow"><b>${esc(u.card.name)}</b><br><span class="sub num">${cash(Math.min(u.card.min, u.card.balance))} minimum · ${cash(u.card.balance)} balance</span></span>
      <label class="tickbox"><input type="checkbox" data-act="paid" data-key="paid-${esc(u.card.id)}" data-id="${esc(u.card.id + ':' + iso(u.due))}" ${u.paid ? 'checked' : ''}>Paid</label></li>`).join('')}</ul>
    <p class="sub" style="margin-top:16px">The calendar file repeats every month and reminds you three days ahead. Marking a card paid here doesn’t send a payment.</p>`;
  const stretch = n => n == null ? 'Never' : n < 12 ? plural(n, 'month') : plural(Math.floor(n / 12), 'year') + (n % 12 ? ', ' + plural(n % 12, 'month') : '');
  // Use the month-end balances from the same cent-rounded estimate as the totals.
  const projection = ({ plan, minimum }) => {
    const last = Math.max(plan.months, minimum.months || 0, 1);
    const top = Math.max(...plan.balances, ...(minimum.balances || []), 1);
    const path = balances => balances.map((n, i) => (i ? 'L' : 'M') +
      (300 * i / last).toFixed(1) + ' ' + (96 - 90 * n / top).toFixed(1)).join(' ');
    const label = 'Balance starts at ' + cash(plan.balances[0]) + '. Your plan reaches zero in ' + stretch(plan.months) +
      (minimum.balances ? '. Minimums take ' + stretch(minimum.months) : '');
    return `<div class="projection" role="img" aria-label="${esc(label)}">
      <div class="row"><strong>${cash(plan.balances[0])}</strong><span>Balance over time</span></div>
      <svg viewBox="0 0 300 100" fill="none" aria-hidden="true">
        <path d="M0 6H300 M0 51H300 M0 96H300" stroke="#397c6628"/>
        ${minimum.balances ? '<path stroke="#926125" stroke-dasharray="5 4" stroke-width="2" d="' + path(minimum.balances) + '"/>' : ''}
        <path d="${path(plan.balances)}" stroke="currentColor" stroke-width="3"/>
        <circle cx="${300 * plan.months / last}" cy="96" r="4" fill="currentColor"/>
      </svg>
      <div class="row"><span>Today</span><span>${last} mo</span></div>
      <div class="keys"><b>Your plan · ${plan.months} mo</b>${minimum.balances ? '<span>Minimums · ' + minimum.months + ' mo</span>' : ''}</div>
    </div>`;
  };
  const result = () => {
    const p = L.plan(state.cards, state.extra, state.order), now = today();
    const longest = Math.max(1, ...p.plan.cards.map(c => c.month || 0));
    if (!p.plan.cards.length) return '<p class="note">Nothing owed. There’s nothing to plan.</p>';
    if (p.plan.months == null) return '<p class="note"><b>These payments don’t cover the interest.</b><br>The balance would keep growing. Raise the extra amount or check the minimums you entered.</p>';
    const save = p.minimum.interest == null ? null : p.minimum.interest - p.plan.interest;
    return `<p class="big">${stretch(p.plan.months)}</p><p class="sub">until every card is at zero, with ${cash(p.plan.interest)} in interest</p>
      ${projection(p)}
      ${save == null ? '<p class="note" style="margin-top:14px">With minimums alone, at least one balance never reaches zero.</p>' : `<p class="note" style="margin-top:14px">Minimums alone would take ${stretch(p.minimum.months)} and cost ${cash(p.minimum.interest)} in interest.${save > 0 ? ` This plan costs <b>${cash(save)} less</b>.` : ''}</p>`}
      <div style="display:grid;gap:14px;margin-top:20px">${p.plan.cards.slice().sort((a, b) => a.month - b.month).map(c => `<div><div class="row"><b>${esc(c.name)}</b><span class="sub">paid off ${new Date(now.getFullYear(), now.getMonth() + c.month, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span></div><div class="span"><i style="width:${c.month / longest * 100}%"></i></div></div>`).join('')}</div>`;
  };
  const payoff = () => `<div class="split"><div><h2>Pay it off sooner</h2><p class="sub" style="margin:6px 0 20px">Choose what you could pay each month on top of the minimums.</p>
      <label for="extra"><span class="row"><span>Extra each month</span><b class="num big" id="extraNow">${money(state.extra)}</b></span></label><input type="range" id="extra" min="0" max="1000" step="10" value="${state.extra}" data-key="extra">
      <fieldset class="seg" style="margin-top:22px"><legend>Put the extra toward</legend>
        <label><input type="radio" name="order" value="rate" data-key="o1" ${state.order === 'rate' ? 'checked' : ''}><span><b>The highest interest rate first</b><br><span class="sub">Costs the least</span></span></label>
        <label><input type="radio" name="order" value="small" data-key="o2" ${state.order === 'small' ? 'checked' : ''}><span><b>The smallest balance first</b><br><span class="sub">Clears one card sooner</span></span></label></fieldset>
      <p class="sub" style="margin-top:20px">This is an estimate. It assumes no new purchases, a rate that doesn’t change, and today’s minimum staying the same. It isn’t financial advice.</p></div>
      <div id="planResult" aria-live="polite">${result()}</div></div>`;
  const showWalletView = () => {
    view.scrollTop = 0;
    if (!Kit.flags.touring && matchMedia("(max-width: 760px)").matches) {
      view.scrollIntoView({ block: "start", behavior: "instant" });
    }
  };
  const draw = key => {
    flight.textContent = !state.cards.length ? 'Add a sample card' : shop ? 'Return to purchase' : 'Compare a $312 flight';
    Kit.draw(view, state.cards.length || tab === 'cards' ? { cards, pay, dates, payoff }[tab]() : '<p>Add a card first, and it will show up here.</p>', key);
  };

  const open = card => {
    editing = card; const f = dialog.querySelector('form'); f.reset(); document.getElementById('cardTitle').textContent = card ? 'Edit ' + card.name : 'Add a card';
    if (card) { for (const k of ['name', 'balance', 'limit', 'apr', 'min', 'dueDay']) f.elements[k].value = card[k]; f.elements.rewards.value = card.rewards || ''; f.elements.all.value = (card.rates || {}).all || ''; f.elements.full.checked = !!card.full; }
    const more = L.bonuses(card && card.rates); while (more.length < 2) more.push(['', '']);
    document.getElementById('bonusRows').innerHTML = more.map(([k, n], i) => `<label>Pays more on<select name="kind" aria-label="Pays more on, ${i + 1}"><option value="">Nothing extra</option>${Object.keys(kinds).filter(x => x !== 'other' || k === x).map(x => `<option value="${x}" ${x === k ? 'selected' : ''}>${kinds[x][0].toUpperCase() + kinds[x].slice(1)}</option>`).join('')}</select></label><label>Extra rate (%)<input name="bonus" aria-label="Extra rate in percent, ${i + 1}" type="number" min="0" max="20" step="0.1" inputmode="decimal" value="${n}"></label>`).join('');
    dialog.querySelector('[data-act=remove]').hidden = !card; dialog.showModal();
  };
  dialog.querySelector('form').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target.elements, n = k => Math.max(0, parseFloat(f[k].value) || 0);
    for (const key of ['balance','limit','min']) {
      if (!Kit.validAmount(f[key].value)) { f[key].focus(); return Kit.say('Use dollars and up to two decimal places.'); }
    }
    const rows = [...dialog.querySelectorAll('[name=bonus]')], picked = [...dialog.querySelectorAll('[name=kind]')], made = L.ratesFrom(n('all'), picked.map((k, i) => [k.value, parseFloat(rows[i].value) || 0]));
    if (made.twice) { picked[picked.length - 1].focus(); return Kit.say('You listed ' + kinds[made.twice] + ' twice. Pick it once.'); }
    const card = { name: f.name.value.trim(), balance: n('balance'), limit: n('limit'), apr: n('apr'), min: n('min'), dueDay: Math.min(31, Math.max(1, Math.round(n('dueDay')))), full: f.full.checked, rates: made.rates, rewards: f.rewards.value.trim() };
    if (!card.name) return;
    undo.clear(); if (editing) Object.assign(editing, card); else state.cards.push({ id: 'c' + Date.now().toString(36), color: 4 + state.cards.length % 2, earned: 0, ...card });
    const key = 'card-' + (editing || state.cards[state.cards.length - 1]).id;
    state.sample = false; page = editing ? editing.id : null; keep(); dialog.close(); draw(editing ? 'edit' : key); Kit.say(unsaved ? 'The wallet could not be saved. Changes last until reload.' : card.name + ' saved.');
  });
  dialog.addEventListener('click', e => {
    const act = e.target.dataset.act;
    if (act === 'cancel') dialog.close();
    if (act === 'remove' && editing) {
      const card = editing, { id, name } = card;
      ask({ title:'Remove ' + name + '?', text:'The card and its sample activity will leave this wallet. You can undo this removal.', keep:'Keep card', replace:'Remove card' }, () => {
        const was = before();
        state.cards = state.cards.filter(c => c !== card);
        delete state.spent[id]; page = null; state.sample = false;
        keep(); dialog.close(); draw('add');
        offer(name + ' removed.', was, () => { if (tab === 'cards' && !page) page = id; draw(page === id ? 'edit' : null); });
      });
    }
  });
  view.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const act = b.dataset.act, id = b.dataset.id, to = (p, key) => { page = p; draw(key); view.scrollTop = 0; };
    if (act === 'best') {
      view.querySelector('.rank input:enabled')?.click();
      return;
    }
    if (act === 'add') open(null);
    if (act === 'edit') open(state.cards.find(c => c.id === id));
    if (act === 'gallery') to('gallery', 'wallet');
    if (act === 'card') to(id, 'wallet');
    if (act === 'wallet') { const was = page; to(null, was === 'gallery' ? 'add' : 'card-' + was); }
    if (act === 'take') { undo.clear(); const c = Samples.gallery.concat(Samples.cards).find(x => x.id === id); state.cards.push({ ...c }); state.spent[c.id] = (Samples.spent[c.id] || []).map(x => x.slice()); state.sample = false; keep(); to(null, 'card-' + c.id); Kit.say(c.name + ' is in your wallet.'); }
    if (act === 'shop') { shop = id === 'own' ? { own: true, name: 'Another store', kind: 'other', amount: 50 } : { ...Samples.shops.find(x => x.id === id) }; choice = null; draw('shops'); showWalletView(); }
    if (act === 'shops') { shop = null; draw(); }
    if (act === 'tap') {
      if (!shop || receipt) return;
      const p = ranked().find(x => x.card.id === choice) || ranked()[0], amount = amountOf(); if (!p.fits || !amount) return; const was = before(), bought = shop, used = choice;
      p.card.balance = L.cents(p.card.balance + amount); p.card.earned = L.cents((p.card.earned || 0) + p.reward); (state.spent[p.card.id] = state.spent[p.card.id] || []).unshift([shop.name.trim() || 'Another store', amount, 0, shop.kind]);
      receipt = { card: p.card.name, id: p.card.id, amount, shop: shop.name.trim() || 'Another store', reward: p.reward }; state.sample = false; keep(); draw('see'); showWalletView();
      offer(cash(amount) + ' purchase added to ' + p.card.name + '.', was, () => { receipt = null; if (!shop) { shop = bought; choice = used; } draw(tab === 'pay' ? 's-amount' : null); if (tab === 'pay') showWalletView(); });
    }
    if (act === 'again') { receipt = shop = null; draw(); }
    if (act === 'see') { const c = receipt.id; receipt = shop = null; page = c; go('cards'); }
    if (b.dataset.act === 'calendar') {
      Kit.download('card-due-dates.ics', Kit.calendar(state.cards.map(c => ({ id: 'briar-' + c.id, date: L.nextDue(c.dueDay, today()), title: 'Pay ' + c.name, note: 'Minimum was ' + cash(Math.min(c.min, c.balance)) + ' when you saved this. Check your statement for the current amount.', rule: L.rule(c.dueDay), alarmDays: 3 }))), 'text/calendar');
      Kit.say(Kit.flags.touring ? 'Outside the demo, this downloads a calendar file.' : 'Calendar file downloaded. Open it to add the dates.');
    }
  });
  view.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.act === 'paid') { if (t.checked) state.paid[t.dataset.id] = true; else delete state.paid[t.dataset.id]; keep(); }
    if (t.name === 'order') { state.order = t.value; keep(); document.getElementById('planResult').innerHTML = result(); }
  });
  view.addEventListener('input', e => {
    if (e.target.form?.id === 'payCard') {
      const valid = Kit.validAmount(e.target.value, 0.01, Number(e.target.max));
      Kit.fieldIssue(e.target, valid ? '' : 'Use up to two decimals and stay within the current balance.');
      e.target.form.querySelector('button').disabled = !valid;
    }
    const k = e.target.dataset.shop; if (k) {
      shop[k] = e.target.value; choice = null;
      document.getElementById('options').innerHTML = options();
      if (k === 'amount') {
        e.target.setAttribute('aria-invalid', String(!amountOf()));
        if (amountOf()) e.target.removeAttribute('aria-describedby');
        else e.target.setAttribute('aria-describedby', 'purchaseIssue');
      }
    }
    /* The card stays put, so the visitor sees what waiting does to it. */
    if (e.target.name === 'months') { choice = (ranked().find(p => p.card.id === choice) || ranked()[0]).card.id; shop.months = +e.target.value; document.getElementById('options').innerHTML = options(); }
    if (e.target.name === 'use') { choice = e.target.value; const key = e.target.dataset.key; document.getElementById('options').innerHTML = options(); view.querySelector('[data-key="' + CSS.escape(key) + '"]').focus({ preventScroll: true }); }
    if (e.target.id !== 'extra') return;
    state.extra = +e.target.value; document.getElementById('extraNow').textContent = money(state.extra); document.getElementById('planResult').innerHTML = result(); keep();
  });
  view.addEventListener('submit', e => {
    if (e.target.id !== 'payCard') return;
    e.preventDefault();
    const c = state.cards.find(x => x.id === page), field = e.target.elements.amount;
    if (!Kit.validAmount(field.value, 0.01, c.balance)) return Kit.fieldIssue(field, 'Enter a valid payment up to the current balance.');
    const n = Number(field.value), was = before();
    c.balance = L.cents(c.balance - n); state.sample = false; keep(); draw('pay-amount'); offer(cash(n) + ' payment recorded here. Pay the real bill with your bank.', was, () => draw(page === c.id ? 'pay-amount' : null));
  });
  const go = Kit.tabs(name => { if (tab === name && name === 'cards') page = null; if (tab !== name && name !== 'cards') page = null; tab = name; if (name !== 'pay' && receipt) shop = receipt = null; /* a purchase still being typed is kept */ draw(); showWalletView(); });
  const flight = document.getElementById('tryFlight');
  flight.addEventListener('click', () => {
    if (!state.cards.length) { go('cards'); view.querySelector('[data-act=gallery]').focus(); return; }
    if (!shop) {
      shop = { ...Samples.shops.find(s => s.id === 'air') };
      choice = ranked()[0].card.id;
      shop.months = 3;
    }
    go('pay');
    const first = view.querySelector('[data-shop=amount], [data-act=see]');
    first?.focus({ preventScroll:true });
    document.getElementById('app').scrollIntoView({ block:'start', behavior:'instant' });
  });
  const resetWallet = () => {
    const ok = saved.clear();
    state = fresh(); page = shop = receipt = choice = null;
    unsaved = !ok; undo.clear(); label(); go('cards');
    Kit.say(ok ? 'Back to the made-up cards.' : 'Reset here only. The stored wallet could not be cleared.');
  };
  document.getElementById('reset').addEventListener('click', () => {
    if (!state.sample || shop || unsaved || Object.keys(state.paid).length || state.extra !== 100 || state.order !== 'rate') {
      ask({ title:'Reset the wallet?', text:'Remove your cards, sample purchases, payment marks and payoff changes from this browser. This clears Undo.',
        keep:'Keep wallet', replace:'Reset wallet' }, resetWallet);
    } else resetWallet();
  });
  label(); draw();

  let kept = null;
  Kit.tour({
    relabel: label,
    outro: { title: 'The right card at the counter, and nothing paid late', text: 'It picked a card for the groceries, set the reminders and planned the way out.' },
    begin() { if (!kept) kept = { state, tab, page, shop, choice, receipt }; if (dialog.open) dialog.close(); state = fresh(); page = shop = choice = receipt = null; label(); go('cards'); },
    end() { if (dialog.open) dialog.close(); state = kept.state; const { tab: t, ...rest } = kept; kept = null; label(); go(t); ({ page, shop, choice, receipt } = rest); draw(); },
    steps: [
      { title: 'Build the wallet', text: 'Pick a made-up card and it drops into the wallet. You can enter your own later, by nickname.',
        async run(t) { await t.look('.plastic:nth-last-of-type(2)'); await t.click('[data-act=gallery]'); await t.click('[data-act=take][data-id=cedar]'); } },
      { title: 'Which card at the store?', text: 'Briar compares the rewards and the interest. Pine pays 3% on groceries, but it carries a balance.', prop: '<div class="paper"><b>Gull &amp; Grain</b><dl><dt>Groceries</dt><dd>$84.20</dd></dl></div>',
        async run(t) { await t.click('#tab-pay'); await t.click('[data-act=shop][data-id=market]'); await t.look('.ranks'); await t.click('[data-act=tap]'); await t.wait(700); } },
      { title: 'It’s on the card', text: 'The purchase, the reward and the new balance show up right away.',
        async run(t) { await t.click('[data-act=see]'); await t.look('.ledger li:first-child'); } },
      { title: 'Know what’s due', text: 'Every due date in one list. One tap makes a calendar file that repeats each month and warns you three days ahead.',
        async run(t) { await t.click('#tab-dates'); await t.look('.list li:first-child'); await t.click('[data-act=calendar]'); await t.wait(500); await t.click('.list li:first-child input'); } },
      { title: 'Plan the way out', text: 'Slide the extra payment up and watch the finish date and the interest drop.',
        async run(t) { await t.click('#tab-payoff'); await t.slide('#extra', 250); await t.look('#planResult'); } }
    ]
  });
})();
