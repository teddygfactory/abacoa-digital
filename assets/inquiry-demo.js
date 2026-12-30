(() => {
  const byId = id => document.getElementById(id);
  const tabs = [...document.querySelectorAll('[data-workspace]')];
  if (!tabs.length) return;
  const model = window.ConnectedRecord;
  if (!model) return;
  const { key, times, targets, budgets, owners, describe } = model;
  const panel = byId('samRecord');
  let record = model.initial(), events = [], storage = true, draft = null;
  try {
    const raw = sessionStorage.getItem(key);
    record = model.restore(raw);
    if (record.log.length > 1) events = JSON.parse(raw);
  } catch { storage = false; }

  const button = (action, label, style = '') =>
    `<button type="button" class="${style}" data-sam="${action}">${label}</button>`;
  const field = (id, label, values) =>
    `<label>${label}<select id="sam-${id}" data-choice="${id}"><option value="">Choose…</option>${values.map(v =>
      `<option value="${v}" ${draft[id] === v ? 'selected' : ''}>${v}${v === times[1] ? ' · Busy' : ''}</option>`).join('')}</select></label>`;

  function controls(s, pending = draft) {
    if (pending) {
      const { action } = pending;
      const prompts = {
        edit:'Sam replies. Pick the two details the owner confirms.',
        book:'Choose a 20-minute call in the sample week (ET).',
        move:'Keep the current booking until you confirm a new time (ET).',
        assign:'Choose who should take the discovery call.',
        cancel:`Cancel ${s.slot} and release the assignment? This closes the inquiry.`,
        reset:'Clear this example and its history in this tab?'
      };
      const labels = { edit:'Save details', book:'Confirm booking', move:'Confirm move', assign:'Save assignment', cancel:'Confirm cancellation', reset:'Reset example' };
      if (action === 'reset' || action === 'cancel') {
        // Keep the original targets in place and inert so a repeat tap cannot confirm.
        return `<div inert aria-hidden="true" class="sam-pending">${controls(s, null)}</div>
          <p id="samConfirm">${prompts[action]}</p>
          <div class="sam-actions" role="group" aria-labelledby="samConfirm">
            ${button('discard', 'Discard')}${button('save', labels[action], 'primary')}
          </div>`;
      }
      const fields = action === 'edit' ? field('target', 'Launch in', targets) + field('budget', 'Budget', budgets) :
        action === 'assign' ? field('owner', 'Teammate', owners) :
        ['book','move'].includes(action) ? field('slot', 'Time · ET', times) : '';
      return `<p>${prompts[action]}</p><div class="sam-actions">${fields}${button('save', labels[action], 'primary')}${button('discard', 'Discard')}</div>`;
    }
    const actions = [];
    if (!s.cancelled) {
      if (!s.target) {
        actions.push(button('edit', s.hold ? 'Sam replies' : 'Sam replies with details', 'primary'));
        if (!s.hold) actions.push(button('hold', 'No reply'));
      } else {
        if (!s.slot) actions.push(button('book', 'Book a call', 'primary'));
        else {
          actions.push(button('assign', s.owner ? 'Reassign' : 'Assign teammate', s.owner ? '' : 'primary'));
          actions.push(button('move', 'Reschedule', s.owner ? 'primary' : ''));
        }
        actions.push(button('edit', 'Edit details'));
        if (s.slot) actions.push(button('cancel', 'Cancel meeting'));
      }
    }
    return `<div class="sam-actions">${actions.join('')}${button('reset', 'Reset', 'reset')}</div>`;
  }

  function drawRecord(s) {
    const { stage } = describe(s);
    panel.hidden = false;
    panel.innerHTML = `<div class="sam-heading"><strong>${s.id} · Sam</strong><span>${stage}</span></div>
      <p>${s.target ? s.target + ' to launch · ' + s.budget : 'Timing and budget open'} · ${s.slot ? s.slot + ' ET' : 'No meeting'} · ${s.owner || 'Unassigned'}</p>
      <p class="sam-update">${s.log[0]}</p>${controls(s)}
      <p class="sam-error" role="alert"></p>
      <small>Fictional choices only · ${storage ? 'Saved in this tab' : 'Changes last until reload'} · Nothing sent</small>`;
    const confirm = panel.querySelector('[data-sam=save]');
    if (confirm && draft?.readyAt > performance.now()) {
      confirm.disabled = true;
      setTimeout(() => { confirm.disabled = false; }, Math.ceil(draft.readyAt - performance.now()));
    }
  }

  const schedule = s => `<div class="sam-calendar"><h4>Discovery calls</h4><p>Sample week · Eastern time · 20 minutes</p>
    ${times.map(t => `<div class="${t === s.slot ? 'is-booked' : ''}"><strong>${t}</strong><span>${t === s.slot ?
      `${s.id} · Sam with ${s.owner || 'team to assign'}` : t === times[1] ? 'Site visit · Busy' : 'Available'}</span></div>`).join('')}</div>`;

  const phone = s => `<div class="sam-phone"><div><small>${s.owner ? s.owner + '’s phone' : 'Team phone'} · Preview only</small>
    <h4>${s.cancelled ? 'Meeting cancelled' : s.owner ? 'Discovery call' : 'No assignment yet'}</h4>
    <p>${s.id} · Sam · Second location</p>
    <strong>${s.owner ? s.slot + ' ET · ' + s.target + ' · ' + s.budget : s.cancelled ? 'No active task' : 'Waiting for an owner'}</strong>
    <hr><small>Internal updates · Newest first</small>
    ${s.log.map(event => `<p>${event}</p>`).join('')}</div></div>`;

  function view(tool, s) {
    const { stage, next, booked, review } = describe(s);
    const appointment = s.slot ? s.slot + ' ET · ' + (s.owner || 'Unassigned') : 'No meeting booked';
    const brief = s.target ? s.target + ' · ' + s.budget : 'Timing and budget open';
    const views = {
      email: {
        name:`Business inbox`, title:`One missed call, one inquiry.`,
        copy:`Sam emailed after a missed call. The inbox links both to the same request so the owner can ask about timing and budget.`, data:`Sam · Second-location website → Lead row`,
        html:`<div class="inbox-demo"><div class="inbox-folders" aria-hidden="true"><strong>Mail</strong><span class="is-current">Inbox <small>1</small></span><span>Projects</span><span>Follow-up</span><span>Sent</span></div><div class="inbox-reading"><div class="inbox-search">Project inquiries / New conversation</div><div class="inbox-message"><small>MISSED CALL → EMAIL · ${s.id}</small><h4>A website for our second location</h4><div class="mail-person"><span class="mail-avatar" aria-hidden="true">S</span><div>Sam<small>To: your business · Example email</small></div></div><p>Hi, we’re opening a second location and need a new website. We’re still deciding on a launch date and would like to understand the options.</p><p>Where should we start?<br>Sam</p><div class="workspace-note">Original email · Current step: ${next}.</div></div></div></div>`
      },
      sheet: {
        name:`Shared lead tracker`, title:`One row stays current.`,
        copy:`The tracker uses Sam’s ID to update a single row. The owner’s latest decision changes the stage and next task.`, data:`${brief} → ${stage}`,
        html:`<div class="sheet-demo"><div class="sheet-heading"><span>New business · Inquiry tracker</span><small>${s.id}</small></div><div class="sheet-formula"><span>A2</span><span>ƒx &nbsp; Sam · ${brief} · ${appointment}</span></div><div class="sheet-scroll" tabindex="0" role="region" aria-label="Sample spreadsheet, scroll horizontally to see all columns"><table class="sheet-table"><caption class="sr-only">Sam’s inquiry, organised as a lead row</caption><thead><tr><th scope="col"></th><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th><th scope="col">D</th></tr></thead><tbody><tr class="sheet-head"><th scope="row">1</th><td>Contact</td><td>Project</td><td>Stage</td><td>Next step</td></tr><tr class="sheet-active"><th scope="row">2</th><td>Sam</td><td>Second-location website</td><td>${stage}</td><td>${next}</td></tr><tr aria-hidden="true"><th>3</th><td>&nbsp;</td><td></td><td></td><td></td></tr><tr aria-hidden="true"><th>4</th><td>&nbsp;</td><td></td><td></td><td></td></tr><tr aria-hidden="true"><th>5</th><td>&nbsp;</td><td></td><td></td><td></td></tr></tbody></table></div><span class="sheet-tab">Inquiries</span></div>`
      },
      crm: {
        name:`Customer workspace`, title:`The context stays attached.`,
        copy:`The CRM links the original email to the latest confirmed details. The owner checks them before offering a call.`, data:`Missed call → Email → ${stage}`,
        html:`<div class="crm-demo"><div class="workspace-breadcrumb">Customers / New inquiries / Sam</div><div class="crm-profile"><span class="mail-avatar" aria-hidden="true">S</span><div><h4>Sam</h4><p>Second-location website</p></div><span class="workspace-pill">${stage}</span></div><dl class="crm-properties"><div><dt>Source</dt><dd>Missed call → Email</dd></div><div><dt>Interest</dt><dd>Website &amp; digital presence</dd></div><div><dt>Launch date</dt><dd>${s.target || 'To be discussed'}</dd></div><div><dt>Budget</dt><dd>${s.budget || 'To be clarified'}</dd></div></dl><div class="workspace-note">Next step: ${next}. ${appointment}.</div><div class="crm-foot"><span aria-hidden="true">↳</span> Original inquiry linked to this record</div></div>`
      },
      notes: {
        name:`Team knowledge & notes`, title:`A brief for the team.`,
        copy:`The team reads the confirmed fields from the CRM so the next conversation starts with the remaining questions.`, data:`${brief} → Discovery brief`,
        html:`<div class="notes-demo"><div class="workspace-breadcrumb">Team space / Project briefs / New inquiry</div><h4>A second location.<br>A clear place to start.</h4><span class="workspace-pill">${stage}</span><p>Sam is planning a new website for a second business location. ${brief}. ${appointment}.</p><h5>What we need to understand</h5><ul><li>How the current website works</li><li>The most important customer action</li><li>Existing tools the website should connect to</li></ul><div class="note-callout">Owner decision: ${next}.</div></div>`
      },
      projects: {
        name:`Projects & follow-up`, title:`Who owns the next step?`,
        copy:`The board reads the calendar. A booking opens one assignment. Moving the time updates that task and cancellation closes it.`, data:`${appointment} → Team phone`,
        html:`<div class="board-demo"><div class="board-top"><h4>New business follow-up</h4><span>${s.id} / Sam</span></div><div class="board-lanes"><div class="board-lane"><h5>Brief</h5><div class="board-task"><small>Second location</small><strong>${stage}</strong><p>${brief}</p></div></div><div class="board-lane"><h5>Discovery</h5><div class="board-task"><small>${booked ? 'Scheduled' : 'No active meeting'}</small><strong>${appointment}</strong><p>${next}</p></div></div><div class="board-lane"><h5>Team update</h5><div class="board-task"><strong>${s.owner || 'Unassigned'}</strong><p>${s.log[0]}</p></div></div></div></div>`
      },
      reports: {
        name:`Business activity`, title:`One inquiry, counted once.`,
        copy:`The owner dashboard counts active meetings from this record. A move keeps the count at one. A cancellation takes it to zero.`, data:`1 inquiry · ${Number(review)} for review · ${Number(booked)} booked`,
        html:`<div class="reports-demo"><h4>From inquiry to next step.</h4><p>${s.id} · ${stage} · ${appointment}</p><div class="report-stats"><div><span>Inquiries</span><strong>1</strong></div><div><span>Need owner review</span><strong>${Number(review)}</strong></div><div><span>Meetings booked</span><strong>${Number(booked)}</strong></div></div><div class="report-bars"><h5>Where the work stands</h5><div class="report-bar"><span>Captured</span><i aria-hidden="true"><b style="width:100%"></b></i><strong>1</strong></div><div class="report-bar"><span>For review</span><i aria-hidden="true"><b style="width:${review ? 100 : 0}%"></b></i><strong>${Number(review)}</strong></div><div class="report-bar"><span>Booked</span><i aria-hidden="true"><b style="width:${booked ? 100 : 0}%"></b></i><strong>${Number(booked)}</strong></div></div><p style="margin-top:19px">This counts Sam’s inquiry only. The service map uses a separate fictional business.</p></div>`
      },
      calendar: {
        name:'Team calendar', title:'One time, held once.',
        copy:'The calendar checks the owner’s choice against the sample week. A conflict leaves the previous time in place.',
        data:`${stage} → ${appointment}`, html:schedule(s)
      },
      phone: {
        name:'Worker notifications', title:'What the team sees.',
        copy:'The team feed shows the latest six changes. Assignment gives a teammate the current time and brief. A cancellation releases them.',
        data:`${appointment} → Owner dashboard`, html:phone(s)
      }
    };
    const result = views[tool];
    result.data = `${s.id} · ${result.data}. Next: ${next}.`;
    return result;
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const trail = [...document.querySelectorAll('[data-handoff-step]')];
  let selected = 0, timer = 0, running = false;
  function stop() { clearTimeout(timer); timer = 0; running = false; byId('workspacePlay').textContent = '▶ Play'; }
  function select(index, announce = false, overview = false) {
    selected = index;
    const tool = tabs[index].dataset.workspace;
    // Keep Sam’s view out of the team board’s separate tool parameter.
    if (announce) {
      const url = new URL(location.href);
      url.hash = 'connected-inquiry';
      url.searchParams.delete('tool');
      if (overview) url.searchParams.delete('samView');
      else url.searchParams.set('samView', tool);
      if (url.href !== location.href) history.replaceState(history.state, '', url);
    }
    const data = view(tool, record);
    drawRecord(record);
    byId('tourHint').textContent = (index + 1) + ' / ' + tabs.length + ' · Tour only. Your choices stay in place.';
    const followup = !overview && ['email', 'crm'].includes(tool);
    const topic = tool === 'reports' ? 'reports' : followup ? 'followup' : 'operations';
    const inquiry = byId('samInquiry');
    inquiry.dataset.agentTopic = topic;
    inquiry.href = '/contact?interest=' + topic;
    inquiry.textContent = { reports:'Discuss a dashboard ↗', followup:'Plan our follow-up ↗', operations:'Connect our workflow ↗' }[topic];
    tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(index === i)); tab.tabIndex = index === i ? 0 : -1; });
    byId('workspacePanel').setAttribute('aria-labelledby', tabs[index].id);
    byId('workspaceContent').innerHTML = data.html;
    byId('workspaceName').textContent = data.name;
    byId('handoffTitle').textContent = data.title;
    byId('handoffCopy').textContent = data.copy;
    byId('handoffData').textContent = data.data;
    trail.forEach((item, i) => item.setAttribute('aria-current', i === index ? 'step' : 'false'));
    if (announce) byId('workspaceStatus').textContent = data.title + ' ' + data.copy;
  }
  function motionPaused() { return reduced.matches || document.documentElement.classList.contains('motion-paused'); }
  // On a narrow screen keep the tour controls with the view they change.
  const narrow = matchMedia('(max-width:940px)');
  const transport = byId('samTransport');
  function placeTour() {
    // On phones the decision comes first, then the eight views of its result.
    if (narrow.matches) {
      byId('sam-workbench').querySelector('.app-switcher').before(panel);
      byId('workspacePanel').before(transport);
    } else {
      byId('workspaceContent').before(panel);
      byId('workspaceStatus').before(transport);
    }
  }
  placeTour();
  narrow.addEventListener('change', placeTour);
  function revealTour() {
    if (narrow.matches) transport.scrollIntoView({ block:'start', behavior:'instant' });
  }
  function revealSelection(tab, keyboard) {
    const top = byId('workspaceContent').getBoundingClientRect().top;
    if (top <= innerHeight - 240) return;
    if (narrow.matches) {
      if (!keyboard) revealTour();
      return;
    }
    // On wide screens the editor sits between the tabs and their result.
    // Leave the selected tab in reach whenever the heading fits below it.
    const inset = byId('nav').getBoundingClientRect().bottom + 5;
    const room = Math.max(0, tab.getBoundingClientRect().top - inset);
    const heading = byId('workspaceContent').querySelector('h4');
    const bottom = heading ? heading.getBoundingClientRect().bottom : top + 150;
    const move = top - Math.max(inset, innerHeight - 240);
    const keepTab = keyboard || bottom - room <= innerHeight - 2;
    const distance = keepTab ? Math.min(room, move) : move;
    if (distance > 0) scrollBy({ top:distance, behavior:'instant' });
  }
  trail.forEach((item, index) => item.addEventListener('click', () => { stop(); select(index, true); revealTour(); }));
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', event => {
      stop();
      select(index, true);
      revealSelection(tab, event.detail === 0 && !narrow.matches);
    });
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === undefined) return;
      event.preventDefault(); stop(); tabs[next].focus(); select(next, true);
      revealSelection(tabs[next], true);
    });
  });
  panel.addEventListener('change', event => {
    stop();
    if (draft && event.target.dataset.choice) draft[event.target.dataset.choice] = event.target.value;
  });
  panel.addEventListener('click', event => {
    if (event.target.closest('.sam-pending')) return;
    const command = event.target.closest('[data-sam]')?.dataset.sam;
    if (!command) return;
    if (command === 'save' && draft?.readyAt && performance.now() < draft.readyAt) return;
    stop();
    const action = command === 'save' ? draft.action : command;
    if (command === 'discard') draft = null;
    else if (command !== 'save' && command !== 'hold') {
      draft = { action, target:record.target, budget:record.budget, owner:record.owner };
      if (command === 'reset' || command === 'cancel') draft.readyAt = performance.now() + 550;
      drawRecord(record);
      panel.querySelector('select, [data-sam=discard]').focus();
      return;
    } else {
      if (action === 'reset') {
        record = model.initial();
        events = [];
      } else {
        const values = action === 'edit' ? { target:draft.target, budget:draft.budget } :
          action === 'assign' ? { owner:draft.owner } : action === 'hold' ? {} : { slot:draft.slot };
        try {
          const updated = model.apply(record, action, values);
          if (updated !== record) events.push([action, values]);
          record = updated;
        } catch (error) {
          panel.querySelector('.sam-error').textContent = error.message;
          panel.querySelector('select')?.focus();
          return;
        }
      }
      draft = null;
      try {
        if (events.length) sessionStorage.setItem(key, JSON.stringify(events));
        else sessionStorage.removeItem(key);
      } catch { storage = false; }
    }
    const destination = { hold:'crm', edit:'sheet', book:'calendar', move:'calendar', assign:'phone', cancel:'reports', reset:'email' };
    const index = command === 'discard' ? selected : tabs.findIndex(t => t.dataset.workspace === destination[action]);
    select(index, true, action === 'reset');
    byId('workspaceStatus').textContent = command === 'discard' ? 'Draft discarded. Nothing changed.' : record.log[0] + ' ' + describe(record).next;
    panel.focus();
    if (panel.getBoundingClientRect().top < 85) panel.scrollIntoView({block:'start', behavior:'instant'});
  });

  const step = delta => { stop(); select((selected + delta + tabs.length) % tabs.length, true); revealTour(); };
  byId('workspacePrev').addEventListener('click', () => step(-1));
  byId('workspaceNext').addEventListener('click', () => step(1));
  byId('workspaceReplay').addEventListener('click', () => { stop(); select(0, true); play(); });
  function play() {
    revealTour();
    if (running) { stop(); return; }
    if (motionPaused() || draft) {
      const message = draft ? 'Save or discard the draft before playing.' : 'Motion paused. Use Back and Next to explore.';
      byId('tourHint').textContent = byId('workspaceStatus').textContent = message;
      return;
    }
    if (selected === tabs.length - 1) select(0, true);
    running = true;
    byId('workspacePlay').textContent = 'Ⅱ Pause';
    function advance() {
      if (motionPaused() || document.hidden) { stop(); return; }
      select(selected + 1, true);
      if (selected === tabs.length - 1) { stop(); return; }
      timer = setTimeout(advance, 5000);
    }
    timer = setTimeout(advance, 5000);
  }
  byId('workspacePlay').addEventListener('click', play);
  const library = document.querySelector('#connected-inquiry .workspace-library');
  library.addEventListener('toggle', () => { if (!library.open) stop(); });
  function revealExample() {
    const target = location.hash === '#intake' ? byId('intake') :
      location.hash === '#connected-inquiry' ? library : null;
    if (target && !target.open) target.open = true;
    if (target !== library) stop();
  }
  window.addEventListener('hashchange', revealExample);
  revealExample();
  function pauseIfNeeded() { if (motionPaused()) stop(); }
  reduced.addEventListener('change', pauseIfNeeded);
  new MutationObserver(pauseIfNeeded).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  document.addEventListener('abacoa-conversation-open', stop);
  byId('elliotFilm')?.addEventListener('play', stop);
  window.addEventListener('pagehide', stop);
  byId('connected-inquiry').addEventListener('demo-pause', stop);
  function restoreInquiry(initial = false) {
    stop();
    const url = new URL(location.href), params = url.searchParams;
    const isSam = url.hash === '#connected-inquiry';
    // Legacy direct links used tool. A hash jump from the board must not inherit it.
    const tool = isSam && (params.get('samView') || (initial && params.get('tool')));
    if (isSam && params.has('tool')) {
      params.delete('tool');
      if (tabs.some(tab => tab.dataset.workspace === tool)) params.set('samView', tool);
      history.replaceState(history.state, '', url);
    }
    const index = tabs.findIndex(tab => tab.dataset.workspace === tool);
    select(Math.max(0,index), false, index < 0);
  }
  window.addEventListener('popstate', () => restoreInquiry());
  restoreInquiry(true);
})();
