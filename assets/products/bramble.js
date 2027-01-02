(function () {
  'use strict';
  const { esc, money, short, when, plural } = Kit, L = BrambleLogic, view = document.getElementById('view'), saved = Kit.store(window.BrambleLocal ? 'bramble-local-guest-1' : 'abacoa-bramble-1');
  let local;
  const today = () => Kit.startOfDay(new Date());
  const fresh = () => ({ plan: { place: Samples.move.place, rent: Samples.move.rent, deposit: Samples.move.deposit, moveIn: Kit.iso(Kit.addDays(today(), Samples.move.inDays)) }, done: Samples.move.done.slice(), extra: [], planned: false, answered: false, answers: {}, about: '', saved: [], mine: [], cash: '', weekly: '', filter: { max: 0, beds: 0, pets: false }, work: { x: 1660, y: 2170 }, sample: true });
  /* The sample lease uses the plan's own date and rent. Its deposit is $250 too high, so there is something to catch. */
  const cash = n => money(n, Number(n) % 1 !== 0);
  const leaseFor = plan => { const d = Kit.fromIso(plan.moveIn) || today(), long = x => x.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); return Samples.lease.replace('{start}', long(d)).replace('{end}', long(new Date(d.getFullYear() + 1, d.getMonth(), d.getDate() - 1))).replace('{rent}', cash(plan.rent)).replace('{deposit}', cash((Number(plan.deposit) || 0) + 250)); };
  let state = saved.load(), tab = 'find', focus = null, lease = null, terms = null, note = null, drafts = {};
  state = L.restore(state, fresh());
  const samplePlan = () => {
    const home = Homes.find(h => h.name === state.plan.place);
    if (!state.planned && home && !('fee' in state.plan)) state.plan.fee = home.fee;
  };
  samplePlan();
  if (state.listing && !Homes.some(h => h.id === state.listing.id)) lease = '';
  /* Edited messages, one for each task, and pasted lease text last until the page is closed. They are never saved. */
  const pasted = () => !!(lease && lease.trim()), edited = () => Object.keys(drafts).length;
  const undo = Kit.undoBar(view);
  const sampleText = () => leaseFor(state.listing ? { ...state.plan, rent:state.listing.rent, deposit:state.listing.deposit } : state.plan);
  const leaseText = () => lease == null ? sampleText() : lease;
  let taskDraft = '', unsaved = false;
  const label = () => {
    document.getElementById('dataLabel').classList.toggle('problem', unsaved && !Kit.flags.touring);
    document.getElementById('addHome').disabled = Kit.flags.touring;
    if (local) document.getElementById('account').disabled = Kit.flags.touring;
    document.getElementById('dataLabel').textContent = Kit.flags.touring ? 'Demo' : local?.active() ? 'Local account' : unsaved ? 'Not saved · This tab only' : state.sample ? 'Made-up homes' : 'Your search, saved in this browser'; };
  const keep = () => {
    state.sample = false;
    if (!Kit.flags.touring) {
      if (local?.active()) local.save(state);
      else {
        unsaved = !saved.save(state);
        if (local) local.guestStatus(unsaved);
      }
    }
    label();
  };
  const tasks = () => L.schedule(Kit.fromIso(state.plan.moveIn) || today(), L.TASKS.concat(state.extra), today());
  const isDone = t => state.done.includes(t.id);
  const current = all => all.find(t => t.id === focus) || all.find(t => !isDone(t)) || all[all.length - 1];

  const suggested = t => note ? note.text : L.message(state.plan, t), draftKey = t => note ? 'note:' + note.text : t.id;
  const letter = t => `<div class="letter"><h3>${note ? esc(note.title) : 'Ask about: ' + esc(t.title.toLowerCase())}</h3><textarea id="message" rows="6" aria-label="Message to the landlord or office" data-key="message">${esc(drafts[draftKey(t)] || suggested(t))}</textarea><p class="sub">Copy this draft to send it yourself. Edits disappear on reload.</p><button class="btn" data-act="copy" data-key="copy">Copy message</button></div>`;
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
  const balanceText = n => n == null ? 'Set a budget' : n < 0 ? cash(-n) + ' short' : n === 0 ? 'Nothing left' : cash(n) + ' left';
  const summary = () => {
    const p = state.plan, home = Homes.find(h => h.id === state.listing?.id);
    const { balance, deposits, projected, total, monthly } = L.forecast(p, state.cash, state.weekly, today());
    const metric = (title, value, detail, cls = '') => `<div><dt>${title}</dt><dd class="${cls}">${value}</dd><dd>${detail}</dd></div>`;
    return `<div class="plan-name">
        ${home ? `<img src="/assets/products/homes/${home.photos[0][0]}.webp" alt="">` : ''}
        <div><span>${state.planned ? 'Move-in plan' : 'Sample plan'} · ${Kit.fromIso(p.moveIn).toLocaleDateString("en-US", {month:"short", day:"numeric", year:"numeric"})}</span>
          <h2 class="page-title">${esc(p.place || 'Your next home')}</h2></div>

      </div>
      <dl class="figures">
        ${metric('To move in', cash(total), cash(p.deposit) + ' deposit · ' + cash(+p.fee || 0) + ' fees' + (+p.moving ? ' · ' + cash(p.moving) + ' other' : ''))}
        ${metric('Monthly estimate', cash(monthly), +p.recurring ? cash(p.rent) + ' rent + ' + cash(p.recurring) + ' extras' : 'Rent only')}
        ${metric('After move-in costs', balanceText(balance), balance == null ? 'Set cash below' : 'From ' + cash(state.cash) + ' available now', balance == null ? '' : balance < 0 ? 'late' : 'positive')}
      </dl>
      ${local && !Kit.flags.touring ? local.limitNote(monthly) : ''}
      ${balance != null && deposits && +state.weekly ? `<p class="outlook">After ${plural(deposits,'week')} of saving ${cash(state.weekly)} a week, you’d have <strong>${balanceText(projected)}</strong> by move-in. Check when each payment is due.</p>` : ''}
      <div class="plan-shortcuts">
        <button class="link" data-act="costs">Edit costs &amp; date</button>
        <button class="link" data-act="checkPlan">Check before paying →</button>
        <button class="link" data-act="review">Review the lease →</button>
        <button class="link" data-act="print">Print plan</button>
      </div>`;
  };
  const redrawSummary = () => { document.getElementById('planSummary').innerHTML = summary(); };
  const planAmount = (key, title, personal = false) => `<label>${title} ($)<input type="number" min="0" step="0.01" inputmode="decimal" data-${personal ? 'budget' : 'plan'}="${key}" id="plan-${key}" data-key="p-${key}" value="${esc(personal ? state[key] : state.plan[key] ?? 0)}"></label>`;
  const plan = () => `<section id="planSummary" aria-live="polite">${summary()}</section>
    <div class="split plan-grid"><div id="left">${left()}</div>
      <div class="side"><div class="fields" id="planFields"><h3 class="wide">Home &amp; budget</h3>
        <label class="wide">Where you’re moving<input data-plan="place" maxlength="80" value="${esc(state.plan.place)}" data-key="p1"></label>
        <label class="wide">Move-in day<input type="date" data-plan="moveIn" value="${esc(state.plan.moveIn)}" data-key="p2"></label>
        ${planAmount('rent','Monthly rent')}${planAmount('deposit','Deposit')}
        ${planAmount('fee','Application fees')}${planAmount('moving','Other upfront')}
        ${planAmount('recurring','Monthly extras')}${planAmount('cash','Cash available',true)}
        ${planAmount('weekly','Save each week',true)}
        <p class="sub wide">Upfront includes the first month’s rent. Monthly extras only affect the monthly estimate. Cash and savings also update your search.</p>
        <button type="button" class="link wide" data-act="summary">Back to totals ↑</button>
        </div>
        <div id="letter">${letter(current(tasks()))}</div><button class="link" data-act="calendar" data-key="calendar">Add the open tasks to my calendar</button></div></div>`;
  const verdict = () => {
    const r = L.check(state.answers), out = r.flags.concat(r.unsure);
    const text = { open: ['Answer the questions', plural(r.left, 'question') + ' left. Your result shows here.'], stop: ['Stop. Don’t pay yet.', 'Your answers match warning signs of a rental scam.'], pause: ['Wait until you’ve checked', r.flags.length ? 'Something here needs an answer before you send money.' : 'You weren’t sure about ' + plural(r.unsure.length, 'question') + '.'], clear: ['No warning signs in your answers', 'That isn’t proof the rental is real. Match the name on the lease to the name on the payment, and keep the receipt.'] }[r.level];
    return `<div class="verdict ${r.level}"><h2>${text[0]}</h2><p>${text[1]}</p>${out.length ? `<ul>${out.map(f => `<li><b>${esc(f.next)}</b>${esc(f.why)}</li>`).join('')}</ul>` : ''}</div>
      <p class="sub">Based on the FTC’s <a href="https://consumer.ftc.gov/articles/rental-listing-scams" target="_blank" rel="noopener">advice on rental listing scams</a>. Already paid? Call your bank, then report it at <a href="https://reportfraud.ftc.gov" target="_blank" rel="noopener">ReportFraud.ftc.gov</a>.</p>`;
  };
  const checkProgress = () => {
    const checked = L.CHECKS.length - L.check(state.answers).left;
    return `<p>${checked} of ${L.CHECKS.length} answered${L.check(state.answers).level === 'stop' ? ' · Stop. Don’t pay yet.' : ''}</p><progress max="${L.CHECKS.length}" value="${checked}" aria-label="Questions answered"></progress>`;
  };
  const pay = () => `<div class="split pay-grid"><div><h2 class="page-title">Before you pay</h2><p class="sub" style="margin-top:6px">${state.about ? `About <b>${esc(state.about)}</b>. Check each answer against what you know.` : 'Eight questions about a rental.'}</p><div id="checkProgress">${checkProgress()}</div>${L.CHECKS.map(c => `<fieldset class="q"><legend>${esc(c.q)}</legend><div class="choice">${[['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']].map(([v, t]) => `<label><input type="radio" name="${c.id}" value="${v}" ${state.answers[c.id] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`).join('')}<button type="button" class="btn see-result" data-act="result">See my check</button></div>
    <div class="side" id="verdict" aria-live="polite">${verdict()}</div></div>`;
  const leaseContext = () => (lease == null ? 'Sample lease' : lease ? 'Your text' : 'Plan') + ' · ' + (state.plan.place || 'Your plan') + ' · ' + cash(state.plan.rent) + ' rent · ' + cash(state.plan.deposit) + ' deposit';
  const read = () => {
    const source = state.listing;
    const context = `<p class="lease-context">${esc(leaseContext())}</p>`;
    if (!terms) return `<h2 class="page-title">Review your lease</h2>${context}<p class="sub" style="margin:6px 0 16px">Paste a lease excerpt or load the sample. Remove personal details first. Text stays in this tab and disappears on reload.</p><div class="row lease-actions"><button class="btn" data-act="read" data-key="read">Check terms</button><button class="link" data-act="blank">Clear text</button><button class="link" data-act="example">Load sample</button></div><textarea id="leaseText" placeholder="Paste the clauses you want to check…" rows="12" aria-label="Lease text" data-key="lease">${esc(leaseText())}</textarea>`;
    const found = terms.filter(t => t.quote), amounts = L.compare(terms, state.plan), diff = amounts.filter(c => !c.same);
    const missing = terms.filter(t => !t.quote || (['deposit','rent'].includes(t.id) && !amounts.some(x => x.id === t.id)));
    const premiums = diff.reduce((n, d) => n + Math.round((d.lease - d.mine) * 100), 0) / 100;
    const comparison = amounts.map(d => {
      const quoted = source && Kit.validAmount(source[d.id]) ? +source[d.id] : null;
      const mismatch = quoted != null && d.lease !== quoted;
      return `<tr><th>${esc(d.label)}</th>${source ? `<td>${quoted == null ? '—' : cash(quoted)}</td>` : ''}<td>${cash(d.mine)}</td><td class="${d.same && !mismatch ? 'positive' : 'late'}">${cash(d.lease)}</td></tr>`;
    }).join('');
    if (!found.length) return `<h2>No lease terms found</h2><p style="margin:8px 0 14px">Check that the whole lease was pasted. A scanned lease may need to be typed or converted to text first.</p><button class="btn quiet" data-act="again" data-key="again">Try different text</button>`;
    return `<div class="row" style="margin-bottom:16px"><h2 class="page-title">${plural(found.length, 'term')} found</h2><button class="btn quiet" data-act="again" data-key="again">Edit lease text</button></div>
      ${context}
      ${comparison ? `<div class="scroll"><table class="lease-table"><thead><tr><th>Term</th>${source ? (source.id?.startsWith('r-') ? '<th>Quote</th>' : '<th>Listing</th>') : ''}<th>Plan</th><th>Lease</th></tr></thead><tbody>${comparison}</tbody></table></div>` : ''}
      ${source && amounts.some(d => d.same && Kit.validAmount(source[d.id]) && +source[d.id] !== d.lease) ? '<p class="note">A lease amount matches your edited plan but differs from the original listing. Confirm the change.</p>' : ''}
      ${premiums ? `<p class="lease-impact">Changing only the flagged amounts would put move-in costs at <b>${cash(L.upfront(state.plan) + premiums)}</b> (${cash(Math.abs(premiums))} ${premiums > 0 ? 'more' : 'less'})${Kit.validAmount(state.cash) ? ' · ' + balanceText(L.leftover(state.cash, state.plan) - premiums) : ''}.</p>` : ''}
      ${diff.map(d => `<p class="mismatch"><b>${esc(d.label)} doesn’t match your plan.</b> The lease says ${money(d.lease, d.lease % 1 !== 0)}. Your plan says ${money(d.mine, d.mine % 1 !== 0)}. Ask before you sign.<br><button class="link" data-act="askdiff" data-id="${d.id}" data-key="diff-${d.id}">Write to the office about it</button></p>`).join('')}
      <div class="split"><ul class="terms">${found.map(t => `<li><div class="row"><h3>${esc(t.label)}</h3><b class="num">${esc(t.value)}</b></div><blockquote>“${esc(t.quote)}”</blockquote></li>`).join('')}</ul>
      <div class="side">${missing.length ? `<div><h3>Terms to confirm</h3><ul class="terms">${missing.map(t => `<li><b>${esc(t.label)}</b><br><span class="sub">${esc(t.ask)}</span></li>`).join('')}</ul></div><button class="btn quiet" data-act="copyAsk" data-key="copyAsk">Copy these questions</button>` : ''}
      <p class="note">Bramble looks for common lease wording and shows the sentence it used. It can miss things, so read the whole lease. It isn’t legal advice.</p></div></div>`;
  };
  function planHome(h) {
      if (local && !Kit.flags.touring) {
        const activate = () => {
          state = local.selectPlan(h);
          taskDraft = ''; focus = note = terms = null; drafts = {};
          lease = Homes.some(sample => sample.id === state.listing?.id) ? null : '';
          keep(); find.home(); go('plan'); top();
        };
        if (taskDraft.trim() || pasted() || edited()) {
          ask({ title:'Switch plans?', text:'Your saved tasks and costs will stay with this home. Switching clears unfinished tasks, pasted lease text and message drafts in this tab.', keep:'Stay here', replace:'Switch plans' }, activate);
        } else activate();
        return;
      }
      const use = agreed => {
        const next = (taskDraft.trim() || pasted() || edited()) && !agreed ? null : L.planFrom(state, h, h.moveIn || Kit.iso(Kit.addDays(today(), 22)), agreed); if (!next) return false;
        state = next; taskDraft = ''; focus = note = terms = null; lease = h.mine ? '' : null; drafts = {}; keep(); find.home(); go('plan'); top(); return true;
      };
      if (use(false)) return;
      const own = state.extra.length, done = state.done.length, lost = ['its details', taskDraft.trim() && 'the unfinished task', done && plural(done, 'finished task'), own && plural(own, 'task') + ' you added', edited() && (edited() === 1 ? 'the message you edited' : 'the messages you edited'), pasted() && 'the lease you pasted'].filter(Boolean), last = lost.pop();
      ask({ title: 'Replace your move-in plan?', text: `You already have a plan${state.plan.place ? ' for ' + state.plan.place : ''}. Starting one for ${h.name} erases ${lost.length ? lost.join(', ') + ' and ' : ''}${last}.`, keep: 'Keep my plan', replace: 'Replace it' }, () => use(true));
  }
  const find = BrambleFind({
    view, get: () => state, keep, undo, ask: (...args) => ask(...args),
    got:planHome, check:checkHome
  });
  function checkHome(h, odd) {
      if (state.checkId === h.id && state.about === h.name) { go('pay'); top(); return; }
      const use = agreed => { const next = L.checkFrom(state, h, odd, agreed); if (!next) return false; state = next; keep(); find.home(); go('pay'); top(); return true; };
      if (!use(false)) ask({ title: 'Replace your answers?', text: `You already answered questions${state.about ? ' about ' + state.about : ' about a rental'}. Checking ${h.name} erases those answers.`, keep: 'Keep my answers', replace: 'Replace them' }, () => use(true));
  }
  const ask = Kit.asker('replace');
  const top = (result = false) => {
    if (Kit.flags.touring) return;
    const showResult = tab === 'pay' && (result || L.check(state.answers).level === 'stop');
    const heading = view.querySelector(showResult ? '#verdict h2' : 'h2');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    const target = innerWidth <= 860 ? (showResult ? document.getElementById('verdict') : view) : document.getElementById('app');
    target.scrollIntoView({ block:'start', behavior:'instant' });
  };
  const draw = key => {
    // The tour removes its body class just before restoring the original tab.
    const rentalMap = local && !document.body.classList.contains('touring') && tab === 'find';
    view.classList.toggle('flush', tab === 'find' && !rentalMap);
    if (local && !rentalMap) local.leaveMap();
    if (rentalMap) {find.leave(); return local.drawMap(key);}
    if (tab === 'find') return find.draw();
    find.leave();
    if (tab === 'directory') return local.draw(key);
    if (local && !Kit.flags.touring && ['plan','lease'].includes(tab) && !state.planned) {
      Kit.draw(view,local.empty(tab)); return;
    }
    const nav = local && tab === 'plan' && !Kit.flags.touring ? local.switcher() : '';
    Kit.draw(view, nav + { plan, pay, lease: read }[tab](), key);
  };
  const refresh = key => draw(key);

  view.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b || tab === 'find') return; const act = b.dataset.act;
    if (act === 'summary') { top(); return; }
    if (act === 'print' && !Kit.flags.touring) window.print();
    if (act === 'costs') {
      const fields = document.getElementById('planFields');
      fields.querySelector('input').focus({preventScroll:true});
      fields.scrollIntoView({block:'start',behavior:'instant'});
    }
    if (act === 'review') { go('lease'); top(); }
    if (act === 'result') top(true);
    if (act === 'checkPlan') {
      const h = state.listing || { id:'manual', name:state.plan.place };
      checkHome({ ...h, name:state.plan.place }, []);
    }
    if (act === 'blank' || act === 'example') {
      const change = () => { lease = act === 'blank' ? '' : null; terms = null; draw('lease'); };
      if (pasted()) ask({title:'Replace your lease text?',text:'Your current text will be lost.',keep:'Keep text',replace:'Replace text'}, change);
      else change();
    }
    if (act === 'askdiff') {
      const d = L.compare(terms, state.plan).find(x => x.id === b.dataset.id), what = d.label.toLowerCase();
      note = { title: 'Ask about: ' + what, text: 'Hi, the lease for ' + (state.plan.place || 'my new place') + ' lists the ' + what + ' as ' + money(d.lease, d.lease % 1 !== 0) + '. My plan shows ' + money(d.mine, d.mine % 1 !== 0) + '. Could you confirm the amount and send me a corrected copy before I sign? Thank you.' };
      go('plan'); document.getElementById('message').focus({preventScroll:true}); document.getElementById('letter').scrollIntoView({ block: 'center',behavior:'instant' });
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
    else if (t.dataset.budget) {
      const k = t.dataset.budget;
      if (t.validity.badInput || (t.value && !Kit.validAmount(t.value))) {
        t.value = state[k]; Kit.fieldIssue(t, 'Check the amount. Previous value restored.'); return;
      }
      state[k] = t.value; keep(); redrawSummary();
    }
    else if (t.dataset.plan) { const k = t.dataset.plan; if ((k === 'moveIn' && !Kit.fromIso(t.value)) || (['rent','deposit','fee','moving','recurring'].includes(k) && !Kit.validAmount(t.value))) {
      t.value = state.plan[k];
      Kit.fieldIssue(t, k === 'moveIn' ? 'Use a valid date. Previous date restored.' : 'Use a nonnegative amount with up to two decimals. Previous amount restored.');
      return;
    }
    Kit.fieldIssue(t, ''); state.plan[k] = t.value.trim(); state.planned = true; note = null;
    if (local && !Kit.flags.touring && k !== 'place') local.syncEstimate(k);
    if (lease == null && terms) terms = L.readLease(sampleText());
    keep(); redrawSummary(); /* leave the fields alone so the next one keeps its focus */ document.getElementById('left').innerHTML = left(); document.getElementById('letter').innerHTML = letter(current(tasks())); if (edited()) Kit.say('Your edited messages were kept. Check them for the old details.'); }
    else if (t.type === 'radio' && L.CHECKS.some(c => c.id === t.name)) { state.answers[t.name] = t.value; state.answered = true; keep();
      document.getElementById('checkProgress').innerHTML = checkProgress();
      document.getElementById('verdict').innerHTML = verdict(); }
  });
  view.addEventListener('input', e => {
    const text = e.target.value;
    if (e.target.form?.id === 'addTask') taskDraft = text;
    if (e.target.dataset.plan || e.target.dataset.budget) Kit.fieldIssue(e.target, '');
    /* Emptying the box, or typing the suggested words back, means there is no draft. */
    if (e.target.id === 'message') { const t = current(tasks()), key = draftKey(t); if (text.trim() && text !== suggested(t)) drafts[key] = text; else delete drafts[key]; }
    if (e.target.id === 'leaseText') lease = text === sampleText() ? null : text;
    if (e.target.id === 'leaseText') view.querySelector('.lease-context').textContent = leaseContext();
  });
  view.addEventListener('submit', e => {
    if (e.target.id !== 'addTask') return; e.preventDefault(); const title = e.target.elements.title.value.trim(); if (!title) return Kit.say('Name the task before adding it.');
    const days = Math.max(0, Kit.daysBetween(today(), Kit.fromIso(state.plan.moveIn)));
    taskDraft = ''; state.extra.push({ id: 'x' + Date.now().toString(36), before: Math.min(3, days), title }); state.planned = true; keep(); refresh('new'); Kit.say('Task added.');
  });
  const go = Kit.tabs(name => { tab = name; draw(); });
  const resetPlan = () => {
    local?.reset();
    if (local?.active()) local.save(null);
    else unsaved = !saved.clear();
    state = fresh(); samplePlan(); focus = null; terms = note = lease = null; taskDraft = ''; drafts = {};
    undo.clear(); find.setDraft(null); find.home(); label(); go(local ? 'directory' : 'find');
    Kit.say(unsaved ? 'Reset here only. The stored plan could not be cleared.' : 'Back to the start.');
  };
  document.getElementById('reset').addEventListener('click', () => {
    if (!state.sample || pasted() || edited() || taskDraft.trim() || find.draft() || unsaved) {
      ask({ title:'Start over?', text:(local?.active() ? 'This resets all your plans and saved homes on every device using this account. ' : '') + 'This clears your homes, unfinished listing, move-in plans, answers, unfinished tasks, lease and message drafts. You cannot undo a reset.',
        keep:'Keep my work', replace:'Start over' }, resetPlan);
    } else resetPlan();
  });
  if (window.BrambleLocal) {
    local = window.BrambleLocal({
      view, get: () => state, keep, planHome, go,
      hasDraft: () => Boolean(taskDraft.trim() || pasted() || edited() || find.draft()),
      switchState(snapshot, guest, stay = false) {
        const next = guest ? saved.load() : snapshot;
        const clean = fresh();
        state = next ? L.restore({...clean,...next},clean) : clean;
        samplePlan(); focus = note = terms = null;
        lease = state.listing && !Homes.some(h => h.id === state.listing.id) ? '' : null;
        taskDraft = ''; drafts = {}; unsaved = false;
        undo.clear(); find.setDraft(null); find.home(); label(); go(stay ? tab : 'directory');
      }
    });
    local.init();
  } else { label(); draw(); }

  let kept = null;
  const text = (who, body) => `<div class="sms"><small>${who}</small><p>${body}</p></div>`;
  Kit.tour({
    relabel: label,
    outro: { title: 'From searching to keys, with no surprises', text: 'It caught a copied listing, a wire request and a deposit that was $250 too high.' },
    begin() {
      if (!kept) kept = { state, tab, focus, lease, terms, note, drafts, taskDraft, listing: find.draft() };
      find.setDraft(null);
      state = fresh(); samplePlan(); state.done = []; focus = terms = note = lease = null; taskDraft = ''; drafts = {}; find.home(); label(); go('find');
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
