// One sample visit, played on a customer's phone and the business's own dashboard.
// Everything here is made up and runs in the browser. Nothing is sent anywhere.
(() => {
  const root = document.getElementById('app-workbench');
  if (!root) return;

  const people = ['Helen Ortega', 'Bayside Cafe', 'Sam Whitlock', 'Grace Lindqvist', 'Harbor Dental', 'Theo Marsh', 'Nadia Karim', 'Cole Avery', 'Mira Stone'];
  const businesses = {
    ac: { label: 'an air conditioning company', shop: 'Palm Cooling', first: 'Dana', full: 'Dana Ruiz', worker: 'Luis', crew: ['Luis', 'Ana', 'Rob'], price: 285, job: 'AC blowing warm', where: '14 Palm Way', opening: 'Dana’s AC is blowing warm.', ask: 'Hi, our AC is blowing warm air. Can someone come out this week?', prep: 'Bring a capacitor, it’s a 2016 unit.', done: 'All done at Dana’s. New part is in and it’s blowing cold.', lines: [['Diagnostic visit', 95], ['Capacitor and labor', 190]], jobs: ['Tune-up', 'Walk-in cooler', 'New thermostat', 'Tune-up', 'Two rooftop units', 'Duct cleaning', 'Leak check'] },
    roof: { label: 'a roofing company', shop: 'Inlet Roofing', first: 'Marcus', full: 'Marcus Bell', worker: 'Tess', crew: ['Tess', 'Omar', 'Finn'], price: 640, job: 'Leak over the garage', where: '208 Heron Lane', opening: 'Marcus has a leak over the garage.', ask: 'Hi, we have a leak over the garage. Could someone take a look this week?', prep: 'Bring the tall ladder, it’s two stories.', done: 'All done at Marcus’s. New flashing is on and it’s dry.', lines: [['Leak inspection', 90], ['Flashing, sealant and labor', 550]], jobs: ['Estimate', 'Flat roof coating', 'Shingle repair', 'Gutter repair', 'Inspection', 'Skylight seal', 'Estimate'] },
    salon: { label: 'a hair salon', shop: 'Saltline Salon', first: 'Priya', full: 'Priya Nair', worker: 'Jo', crew: ['Jo', 'Mei', 'Carla'], price: 140, job: 'Color and cut', where: 'Chair 2', opening: 'Priya wants a color and a cut.', ask: 'Hi, do you have room this week for a color and a cut?', prep: 'Mix the copper, same as in March.', done: 'Priya’s all done. She loves the color.', lines: [['Color', 95], ['Cut and finish', 45]], jobs: ['Trim', 'Staff cuts', 'Highlights', 'Blowout', 'Event styling', 'Cut', 'Bridal trial'] },
    clean: { label: 'a cleaning company', shop: 'Bright Tide', first: 'Owen', full: 'Owen Clarke', worker: 'Mia', crew: ['Mia', 'Jess', 'Paul'], price: 220, job: 'Move-out clean', where: '31 Coral Court', opening: 'Owen needs a move-out clean.', ask: 'Hi, we’re moving out and need a full clean this week. Any openings?', prep: 'Bring the oven kit. Keys are in the lockbox.', done: 'All done at Owen’s. Keys are back in the lockbox.', lines: [['Move-out clean, two bedrooms', 180], ['Oven and fridge', 40]], jobs: ['Weekly clean', 'Nightly clean', 'Deep clean', 'Every other week', 'Nightly clean', 'Windows', 'Deep clean'] }
  };

  const tools = {
    home: ['Dashboard', '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'],
    inbox: ['Inbox', '<path d="M4 5h16v14H4z"/><path d="m4 7 8 6 8-6"/>'],
    customers: ['Customers', '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-4 3.3-6 7-6s6.3 2 7 6"/>'],
    calendar: ['Calendar', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'],
    team: ['Team chat', '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>'],
    invoices: ['Invoices', '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8h5M9.5 12h5"/>']
  };
  const keys = Object.keys(tools);

  // What each tap sets off: which screens to show, and what to say about each.
  const tour = [
    [],
    [['home', b => 'A new request comes in.'], ['customers', b => `${b.first} is on the customer list.`], ['calendar', b => 'Tuesday at 10 is held.'], ['inbox']],
    [['inbox', b => 'Your reply is on its way.'], ['calendar', b => 'The visit is booked.'], ['team', b => `${b.worker} has the job.`]],
    [['calendar', b => 'Thursday at 2 is held.'], ['inbox']],
    [['calendar', b => 'The visit moves to Thursday.'], ['team', b => `${b.worker} has the new time.`]],
    [['team', b => 'The team knows it’s done.'], ['invoices', b => 'The invoice is filled in.']],
    [['invoices', b => `${b.first} has the invoice.`], ['home', b => 'The week adds itself up.']]
  ];
  const cues = [
    b => ['You’re the customer', b.opening, 'Send the text'],
    b => ['Now you’re the owner', 'A reply is written. Nothing goes out until you send it.', 'Send the reply'],
    b => ['Back to the customer', `Something came up for ${b.first}.`, 'Ask for Thursday'],
    b => ['You’re the owner', 'Thursday at 2 is open. Good to go?', 'Send the reply'],
    b => [`Now you’re ${b.worker}`, 'The visit went well.', 'Tell the team'],
    b => ['You’re the owner', 'Look over the invoice, then send it.', 'Send the invoice']
  ];
  const chapters = [['They write in', 0], ['They change the day', 2], ['The job is done', 4]];

  const money = n => '$' + n.toLocaleString('en-US');
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const plane = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  const face = (name, tone) => `<i class="cb-face" data-tone="${tone ?? name.length % 6}">${name.split(' ').map(w => w[0]).slice(0, 2).join('')}</i>`;
  const replies = b => [`Hi ${b.first}, ${b.worker} can see you Tuesday at 10 AM. See you then.`, `No problem, ${b.first}. You’re set for Thursday at 2 PM.`, `Thanks, ${b.first}. Here’s your invoice.`];

  // ---- the six screens
  const screens = {
    inbox(b, s) {
      const [r1, r2, r3] = replies(b);
      const thread = [[1, 'in', b.ask, 'Mon 8:42 AM'], [2, 'out', r1, 'Mon 8:44 AM'], [3, 'in', 'Something came up. Could we do Thursday?', 'Mon 4:10 PM'], [4, 'out', r2, 'Mon 4:12 PM'], [6, 'out', `${r3} <u>Invoice 1048, ${money(b.price)}</u>`, 'Thu 3:36 PM']].filter(m => m[0] <= s);
      const draft = s === 1 ? r1 : s === 3 ? r2 : '';
      const preview = s ? thread.at(-1)[2].replace(/<.*/, '') : '';
      const row = (name, text, time, cls = '') => `<li class="${cls}">${face(name)}<span><b>${name}</b><em>${time}</em><small>${text}</small></span></li>`;
      return `<div class="cb-split"><ul class="cb-list"><li class="cb-list-head">Inbox</li>${s ? row(b.full, preview, s < 3 ? '8:42 AM' : s < 6 ? '4:10 PM' : 'Thu', 'is-on' + (s === 1 || s === 3 ? ' is-unread' : '')) : ''}${[['Helen Ortega', 'Great, see you Monday.', '8:15 AM'], ['Harbor Dental', 'Could you send that again?', '7:58 AM'], ['Theo Marsh', 'Thank you both!', 'Sun'], ['Grace Lindqvist', 'Is the 18th still good?', 'Sat'], ['Sam Whitlock', 'Perfect.', 'Sat']].map((r, i) => row(...r, !s && !i ? 'is-on' : '')).join('')}</ul>
        <div class="cb-thread"><header>${face(s ? b.full : 'Helen Ortega')}<span><b>${s ? b.full : 'Helen Ortega'}</b><small>${s ? b.where + ' · Text message' : 'Text message'}</small></span></header><div class="cb-bubbles">${s ? thread.map(m => `<p class="is-${m[1]}${m[0] === s ? ' is-fresh' : ''}">${m[2]}<small>${m[3]}</small></p>`).join('') : '<p class="is-out">You’re on the schedule for Monday at 9.<small>8:12 AM</small></p><p class="is-in">Great, see you Monday.<small>8:15 AM</small></p>'}</div>
        <footer class="${draft ? 'is-draft' : ''}"><span>${draft || 'Write a reply'}</span><button type="button" data-send ${draft ? '' : 'tabindex="-1" aria-hidden="true"'}>Send</button></footer></div></div>`;
    },
    customers(b, s) {
      const state = ['', 'New request', 'Booked, Tue 10 AM', 'Wants Thursday', 'Booked, Thu 2 PM', 'Visit done', 'Invoice sent'][s];
      const states = ['Booked, Mon 9 AM', 'Booked, Mon 1 PM', 'Booked, Tue 8:30 AM', 'Quote sent', 'Booked, Wed 9 AM', 'Paid', 'Booked, Thu 9:30 AM'].map(t => s >= 5 && /^Booked/.test(t) ? 'Visit done' : t);
      const row = (name, job, status, when, cls = '') => `<tr class="${cls}"><td>${face(name)}<b>${name}</b></td><td>${job}</td><td><span data-state="${/Paid|done|sent/.test(status) ? 'ok' : /Booked/.test(status) ? 'set' : 'open'}">${status}</span></td><td>${when}</td></tr>`;
      return `<div class="cb-page"><header><h3>${s ? 128 : 127} people</h3><span>Newest first</span></header><table><thead><tr><th>Name</th><th>Job</th><th>Status</th><th>Last touch</th></tr></thead><tbody>${s ? row(b.full, b.job, state, 'Just now', 'is-fresh') : ''}${states.map((state, i) => row(people[i], b.jobs[i], state, ['Today', 'Today', 'Yesterday', 'Yesterday', 'Friday', 'Friday', 'Thursday'][i])).join('')}</tbody></table></div>`;
    },
    calendar(b, s) {
      const events = [[0, 9, 1.5, 0, 0, 0], [0, 13, 2, 1, 1, 1], [1, 8.5, 1, 2, 2, 2], [1, 13, 1.5, 0, 3, 8], [2, 9, 2, 2, 4, 4], [2, 13, 1.5, 1, 5, 7], [3, 9.5, 2, 0, 6, 6], [4, 11, 1.5, 1, 2, 8], [4, 14, 1.5, 2, 0, 7]];
      const at = (day, hour, long) => `--d:${day};--t:${hour - 8};--h:${long}`;
      const time = h => `${Math.floor(h > 12.9 ? h - 12 : h)}:${h % 1 ? '30' : '00'}`;
      return `<div class="cb-page cb-cal"><header><h3>June 2026</h3><span>Week of June 8</span><ul>${b.crew.map((c, i) => `<li data-tone="${i}">${c}</li>`).join('')}</ul></header>
        <div class="cb-days">${['Mon 8', 'Tue 9', 'Wed 10', 'Thu 11', 'Fri 12'].map((d, i) => `<span>${d.split(' ')[0]} <b>${d.split(' ')[1]}</b></span>`).join('')}</div>
        <div class="cb-grid">${[8, 9, 10, 11, 12, 1, 2, 3].map((h, i) => `<small style="--t:${i}">${h} ${i > 3 ? 'PM' : 'AM'}</small>`).join('')}<div class="cb-lanes">${events.map(e => `<p data-tone="${e[3]}" style="${at(e[0], e[1], e[2])}"><b>${b.jobs[e[4]]}</b>${people[e[5]]}<small>${time(e[1])}</small></p>`).join('')}<p class="cb-hold" style="${at(3, 14, 1.5)}"><b>Held for ${b.first}</b>2:00</p><p class="cb-visit" style="${at(1, 10, 1.5)}"><b>${b.job}</b>${b.full}<small></small></p></div></div></div>`;
    },
    team(b, s) {
      const say = (who, time, text, cls = '') => `<li class="${cls}">${face(who, b.crew.indexOf(who) + 1)}<span><b>${who}</b><small>${time}</small><p>${text}</p></span></li>`;
      const job = (title, when) => `<div class="cb-job"><b>${title}</b><span>${b.full}, ${b.where}</span><span>${when}</span></div>`;
      const all = [[0, b.crew[1], '7:52 AM', 'Morning. Starting with Helen at 9.'], [0, b.worker, '7:55 AM', 'Loading up now.'], [2, 'Schedule', '8:44 AM', `New visit for ${b.worker}.` + job(b.job, 'Tuesday, 10:00 AM')], [2, b.worker, '8:46 AM', b.prep.replace(/^Bring|^Mix/, w => ({ Bring: 'Got it. I’ll bring', Mix: 'Got it. I’ll mix' })[w])], [4, 'Schedule', '4:12 PM', `${b.first} moved.` + job(b.job, '<s>Tuesday, 10:00 AM</s> Thursday, 2:00 PM')], [5, b.worker, 'Thu 3:31 PM', b.done]].filter(m => m[0] <= s);
      return `<div class="cb-split"><ul class="cb-list cb-rooms"><li class="cb-list-head">${b.shop}</li><li class="is-on"># jobs</li><li># supplies</li><li># time-off</li><li class="cb-list-sub">People</li>${b.crew.map((c, i) => `<li>${face(c, i + 1)}${c}</li>`).join('')}</ul><div class="cb-thread"><header><span><b># jobs</b><small>${b.crew.length + 1} people</small></span></header><ol class="cb-say">${all.map(m => say(m[1], m[2], m[3], m[0] && m[0] === s ? 'is-fresh' : '')).join('')}</ol><footer class="${s === 4 ? 'is-draft' : ''}"><span>${s === 4 ? b.done : 'Message # jobs'}</span><button type="button" data-send ${s === 4 ? '' : 'tabindex="-1" aria-hidden="true"'}>Send</button></footer></div></div>`;
    },
    invoices(b, s) {
      const mine = s >= 5;
      const name = mine ? b.full : 'Sam Whitlock', lines = mine ? b.lines : [[b.jobs[2], b.price - 40]], total = lines.reduce((sum, l) => sum + l[1], 0);
      return `<div class="cb-split cb-bill"><ul class="cb-list"><li class="cb-list-head">Invoices</li>${mine ? `<li class="is-on"><span><b>${b.full}</b><em>${money(b.price)}</em><small>1048 · ${s === 6 ? 'Sent' : 'Ready to check'}</small></span></li>` : ''}${[['Sam Whitlock', b.price - 40, 1047, 'Paid'], ['Theo Marsh', b.price + 95, 1046, 'Paid'], ['Harbor Dental', b.price * 3, 1045, 'Due Friday'], ['Grace Lindqvist', b.price + 20, 1044, 'Paid']].map((r, i) => `<li class="${!mine && !i ? 'is-on' : ''}"><span><b>${r[0]}</b><em>${money(r[1])}</em><small>${r[2]} · ${r[3]}</small></span></li>`).join('')}</ul>
        <div class="cb-desk"><div class="cb-paper${s === 5 ? ' is-fresh' : ''}"><header><b>${b.shop}</b><span>Invoice ${mine ? 1048 : 1047}<small>${mine ? 'June 11' : 'June 5'}, 2026</small></span></header><p><small>Bill to</small>${name}${mine ? `<br>${b.where === 'Chair 2' ? 'Jupiter' : b.where}` : ''}</p><table><tbody>${lines.map(l => `<tr><td>${l[0]}</td><td>${money(l[1])}.00</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td>${money(total)}.00</td></tr></tfoot></table><p class="cb-thanks">Thank you for your business.</p></div><div class="cb-desk-go">${s === 5 ? '<button type="button" data-send>Send invoice</button>' : `<span>${s === 6 ? 'Sent just now' : 'Paid June 6'}</span>`}</div></div></div>`;
    },
    home(b, s) {
      const goal = b.price * 25, billed = b.price * (s >= 6 ? 20 : 19), share = billed / goal, ticks = 27;
      const gauge = Array.from({ length: ticks }, (_, i) => `<rect x="-4" y="-104" width="8" height="25" rx="4" transform="rotate(${-90 + i * 180 / (ticks - 1)})" class="${(i + .5) / ticks <= share ? 'is-full' : ''}"/>`).join('');
      const card = (to, value, label, d, fresh, tone = '') => `<button type="button" class="cb-stat ${tone}${fresh ? ' is-fresh' : ''}" data-look="${to}"><b>${value}</b><span>${icon(d)}${label}</span></button>`;
      const dots = (sizes, tone, y) => sizes.map((v, i) => `<circle cx="${8 + i * 24}" cy="${y}" r="${v}" class="is-${tone}"/>`).join('');
      const source = (name, count, sizes, tone, fresh) => `<li><span>${name}<b class="${fresh ? 'is-fresh' : ''}">${count}</b></span><svg viewBox="0 0 324 30" aria-hidden="true"><path d="M0 15H324"/>${dots(sizes, tone, 15)}</svg></li>`;
      const waiting = { 1: 1, 3: 1, 5: 1 }[s] || 0;
      const latest = [...(s ? [[b.full, ['', 'New request', 'Booked, Tue', 'Wants Thursday', 'Booked, Thu', 'Visit done', 'Invoice sent'][s], 'Just now']] : []), [people[0], s >= 5 ? 'Visit done' : 'Booked, Mon', '27 min'], [people[3], 'Quote sent', '1 hr'], [people[5], 'Paid', '2 hrs']].slice(0, 3);
      const visits = s >= 5 ? [['Fri', b.jobs[2], people[8], 1], ['Fri', b.jobs[0], people[7], 2], ['Mon', b.jobs[3], people[3], 0]] : [['9:00', b.jobs[0], people[0], 0], ['1:00', b.jobs[1], people[1], 1], ...(s >= 4 ? [['Thu', b.job, b.full, 0]] : s >= 2 ? [['Tue', b.job, b.full, 0]] : [['Tue', b.jobs[2], people[2], 2]])];
      return `<div class="cb-home"><div class="cb-stats">
          ${card('customers', s ? 15 : 14, 'New requests', '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-4 3.3-6 7-6s6.3 2 7 6"/>', s === 1)}
          ${card('calendar', s >= 2 ? 21 : 20, 'Visits booked', tools.calendar[1], s === 2)}
          ${card('invoices', s >= 6 ? 18 : 17, 'Invoices sent', tools.invoices[1], s === 6)}
          ${card(s === 5 ? 'invoices' : 'inbox', waiting, 'Waiting on you', tools.inbox[1], false, 'is-gold')}</div>
        <button type="button" class="cb-panel cb-goal" data-look="invoices"><strong>This week’s goal</strong><svg viewBox="-120 -110 240 122" aria-hidden="true">${gauge}</svg><span class="cb-goal-text"><b class="${s === 6 ? 'is-fresh' : ''}">${money(billed)}</b>of ${money(goal)}</span></button>
        <div class="cb-panel cb-sources"><strong>Where requests come from</strong><ul>${source('Text and email', s ? 7 : 6, [3, 5, 2, 6, 3, 2, 7, 4, 3, 5, 2, 4, 6, s ? 9 : 3], 'gold', s === 1)}${source('Phone calls', 5, [2, 4, 6, 3, 2, 5, 3, 8, 3, 2, 4, 3, 5, 4], 'teal')}${source('Website', 3, [2, 2, 4, 2, 3, 2, 2, 5, 2, 4, 2, 3, 2, 4], 'ink')}</ul></div>
        <button type="button" class="cb-panel cb-next" data-look="calendar"><strong>Coming up <em>Calendar</em></strong>${visits.map(v => `<span class="cb-line-item" data-tone="${v[3]}"><time>${v[0]}</time><span><b>${v[1]}</b><small>${v[2]}</small></span></span>`).join('')}</button>
        <button type="button" class="cb-panel cb-latest" data-look="customers"><strong>Latest customers <em>See all</em></strong>${latest.map((l, i) => `<span class="cb-line-item${s && !i ? ' is-fresh' : ''}">${face(l[0])}<b>${l[0]}</b><span data-state="${/Paid|done|sent/.test(l[1]) ? 'ok' : /Booked/.test(l[1]) ? 'set' : 'open'}">${l[1]}</span><small>${l[2]}</small></span>`).join('')}</button></div>`;
    }
  };

  root.innerHTML = `
    <p class="cb-pick"><label for="cbBiz">Picture</label> <select id="cbBiz">${Object.entries(businesses).map(([key, b]) => `<option value="${key}">${b.label}</option>`).join('')}</select></p>
    <div class="cb-swap" role="group" aria-label="Phone or dashboard"><button type="button" data-node="phone" data-phone-label></button><button type="button" data-swap>The business</button></div>
    <div class="cb-scene">
      <div class="cb-phone" data-view="phone"><div class="cb-glass"><div class="cb-status" aria-hidden="true"><span data-clock></span><i></i><svg viewBox="0 0 46 12"><path d="M0 9h2v3H0zM4 7h2v5H4zM8 4h2v8H8zM12 1h2v11h-2z"/><rect x="24" y="1.5" width="18" height="9" rx="2.8" fill="none" stroke="currentColor"/><rect x="26" y="3.5" width="12" height="5" rx="1.2"/><path d="M43.5 4.5v3"/></svg></div><header><i data-shop-letter></i><b data-shop></b></header><div class="cb-chat" role="log" aria-label="Sample text messages"></div><footer><span class="cb-plus" aria-hidden="true">+</span><span class="cb-field"></span><button type="button" data-send aria-label="Send the text">${plane}</button></footer><u aria-hidden="true"></u></div></div>
      <div class="cb-app"><nav class="cb-side" role="tablist" aria-label="Look at any of the screens" aria-orientation="vertical"><p><i data-shop-letter></i><b data-shop></b></p>${keys.map(key => `<button type="button" role="tab" data-node="${key}" aria-controls="cb-${key}">${icon(tools[key][1])}<span>${tools[key][0]}</span><em></em></button>`).join('')}<small>One customer record.<br>Every screen reads from it.</small></nav>
        <div class="cb-main"><header class="cb-bar"><b data-title></b><span data-date></span><span class="cb-owner">${face('Owner', 4)}Owner</span></header><div class="cb-screen">${keys.map(key => `<section id="cb-${key}" data-screen="${key}" role="tabpanel" aria-label="${tools[key][0]}, sample screen"></section>`).join('')}</div></div></div>
    </div>
    <div class="cb-cue"><div aria-live="polite"><small data-who></small><p data-say></p></div><button type="button" class="cb-go" data-go></button><a class="cb-go" data-ask href="/start?offer=custom">Ask about my tools</a><button type="button" class="cb-again" data-again>Play it again</button></div>
    <p class="cb-jump">Skip to: ${chapters.map((c, i) => `<button type="button" data-chapter="${i}">${c[0]}</button>`).join('')}</p>`;

  const $ = selector => root.querySelector(selector);
  const $$ = selector => [...root.querySelectorAll(selector)];
  $('.cb-phone').id = 'cb-phone';
  const go = $('[data-go]'), nodes = $$('[data-node]');
  const small = matchMedia('(max-width: 860px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => calm.matches || document.documentElement.classList.contains('motion-paused') || document.hidden;

  let biz = 'ac', step = 0, view = 'home', screen = 'home', busy = false, run = 0;

  function phone(sent, typing) {
    const b = businesses[biz], [r1, r2, r3] = replies(b);
    const lines = [[1, 'me', b.ask], [2, 'them', r1], [3, 'me', 'Something came up. Could we do Thursday?'], [4, 'them', r2], [6, 'them', `${r3}<b>Invoice 1048<em>${money(b.price)}</em></b>`]].filter(l => l[0] <= sent);
    const next = sent === 0 ? b.ask : sent === 2 && !typing ? 'Something came up. Could we do Thursday?' : '';
    const latest = lines.at(-1);
    $$('[data-shop]').forEach(el => { el.textContent = b.shop; }); $('[data-clock]').textContent = ['8:42', '8:42', '8:44', '4:10', '4:12', '3:31', '3:36'][sent]; $$('[data-shop-letter]').forEach(el => { el.textContent = b.shop[0]; }); $('[data-phone-label]').textContent = `${b.first}’s phone`;
    const box = $('.cb-chat');
    box.innerHTML = `<small>Text Message<br>${sent < 6 ? 'Today' : 'Thursday'}</small>` + lines.map(l => `<p class="is-${l[1]}${l[0] === sent ? ' is-fresh' : ''}">${l[2]}</p>`).join('') + (latest?.[1] === 'me' && !typing ? '<small class="is-right">Delivered</small>' : '') + (typing ? '<p class="is-them is-typing"><i></i><i></i><i></i></p>' : '');
    box.scrollTop = box.scrollHeight;
    $('.cb-field').textContent = next || 'Text Message';
    $('.cb-phone footer').classList.toggle('is-draft', Boolean(next));
  }

  function paint(key, s) {
    const b = businesses[biz], panel = $(`[data-screen="${key}"]`);
    if (key !== 'calendar' || panel.dataset.biz !== biz) { panel.innerHTML = screens[key](b, s); panel.dataset.biz = biz; }
    if (key === 'calendar') {
      // Kept in place between steps so the visit can slide from one day to the other.
      const visit = panel.querySelector('.cb-visit'), moved = s >= 4;
      visit.style.setProperty('--d', moved ? 3 : 1); visit.style.setProperty('--t', moved ? 6 : 2);
      visit.className = 'cb-visit' + (s === 0 ? ' is-off' : s === 1 ? ' is-held' : s >= 5 ? ' is-done' : '');
      visit.querySelector('small').textContent = s === 1 ? 'Held' : s >= 5 ? 'Done' : moved ? '2:00' : '10:00';
      panel.querySelectorAll('.cb-days span').forEach((d, i) => d.classList.toggle('is-today', i === (s >= 5 ? 3 : 0)));
      panel.querySelector('.cb-hold').classList.toggle('is-off', s !== 3);
    }
    const scroll = panel.querySelector('.cb-bubbles,.cb-say');
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
  }

  function show(name) {
    if (name !== 'phone') screen = name;
    view = name;
    root.dataset.view = name === 'phone' ? 'phone' : 'app';
    $$('[data-screen]').forEach(p => { const on = p.dataset.screen === screen; p.classList.toggle('is-on', on); p.inert = !on; });
    $('[data-title]').textContent = tools[screen][0];
    nodes.forEach(n => { const on = n.dataset.node === screen; if (n.dataset.node === 'phone') return; n.setAttribute('aria-selected', String(on)); n.tabIndex = on ? 0 : -1; });
    $('[data-node=phone]').setAttribute('aria-pressed', String(name === 'phone')); $('[data-swap]').setAttribute('aria-pressed', String(name !== 'phone'));
    const strip = $('.cb-side'), node = nodes.find(n => n.dataset.node === screen);
    if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: node.offsetLeft - strip.clientWidth / 2 + node.offsetWidth / 2, behavior: still() ? 'auto' : 'smooth' });
  }

  function cue() {
    const b = businesses[biz], end = step === 6;
    const [who, text, label] = end ? ['That’s the whole visit', `${b.first} asked once. Nobody typed it in again.`, ''] : cues[step](b);
    $('[data-who]').textContent = who; $('[data-say]').textContent = text;
    go.textContent = label; go.hidden = end || busy; $('[data-ask]').hidden = $('[data-again]').hidden = !end || busy;
    root.classList.toggle('is-busy', busy);
    $$('[data-send]').forEach(btn => { btn.disabled = busy; });
    $$('[data-chapter]').forEach((el, i) => el.setAttribute('aria-current', String(step >= chapters[i][1] && (i === 2 || step < chapters[i + 1][1]))));
    const unread = step === 1 || step === 3;
    $('[data-node=inbox] em').textContent = unread ? '1' : ''; $('[data-node=invoices] em').textContent = step === 5 ? '1' : '';
    $('[data-date]').textContent = step >= 5 ? 'Thursday, June 11' : 'Monday, June 8';
  }

  // Which screen holds the next Send button.
  const rest = s => s === 0 || s === 2 ? (small.matches ? 'phone' : s ? 'team' : 'home') : s === 1 || s === 3 ? 'inbox' : s === 4 ? 'team' : s === 5 ? 'invoices' : 'home';

  function jump(to) {
    run++; busy = false; step = to;
    phone(to); keys.forEach(key => paint(key, to)); show(rest(to)); cue();
  }
  const pause = ms => new Promise(done => setTimeout(done, still() ? 0 : ms));

  async function next() {
    if (busy || step >= 6) return;
    const mine = ++run, b = businesses[biz], to = step + 1, held = root.contains(document.activeElement);
    const live = () => mine === run;
    busy = true; cue();
    if (to === 1 || to === 3) { show(small.matches ? 'phone' : view); phone(to); await pause(small.matches ? 900 : 650); }
    else if (to !== 5) { phone(step, true); setTimeout(() => { if (live()) phone(to); }, still() ? 0 : 900); }
    if (!live()) return;
    for (const [i, [key, text]] of tour[to].entries()) {
      show(key);
      if (key === 'calendar') await pause(420);
      if (!live()) return;
      paint(key, to);
      const node = nodes.find(n => n.dataset.node === key); node.classList.add('is-now');
      if (text) { $('[data-who]').textContent = `${tools[key][0]}`; $('[data-say]').textContent = text(b); }
      await pause(text ? key === 'calendar' ? 1700 : 1500 : 250);
      node.classList.remove('is-now');
      if (!live()) return;
    }
    if (to === 2 || to === 4) phone(to);
    step = to; busy = false;
    keys.forEach(key => { if (key !== view) paint(key, to); });
    if (small.matches && to === 2) { await pause(300); if (!live()) return; show('phone'); }
    cue();
    if (held) (step === 6 ? $('[data-ask]') : go).focus({ preventScroll: true });
  }

  root.addEventListener('click', event => {
    const hit = event.target.closest('button');
    if (!hit) return;
    if ('go' in hit.dataset || 'send' in hit.dataset) next();
    else if ('again' in hit.dataset) { jump(0); go.focus({ preventScroll: true }); }
    else if (hit.dataset.chapter) jump(chapters[hit.dataset.chapter][1]);
    else if (hit.dataset.node || hit.dataset.look) look(hit.dataset.node || hit.dataset.look);
    else if ('swap' in hit.dataset) look(screen);
  });
  // Looking around never changes the story. It stops a tour that is running.
  function look(name) { if (busy) { const to = step + 1; jump(to); } show(name); }
  $('.cb-side').addEventListener('keydown', event => {
    const seen = nodes.filter(n => n.dataset.node !== 'phone'), i = seen.indexOf(document.activeElement);
    const to = { ArrowDown: (i + 1) % seen.length, ArrowRight: (i + 1) % seen.length, ArrowUp: (i + seen.length - 1) % seen.length, ArrowLeft: (i + seen.length - 1) % seen.length, Home: 0, End: seen.length - 1 }[event.key];
    if (i < 0 || to === undefined) return;
    event.preventDefault(); look(seen[to].dataset.node); seen[to].focus();
  });
  $('#cbBiz').addEventListener('change', event => { biz = event.target.value; jump(0); });
  small.addEventListener('change', () => { if (!busy) show(rest(step)); });

  // Other parts of the site link straight to one screen.
  const linked = { email: 'inbox', crm: 'customers', sheet: 'customers', projects: 'team', notes: 'team', reports: 'home' };
  const open = name => { if (name in linked) { jump(name === 'email' ? 1 : name === 'reports' ? 6 : 2); show(linked[name]); } };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('[data-workspace-link]');
    if (link && !event.defaultPrevented && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) open(link.dataset.workspaceLink);
  });

  jump(0); open(new URLSearchParams(location.search).get('tool'));
  // The floating chat button would cover the screens on a phone.
  new IntersectionObserver(([entry]) => document.documentElement.classList.toggle('board-in-view', entry.isIntersecting), { rootMargin: '-35% 0px -25% 0px' }).observe($('.cb-scene'));
})();
