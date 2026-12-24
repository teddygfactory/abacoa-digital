// Interactive demo of the Abacoa workspace. Everything here is sample data:
// actions change the demo on screen and never send, save or contact anyone.
window.createWorkspaceDemo = function (host, { onScenario }) {
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const PATHS = {
    today: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z',
    customers: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c.4-3.6 2.7-5.5 6-5.5s5.6 1.9 6 5.5M16 4.6a3.2 3.2 0 0 1 0 6M17.5 14.8c2 .6 3.2 2.3 3.5 5.2',
    calendar: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Zm-1 4.5h16M8 4v4M16 4v4',
    messages: 'M5 5h14a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-7.5L7 20v-3.5H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm3.5 4h7M8.5 12.5h4.5',
    team: 'M9 5h10M9 12h10M9 19h10M4 5l1 1 1.8-2M4 12l1 1 1.8-2M4 19l1 1 1.8-2',
    controls: 'M12 3.5 19 6v5.5c0 4.3-2.8 7.3-7 9-4.2-1.7-7-4.7-7-9V6zM9 12l2.2 2.2L15.2 10',
    check: 'm5 12.5 4.5 4.5L19 7.5', phone: 'M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2 2C10.5 19.5 4.5 13.5 4.5 6a2 2 0 0 1 2-2Z',
    close: 'M6 6l12 12M18 6 6 18', clock: 'M12 7v5l3 2M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z', arrow: 'M5 12h14M13 6l6 6-6 6'
  };
  const icon = name => `<svg class="ws-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
  const VIEWS = [['today', 'Today'], ['customers', 'Customers'], ['calendar', 'Calendar'], ['messages', 'Messages'], ['team', 'Team'], ['controls', 'Your rules']];
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

  // The surrounding sample business for each story. The story's own customer comes from business-stories.js.
  const BUSINESS = {
    home: {
      name: 'Home services', helper: 'Elliot', unit: 'jobs', stats: [['Calls answered', 14, [4, 6, 5, 9, 8, 12, 14]], ['Jobs booked', 6, [1, 2, 2, 4, 3, 5, 6]]],
      people: [['Luis', 'Water heater quote', 'new', '10 min ago'], ['Dana', 'Spring tune-up', 'booked', 'Wed, 9:00 AM'], ['Priya', 'Thermostat swap', 'booked', 'Thu, 1:00 PM'], ['Walt', 'Drain repair', 'done', 'Finished Monday']],
      handled: ['Answered a question about service hours', 'Sent Dana’s visit details', 'Filtered three sales calls'],
      week: [[0, 9, 2, 'Walt · Drain repair'], [1, 11, 1, 'Estimate visit'], [2, 9, 2, 'Dana · Tune-up'], [3, 13, 2, 'Priya · Thermostat'], [4, 10, 1, 'Supply pickup']], slot: [1, 15, 2]
    },
    appointments: {
      name: 'Appointments', helper: 'Booking assistant', unit: 'visits', stats: [['Requests handled', 11, [3, 5, 4, 7, 6, 9, 11]], ['Visits booked', 8, [2, 3, 3, 5, 5, 7, 8]]],
      people: [['Carol', 'Color consultation', 'new', '25 min ago'], ['Mei', 'Cut and style', 'booked', 'Wed, 11:00 AM'], ['Joan', 'Blowout', 'booked', 'Fri, 10:00 AM'], ['Ruth', 'Trim', 'done', 'Visited Monday']],
      handled: ['Moved Joan’s visit to Friday', 'Sent two reminders', 'Answered a parking question'],
      week: [[0, 10, 1, 'Ruth · Trim'], [1, 10, 2, 'Color appointment'], [2, 11, 1, 'Mei · Cut and style'], [3, 14, 2, 'Studio time'], [4, 10, 1, 'Joan · Blowout']], slot: [2, 14, 1]
    },
    professional: {
      name: 'Professional services', helper: 'Intake assistant', unit: 'calls', stats: [['Inquiries received', 5, [1, 1, 2, 2, 3, 4, 5]], ['Calls arranged', 2, [0, 0, 1, 1, 1, 2, 2]]],
      people: [['Harold', 'Office redesign', 'new', '1 hour ago'], ['Elena', 'Brand refresh', 'booked', 'Wed, 2:00 PM'], ['Tom', 'Permit drawings', 'booked', 'Fri, 9:00 AM'], ['Grace', 'Site survey', 'done', 'Sent Monday']],
      handled: ['Collected Harold’s project details', 'Shared the intake checklist', 'Filed two signed documents'],
      week: [[0, 9, 1, 'Grace · Survey'], [1, 13, 2, 'Client work'], [2, 14, 1, 'Elena · Review'], [3, 9, 3, 'Drawing day'], [4, 9, 1, 'Tom · Permit call']], slot: [2, 10, 1]
    }
  };
  const RULES = [['Answer common questions', 'Using only the answers you approved.', 0], ['Take a message', 'Name, number and what they need.', 0], ['Book a time', 'Only into the hours you open.', 0], ['Send a customer a message', 'You see it first.', 1], ['Quote a price', 'Prices come from you.', 2]];
  const LEVELS = ['Does it', 'Asks me first', 'Never'];

  let key = 'home', story = null, stage = 3, view = 'today', person = null;
  const approved = new Set(), ticked = new Set(), rules = RULES.map(rule => rule[2]);

  host.innerHTML = `
    <div class="ws-top">
      <div class="ws-brand"><span class="ws-mark" aria-hidden="true">a.</span><div><strong>Abacoa Workspace</strong><small>Sample data. Click around.</small></div></div>
      <div class="ws-switch" role="group" aria-label="Choose a business example">${Object.entries(BUSINESS).map(([id, b]) => `<button type="button" data-ws-scenario="${id}">${b.name}</button>`).join('')}</div>
    </div>
    <div class="ws-body">
      <div class="ws-nav" role="tablist" aria-label="Workspace views">${VIEWS.map(([id, label]) => `<button type="button" role="tab" id="wsTab-${id}" aria-controls="deskPanel" data-ws-view="${id}">${icon(id)}<span>${label}</span><b class="ws-count" hidden></b></button>`).join('')}</div>
      <div class="ws-main" id="deskPanel" role="tabpanel" tabindex="0"></div>
    </div>
    <div class="ws-toast" role="status" aria-live="polite"></div>`;
  const main = host.querySelector('.ws-main'), toast = host.querySelector('.ws-toast');
  const navs = [...host.querySelectorAll('[data-ws-view]')], switches = [...host.querySelectorAll('[data-ws-scenario]')];
  const narrow = matchMedia('(max-width: 900px)');
  let toastTimer = 0;

  const waiting = () => stage >= 1 && !approved.has(key);
  const avatar = (name, big) => `<span class="ws-avatar${big ? ' is-big' : ''}" aria-hidden="true">${escape(name[0])}</span>`;
  const when = () => key === 'professional' ? 'Owner follow-up, ' + story.day.toLowerCase() : story.day + ', ' + story.slot;
  function say(message) {
    toast.innerHTML = icon('check') + `<span>${escape(message)}</span>`;
    toast.classList.add('is-on'); clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 3600);
  }
  function spark(values) {
    const top = Math.max(...values, 1), points = values.map((v, i) => [i * 20, 34 - v / top * 28]);
    const path = points.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1].toFixed(1)).join('');
    const end = points[points.length - 1];
    return `<svg class="ws-spark" viewBox="-2 0 128 38" aria-hidden="true"><path class="area" d="${path}L120 38L0 38Z"/><path class="line" d="${path}"/><circle cx="${end[0]}" cy="${end[1].toFixed(1)}" r="3.5"/></svg>`;
  }
  function people() {
    const list = BUSINESS[key].people.map(([name, need, column, note]) => ({ name, need, column, note }));
    const column = stage === 0 ? 'new' : waiting() ? 'review' : 'booked';
    list.unshift({ name: story.name, need: story.request, column, note: stage >= 2 ? when() : 'Just now', lead: true });
    return list;
  }
  const heading = (title, copy) => `<div class="ws-heading"><h3>${escape(title)}</h3><p>${escape(copy)}</p></div>`;

  const screens = {
    today() {
      const b = BUSINESS[key], open = waiting();
      const steps = story.steps.map(([title, copy], i) => `<li class="${i < stage || !open && stage === 3 ? 'is-done' : i === stage ? 'is-now' : ''}"><i>${icon('check')}</i><div><strong>${escape(title)}</strong><small>${escape(copy)}</small></div></li>`).join('');
      const need = stage === 0
        ? `<div class="ws-need is-live"><div class="ws-need-top"><span class="ws-pulse"></span>Happening now</div><h4>${escape(story.name)} is reaching out.</h4><p>“${escape(story.quote)}”</p></div>`
        : open
          ? `<div class="ws-need"><div class="ws-need-top">${key === 'home' ? '<span class="ws-tag is-urgent">Urgent</span>' : '<span class="ws-tag">Needs you</span>'}<span>${escape(story.source)}</span></div>
             <div class="ws-need-who">${avatar(story.name, true)}<div><h4>${escape(story.name)}: ${escape(story.request)}</h4><p>${escape(story.location)}${stage >= 2 ? ' · ' + escape(when()) : ''}</p></div></div>
             <p class="ws-need-copy">${escape(stage >= 2 ? story.summary : story.name + '’s details are captured. The next step is being arranged.')}</p>
             <div class="ws-actions"><button type="button" class="ws-primary" data-ws-do="approve">${icon('check')}Looks good</button><button type="button" class="ws-secondary" data-ws-do="messages">Read the conversation</button></div></div>`
          : `<div class="ws-need is-clear"><span class="ws-ring">${icon('check')}</span><div><h4>You’re all caught up.</h4><p>${escape(story.name)}’s request is approved and on the team’s list.</p><button type="button" class="ws-link" data-ws-do="undo">Start this example again</button></div></div>`;
      return heading(open || stage === 0 ? 'Good morning. One thing needs you.' : 'Good morning. Nothing needs you.', 'Everything else is moving.')
        + `<div class="ws-stats">${b.stats.map(([label, value, trend]) => `<button type="button" class="ws-stat" data-ws-do="${label.includes('booked') || label.includes('arranged') ? 'calendar' : 'messages'}"><span>${label}</span><strong>${value}</strong>${spark(trend)}<small>This week</small></button>`).join('')}<button type="button" class="ws-stat is-key" data-ws-do="customers"><span>Waiting on you</span><strong>${open ? 1 : 0}</strong><small>${open ? 'Takes about a minute' : 'Enjoy your coffee'}</small></button></div>
          <div class="ws-split">${need}<div class="ws-side"><h4>How ${escape(story.name)}’s request moved</h4><ol class="ws-steps">${steps}</ol></div></div>
          <div class="ws-handled"><h4>Handled for you</h4><ul>${b.handled.map(item => `<li>${icon('check')}${escape(item)}</li>`).join('')}</ul></div>`;
    },
    customers() {
      const columns = [['new', 'New'], ['review', 'Needs you'], ['booked', 'On the calendar'], ['done', 'Done']], list = people();
      const board = columns.map(([id, label]) => {
        const cards = list.filter(p => p.column === id);
        return `<section class="ws-column is-${id}"><h4>${label}<b>${cards.length}</b></h4>${cards.map(p => `<button type="button" class="ws-person${p.lead ? ' is-lead' : ''}" data-ws-person="${escape(p.name)}" aria-expanded="${person === p.name}">${avatar(p.name)}<span><strong>${escape(p.name)}</strong>${escape(p.need)}<small>${escape(p.note)}</small></span></button>`).join('') || '<p class="ws-none">Nothing here</p>'}</section>`;
      }).join('');
      const chosen = list.find(p => p.name === person);
      const drawer = chosen ? `<aside class="ws-drawer" aria-label="${escape(chosen.name)}"><button type="button" class="ws-close" data-ws-do="close" aria-label="Close customer details">${icon('close')}</button><div class="ws-need-who">${avatar(chosen.name, true)}<div><h4>${escape(chosen.name)}</h4><p>${escape(chosen.need)}</p></div></div>
        <dl>${(chosen.lead ? [['Came in through', story.source], ['Priority', story.priority], ['Where', story.location], ['Next', stage >= 2 ? when() : 'Being arranged']] : [['Status', columns.find(c => c[0] === chosen.column)[1]], ['Next', chosen.note]]).map(([a, b]) => `<div><dt>${a}</dt><dd>${escape(b)}</dd></div>`).join('')}</dl>
        ${chosen.lead ? `<p>${escape(stage >= 2 ? story.summary : 'Details captured. The next step is being arranged.')}</p><div class="ws-actions">${waiting() ? `<button type="button" class="ws-primary" data-ws-do="approve">${icon('check')}Looks good</button>` : ''}<button type="button" class="ws-secondary" data-ws-do="messages">Read the conversation</button></div>` : '<p>Open the highlighted customer to follow the full example.</p>'}</aside>` : '';
      return heading('Everyone, in one place.', 'Pick a customer to see the whole story.') + `<div class="ws-board">${board}</div>${drawer}`;
    },
    calendar() {
      const b = BUSINESS[key], [day, hour, length] = b.slot, blocks = [...b.week];
      const placed = stage >= 2;
      if (placed) blocks.push([day, hour, length, story.name + ' · ' + (key === 'professional' ? 'Follow up' : story.request), true]);
      const hours = [9, 10, 11, 12, 13, 14, 15, 16];
      return heading(placed ? `${story.name} is on the calendar.` : 'The week, at a glance.', placed && key === 'professional' ? 'A reminder for you. No customer meeting is booked yet.' : placed ? 'It went into a time you opened.' : 'The time appears once it is agreed.')
        + `<div class="ws-week" role="group" aria-label="Sample week. ${placed ? escape(story.name + ', ' + DAYS[day] + ', ' + story.slot) : ''}"><div class="ws-hours">${hours.map(h => `<span>${h > 12 ? h - 12 : h} ${h < 12 ? 'AM' : 'PM'}</span>`).join('')}</div>${DAYS.map((name, i) => `<div class="ws-day"><h4>${name}</h4><div class="ws-lane">${blocks.filter(x => x[0] === i).map(([, h, len, label, lead]) => {
          const who = people().find(p => label.startsWith(p.name + ' ·')), look = `class="ws-block${lead ? ' is-lead' : ''}" style="--from:${h - 9};--len:${len}"`;
          return who ? `<button type="button" ${look} data-ws-open="${escape(who.name)}">${escape(label)}</button>` : `<span ${look}>${escape(label)}</span>`;
        }).join('')}</div></div>`).join('')}</div>`;
    },
    messages() {
      const shown = stage === 0 ? 1 : stage === 1 ? 2 : 4;
      const others = BUSINESS[key].people.slice(0, 3);
      return heading('Every word, saved.', 'Read exactly what was said, any time.')
        + `<div class="ws-inbox"><div class="ws-threads">${[[story.name, story.request], ...others].map(([name, need], i) => `<button type="button" class="${i ? '' : 'is-on'}" data-ws-open="${escape(name)}">${avatar(name)}<span><strong>${escape(name)}</strong>${escape(need)}</span></button>`).join('')}</div>
        <div class="ws-chat"><p class="ws-chat-top">${icon('phone')}${escape(story.channel)}</p>${story.conversation.slice(0, shown).map(([who, words]) => `<div class="ws-bubble${who === story.name ? '' : ' is-ours'}"><small>${escape(who)}</small>${escape(words)}</div>`).join('')}${shown < 4 ? '<div class="ws-bubble is-ours is-typing"><i></i><i></i><i></i></div>' : ''}</div></div>`;
    },
    team() {
      if (stage < 3) return heading('The team’s list is on its way.', 'It fills in once the details are ready.') + `<div class="ws-empty">${icon('clock')}<p>${escape(story.stages[stage])}</p></div>`;
      const done = story.tasks.filter((_, i) => ticked.has(key + i)).length;
      return heading('Your team knows what to do.', 'Tick the steps off as you go.')
        + `<div class="ws-split"><div class="ws-need"><h4>${escape(story.teamTitle)}</h4><p class="ws-need-copy">${escape(story.teamBrief)}</p><div class="ws-actions"><button type="button" class="ws-primary" data-ws-do="share">${escape(story.action)}</button></div><p class="ws-small">This is a demo. No message is sent.</p></div>
        <div class="ws-side"><h4>Next steps <b>${done} of ${story.tasks.length}</b></h4><div class="ws-progress"><i style="width:${done / story.tasks.length * 100}%"></i></div>${story.tasks.map(([title, copy], i) => `<label class="ws-task"><input type="checkbox" data-ws-task="${i}" ${ticked.has(key + i) ? 'checked' : ''}><span><strong>${escape(title)}</strong><small>${escape(copy)}</small></span></label>`).join('')}</div></div>`;
    },
    controls() {
      return heading('You make the rules.', `Choose what ${BUSINESS[key].helper === 'Elliot' ? 'Elliot' : 'the assistant'} may do alone, and what waits for you.`)
        + `<div class="ws-rules">${RULES.map(([title, copy], i) => `<div class="ws-rule"><div><strong id="wsRule${i}">${title}</strong><small>${copy}</small></div><div class="ws-levels" role="group" aria-labelledby="wsRule${i}">${LEVELS.map((label, n) => `<button type="button" data-ws-rule="${i}" data-ws-level="${n}" aria-pressed="${rules[i] === n}">${label}</button>`).join('')}</div></div>`).join('')}</div><p class="ws-small">Each business gets its own rules, agreed with you and tested before anything goes live. Booking is a separate add-on.</p>`;
    }
  };

  function render(focus) {
    if (!story) return;
    navs.forEach(tab => {
      const on = tab.dataset.wsView === view, count = tab.querySelector('.ws-count');
      tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1;
      if (on) { main.setAttribute('aria-labelledby', tab.id); if (narrow.matches) tab.parentElement.scrollTo({ left: tab.offsetLeft - 60 }); }
      const show = ['today', 'customers'].includes(tab.dataset.wsView) && waiting();
      count.hidden = !show; count.textContent = '1';
    });
    switches.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.wsScenario === key)));
    main.innerHTML = `<div class="ws-screen">${screens[view]()}</div>`;
    // The drawer covers the whole panel, so it sits outside the animated screen.
    const drawer = main.querySelector('.ws-drawer'); if (drawer) main.append(drawer);
    if (focus) main.querySelector(focus)?.focus({ preventScroll: true });
  }
  function show(next) { if (screens[next]) { view = next; person = null; render(); } }
  const orient = () => host.querySelector('.ws-nav').setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
  narrow.addEventListener('change', orient); orient();

  host.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const { wsView, wsScenario, wsDo, wsPerson, wsRule, wsLevel, wsOpen } = button.dataset;
    if (wsView) show(wsView);
    else if (wsScenario) onScenario(wsScenario);
    else if (wsOpen) { view = 'customers'; person = wsOpen; render('.ws-close'); }
    else if (wsPerson) { person = person === wsPerson ? null : wsPerson; render(person ? '.ws-close' : `[data-ws-person="${wsPerson}"]`); }
    else if (wsRule) { rules[wsRule] = Number(wsLevel); render(`[data-ws-rule="${wsRule}"][data-ws-level="${wsLevel}"]`); say(`${RULES[wsRule][0]}: ${LEVELS[wsLevel].toLowerCase()}`); }
    else if (wsDo === 'approve') { approved.add(key); render(); main.focus({ preventScroll: true }); say(`Approved. In a live workspace, ${story.name}’s request would go to your team.`); }
    else if (wsDo === 'undo') { approved.delete(key); render('.ws-primary'); }
    else if (wsDo === 'close') { const name = person; person = null; render(`[data-ws-person="${name}"]`); }
    else if (wsDo === 'share') say(story.actionDone + '. Nothing was sent.');
    else if (wsDo) { show(wsDo); main.focus({ preventScroll: true }); }
  });
  host.addEventListener('change', event => {
    const task = event.target.dataset.wsTask;
    if (task === undefined) return;
    if (event.target.checked) ticked.add(key + task); else ticked.delete(key + task);
    render(`[data-ws-task="${task}"]`);
  });
  host.addEventListener('keydown', event => {
    const at = navs.indexOf(event.target);
    if (event.key === 'Escape' && person) { const name = person; person = null; render(`[data-ws-person="${name}"]`); return; }
    if (at < 0) return;
    const back = narrow.matches ? 'ArrowLeft' : 'ArrowUp', forward = narrow.matches ? 'ArrowRight' : 'ArrowDown';
    const next = event.key === forward ? (at + 1) % navs.length : event.key === back ? (at + navs.length - 1) % navs.length : event.key === 'Home' ? 0 : event.key === 'End' ? navs.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault(); show(navs[next].dataset.wsView); navs[next].focus({ preventScroll: true });
  });

  return {
    show,
    update(nextKey, nextStory, nextStage) {
      if (nextKey !== key) person = null;
      key = nextKey; story = nextStory; stage = nextStage; render();
    }
  };
};
