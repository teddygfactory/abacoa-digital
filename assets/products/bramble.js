(function () {
  'use strict';
  const { esc, money, short, when, plural } = Kit, L = BrambleLogic, view = document.getElementById('view'), saved = Kit.store('abacoa-bramble-1');
  const today = () => Kit.startOfDay(new Date());
  const fresh = () => ({ plan: { place: Samples.move.place, rent: Samples.move.rent, deposit: Samples.move.deposit, moveIn: Kit.iso(Kit.addDays(today(), Samples.move.inDays)) }, done: Samples.move.done.slice(), extra: [], answers: {}, sample: true });
  let state = saved.load(), tab = 'plan', focus = null, lease = Samples.lease, terms = null;
  if (!state || !state.plan || !Array.isArray(state.done)) state = fresh();
  const label = () => { document.getElementById('dataLabel').textContent = state.sample ? 'Sample data' : 'Your move, saved in this browser'; };
  const keep = () => { state.sample = false; saved.save(state); label(); };
  const tasks = () => L.schedule(Kit.fromIso(state.plan.moveIn) || today(), L.TASKS.concat(state.extra), today());
  const isDone = t => state.done.includes(t.id);
  const current = all => all.find(t => t.id === focus) || all.find(t => !isDone(t)) || all[all.length - 1];

  const letter = t => `<div class="letter"><h3>Ask about: ${esc(t.title.toLowerCase())}</h3><textarea id="message" rows="6" aria-label="Message to the landlord or office" data-key="message">${esc(L.message(state.plan, t))}</textarea><button class="btn" data-act="copy" data-key="copy">Copy message</button></div>`;
  const list = all => {
    const groups = [['Overdue', t => !isDone(t) && t.days < 0, 'late'], ['Next 7 days', t => !isDone(t) && t.days >= 0 && t.days <= 7], ['Later', t => !isDone(t) && t.days > 7], ['Done', isDone]], on = current(all);
    return groups.map(([name, test, cls]) => {
      const some = all.filter(test); if (!some.length) return '';
      return `<div class="group ${cls || ''}"><h3>${name}</h3>${some.map(t => `<div class="task${isDone(t) ? ' done' : ''}" data-on="${t.id === on.id}"><label class="tickbox"><input type="checkbox" data-act="done" data-id="${esc(t.id)}" data-key="t-${esc(t.id)}" ${isDone(t) ? 'checked' : ''}>${esc(t.title)}</label>
        ${isDone(t) ? '' : `<span class="sub">${short(t.due)}</span><button class="link" data-act="ask" data-id="${esc(t.id)}" data-key="a-${esc(t.id)}" aria-label="Write a message about: ${esc(t.title)}">Write message</button>`}</div>`).join('')}</div>`;
    }).join('');
  };
  const left = () => {
    const all = tasks(), done = all.filter(isDone).length, move = Kit.fromIso(state.plan.moveIn), days = Kit.daysBetween(today(), move);
    return `<h2>${days >= 0 ? 'Move-in is ' + when(days) : 'Move-in was ' + when(days)}</h2><div class="progress"><i style="width:${done / all.length * 100}%"></i></div><p class="sub">${done} of ${plural(all.length, 'task')} done</p>
      <div id="tasks">${list(all)}</div>
      <form id="addTask" class="row" style="margin-top:18px;flex-wrap:nowrap"><input name="title" maxlength="80" placeholder="Add your own task" aria-label="Add your own task" data-key="new"><button class="btn quiet">Add</button></form>`;
  };
  const plan = () => `<div class="split"><div id="left">${left()}</div>
      <div class="side"><div class="fields"><label class="wide">Where you’re moving<input data-plan="place" maxlength="80" value="${esc(state.plan.place)}" data-key="p1"></label>
        <label class="wide">Move-in day<input type="date" data-plan="moveIn" value="${esc(state.plan.moveIn)}" data-key="p2"></label>
        <label>Monthly rent<input type="number" min="0" inputmode="decimal" data-plan="rent" value="${esc(state.plan.rent)}" data-key="p3"></label><label>Deposit<input type="number" min="0" inputmode="decimal" data-plan="deposit" value="${esc(state.plan.deposit)}" data-key="p4"></label></div>
        <div id="letter">${letter(current(tasks()))}</div><button class="link" data-act="calendar" data-key="calendar">Add the open tasks to my calendar</button></div></div>`;
  const verdict = () => {
    const r = L.check(state.answers), out = r.flags.concat(r.unsure);
    const text = { open: ['Answer the questions', plural(r.left, 'question') + ' left. Your result shows here.'], stop: ['Stop. Don’t pay yet.', 'Your answers match warning signs of a rental scam.'], pause: ['Wait until you’ve checked', r.flags.length ? 'Something here needs an answer before you send money.' : 'You weren’t sure about ' + plural(r.unsure.length, 'question') + '.'], clear: ['No warning signs in your answers', 'That isn’t proof the rental is real. Match the name on the lease to the name on the payment, and keep the receipt.'] }[r.level];
    return `<div class="verdict ${r.level}"><h2>${text[0]}</h2><p>${text[1]}</p>${out.length ? `<ul>${out.map(f => `<li><b>${esc(f.next)}</b>${esc(f.why)}</li>`).join('')}</ul>` : ''}</div>
      <p class="sub">Based on the FTC’s <a href="https://consumer.ftc.gov/articles/rental-listing-scams" target="_blank" rel="noopener">advice on rental listing scams</a>. Already paid? Call your bank, then report it at <a href="https://reportfraud.ftc.gov" target="_blank" rel="noopener">ReportFraud.ftc.gov</a>.</p>`;
  };
  const pay = () => `<div class="split"><div><h2>Before you send any money</h2><p class="sub" style="margin-top:6px">Eight questions about this rental.</p>${L.CHECKS.map(c => `<fieldset class="q"><legend>${esc(c.q)}</legend><div class="choice">${[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(([v, t]) => `<label><input type="radio" name="${c.id}" value="${v}" ${state.answers[c.id] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}</div>
    <div class="side" id="verdict" aria-live="polite">${verdict()}</div></div>`;
  const read = () => {
    if (!terms) return `<h2>Find the parts of a lease that cost you</h2><p class="sub" style="margin:6px 0 16px">Paste a lease, or use the made-up one below. The text is read in this browser and isn’t saved.</p><textarea id="leaseText" rows="14" aria-label="Lease text" data-key="lease">${esc(lease)}</textarea><div style="margin-top:14px"><button class="btn" data-act="read" data-key="read">Read the lease</button></div>`;
    const found = terms.filter(t => t.quote), missing = terms.filter(t => !t.quote), diff = L.compare(terms, state.plan).filter(c => !c.same);
    if (!found.length) return `<h2>No lease terms found</h2><p style="margin:8px 0 14px">Check that the whole lease was pasted. A scanned lease may need to be typed or converted to text first.</p><button class="btn quiet" data-act="again" data-key="again">Try different text</button>`;
    return `<div class="row" style="margin-bottom:16px"><h2>${plural(found.length, 'term')} found</h2><button class="btn quiet" data-act="again" data-key="again">Read another lease</button></div>
      ${diff.map(d => `<p class="mismatch"><b>${esc(d.label)} doesn’t match your plan.</b> The lease says ${money(d.lease, d.lease % 1 !== 0)}. Your plan says ${money(d.mine, d.mine % 1 !== 0)}. Ask before you sign.</p>`).join('')}
      <div class="split"><ul class="terms">${found.map(t => `<li><div class="row"><h3>${esc(t.label)}</h3><b class="num">${esc(t.value)}</b></div><blockquote>“${esc(t.quote)}”</blockquote></li>`).join('')}</ul>
      <div class="side">${missing.length ? `<div><h3>Not found. Ask about these.</h3><ul class="terms">${missing.map(t => `<li><b>${esc(t.label)}</b><br><span class="sub">${esc(t.ask)}</span></li>`).join('')}</ul></div><button class="btn quiet" data-act="copyAsk" data-key="copyAsk">Copy these questions</button>` : ''}
      <p class="note">Bramble looks for common lease wording and shows the sentence it used. It can miss things, so read the whole lease. It isn’t legal advice.</p></div></div>`;
  };
  const draw = key => Kit.draw(view, { plan, pay, lease: read }[tab](), key);
  const refresh = key => draw(key);

  view.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return; const act = b.dataset.act;
    if (act === 'ask') { focus = b.dataset.id; refresh('message'); document.getElementById('letter').scrollIntoView({ block: 'nearest' }); }
    if (act === 'copy') Kit.copyAndSay(document.getElementById('message').value, 'Message copied.');
    if (act === 'copyAsk') Kit.copyAndSay(terms.filter(t => !t.quote).map(t => '- ' + t.ask).join('\n'), 'Questions copied.');
    if (act === 'read') { lease = document.getElementById('leaseText').value; if (!lease.trim()) return Kit.say('Paste some lease text first.'); terms = L.readLease(lease); draw('again'); }
    if (act === 'again') { terms = null; draw('lease'); }
    if (act === 'calendar') {
      const open = tasks().filter(t => !isDone(t)); if (!open.length) return Kit.say('Every task is done.');
      Kit.download('move-in-plan.ics', Kit.calendar(open.map(t => ({ id: 'bramble-' + t.id + '-' + state.plan.moveIn, date: t.days < 0 ? today() : t.due, title: t.title, note: state.plan.place, alarmDays: t.days > 1 ? 1 : 0 }))), 'text/calendar'); Kit.say('Calendar file downloaded. Open it to add the tasks.');
    }
  });
  view.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.act === 'done') { state.done = t.checked ? state.done.concat(t.dataset.id) : state.done.filter(x => x !== t.dataset.id); if (focus === t.dataset.id) focus = null; keep(); refresh('t-' + t.dataset.id); }
    else if (t.dataset.plan) { const k = t.dataset.plan; if (k === 'moveIn' && !Kit.fromIso(t.value)) { t.value = state.plan.moveIn; return; } state.plan[k] = t.value.trim(); keep(); /* leave the fields alone so the next one keeps its focus */ document.getElementById('left').innerHTML = left(); document.getElementById('letter').innerHTML = letter(current(tasks())); }
    else if (t.type === 'radio') { state.answers[t.name] = t.value; keep(); document.getElementById('verdict').innerHTML = verdict(); }
  });
  view.addEventListener('submit', e => {
    if (e.target.id !== 'addTask') return; e.preventDefault(); const title = e.target.elements.title.value.trim(); if (!title) return;
    const days = Math.max(0, Kit.daysBetween(today(), Kit.fromIso(state.plan.moveIn)));
    state.extra.push({ id: 'x' + Date.now().toString(36), before: Math.min(3, days), title }); keep(); refresh('new'); Kit.say('Task added.');
  });
  const go = Kit.tabs(name => { tab = name; draw(); });
  let arm = 0;
  document.getElementById('reset').addEventListener('click', () => {
    if (!state.sample && Date.now() - arm > 5000) { arm = Date.now(); return Kit.say('This erases your plan. Press again to confirm.'); }
    arm = 0; saved.clear(); state = fresh(); focus = null; terms = null; lease = Samples.lease; label(); go('plan'); Kit.say('Back to the sample move.');
  });
  label(); draw();
})();
