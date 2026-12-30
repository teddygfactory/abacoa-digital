/* Briar: due dates and payoff math. No page code here, so it can be tested. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./common.js'));
  else root.BriarLogic = make(root.Kit);
})(this, function (Kit) {
  'use strict';
  const lastDay = (y, m) => new Date(y, m + 1, 0).getDate();
  /* A card due on the 31st is due on the last day of a shorter month. */
  const dueIn = (day, y, m) => { const f = new Date(y, m, 1); return new Date(f.getFullYear(), f.getMonth(), Math.min(day, lastDay(f.getFullYear(), f.getMonth()))); };
  const nextDue = (day, today) => {
    const d = dueIn(day, today.getFullYear(), today.getMonth());
    return Kit.daysBetween(today, d) >= 0 ? d : dueIn(day, today.getFullYear(), today.getMonth() + 1);
  };
  const rule = day => {
    if (day <= 28) return 'FREQ=MONTHLY;BYMONTHDAY=' + day;
    const days = []; for (let i = 28; i <= day; i++) days.push(i);
    return 'FREQ=MONTHLY;BYMONTHDAY=' + days.join(',') + ';BYSETPOS=-1';
  };
  const upcoming = (cards, today, paid) => cards.map(c => {
    let due = nextDue(c.dueDay, today);
    const done = !!(paid && paid[c.id + ':' + Kit.iso(due)]);
    return { card: c, due, days: Kit.daysBetween(today, due), paid: done };
  }).sort((a, b) => a.due - b.due || a.card.name.localeCompare(b.card.name));
  const totals = cards => {
    const balance = cards.reduce((n, c) => n + c.balance, 0), limit = cards.reduce((n, c) => n + c.limit, 0);
    return { balance, limit, minimum: cards.reduce((n, c) => n + Math.min(c.min, c.balance), 0), used: limit ? balance / limit * 100 : 0 };
  };

  /*
   * Month by month: interest is added, every card gets its minimum, then what is left
   * of the budget goes to one card at a time. Assumes no new purchases, a fixed APR,
   * and that today's minimum stays the same.
   */
  const MAX = 600;
  const payoff = (cards, extra, order, roll) => {
    const list = cards.filter(c => c.balance > 0).map(c => ({ id: c.id, name: c.name, apr: c.apr, min: c.min, start: c.balance, cents: Math.round(c.balance * 100), month: 0 }));
    const mins = list.reduce((n, c) => n + Math.round(c.min * 100), 0);
    const total = () => list.reduce((sum, c) => sum + c.cents, 0) / 100;
    const balances = [total()];
    let interest = 0, month = 0;
    const rank = (a, b) => order === 'small' ? a.start - b.start || b.apr - a.apr : b.apr - a.apr || a.start - b.start;
    while (list.some(c => c.cents > 0)) {
      if (++month > MAX) return { months: null, interest: null, cards: list };
      let pool = mins + Math.round(extra * 100);
      for (const c of list) if (c.cents > 0) { const i = Math.round(c.cents * c.apr / 1200); c.cents += i; interest += i; }
      for (const c of list) if (c.cents > 0) { const p = Math.min(Math.round(c.min * 100), c.cents); c.cents -= p; pool -= p; }
      if (roll) for (const c of list.slice().sort(rank)) { if (pool <= 0) break; const p = Math.min(pool, c.cents); c.cents -= p; pool -= p; }
      balances.push(total());
      for (const c of list) if (c.cents <= 0 && !c.month) c.month = month;
    }
    return { months: month, interest: interest / 100, cards: list, balances };
  };
  /*
   * Which card to use for one purchase. Cards paid in full come first, by reward and then
   * by the later due date. A card that carries a balance usually loses its grace period, so
   * a new purchase starts costing interest right away. Those rank below, and cards without
   * enough credit left come last.
   */
  const KINDS = { groceries: 'groceries', dining: 'dining', gas: 'gas', travel: 'travel', home: 'home and hardware', other: 'other shopping' };
  /* Interest on one purchase paid in equal monthly parts, counted from the day it is made. */
  const interestOver = (amount, apr, months) => {
    let left = Math.round(amount * 100), sum = 0; const part = left / months;
    for (let m = 0; m < months; m++) { sum += Math.round(left * apr / 1200); left -= part; }
    return sum / 100;
  };
  /* months: 0 pays with the next bill. Spread over months, every card costs interest, so the cheapest comes first. */
  const pick = (cards, kind, amount, today, months = 0) => cards.map(c => {
    const rates = c.rates || { all: 0 }, rate = rates[kind] || rates.all || 0;
    // Reward inputs use tenths of a percent. Round the reward once, on the purchase.
    const reward = Math.round(Math.round(amount * 100) * Math.round(rate * 10) / 1000) / 100;
    const carries = !c.full && c.balance > 0, interest = months ? interestOver(amount, c.apr, months) : carries ? amount * c.apr / 1200 : 0, fits = Math.round(c.balance * 100) + Math.round(amount * 100) <= Math.round(c.limit * 100);
    return { card: c, rate, reward, interest, carries, fits, value: cents(reward - cents(interest)), days: Kit.daysBetween(today, nextDue(c.dueDay, today)) };
  }).sort((a, b) => b.fits - a.fits || (months ? 0 : a.carries - b.carries) || b.value - a.value || b.days - a.days);
  /* The bonus rates on a card, highest first, and back again. What the form shows is exactly what is saved. */
  const bonuses = rates => Object.entries(rates || {}).filter(([k, n]) => k !== 'all' && n > 0).sort((a, b) => b[1] - a[1]);
  const ratesFrom = (all, rows) => {
    const rates = { all };
    for (const [kind, n] of rows) if (kind && n > 0) { if (kind in rates) return { twice: kind }; rates[kind] = n; }
    return { rates };
  };
  const cents = n => Math.round(n * 100) / 100;
  const plan = (cards, extra, order) => ({ plan: payoff(cards, extra, order, true), minimum: payoff(cards, 0, order, false) });
  return { interestOver, bonuses, ratesFrom, KINDS, pick, cents, nextDue, dueIn, rule, upcoming, totals, payoff, plan };
});
