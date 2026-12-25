// "One message, every tool knows." One sample visit, played by the person looking at the page.
// Everything here is made up and runs in the browser. Nothing is sent anywhere.
(() => {
  const root = document.getElementById('app-workbench');
  if (!root) return;

  const businesses = {
    ac: { label: 'Air conditioning', shop: 'Palm Cooling', name: 'Dana', full: 'Dana Ruiz', worker: 'Luis', price: 285, job: 'AC blowing warm', work: 'AC repair', need: 'AC is blowing warm', ask: 'Hi, our AC is blowing warm air. Can someone come out this week?', prep: 'Put a capacitor on the truck', done: 'New part is in, blowing cold.', others: [['Ortega home', 'Tune-up Monday'], ['Bayside Cafe', 'Waiting on a part']] },
    roof: { label: 'Roofing', shop: 'Inlet Roofing', name: 'Marcus', full: 'Marcus Bell', worker: 'Tess', price: 640, job: 'Leak over the garage', work: 'Roof repair', need: 'garage roof is leaking', ask: 'Hi, we have a leak over the garage. Could someone take a look this week?', prep: 'Load the tall ladder', done: 'Flashing replaced, all dry.', others: [['Hale home', 'Estimate Monday'], ['Dockside Gym', 'Photos needed']] },
    salon: { label: 'Hair salon', shop: 'Saltline Salon', name: 'Priya', full: 'Priya Nair', worker: 'Jo', price: 140, job: 'Color and cut', work: 'Color and cut', need: 'wants a color and cut', ask: 'Hi, do you have room this week for a color and a cut?', prep: 'Mix the color formula', done: 'Priya loves the color.', others: [['Kim Alvarez', 'Trim Monday'], ['Renee Foss', 'Asked about bridal']] },
    clean: { label: 'House cleaning', shop: 'Bright Tide', name: 'Owen', full: 'Owen Clarke', worker: 'Mia', price: 220, job: 'Move-out clean', work: 'Move-out clean', need: 'needs a move-out clean', ask: 'Hi, we are moving out and need a full clean this week. Any openings?', prep: 'Pack the oven kit', done: 'Keys are back in the box.', others: [['Lund condo', 'Weekly Monday'], ['Harbor Dental', 'Asked for a quote']] }
  };

  const apps = {
    customers: { name: 'Customer list', icon: '<circle cx="9" cy="8" r="3.4"/><path d="M2.8 19c.6-3.6 3-5.4 6.2-5.4s5.6 1.8 6.2 5.4M16 5.2a3.2 3.2 0 0 1 0 6M18 14c1.9.8 3 2.5 3.3 5"/>', why: 'Who they are, what they need and where things stand, on one line.', hand: 'Someone copies the name, number and problem out of a text message.' },
    calendar: { name: 'Calendar', icon: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', why: 'An open time is held as soon as they ask. It turns solid when you say yes.', hand: 'Someone checks for an opening, then types the visit in.' },
    team: { name: 'Team texts', icon: '<path d="M4 5h16v11H10l-4.5 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>', why: 'The right person gets the job, the time and any change.', hand: 'Someone texts the crew, then texts again when the day moves.' },
    todo: { name: 'To-do list', icon: '<path d="m3.5 6.5 1.5 1.5 3-3M3.5 13l1.5 1.5 3-3M3.5 19.5 5 21l3-3M12 6.5h8.5M12 13h8.5M12 19.5h8.5"/>', why: 'The next step shows up by itself and checks off when it is done.', hand: 'Someone has to remember it, or find a sticky note.' },
    invoices: { name: 'Invoices', icon: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8h5M9.5 12h5"/>', why: 'The customer and the work are already filled in. You check it, then send it.', hand: 'Someone types the name and the work one more time that evening.' },
    numbers: { name: 'This week', icon: '<path d="M4 20V11M10 20V4M16 20v-6M21 20H3"/>', why: 'Requests, bookings and billing add up as the week goes.', hand: 'Someone counts it all up on Friday.' }
  };
  const keys = Object.keys(apps);

  // Which tools change at each step. Step 0 is the board before anything happens.
  const changes = [[], ['customers', 'calendar', 'todo', 'numbers'], ['customers', 'calendar', 'team', 'todo', 'numbers'], ['customers', 'calendar', 'todo'], ['customers', 'calendar', 'team', 'todo'], ['customers', 'calendar', 'team', 'todo', 'invoices'], ['customers', 'todo', 'invoices', 'numbers']];
  const chapters = [['They write in', 0], ['They change the day', 2], ['The job is done', 4]];

  const cue = [
    b => ['You are the customer', `${b.name} ${b.need}.`.replace(`${b.name} AC`, `${b.name}’s AC`).replace(`${b.name} garage`, `${b.name}’s garage`), `Send ${b.name}’s message`],
    b => ['Now you are the owner', 'A reply is ready. It waits for your tap.', 'Looks good, send it'],
    b => ['Back to the customer', `Something came up for ${b.name}.`, 'Ask for Thursday'],
    b => ['You are the owner', 'Thursday at 2 is open. OK to move it?', 'Yes, move it'],
    b => [`Now you are ${b.worker}`, 'The visit went well.', 'Mark it done'],
    b => ['You are the owner', 'The invoice is filled in. Take a look.', 'Send the invoice']
  ];

  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const money = n => '$' + n.toLocaleString('en-US');

  const draw = {
    customers(b, s) {
      const where = ['', 'New request', 'Booked Tue 10 AM', 'Asked for Thursday', 'Booked Thu 2 PM', 'Visit done', 'Invoice sent'][s];
      const mine = s ? `<li class="is-new"><i>${b.name[0]}</i><span><b>${b.full}</b><small>${b.job}</small></span><em>${where}</em></li>` : '';
      return `<ul class="cb-people">${mine}${b.others.map(o => `<li><i>${o[0][0]}</i><span><b>${o[0]}</b><small>${o[1]}</small></span></li>`).join('')}</ul>`;
    },
    calendar(b, s) {
      const mine = (day, row, kind, note) => `<b class="cb-visit ${kind}" style="grid-column:${day};grid-row:${row}"><span class="cb-long">${b.name}</span><span class="cb-short" aria-hidden="true">${b.name[0]}</span><small>${note}</small></b>`;
      const visit = ['', mine(2, 2, 'is-hold', 'Held'), mine(2, 2, '', '10 AM'), mine(2, 2, 'is-leaving', '10 AM') + mine(4, 3, 'is-hold', 'Held'), mine(4, 3, '', '2 PM'), mine(4, 3, 'is-done', 'Done'), mine(4, 3, 'is-done', 'Done')][s];
      return `<div class="cb-week">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d, i) => `<span style="grid-column:${i + 1}">${d}</span>`).join('')}<u style="grid-column:1;grid-row:2"></u><u style="grid-column:3;grid-row:3"></u><u style="grid-column:5;grid-row:2"></u>${visit}</div>`;
    },
    team(b, s) {
      const all = [[0, 'You', 'Morning, all. Full week ahead.'], [2, 'New visit', `${b.full}, Tue 10 AM. ${b.job}.`], [4, 'Time change', `${b.name} moved to Thu 2 PM.`], [5, b.worker, b.done]].filter(m => m[0] <= s);
      return `<ol class="cb-texts">${all.slice(-2).map(m => `<li class="${m[0] ? 'is-new' : ''}"><small>${m[1]}</small>${m[2]}</li>`).join('')}</ol>`;
    },
    todo(b, s) {
      const all = [[0, 1, 'Order printer paper'], [1, 2, `Reply to ${b.name}`], [2, 5, b.prep], [3, 4, `OK the new day for ${b.name}`], [5, 6, `Check ${b.name}’s invoice`]].filter(t => t[0] <= s);
      return `<ul class="cb-todo">${all.slice(-3).map(t => { const done = t[0] ? s >= t[1] : false; return `<li class="${done ? 'is-done' : ''}"><i>${done ? '✓' : ''}</i><span>${t[2]}${done ? '<span class="sr-only"> (done)</span>' : ''}</span></li>`; }).join('')}</ul>`;
    },
    invoices(b, s) {
      const mine = s >= 5 ? `<li class="is-new"><span><b>${b.full}</b><small>${b.work}</small></span><strong>${money(b.price)}</strong><em class="${s === 6 ? 'is-sent' : ''}">${s === 6 ? 'Sent' : 'Check it'}</em></li>` : '';
      return `<ul class="cb-bills">${mine}${b.others.map((o, i) => `<li><span><b>${o[0]}</b></span><strong>${money(b.price + (i ? 95 : -40))}</strong><em class="is-paid">Paid</em></li>`).join('')}</ul>`;
    },
    numbers(b, s) {
      const billed = b.price * 9 + (s >= 6 ? b.price : 0);
      const bar = (label, value, share, up) => `<li class="${up ? 'is-new' : ''}"><span>${label}</span><b>${value}</b><i><u style="width:${share}%"></u></i></li>`;
      return `<ul class="cb-stats">${bar('Requests', s ? 8 : 7, s ? 80 : 70, s >= 1)}${bar('Booked', s >= 2 ? 6 : 5, s >= 2 ? 60 : 50, s >= 2)}${bar('Billed', money(billed), s >= 6 ? 94 : 84, s >= 6)}</ul>`;
    }
  };

  root.innerHTML = `
    <div class="cb-top">
      <div class="cb-pick" role="group" aria-label="Choose a kind of business">${Object.entries(businesses).map(([key, b]) => `<button type="button" data-biz="${key}">${b.label}</button>`).join('')}</div>
      <div class="cb-mode" role="group" aria-label="Choose how the tools work"><button type="button" data-mode="linked">Connected</button><button type="button" data-mode="hand">By hand</button></div>
    </div>
    <div class="cb-stage">
      <svg class="cb-wires" aria-hidden="true"></svg><svg class="cb-sparks" aria-hidden="true"></svg>
      <div class="cb-phone"><div class="cb-phone-top"><i></i><span><b data-shop></b><small>Text message</small></span></div><div class="cb-chat" aria-label="Sample text messages" role="log"></div></div>
      <div class="cb-mid">
        <div class="cb-hub" aria-hidden="true"><svg viewBox="0 0 120 120"><g class="cb-spin"><path d="M60 14 96 38 92 82 52 104 20 74 28 32Z M60 14 52 104 M96 38 20 74 M28 32 92 82"/><circle cx="60" cy="14" r="4"/><circle cx="96" cy="38" r="5"/><circle cx="92" cy="82" r="4"/><circle cx="52" cy="104" r="5"/><circle cx="20" cy="74" r="4"/><circle cx="28" cy="32" r="5"/></g><circle class="cb-core" cx="60" cy="60" r="13"/></svg></div>
        <div class="cb-cue"><small data-who></small><p data-say></p><button type="button" class="cb-go" data-go></button><a class="cb-go" data-ask href="/start?offer=custom">Ask about my tools</a><button type="button" class="cb-link" data-alt></button></div>
      </div>
      <div class="cb-apps">
        ${keys.map(key => `<article class="cb-app" data-app="${key}"><button type="button" class="cb-app-open" data-open="${key}">${icon(apps[key].icon)}<span>${apps[key].name}</span><i aria-hidden="true">+</i></button><div class="cb-app-body"></div><button type="button" class="cb-type" data-type="${key}"><b>Type it in</b><span class="sr-only"> to ${apps[key].name}</span></button></article>`).join('')}
        <div class="cb-detail" role="dialog" aria-labelledby="cbDetailName" hidden><button type="button" class="cb-close" data-close aria-label="Close">×</button><h3 id="cbDetailName" tabindex="-1"></h3><div class="cb-detail-body"></div><dl><div><dt>Connected</dt><dd data-why></dd></div><div><dt>By hand</dt><dd data-hand></dd></div></dl><a class="cb-go" href="/start?offer=custom">Ask about connecting mine</a></div>
      </div>
    </div>
    <ol class="cb-chapters">${chapters.map((c, i) => `<li><button type="button" data-chapter="${i}"><i>${i + 1}</i>${c[0]}</button></li>`).join('')}</ol>
    <p class="sr-only" role="status" data-status></p>`;

  const $ = selector => root.querySelector(selector);
  const $$ = selector => [...root.querySelectorAll(selector)];
  const stage = $('.cb-stage'), wires = $('.cb-wires'), sparks = $('.cb-sparks'), detail = $('.cb-detail'), go = $('[data-go]'), alt = $('[data-alt]');
  const tile = Object.fromEntries(keys.map(key => [key, $(`[data-app="${key}"]`)]));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => calm.matches || document.documentElement.classList.contains('motion-paused') || document.hidden;

  let biz = 'ac', step = 0, mode = 'linked', shown = {}, waiting = new Set(), typed = 0, busy = false, run = 0, opened = null;

  function chat(upTo, typing) {
    const b = businesses[biz];
    const lines = [[1, 'me', b.ask], [2, 'them', `Hi ${b.name}, ${b.worker} can see you Tuesday at 10 AM. See you then.`], [3, 'me', 'Something came up. Could we do Thursday?'], [4, 'them', `No problem. You are set for Thursday at 2 PM.`], [5, 'note', `${b.worker} finished the visit`], [6, 'them', `Thanks, ${b.name}. Here is your invoice.<b>${money(b.price)}<small>${b.work}</small></b>`]];
    $('[data-shop]').textContent = b.shop;
    $('.cb-phone-top i').textContent = b.shop[0];
    const box = $('.cb-chat');
    box.innerHTML = upTo || typing ? lines.filter(l => l[0] <= upTo).map(l => `<p class="is-${l[1]}${l[0] === upTo ? ' is-latest' : ''}">${l[2]}</p>`).join('') + (typing ? `<p class="is-${typing} is-typing"><i></i><i></i><i></i></p>` : '') : `<p class="is-me is-unsent">${b.ask}</p>`;
    box.scrollTop = box.scrollHeight;
  }

  function paint(key, at, flash) {
    shown[key] = at;
    tile[key].querySelector('.cb-app-body').innerHTML = draw[key](businesses[biz], at);
    tile[key].classList.toggle('is-waiting', waiting.has(key));
    if (flash) { tile[key].classList.remove('is-lit'); void tile[key].offsetWidth; tile[key].classList.add('is-lit'); }
    if (opened === key) $('.cb-detail-body').innerHTML = draw[key](businesses[biz], at);
  }

  function controls() {
    const b = businesses[biz], end = step === 6 && !waiting.size;
    const copy = step < 6 ? cue[step](b) : null;
    let who, say, button = '', other = '';
    if (waiting.size) {
      who = 'By hand'; say = `${waiting.size} ${waiting.size === 1 ? 'place' : 'places'} left to type this in.`; other = 'Connect them instead';
    } else if (end) {
      who = 'That is the whole visit';
      say = typed ? `You typed it in ${typed} ${typed === 1 ? 'time' : 'times'}. Connected, it fills in.` : 'Six taps. Nothing typed twice.';
      other = 'Play it again';
    } else [who, say, button] = copy;
    $('[data-who]').textContent = who; $('[data-say]').textContent = say;
    go.textContent = button; go.hidden = !button; go.disabled = busy;
    go.classList.toggle('is-calling', step === 0 && !busy);
    $('[data-ask]').hidden = !end; alt.textContent = other; alt.hidden = !other;
    root.classList.toggle('is-hand', mode === 'hand');
    $$('[data-biz]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.biz === biz)));
    $$('[data-mode]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.mode === mode)));
    $$('[data-chapter]').forEach((el, i) => { const from = chapters[i][1]; el.classList.toggle('is-past', step >= from + 2); el.setAttribute('aria-current', step >= from && (step < from + 2 || i === 2) ? 'step' : 'false'); });
  }

  function jump(to) {
    run++; busy = false; step = to; waiting.clear();
    sparks.replaceChildren();
    chat(step); keys.forEach(key => paint(key, step)); controls();
  }

  // ---- the lines between the phone, the middle and the tools
  function route() {
    const box = stage.getBoundingClientRect();
    if (!box.width) return;
    const at = el => { const r = el.getBoundingClientRect(); return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top, x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 }; };
    const hub = at($('.cb-hub')), phone = at($('.cb-phone'));
    const tall = phone.b <= hub.t + 4;
    [wires, sparks].forEach(svg => svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`));
    const line = (name, a, b) => tall
      ? `<path data-wire="${name}" d="M${a.x} ${a.y}C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}"/>`
      : `<path data-wire="${name}" d="M${a.x} ${a.y}C${a.x + (b.x - a.x) * .5} ${a.y} ${b.x - Math.min(90, (b.x - a.x) * .5)} ${b.y} ${b.x} ${b.y}"/>`;
    wires.innerHTML = line('phone', tall ? { x: phone.x, y: phone.b } : { x: phone.r, y: hub.y }, hub) + keys.map(key => { const to = at(tile[key]); return line(key, hub, tall ? { x: to.x, y: to.t } : { x: to.l, y: to.t + 24 }); }).join('');
  }

  function send(name, wait, mine, back) {
    return new Promise(done => {
      const wire = wires.querySelector(`[data-wire="${name}"]`);
      if (!wire || still()) { done(mine === run); return; }
      setTimeout(() => {
        if (mine !== run) { done(false); return; }
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('r', 6); dot.setAttribute('class', 'cb-dot'); sparks.append(dot);
        const length = wire.getTotalLength(), from = performance.now(), time = 520;
        (function move(now) {
          if (mine !== run) { dot.remove(); done(false); return; }
          const t = Math.min(1, Math.max(0, (now - from) / time)), ease = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
          const p = wire.getPointAtLength(length * (back ? 1 - ease : ease));
          dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y);
          if (t < 1 && !document.hidden) requestAnimationFrame(move); else { dot.remove(); done(true); }
        })(from);
      }, wait);
    });
  }
  const pause = ms => new Promise(done => setTimeout(done, still() ? 0 : ms));

  async function next() {
    if (busy || waiting.size || step >= 6) return;
    closeDetail();
    const mine = ++run, to = step + 1, fromCustomer = to === 1 || to === 3;
    busy = true; controls();
    if (fromCustomer) {
      chat(to);
      if (!await send('phone', 120, mine)) return;
    } else if (to !== 5) {
      chat(step, 'them'); await pause(350);
      if (mine !== run || !await send('phone', 0, mine, true)) return;
      chat(to);
    } else chat(to);
    $('.cb-hub').classList.remove('is-lit'); void $('.cb-hub').getBoundingClientRect(); $('.cb-hub').classList.add('is-lit');
    step = to;
    const touched = changes[to];
    if (mode === 'hand') {
      waiting = new Set(touched);
      touched.forEach(key => paint(key, shown[key]));
      say(`${touched.length} tools need this typed in.`);
    } else {
      await Promise.all(touched.map(async (key, i) => { if (await send(key, i * 130, mine)) paint(key, to, true); }));
      if (mine !== run) return;
      keys.filter(key => !touched.includes(key)).forEach(key => paint(key, to));
      say(`Updated: ${touched.map(key => apps[key].name).join(', ')}.`);
    }
    busy = false; controls();
  }
  const say = message => { $('[data-status]').textContent = message; };

  function typeIn(key) {
    if (!waiting.delete(key)) return;
    typed++; paint(key, step, true);
    if (!waiting.size) keys.forEach(other => { if (shown[other] !== step) paint(other, step); });
    controls();
    const left = tile[[...waiting][0]];
    if (left) left.querySelector('.cb-type').focus({ preventScroll: true }); else (step === 6 ? alt : go).focus({ preventScroll: true });
  }

  async function connect() {
    mode = 'linked';
    const left = [...waiting], mine = ++run;
    busy = true; waiting.clear(); left.forEach(key => paint(key, shown[key])); controls();
    $('[data-who]').textContent = 'Connected'; $('[data-say]').textContent = 'Watch them fill in.'; go.hidden = true; $('[data-ask]').hidden = true; alt.hidden = true;
    await Promise.all(left.map(async (key, i) => { if (await send(key, i * 130, mine)) paint(key, step, true); }));
    if (mine !== run) return;
    keys.forEach(key => { if (shown[key] !== step) paint(key, step); });
    busy = false; controls(); (step === 6 ? alt : go).focus({ preventScroll: true });
  }

  function openDetail(key, focus = true) {
    if (!apps[key]) return;
    opened = key;
    detail.dataset.app = key; $('#cbDetailName').textContent = apps[key].name;
    $('[data-why]').textContent = apps[key].why; $('[data-hand]').textContent = apps[key].hand;
    $('.cb-detail-body').innerHTML = draw[key](businesses[biz], shown[key]);
    detail.hidden = false;
    keys.forEach(k => { tile[k].inert = true; });
    if (focus) $('#cbDetailName').focus({ preventScroll: true });
    if (focus && detail.getBoundingClientRect().top < 70) detail.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' });
  }
  function closeDetail(refocus) {
    if (!opened) return;
    const key = opened; opened = null; detail.hidden = true;
    keys.forEach(k => { tile[k].inert = false; });
    if (refocus) tile[key].querySelector('.cb-app-open').focus({ preventScroll: true });
  }

  root.addEventListener('click', event => {
    const hit = event.target.closest('button');
    if (!hit) return;
    const d = hit.dataset;
    if ('go' in d) next();
    else if ('alt' in d) { if (waiting.size) connect(); else { typed = 0; jump(0); go.focus({ preventScroll: true }); } }
    else if (d.biz) { biz = d.biz; typed = 0; closeDetail(); jump(0); }
    else if (d.mode) { if (d.mode === mode) return; if (d.mode === 'linked' && waiting.size) { connect(); return; } mode = d.mode; if (step === 6) { typed = 0; jump(0); } else controls(); }
    else if (d.chapter) { closeDetail(); jump(chapters[d.chapter][1]); }
    else if (d.type) typeIn(d.type);
    else if (d.open) openDetail(d.open);
    else if ('close' in d) closeDetail(true);
  });
  root.addEventListener('keydown', event => { if (event.key === 'Escape' && opened) closeDetail(true); });

  // Other parts of the site link straight to one tool.
  const linked = { crm: 'customers', sheet: 'customers', projects: 'todo', notes: 'team', reports: 'numbers' };
  const show = name => { if (!(name in linked)) return; mode = 'linked'; closeDetail(); jump(2); openDetail(linked[name], false); };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('[data-workspace-link]');
    if (link && !event.defaultPrevented && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) show(link.dataset.workspaceLink);
  });

  jump(0); show(new URLSearchParams(location.search).get('tool'));
  new ResizeObserver(route).observe(stage);
  document.fonts?.ready.then(route);
  // The floating chat button would cover the tools on a phone.
  new IntersectionObserver(([entry]) => document.documentElement.classList.toggle('board-in-view', entry.isIntersecting), { rootMargin: '-35% 0px -25% 0px' }).observe(stage);
})();
