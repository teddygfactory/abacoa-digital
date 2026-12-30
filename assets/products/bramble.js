(function () {
  'use strict';
  const { esc, money, short, when, plural } = Kit, L = BrambleLogic, view = document.getElementById('view'), saved = Kit.store('abacoa-bramble-1');
  const today = () => Kit.startOfDay(new Date());
  const fresh = () => ({ plan: { place: Samples.move.place, rent: Samples.move.rent, deposit: Samples.move.deposit, moveIn: Kit.iso(Kit.addDays(today(), Samples.move.inDays)) }, done: Samples.move.done.slice(), extra: [], planned: false, answered: false, answers: {}, about: '', saved: [], mine: [], cash: '', weekly: '', filter: { max: 0, beds: 0, pets: false }, work: { x: 1660, y: 2170 }, sample: true });
  /* The sample lease uses the plan's own date and rent. Its deposit is $250 too high, so there is something to catch. */
  const cash = n => money(n, Number(n) % 1 !== 0);
  const leaseFor = plan => { const d = Kit.fromIso(plan.moveIn) || today(), long = x => x.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); return Samples.lease.replace('{start}', long(d)).replace('{end}', long(new Date(d.getFullYear() + 1, d.getMonth(), d.getDate() - 1))).replace('{rent}', cash(plan.rent)).replace('{deposit}', cash((Number(plan.deposit) || 0) + 250)); };
  let state = saved.load(), tab = 'find', focus = null, lease = null, terms = null, note = null, drafts = {};
  state = L.restore(state, fresh());
  /* Edited messages, one for each task, and pasted lease text last until the page is closed. They are never saved. */
  const pasted = () => !!(lease && lease.trim()), edited = () => Object.keys(drafts).length;
  const undo = Kit.undoBar(view);
  const leaseText = () => lease == null ? leaseFor(state.plan) : lease;
  let taskDraft = '', unsaved = false;
  const label = () => { document.getElementById('dataLabel').textContent = Kit.flags.touring ? 'Demo' : unsaved ? 'Not saved · This tab only' : state.sample ? 'Made-up homes' : 'Your search, saved in this browser'; };
  const keep = () => { state.sample = false; if (!Kit.flags.touring) unsaved = !saved.save(state); label(); };
  const tasks = () => L.schedule(Kit.fromIso(state.plan.moveIn) || today(), L.TASKS.concat(state.extra), today());
  const isDone = t => state.done.includes(t.id);
  const current = all => all.find(t => t.id === focus) || all.find(t => !isDone(t)) || all[all.length - 1];

  const suggested = t => note ? note.text : L.message(state.plan, t), draftKey = t => note ? 'note:' + note.text : t.id;
  const letter = t => `<div class="letter"><h3>${note ? esc(note.title) : 'Ask about: ' + esc(t.title.toLowerCase())}</h3><textarea id="message" rows="6" aria-label="Message to the landlord or office" data-key="message">${esc(drafts[draftKey(t)] || suggested(t))}</textarea><button class="btn" data-act="copy" data-key="copy">Copy message</button></div>`;
  const list = all => {
    const groups = [['Overdue', t => !isDone(t) && t.days < 0, 'late'], ['Next 7 days', t => !isDone(t) && t.days >= 0 && t.days <= 7], ['Later', t => !isDone(t) && t.days > 7], ['Done', isDone]], on = current(all);
    return groups.map(([name, test, cls]) => {
      const some = all.filter(test); if (!some.length) return '';
      return `<div class="group ${cls || ''}"><h3>${name}</h3>${some.map(t => `<div class="task${isDone(t) ? ' done' : ''}" data-on="${t.id === on.id}"><label class="tickbox"><input type="checkbox" data-act="done" data-id="${esc(t.id)}" data-key="t-${esc(t.id)}" ${isDone(t) ? 'checked' : ''}>${esc(t.title)}</label>
        ${isDone(t) ? '' : `<span class="sub due">${short(t.due)}</span><button class="link" data-act="ask" data-id="${esc(t.id)}" data-key="a-${esc(t.id)}" aria-label="Write message about: ${esc(t.title)}">Write message</button>`}</div>`).join('')}</div>`;
    }).join('');
  };
  const left = () => {
    const all = tasks(), done = all.filter(isDone).length, move = Kit.fromIso(state.plan.moveIn), days = Kit.daysBetween(today(), move);
    return `<h2>${done === all.length ? 'Ready for the keys' : days >= 0 ? 'Move-in is ' + when(days) : 'Move-in was ' + when(days)}</h2><div class="progress"><i style="width:${done / all.length * 100}%"></i></div><p class="sub">${done} of ${plural(all.length, 'task')} done</p>
      <div id="tasks">${list(all)}</div>
      <form id="addTask" class="row" style="margin-top:18px;flex-wrap:nowrap"><input name="title" maxlength="80" placeholder="Add your own task" aria-label="Add your own task" data-key="new" value="${esc(taskDraft)}" aria-describedby="taskHint"><button class="btn quiet">Add</button></form>
      <p class="sub" id="taskHint">Drafts stay on this page. Choose Add to include the task in the plan.</p>`;
  };
  const plan = () => `<div class="split"><div id="left">${left()}</div>
      <div class="side"><div class="fields"><label class="wide">Where you’re moving<input data-plan="place" maxlength="80" value="${esc(state.plan.place)}" data-key="p1"></label>
        <label class="wide">Move-in day<input type="date" data-plan="moveIn" value="${esc(state.plan.moveIn)}" data-key="p2"></label>
        <label>Monthly rent<input type="number" min="0" step="0.01" inputmode="decimal" data-plan="rent" value="${esc(state.plan.rent)}" data-key="p3"></label><label>Deposit<input type="number" min="0" step="0.01" inputmode="decimal" data-plan="deposit" value="${esc(state.plan.deposit)}" data-key="p4"></label></div>
        <div id="letter">${letter(current(tasks()))}</div><button class="link" data-act="calendar" data-key="calendar">Add the open tasks to my calendar</button></div></div>`;
  const verdict = () => {
    const r = L.check(state.answers), out = r.flags.concat(r.unsure);
    const text = { open: ['Answer the questions', plural(r.left, 'question') + ' left. Your result shows here.'], stop: ['Stop. Don’t pay yet.', 'Your answers match warning signs of a rental scam.'], pause: ['Wait until you’ve checked', r.flags.length ? 'Something here needs an answer before you send money.' : 'You weren’t sure about ' + plural(r.unsure.length, 'question') + '.'], clear: ['No warning signs in your answers', 'That isn’t proof the rental is real. Match the name on the lease to the name on the payment, and keep the receipt.'] }[r.level];
    return `<div class="verdict ${r.level}"><h2>${text[0]}</h2><p>${text[1]}</p>${out.length ? `<ul>${out.map(f => `<li><b>${esc(f.next)}</b>${esc(f.why)}</li>`).join('')}</ul>` : ''}</div>
      <p class="sub">Based on the FTC’s <a href="https://consumer.ftc.gov/articles/rental-listing-scams" target="_blank" rel="noopener">advice on rental listing scams</a>. Already paid? Call your bank, then report it at <a href="https://reportfraud.ftc.gov" target="_blank" rel="noopener">ReportFraud.ftc.gov</a>.</p>`;
  };
  const pay = () => `<div class="split"><div><h2>Before you send any money</h2><p class="sub" style="margin-top:6px">${state.about ? `About <b>${esc(state.about)}</b>. We filled in what the listing already tells you.` : 'Eight questions about the rental.'}</p>${L.CHECKS.map(c => `<fieldset class="q"><legend>${esc(c.q)}</legend><div class="choice">${[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(([v, t]) => `<label><input type="radio" name="${c.id}" value="${v}" ${state.answers[c.id] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}</div>
    <div class="side" id="verdict" aria-live="polite">${verdict()}</div></div>`;
  const read = () => {
    if (!terms) return `<h2>Find the parts of a lease that cost you</h2><p class="sub" style="margin:6px 0 16px">Paste a lease, or use the made-up one below. The text is read in this browser and isn’t saved.</p><textarea id="leaseText" rows="14" aria-label="Lease text" data-key="lease">${esc(leaseText())}</textarea><div style="margin-top:14px"><button class="btn" data-act="read" data-key="read">Read the lease</button></div>`;
    const found = terms.filter(t => t.quote), missing = terms.filter(t => !t.quote), diff = L.compare(terms, state.plan).filter(c => !c.same);
    if (!found.length) return `<h2>No lease terms found</h2><p style="margin:8px 0 14px">Check that the whole lease was pasted. A scanned lease may need to be typed or converted to text first.</p><button class="btn quiet" data-act="again" data-key="again">Try different text</button>`;
    return `<div class="row" style="margin-bottom:16px"><h2>${plural(found.length, 'term')} found</h2><button class="btn quiet" data-act="again" data-key="again">Read another lease</button></div>
      ${diff.map(d => `<p class="mismatch"><b>${esc(d.label)} doesn’t match your plan.</b> The lease says ${money(d.lease, d.lease % 1 !== 0)}. Your plan says ${money(d.mine, d.mine % 1 !== 0)}. Ask before you sign.<br><button class="link" data-act="askdiff" data-id="${d.id}" data-key="diff-${d.id}">Write to the office about it</button></p>`).join('')}
      <div class="split"><ul class="terms">${found.map(t => `<li><div class="row"><h3>${esc(t.label)}</h3><b class="num">${esc(t.value)}</b></div><blockquote>“${esc(t.quote)}”</blockquote></li>`).join('')}</ul>
      <div class="side">${missing.length ? `<div><h3>Not found. Ask about these.</h3><ul class="terms">${missing.map(t => `<li><b>${esc(t.label)}</b><br><span class="sub">${esc(t.ask)}</span></li>`).join('')}</ul></div><button class="btn quiet" data-act="copyAsk" data-key="copyAsk">Copy these questions</button>` : ''}
      <p class="note">Bramble looks for common lease wording and shows the sentence it used. It can miss things, so read the whole lease. It isn’t legal advice.</p></div></div>`;
  };
  const find = BrambleFind({
    view, get: () => state, keep, undo, ask: (...args) => ask(...args),
    got(h) {
      const use = agreed => {
        const next = (taskDraft.trim() || pasted() || edited()) && !agreed ? null : L.planFrom(state, h, Kit.iso(Kit.addDays(today(), 22)), agreed); if (!next) return false;
        state = next; taskDraft = ''; focus = note = terms = lease = null; drafts = {}; keep(); find.home(); go('plan'); top(); Kit.say('Your move-in plan is ready.'); return true;
      };
      if (use(false)) return;
      const own = state.extra.length, done = state.done.length, lost = ['its details', taskDraft.trim() && 'the unfinished task', done && plural(done, 'finished task'), own && plural(own, 'task') + ' you added', edited() && (edited() === 1 ? 'the message you edited' : 'the messages you edited'), pasted() && 'the lease you pasted'].filter(Boolean), last = lost.pop();
      ask({ title: 'Replace your move-in plan?', text: `You already have a plan${state.plan.place ? ' for ' + state.plan.place : ''}. Starting one for ${h.name} erases ${lost.length ? lost.join(', ') + ' and ' : ''}${last}.`, keep: 'Keep my plan', replace: 'Replace it' }, () => use(true));
    },
    check(h, odd) {
      const use = agreed => { const next = L.checkFrom(state, h, odd, agreed); if (!next) return false; state = next; keep(); find.home(); go('pay'); top(); return true; };
      if (!use(false)) ask({ title: 'Replace your answers?', text: `You already answered questions${state.about ? ' about ' + state.about : ' about a rental'}. Checking ${h.name} erases those answers.`, keep: 'Keep my answers', replace: 'Replace them' }, () => use(true));
    }
  });
  const ask = Kit.asker('replace');
  const top = () => {
    if (Kit.flags.touring) return;
    const heading = view.querySelector(tab === 'pay' ? '#verdict h2' : 'h2');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    const target = innerWidth <= 860 ? heading : document.getElementById('app');
    target.scrollIntoView({ block:'start', behavior:'instant' });
  };
  const draw = key => { view.classList.toggle('flush', tab === 'find'); if (tab === 'find') return find.draw(); find.leave(); Kit.draw(view, { plan, pay, lease: read }[tab](), key); };
  const refresh = key => draw(key);

  view.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b || tab === 'find') return; const act = b.dataset.act;
    if (act === 'askdiff') {
      const d = L.compare(terms, state.plan).find(x => x.id === b.dataset.id), what = d.label.toLowerCase();
      note = { title: 'Ask about: ' + what, text: 'Hi, the lease for ' + (state.plan.place || 'my new place') + ' lists the ' + what + ' as ' + money(d.lease, d.lease % 1 !== 0) + '. We agreed on ' + money(d.mine, d.mine % 1 !== 0) + '. Could you confirm the amount and send me a corrected copy before I sign? Thank you.' };
      go('plan'); document.getElementById('letter').scrollIntoView({ block: 'nearest' });
    }
    if (act === 'ask') { note = null; focus = b.dataset.id; refresh('message'); document.getElementById('letter').scrollIntoView({ block: 'nearest' }); }
    if (act === 'copy') Kit.copyAndSay(document.getElementById('message').value, 'Message copied.');
    if (act === 'copyAsk') Kit.copyAndSay(terms.filter(t => !t.quote).map(t => '- ' + t.ask).join('\n'), 'Questions copied.');
    if (act === 'read') { const now = document.getElementById('leaseText').value; if (now !== leaseText()) lease = now; if (!now.trim()) return Kit.say('Paste some lease text first.'); terms = L.readLease(now); draw('again'); if (innerWidth <= 860) top(); }
    if (act === 'again') { terms = null; draw('lease'); }
    if (act === 'calendar') {
      const open = tasks().filter(t => !isDone(t)); if (!open.length) return Kit.say('Every task is done.');
      Kit.download('move-in-plan.ics', Kit.calendar(open.map(t => ({ id: 'bramble-' + t.id + '-' + state.plan.moveIn, date: t.days < 0 ? today() : t.due, title: t.title, note: state.plan.place, alarmDays: t.days > 1 ? 1 : 0 }))), 'text/calendar'); Kit.say(Kit.flags.touring ? 'Outside the demo, this downloads a calendar file.' : 'Calendar file downloaded. Open it to add the tasks.');
    }
  });
  view.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.act === 'done') { note = null; state.done = t.checked ? state.done.concat(t.dataset.id) : state.done.filter(x => x !== t.dataset.id); state.planned = true; if (focus === t.dataset.id) focus = null; keep(); refresh('t-' + t.dataset.id); }
    else if (t.dataset.plan) { const k = t.dataset.plan; if ((k === 'moveIn' && !Kit.fromIso(t.value)) || (['rent','deposit'].includes(k) && !Kit.validAmount(t.value))) {
      t.value = state.plan[k];
      Kit.fieldIssue(t, k === 'moveIn' ? 'Use a valid date. Previous date restored.' : 'Use a nonnegative amount with up to two decimals. Previous amount restored.');
      return;
    }
    Kit.fieldIssue(t, ''); state.plan[k] = t.value.trim(); state.planned = true; note = null; keep(); /* leave the fields alone so the next one keeps its focus */ document.getElementById('left').innerHTML = left(); document.getElementById('letter').innerHTML = letter(current(tasks())); if (edited()) Kit.say('Your edited messages were kept. Check them for the old details.'); }
    else if (t.type === 'radio' && L.CHECKS.some(c => c.id === t.name)) { state.answers[t.name] = t.value; state.answered = true; keep(); document.getElementById('verdict').innerHTML = verdict(); }
  });
  view.addEventListener('input', e => {
    const text = e.target.value;
    if (e.target.form?.id === 'addTask') taskDraft = text;
    if (e.target.dataset.plan) Kit.fieldIssue(e.target, '');
    /* Emptying the box, or typing the suggested words back, means there is no draft. */
    if (e.target.id === 'message') { const t = current(tasks()), key = draftKey(t); if (text.trim() && text !== suggested(t)) drafts[key] = text; else delete drafts[key]; }
    if (e.target.id === 'leaseText') lease = text === leaseFor(state.plan) ? null : text;
  });
  view.addEventListener('submit', e => {
    if (e.target.id !== 'addTask') return; e.preventDefault(); const title = e.target.elements.title.value.trim(); if (!title) return Kit.say('Name the task before adding it.');
    const days = Math.max(0, Kit.daysBetween(today(), Kit.fromIso(state.plan.moveIn)));
    taskDraft = ''; state.extra.push({ id: 'x' + Date.now().toString(36), before: Math.min(3, days), title }); state.planned = true; keep(); refresh('new'); Kit.say('Task added.');
  });
  const go = Kit.tabs(name => { tab = name; draw(); });
  const resetPlan = () => {
    unsaved = !saved.clear();
    state = fresh(); focus = null; terms = note = lease = null; taskDraft = ''; drafts = {};
    undo.clear(); find.setDraft(null); find.home(); label(); go('find');
    Kit.say(unsaved ? 'Reset here only. The stored plan could not be cleared.' : 'Back to the start.');
  };
  document.getElementById('reset').addEventListener('click', () => {
    if (!state.sample || pasted() || edited() || taskDraft.trim() || find.draft() || unsaved) {
      ask({ title:'Start over?', text:'This clears your homes, unfinished listing, move-in plan, answers, unfinished tasks, lease and message drafts. You cannot undo a reset.',
        keep:'Keep my work', replace:'Start over' }, resetPlan);
    } else resetPlan();
  });
  label(); draw();

  let kept = null;
  const text = (who, body) => `<div class="sms"><small>${who}</small><p>${body}</p></div>`;
  Kit.tour({
    relabel: label,
    outro: { title: 'From searching to keys, with no surprises', text: 'It caught a copied listing, a wire request and a deposit that was $250 too high.' },
    begin() {
      if (!kept) kept = { state, tab, focus, lease, terms, note, drafts, taskDraft, listing: find.draft() };
      find.setDraft(null);
      state = fresh(); state.done = []; focus = terms = note = lease = null; taskDraft = ''; drafts = {}; find.home(); label(); go('find');
    },
    end() { ({ state, focus, lease, terms, note, drafts, taskDraft } = kept); const t = kept.tab; find.setDraft(kept.listing); kept = null; find.home(); label(); go(t); },
    steps: [
      { title: 'Search the map', text: 'Set a budget, see the distance to work, and open a home to look inside.',
        async run(t) { await t.type('.filters [name=max]', '2500'); await t.look('.homes li:first-child'); await t.click('.pin[data-id=courtyard]'); if (t.live) { await t.click('[data-act=look]'); await t.wait(2200); } await t.click('.panel [data-act=save]'); } },
      { title: 'Too good to be true', text: 'Three bedrooms by the beach for $1,100. The photos belong to another listing, and the owner wants a wire. Bramble says stop.',
        async run(t) { await t.click('.panel [data-act=back]', 0.6); await t.click('.pin[data-id=cottage]'); await t.look('.mismatch'); await t.click('[data-act=ask]'); if (t.sound) { await t.click('[data-act=voice]'); await t.wait(7600); } await t.click('[data-act=check]'); await t.look('#verdict'); } },
      { title: 'You got the real one', text: 'One tap turns the listing into a plan, with a date for every task and the message already written.', prop: text('Leasing office', 'Good news, you’re approved for Unit 3B!'),
        async run(t) { await t.click('#tab-find', 0.7); await t.click('.homes [data-id=courtyard].open', 0.7); await t.click('[data-act=got]'); await t.look('#tasks'); } },
      { title: 'The lease arrives', text: 'Bramble pulls out the terms and spots a deposit that doesn’t match the listing. The message to the office is one tap away.',
        async run(t) { await t.click('#tab-lease'); await t.click('[data-act=read]'); await t.look('.mismatch'); await t.click('[data-act=askdiff]'); await t.look('#message'); } },
      { title: 'Pick up the keys', text: 'Check off the rest as you go. When the list is done, so are you.', prop: text('Leasing office', 'Fixed, the deposit is $1,850. See you at 10 for the keys!'),
        async run(t) { for (let i = 0; i < 11; i++) await t.click('.task:not(.done) .tickbox', i < 3 ? 1 : 0.35); await t.look('#left h2'); } }
    ]
  });
})();
