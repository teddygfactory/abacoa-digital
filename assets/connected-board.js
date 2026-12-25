// A sample business you can click around in, with one customer's visit to play through.
// The four businesses live in connected-board-data.js. Everything is made up and nothing is sent anywhere.
(() => {
  const root = document.getElementById('app-workbench');
  const businesses = window.connectedBoardData;
  if (!root || !businesses) return;

  const tools = {
    home: ['Dashboard', '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'],
    inbox: ['Inbox', '<path d="M4 5h16v14H4z"/><path d="m4 7 8 6 8-6"/>'],
    calendar: ['Calendar', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'],
    team: ['Team chat', '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>'],
    customers: ['Customers', '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-4 3.3-6 7-6s6.3 2 7 6"/>'],
    invoices: ['Invoices', '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8h5M9.5 12h5"/>'],
    flows: ['Workflows', '<circle cx="6" cy="6" r="2.6"/><circle cx="18" cy="12" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.6 6H12a3 3 0 0 1 3 3v3M8.6 18H12a3 3 0 0 0 3-3v-3"/>']
  };
  const keys = Object.keys(tools);
  const glyphs = {
    reply: '<path d="M10 6 4 12l6 6M4 12h9a7 7 0 0 1 7 6"/>', archive: '<path d="M4 5h16v4H4zM6 9v10h12V9M10 13h4"/>', flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>', unread: '<path d="M4 9v10h16V9l-8-5zM4 10l8 5 8-5"/>',
    back: '<path d="m14 6-6 6 6 6"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>', note: '<path d="M5 4h14v16H5zM8.5 9h7M8.5 13h5"/>',
    in: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', look: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>', write: '<path d="m4 20 1-4L16 5l3 3L8 19z"/>', ask: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-4 3.3-6 7-6s6.3 2 7 6"/>', send: '<path d="m4 12 16-8-5 16-3-7z"/>', person: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-4 3.3-6 7-6s6.3 2 7 6"/>'
  };
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  // What each tap sets off: which screens to show, and what to say about each.
  const tour = [
    [],
    [['home', () => 'A new request comes in.'], ['calendar', b => `${days[b.visit[0][0]]} at ${clock(b.visit[0][1])} is held.`], ['inbox']],
    [['inbox', () => 'Your reply is on its way.'], ['calendar', () => 'The visit is booked.'], ['team', b => `${b.crew[0][0]} has the job.`]],
    [['calendar', () => 'The new time is held.'], ['inbox']],
    [['calendar', b => b.moved], ['team', b => `${b.crew[0][0]} knows too.`]],
    [['team', () => 'The team knows it’s done.'], ['invoices', () => 'The invoice is filled in.']],
    [['invoices', b => `${b.first} has the invoice.`], ['home', () => 'The day adds itself up.']]
  ];
  const cues = [
    b => ['You’re the customer', b.opening, 'Send the text'],
    b => ['Now you’re the owner', 'A reply is written. Nothing goes out until you send it.', 'Send the reply'],
    b => ['Back to the customer', b.turn, b.button],
    b => ['You’re the owner', b.check, 'Send the reply'],
    b => [`Now you’re ${b.crew[0][0]}`, 'The visit went well.', 'Tell the team'],
    b => ['You’re the owner', 'Look over the invoice, then send it.', 'Send the invoice']
  ];
  const chapters = [[() => 'They write in', 0], [b => b.chapter, 2], [() => 'The job is done', 4]];

  // ---- small helpers
  const money = n => '$' + n.toLocaleString('en-US');
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const face = (name, tone) => `<i class="cb-face" data-tone="${tone ?? name.length % 6}">${name.split(' ').map(w => w[0]).slice(0, 2).join('')}</i>`;
  const clock = h => { const hour = Math.floor(h); return `${hour > 12 ? hour - 12 : hour}${h % 1 ? ':' + String(Math.round(h % 1 * 60)).padStart(2, '0') : ''}`; };
  const time = h => `${clock(h)} ${h >= 12 ? 'PM' : 'AM'}`;
  const exact = (h, add) => { const hour = Math.floor(h), min = Math.round(h % 1 * 60) + add; return `${hour > 12 ? hour - 12 : hour}:${String(min).padStart(2, '0')}`; };
  const press = (act, inside, cls = '', more = '') => `<button type="button" class="${cls}" data-act="${act}" ${more}>${inside}</button>`;
  const pressed = on => `aria-pressed="${Boolean(on)}"`;

  const $ = selector => root.querySelector(selector);
  const $$ = selector => [...root.querySelectorAll(selector)];
  const small = matchMedia('(max-width: 860px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => calm.matches || document.documentElement.classList.contains('motion-paused') || document.hidden;

  let biz = 'ac', step = 0, view = 'home', screen = 'home', busy = false, run = 0, flowRun = 0, ui;
  const co = () => businesses[biz];
  // Where a visitor has clicked. The story never depends on it.
  const fresh = () => ({ mail: 'story', tab: 'all', gone: new Set(), flagged: new Set(), read: new Set(['story']), replied: new Set(), room: 0, said: new Set(), cal: co().view, day: 0, off: new Set(), peek: null, late: {}, person: null, bill: 'story', nudged: new Set(), flow: 0, at: -1, open: { inbox: true, team: true, invoices: true, flows: false } });

  // ---- the business as it stands at one step of the story
  const slot = (b, s) => b.visit[s >= 4 ? 1 : 0];
  const now = (b, s) => { const [d, t, h] = b.visit[1]; return s >= 5 ? [d, t + h] : s >= 3 ? [0, 16.2] : [0, 8.7]; };
  const today = (b, s) => now(b, s)[0];
  const past = (b, s, e) => { const [d, t] = now(b, s); return e[0] < d || e[0] === d && e[1] + e[2] <= t; };
  const visit = (b, s) => [...slot(b, s), 0, b.job, -1];
  const booked = (b, s) => (s >= 2 ? [...b.events, visit(b, s)] : [...b.events]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const who = (b, i) => i < 0 ? [b.full, b.job, b.extra, b.where] : b.people[i];
  const short = e => `${days[e[0]].slice(0, 3)} ${time(e[1])}`;
  const mine = (b, s) => ['', 'New request', `Booked, ${short(slot(b, 0))}`, 'Wants a change', `Booked, ${short(slot(b, 4))}`, 'Visit done', 'Invoice sent'][s];
  const state = (b, s, i) => { if (i < 0) return mine(b, s); const next = b.events.find(e => e[5] === i && !past(b, s, e)); return next ? `Booked, ${short(next)}` : b.events.some(e => e[5] === i) ? 'Visit done' : 'Quote sent'; };
  const badge = text => `<span class="cb-state" data-state="${/Paid|done|sent/i.test(text) ? 'ok' : /Booked/.test(text) ? 'set' : 'open'}">${text}</span>`;
  const bills = b => [2, 4, 3, 0].map((p, i) => ({ p, no: 1047 - i, total: b.price + [-40, 95, 180, 20][i], state: ['Paid', 'Paid', 'Due Friday', 'Paid'][i] }));
  const stamp = b => { const [d, t, h] = b.visit[1]; return [days[d].slice(0, 3), exact(t + h, 1), exact(t + h, 6)]; };

  // ---- mail
  function inbox(b, s) {
    const [day, , sent] = stamp(b);
    const thread = [[1, 'in', b.ask, 'Mon 8:42 AM'], [2, 'out', b.r1, 'Mon 8:44 AM'], [3, 'in', b.ask2, 'Mon 4:10 PM'], [4, 'out', b.r2, 'Mon 4:12 PM'], [6, 'out', `${b.bill} <u>Invoice 1048, ${money(b.price)}</u>`, `${day} ${sent} PM`]].filter(m => m[0] <= s);
    const all = [...(s ? [{ id: 'story', from: b.full, subject: b.job, text: thread.at(-1)[2].replace(/<.*/, ''), when: s < 3 ? '8:42 AM' : s < 6 ? '4:10 PM' : day, group: 'Today', by: 'Text', unread: s === 1 || s === 3 }] : []),
      ...b.mail.map((m, i) => ({ id: String(i), from: b.people[m[0]] ? b.people[m[0]][0] : m[0], subject: m[1], text: m[2].replace(/\|/g, ' '), when: m[3], group: m[4], by: m[5], brief: m[6], reply: m[7], unread: i < 2 && !ui.read.has(String(i)) }))].filter(m => !ui.gone.has(m.id));
    const list = all.filter(m => ui.tab === 'all' || (ui.tab === 'unread' ? m.unread : ui.flagged.has(m.id)));
    const open = all.find(m => m.id === ui.mail) || list[0] || all[0];
    if (open) ui.mail = open.id;
    const rows = ['Today', 'Last week'].map(group => { const g = list.filter(m => m.group === group); return g.length ? `<h4>${group}</h4>` + g.map(m => press('mail:' + m.id, `${face(m.from)}<span><b>${m.from}</b><time>${m.when}</time><strong>${m.subject}</strong><small>${m.text}</small></span>${ui.flagged.has(m.id) ? icon(glyphs.flag) : ''}`, `cb-mail${m === open ? ' is-on' : ''}${m.unread ? ' is-unread' : ''}`, m === open ? 'aria-current="true"' : '')).join('') : ''; }).join('');
    const story = open?.id === 'story', draft = story ? s === 1 ? b.r1 : s === 3 ? b.r2 : '' : open && !ui.replied.has(open.id) ? open.reply : '';
    const brief = story ? s === 1 ? b.short[0] : s === 3 ? b.short[1] : '' : open?.brief;
    const note = (from, to, when, text, cls = '') => `<article class="${cls}"><header>${face(from, from === b.shop ? 4 : undefined)}<span><b>${from}</b><small>To ${to}</small></span><time>${when}</time></header><div>${text.split('|').map(p => `<p>${p}</p>`).join('')}</div></article>`;
    const body = !open ? '' : story ? thread.map(m => m[1] === 'in' ? note(b.full, b.shop, m[3], m[2], m[0] === s ? 'is-fresh' : '') : note(b.shop, b.first, m[3], m[2], 'is-ours' + (m[0] === s ? ' is-fresh' : ''))).reverse().join('')
      : (ui.replied.has(open.id) ? note(b.shop, open.from, 'Just now', open.reply, 'is-ours is-fresh') : '') + note(open.from, b.shop, open.when, b.mail[open.id][2]);
    return `<div class="cb-split cb-outlook${ui.open.inbox ? ' is-reading' : ''}"><div class="cb-pane"><div class="cb-tabs" role="group" aria-label="Show">${[['all', 'All'], ['unread', 'Unread'], ['flagged', 'Flagged']].map(t => press('tab:' + t[0], t[1], '', pressed(ui.tab === t[0]))).join('')}</div><div class="cb-mails">${rows || '<p class="cb-none">Nothing here.</p>'}</div></div>
      <div class="cb-read"><div class="cb-tools">${press('back:inbox', icon(glyphs.back) + 'Inbox', 'cb-back')}${open ? press('archive', icon(glyphs.archive) + '<span>Archive</span>', '', story ? 'disabled' : '') + press('flag', icon(glyphs.flag) + '<span>Flag</span>', '', pressed(ui.flagged.has(open.id))) + press('unread', icon(glyphs.unread) + '<span>Mark unread</span>', '', story ? 'disabled' : '') : ''}</div>
      ${open ? `<div class="cb-subject"><h3>${open.subject}</h3><i>${open.by}</i></div>${brief && draft ? `<p class="cb-brief"><b>In short</b>${brief}</p>` : ''}<div class="cb-letters">${body}</div>${draft ? `<div class="cb-draft"><small>${icon(glyphs.reply)}Reply to ${open.from}<em>Draft</em></small><p>${draft}</p>${story ? '<button type="button" class="cb-main-go" data-send>Send</button>' : press('reply', 'Send', 'cb-main-go')}</div>` : ''}` : '<p class="cb-none">All caught up.</p>'}</div></div>`;
  }

  // ---- calendar
  function calendar(b, s) {
    const late = i => ui.late[i] ? .5 : 0;
    const box = (e, id, cls = '', tail = '') => press('event:' + id, `<b>${e[4]}</b><span>${who(b, e[5])[0]}</span><small>${tail || time(e[1])}</small>`, `cb-event ${cls}${e[2] <= 1 ? ' is-brief' : ''}`, `data-tone="${e[3]}" data-day="${e[0]}" style="--d:${e[0]};--t:${e[1] - b.from};--h:${e[2]};--c:${e[3]}"`);
    const [d0, t0, h0] = b.visit[1];
    const month = Array.from({ length: 30 }, (_, i) => { const n = i + 1, d = n - 8; return d >= 0 && d < 5 ? press('day:' + d, n, '', `aria-label="${days[d]}, June ${n}"`) : `<span>${n}</span>`; }).join('');
    return `<div class="cb-cal"><div class="cb-tools">${press('today', 'Today')}<h3 data-range></h3><div class="cb-tabs" role="group" aria-label="View">${press('cal:day', 'Day')}${press('cal:week', 'Work week')}</div></div>
      <aside><b>June 2026</b><div class="cb-month">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<i>${d}</i>`).join('')}${month}</div><b>${b.kind === 'chairs' ? 'Chairs' : 'Calendars'}</b>${b.crew.map((c, i) => press('crew:' + i, `<u>${icon(glyphs.tick)}</u>${c[0]}`, 'cb-crew', `data-tone="${i}"`)).join('')}</aside>
      <div class="cb-sheet"><div class="cb-days">${days.map((d, i) => press('day:' + i, `<span>${d.slice(0, 3)}</span><b>${8 + i}</b>`, '', `aria-label="${d}, June ${8 + i}"`)).join('')}${b.crew.map((c, i) => `<span class="cb-lane-name" data-tone="${i}">${c[0]}</span>`).join('')}</div>
      <div class="cb-grid">${Array.from({ length: 8 }, (_, i) => `<small style="--t:${i}">${time(b.from + i)}</small>`).join('')}<div class="cb-lanes">${b.events.map((e, i) => box([e[0], e[1] + late(i), ...e.slice(2)], i, ui.late[i] ? 'is-late' : '')).join('')}<p class="cb-event cb-hold" data-day="${d0}" style="--d:${d0};--t:${t0 - b.from};--h:${h0};--c:0"><b>Held for ${b.first}</b></p>${box(visit(b, s), 'story', 'cb-visit')}<hr></div></div></div><div class="cb-peek" hidden></div></div>`;
  }

  // Kept in place between steps so a visit can slide to its new time.
  function placeCalendar(b, s) {
    const box = $('.cb-cal'), day = ui.cal === 'day';
    if (!box) return;
    box.classList.toggle('is-day', day); box.classList.toggle('is-sides', b.kind === 'chairs');
    box.querySelector('[data-range]').textContent = day ? `${days[ui.day]}, June ${8 + ui.day}` : 'June 8 to 12, 2026';
    const [d, t, h] = slot(b, s), el = box.querySelector('.cb-visit');
    el.dataset.day = d; Object.entries({ '--d': d, '--t': t - b.from, '--h': h }).forEach(([k, v]) => el.style.setProperty(k, v));
    el.className = 'cb-event cb-visit' + (s === 0 ? ' is-gone' : s === 1 ? ' is-held' : s >= 5 ? ' is-done' : '');
    el.disabled = s === 0; el.querySelector('small').textContent = s === 1 ? 'Held' : s >= 5 ? 'Done' : time(t);
    box.querySelector('.cb-hold').classList.toggle('is-gone', s !== 3);
    const [nd, nt] = now(b, s), line = box.querySelector('hr');
    line.dataset.day = nd; Object.entries({ '--d': nd, '--t': Math.min(7.95, Math.max(0, nt - b.from)) }).forEach(([k, v]) => line.style.setProperty(k, v));
    box.querySelectorAll('.cb-lanes [data-day]').forEach(e => { const lane = e.style.getPropertyValue('--c'); e.classList.toggle('is-away', day && +e.dataset.day !== ui.day || lane !== '' && ui.off.has(+lane)); });
    box.querySelectorAll('[data-act^="day:"]').forEach(el => { const i = +el.dataset.act.slice(4); el.classList.toggle('is-today', i === nd); el.setAttribute('aria-pressed', String(day && i === ui.day)); });
    box.querySelectorAll('[data-act^="cal:"]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.act === 'cal:' + ui.cal)));
    box.querySelectorAll('.cb-crew').forEach((el, i) => el.setAttribute('aria-pressed', String(!ui.off.has(i))));
    const peek = box.querySelector('.cb-peek'), id = ui.peek;
    peek.hidden = id === null || id === 'story' && !s;
    if (peek.hidden) { peek.innerHTML = ''; return; }
    const e = id === 'story' ? visit(b, s) : b.events[id], person = who(b, e[5]), over = past(b, s, e), late = ui.late[id];
    const start = e[1] + (late ? .5 : 0), text = `“Hi ${person[0].split(' ')[0]}, ${b.crew[e[3]][0]} is running 30 minutes behind.”`;
    peek.dataset.tone = e[3]; peek.classList.toggle('is-left', day ? e[3] === 2 : e[0] > 2);
    peek.innerHTML = `<header><b>${e[4]}</b>${press('unpeek', icon(glyphs.close), '', 'aria-label="Close"')}</header><p>${icon(glyphs.clock)}${days[e[0]]}, ${time(start)} to ${time(start + e[2])}</p><p>${icon(glyphs.pin)}${person[3]}</p><p>${icon(glyphs.person)}${b.crew[e[3]].join(', ')}</p><p>${icon(glyphs.note)}${id === 'story' ? b.prep.replace(/^(Got it|Lovely)\. /, '') : e[6]}</p>
      ${late ? `<ol class="cb-ticks">${['The calendar moved 30 minutes', `${person[0]} got a text`, `${b.crew[e[3]][0]} got a message`].map((t, i) => `<li class="${late > i ? 'is-done' : ''}">${icon(glyphs.tick)}${t}</li>`).join('')}</ol>` : id !== 'story' && !over ? `<small>${text}</small>${press('late:' + id, 'Running 30 minutes late', 'cb-main-go')}` : ''}${press('person:' + (e[5] < 0 ? 'story' : e[5]), 'See the customer', 'cb-plain')}`;
  }

  // ---- team chat
  function team(b, s) {
    const lead = b.crew[0][0], crew = b.crew.map(c => c[0]), [day, done] = stamp(b);
    const job = when => `<span class="cb-job"><b>${b.job}</b><span>${b.full}, ${b.where}</span><span>${when}</span></span>`;
    const at = v => `${days[v[0]]}, ${time(v[1])} to ${time(v[1] + v[2])}`;
    const story = [[0, crew[1], '7:52 AM', `Morning. ${b.crew[b.events[0][3]][0]} starts with ${b.people[b.events[0][5]][0]} at ${clock(b.events[0][1])}.`], [0, lead, '7:55 AM', 'On my way in.'], [2, 'Schedule', '8:44 AM', `New visit for ${lead}.` + job(at(slot(b, 0)))], [2, lead, '8:46 AM', b.prep], [4, 'Schedule', '4:12 PM', b.told + job(`<s>${at(slot(b, 0))}</s><br>${at(slot(b, 4))}`)], [5, lead, `${day} ${done} PM`, b.done]].filter(m => m[0] <= s);
    const said = b.rooms.map((r, i) => i === 0 ? story : [...r[1].map(m => [0, crew[m[0]], m[1], m[2]]), ...(ui.said.has(i) ? [[s, 'You', 'Just now', r[2]]] : [])]);
    const room = ui.room, draft = room === 0 ? s === 4 ? b.done : '' : ui.said.has(room) ? '' : b.rooms[room][2];
    const bubble = m => `<li class="${m[1] === 'You' ? 'is-you' : m[1] === 'Schedule' ? 'is-tool' : ''}${m[0] && m[0] === s || m[1] === 'You' ? ' is-fresh' : ''}">${m[1] === 'You' ? '' : m[1] === 'Schedule' ? `<i class="cb-face cb-bot">${icon(tools.calendar[1])}</i>` : face(m[1], crew.indexOf(m[1]) + 1)}<span><small>${m[1] === 'You' ? '' : `<b>${m[1]}</b>`}${m[2]}</small><span class="cb-bubble">${m[3]}</span></span></li>`;
    return `<div class="cb-split cb-chats${ui.open.team ? ' is-reading' : ''}"><div class="cb-pane"><h4>Chats</h4>${b.rooms.map((r, i) => { const last = said[i].at(-1); return press('room:' + i, `<i class="cb-face" data-tone="${i + 2}">${r[0][0]}</i><span><b>${r[0]}</b><time>${last[2].replace(/ \d.*/, m => /^[A-Z]/.test(last[2]) ? '' : m)}</time><small>${last[1]}: ${last[3].replace(/<.*/, '')}</small></span>`, `cb-mail${i === room ? ' is-on' : ''}`, i === room ? 'aria-current="true"' : ''); }).join('')}<h4>People</h4>${b.crew.map((c, i) => `<p class="cb-mate">${face(c[0], i + 1)}<span><b>${c[0]}</b><small>${c[1]}</small></span></p>`).join('')}</div>
      <div class="cb-read"><header class="cb-room">${press('back:team', icon(glyphs.back) + 'Chats', 'cb-back')}<b>${b.rooms[room][0]}</b><span>${crew.map((c, i) => face(c, i + 1)).join('')}</span></header><ol class="cb-say">${said[room].map(bubble).join('')}</ol>
      <div class="cb-compose${draft ? ' is-draft' : ''}"><p>${draft || 'Type a message'}</p>${room === 0 && draft ? '<button type="button" class="cb-main-go" data-send>Send</button>' : draft ? press('say', 'Send', 'cb-main-go') : ''}</div></div></div>`;
  }

  // ---- customers
  function customers(b, s) {
    const rows = [...(s ? [-1] : []), ...b.people.keys()], open = ui.person === 'story' ? (s ? -1 : null) : ui.person;
    const row = i => { const p = who(b, i); return `<tr class="${i < 0 ? 'is-fresh' : ''}${i === open ? ' is-on' : ''}"><td>${press('person:' + (i < 0 ? 'story' : i), face(p[0]) + `<b>${p[0]}</b>`)}</td><td>${p[1]}</td><td>${p[2]}</td><td>${badge(state(b, s, i))}</td></tr>`; };
    let card = '';
    if (open !== null) {
      const p = who(b, open), i = b.mail.findIndex(m => m[0] === p[0]), bill = bills(b).find(x => x.p === open);
      const log = [...(open < 0 ? [['Mon', 'Sent a text', 'mail:story'], ...(s >= 2 ? [[short(slot(b, s)), `${b.job} with ${b.crew[0][0]}`, 'event:story']] : []), ...(s >= 5 ? [[stamp(b)[0], `Invoice 1048, ${money(b.price)}`, 'bill:story']] : [])] : [...(i >= 0 ? [[b.mail[i][3], `Wrote: ${b.mail[i][1]}`, 'mail:' + i]] : []), ...b.events.map((e, n) => [e, n]).filter(x => x[0][5] === open).map(([e, n]) => [short(e), `${e[4]} with ${b.crew[e[3]][0]}`, 'event:' + n]), ...(bill ? [['June 5', `Invoice ${bill.no}, ${money(bill.total)}`, 'bill:' + bill.no]] : [])])];
      card = `<div class="cb-card"><header>${face(p[0])}<span><b>${p[0]}</b><small>${p[3]}</small></span>${press('unperson', icon(glyphs.close), '', 'aria-label="Close"')}</header><dl><dt>${b.cols[0]}</dt><dd>${p[1]}</dd><dt>${b.cols[1]}</dt><dd>${p[2]}</dd><dt>Status</dt><dd>${badge(state(b, s, open))}</dd></dl><h4>Everything so far</h4>${log.map(l => press(l[2], `<time>${l[0]}</time><span>${l[1]}</span>`, 'cb-log')).join('')}</div>`;
    }
    return `<div class="cb-page"><header><h3>${s ? 128 : 127} people</h3><span>Newest first</span></header><table><thead><tr><th>Name</th><th>${b.cols[0]}</th><th>${b.cols[1]}</th><th>Status</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>${card}</div>`;
  }

  // ---- invoices
  function invoices(b, s) {
    const [d] = b.visit[1], all = [...(s >= 5 ? [{ id: 'story', no: 1048, p: -1, total: b.price, state: s === 6 ? 'Sent' : 'Ready to check', lines: b.lines, date: `June ${8 + d}` }] : []), ...bills(b).map(x => ({ ...x, id: String(x.no), state: ui.nudged.has(String(x.no)) ? 'Reminder sent' : x.state, lines: [[b.people[x.p][1], x.total]], date: 'June 5' }))];
    const x = all.find(i => i.id === ui.bill) || all[0], p = who(b, x.p);
    return `<div class="cb-split cb-bills${ui.open.invoices ? ' is-reading' : ''}"><div class="cb-pane"><h4>June</h4>${all.map(i => press('bill:' + i.id, `<span><b>${who(b, i.p)[0]}</b><time>${money(i.total)}</time><small>${i.no}, ${i.state.toLowerCase()}</small></span>`, `cb-mail${i === x ? ' is-on' : ''}`, i === x ? 'aria-current="true"' : '')).join('')}</div>
      <div class="cb-desk"><div class="cb-desk-go">${press('back:invoices', icon(glyphs.back) + 'All invoices', 'cb-back')}${badge(x.state)}${x.id === 'story' && s === 5 ? '<button type="button" class="cb-main-go" data-send>Send invoice</button>' : /Due/.test(x.state) ? press('nudge', 'Send a reminder', 'cb-main-go') : ''}</div>
      <div class="cb-paper${x.id === 'story' && s === 5 ? ' is-fresh' : ''}"><header><b>${b.shop}</b><span>Invoice ${x.no}<small>${x.date}, 2026</small></span></header><p><small>Bill to</small>${p[0]}<br>${/chair/.test(p[3]) ? 'Jupiter' : p[3]}</p><table><tbody>${x.lines.map(l => `<tr><td>${l[0]}</td><td>${money(l[1])}.00</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td>${money(x.total)}.00</td></tr></tfoot></table><p class="cb-thanks">Thank you for your business.</p></div></div></div>`;
  }

  // ---- workflows
  function flows(b) {
    const [name, when, steps] = b.flows[ui.flow], at = ui.at, ended = at >= steps.length;
    const label = { in: 'Comes in', look: 'Checks', write: 'Writes', ask: 'Your call', send: 'Done for you' };
    return `<div class="cb-split cb-flows${ui.open.flows ? ' is-reading' : ''}"><div class="cb-pane"><h4>Set up for ${b.shop}</h4>${b.flows.map((f, i) => press('flow:' + i, `<i class="cb-face" data-tone="${i + 2}">${icon(glyphs[f[2][0][0]])}</i><span><b>${f[0]}</b><small>${f[1]}</small></span>`, `cb-mail${i === ui.flow ? ' is-on' : ''}`, i === ui.flow ? 'aria-current="true"' : '')).join('')}</div>
      <div class="cb-read"><header class="cb-room">${press('back:flows', icon(glyphs.back) + 'Workflows', 'cb-back')}<span class="cb-flow-name"><b>${name}</b><small>${when}</small></span>${press('run', at < 0 ? 'Watch it run' : ended ? 'Run it again' : 'Start over', at < 0 || ended ? 'cb-main-go' : 'cb-plain')}</header>
      <ol class="cb-path" aria-live="polite">${steps.map(([kind, title, text, go], i) => `<li data-kind="${kind}" class="${i < at ? 'is-done' : i === at ? 'is-now' : ''}"><i>${icon(i < at ? glyphs.tick : glyphs[kind])}</i><div><small>${label[kind]}</small><b>${title}</b><p>${text}</p></div>${kind === 'ask' && i === at ? press('approve', go, 'cb-main-go') : ''}</li>`).join('')}</ol></div></div>`;
  }
  async function runFlow(from) {
    const me = ++flowRun, steps = co().flows[ui.flow][2];
    for (let i = from; i <= steps.length; i++) {
      ui.at = i; paint('flows', step);
      if (i === steps.length || steps[i][0] === 'ask') return;
      await pause(1250);
      if (me !== flowRun) return;
    }
  }

  // ---- dashboard. Each business gets the two big panels it would care about.
  const panels = {
    goal(b, s) {
      const goal = b.price * 25, billed = b.price * (s >= 6 ? 20 : 19), ticks = 27;
      const gauge = Array.from({ length: ticks }, (_, i) => `<rect x="-4" y="-104" width="8" height="25" rx="4" transform="rotate(${-90 + i * 180 / (ticks - 1)})" class="${(i + .5) / ticks <= billed / goal ? 'is-full' : ''}"/>`).join('');
      const source = (name, count, sizes, tone, on) => `<li><span>${name}<b class="${on ? 'is-fresh' : ''}">${count}</b></span><svg viewBox="0 0 324 30" aria-hidden="true"><path d="M0 15H324"/>${sizes.map((v, i) => `<circle cx="${8 + i * 24}" cy="15" r="${v}" class="is-${tone}"/>`).join('')}</svg></li>`;
      return `<button type="button" class="cb-panel cb-goal is-5" data-look="invoices"><strong>This week’s goal</strong><svg viewBox="-120 -110 240 122" aria-hidden="true">${gauge}</svg><span class="cb-goal-text"><b class="${s === 6 ? 'is-fresh' : ''}">${money(billed)}</b>of ${money(goal)}</span></button>
        <div class="cb-panel cb-sources is-7"><strong>Where requests come from</strong><ul>${source('Text and email', s ? 7 : 6, [3, 5, 2, 6, 3, 2, 7, 4, 3, 5, 2, 4, 6, s ? 9 : 3], 'gold', s === 1)}${source('Phone calls', 5, [2, 4, 6, 3, 2, 5, 3, 8, 3, 2, 4, 3, 5, 4], 'teal')}${source('Website', 3, [2, 2, 4, 2, 3, 2, 2, 5, 2, 4, 2, 3, 2, 4], 'ink')}</ul></div>`;
    },
    board(b, s) {
      const card = (i, text, on) => press('person:' + (i < 0 ? 'story' : i), `<b>${who(b, i)[0]}</b><small>${text}</small>`, on ? 'is-fresh' : '');
      const jobs = booked(b, s).filter(e => e[4] !== 'Estimate'), tile = (e, text) => card(e[5], text, e[5] < 0);
      const cols = [['Estimate', [...(s === 1 ? [card(-1, b.job, true)] : []), card(6, 'Two options'), card(0, 'Tile roof')]],
        ['Booked', jobs.filter(e => !past(b, s, e)).map(e => tile(e, short(e)))],
        ['Finished', [...jobs.filter(e => past(b, s, e)).reverse().map(e => tile(e, e[4])), card(1, 'First coat, Friday')]]];
      const rain = [10, 5, 20, 80, 45];
      return `<div class="cb-panel cb-board is-7"><strong>Jobs on the board</strong><div>${cols.map(c => `<section><small>${c[0]}<i>${c[1].length}</i></small>${c[1].slice(0, 3).join('')}</section>`).join('')}</div></div>
        <div class="cb-panel cb-rain is-5"><strong>Chance of rain</strong><div>${rain.map((r, i) => press('day:' + i, `<b>${r}%</b><i style="--v:${r}%"></i><span>${days[i].slice(0, 3)}</span>`, r > 40 ? 'is-wet' : '', `aria-label="${days[i]}, ${r}% chance of rain. See the day"`)).join('')}</div></div>`;
    },
    chairs(b, s) {
      const d = b.visit[1][0], rows = b.events.map((e, i) => [e, i]).filter(x => x[0][0] === d), [, t, h] = slot(b, s);
      const block = (e, id, cls = '') => press('event:' + id, `<b>${who(b, e[5])[0].split(' ')[0]}</b><small>${e[4]}</small>`, cls, `data-tone="${e[3]}" style="--t:${e[1] - b.from};--h:${e[2]}" aria-label="${who(b, e[5])[0]}, ${e[4]}, ${time(e[1])}"`);
      const used = rows.reduce((sum, x) => sum + x[0][2], 0) + (s ? h : 0), full = Math.round(used / 24 * 100), r = 46, round = 2 * Math.PI * r;
      return `<div class="cb-panel cb-chairs is-8"><strong>${days[d]}’s chairs</strong><div class="cb-hours">${[0, 2, 4, 6].map(i => `<small>${time(b.from + i)}</small>`).join('')}</div>${b.crew.map((c, i) => `<div class="cb-chair"><span>${c[0]}</span><div>${rows.filter(x => x[0][3] === i).map(x => block(...x)).join('')}${!i && s ? block([d, t, h, 0, b.job, -1], 'story', 'cb-visit' + (s === 1 ? ' is-held' : '') + (s === 2 || s === 4 ? ' is-fresh' : '')) : ''}</div></div>`).join('')}</div>
        <button type="button" class="cb-panel cb-ring is-4" data-look="calendar"><strong>Chairs filled</strong><svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="${r}"/><circle r="${r}" class="is-full" stroke-dasharray="${round * full / 100} ${round}" transform="rotate(-90)"/></svg><span><b>${full}%</b>${days[d]}</span></button>`;
    },
    homes(b, s) {
      const d = today(b, s), list = booked(b, s).filter(e => e[0] === d), [, t] = now(b, s);
      const hours = days.map((_, i) => booked(b, s).filter(e => e[0] === i).reduce((sum, e) => sum + e[2], 0)), most = 8;
      return `<div class="cb-panel cb-homes is-7"><strong>${days[d]}’s homes</strong>${list.map(e => { const done = Math.round(Math.max(0, Math.min(1, (t - e[1]) / e[2])) * 100); return press('event:' + (e[5] < 0 ? 'story' : b.events.indexOf(e)), `${face(b.crew[e[3]][0], e[3] + 1)}<span><b>${who(b, e[5])[0]}</b><small>${b.crew[e[3]][0]}, ${time(e[1])}</small></span><i style="--v:${done}%"></i><em>${done === 100 ? 'Done' : done ? done + '%' : 'Next'}</em>`, e[5] < 0 ? 'is-fresh' : ''); }).join('')}</div>
        <div class="cb-panel cb-rain cb-load is-5"><strong>Hours booked</strong><div>${hours.map((n, i) => press('day:' + i, `<b>${n}</b><i style="--v:${n / most * 100}%"></i><span>${days[i].slice(0, 3)}</span>`, i === d ? 'is-wet' : '', `aria-label="${days[i]}, ${n} hours booked. See the day"`)).join('')}</div></div>`;
    }
  };
  function home(b, s) {
    const week = booked(b, s), hours = week.reduce((sum, e) => sum + e[2], 0), wed = 24 - week.filter(e => e[0] === 2).reduce((sum, e) => sum + e[2], 0);
    const stats = {
      goal: [['customers', s ? 15 : 14, 'New requests', 1], ['calendar', week.length, 'Visits this week', 2], ['invoices', s >= 6 ? 18 : 17, 'Invoices sent', 6]],
      board: [['customers', s ? 10 : 9, 'Open leads', 1], ['calendar', week.length, 'Jobs this week', 2], ['customers', 6, 'Estimates out', 0]],
      chairs: [['calendar', week.length, 'Appointments', 2], ['calendar', wed, 'Open hours Wed', s === 2 ? 2 : 4], ['customers', s ? 4 : 3, 'New faces', 1]],
      homes: [['calendar', week.length, 'Homes this week', 2], ['calendar', hours, 'Hours booked', 2], ['team', s >= 5 ? 4 : 3, 'Keys on the hook', 5]]
    }[b.kind];
    const waiting = +(s === 1 || s === 3 || s === 5);
    const card = ([to, value, label, at], tone = '') => `<button type="button" class="cb-stat ${tone}${at && at === s ? ' is-fresh' : ''}" data-look="${to}"><b>${value}</b><span>${icon(tools[to][1])}${label}</span></button>`;
    const next = week.filter(e => !past(b, s, e) && e[1] >= (e[0] === today(b, s) ? now(b, s)[1] - .8 : 0)).slice(0, 3);
    const latest = [...(s ? [-1] : []), 3, 0, 4].slice(0, 3);
    return `<div class="cb-home is-${b.kind}"><div class="cb-stats">${stats.map(x => card(x)).join('')}${card([s === 5 ? 'invoices' : 'inbox', waiting, 'Waiting on you'], 'is-gold')}</div>${panels[b.kind](b, s)}
      <div class="cb-panel cb-next is-5"><strong>Coming up ${press('go:calendar', 'Calendar')}</strong>${next.length ? next.map(e => press('event:' + (e[5] < 0 ? 'story' : b.events.indexOf(e)), `<time>${e[0] === today(b, s) ? clock(e[1]) + (e[1] % 1 ? '' : ':00') : days[e[0]].slice(0, 3)}</time><span><b>${e[4]}</b><small>${who(b, e[5])[0]}</small></span>`, 'cb-line-item', `data-tone="${e[3]}"`)).join('') : '<p class="cb-none">That’s everything for this week.</p>'}</div>
      <div class="cb-panel cb-latest is-7"><strong>Latest customers ${press('go:customers', 'See all')}</strong>${latest.map((p, i) => press('person:' + (p < 0 ? 'story' : p), `${face(who(b, p)[0])}<b>${who(b, p)[0]}</b>${badge(state(b, s, p))}`, `cb-line-item${p < 0 && !i ? ' is-fresh' : ''}`)).join('')}</div></div>`;
  }
  const screens = { home, inbox, calendar, team, customers, invoices, flows };

  root.innerHTML = `
    <div class="cb-pick" role="group" aria-label="Pick a sample business">${Object.entries(businesses).map(([key, b]) => `<button type="button" data-biz="${key}"><i>${b.shop[0]}</i><span>${b.label.replace(/^an? /, '').replace(/^./, c => c.toUpperCase())}</span></button>`).join('')}</div>
    <div class="cb-swap" role="group" aria-label="Phone or dashboard"><button type="button" data-node="phone" data-phone-label></button><button type="button" data-swap>The business</button></div>
    <div class="cb-scene">
      <div class="cb-phone" id="cb-phone"><div class="cb-glass"><div class="cb-status" aria-hidden="true"><span data-clock></span><i></i><svg viewBox="0 0 46 12"><path d="M0 9h2v3H0zM4 7h2v5H4zM8 4h2v8H8zM12 1h2v11h-2z"/><rect x="24" y="1.5" width="18" height="9" rx="2.8" fill="none" stroke="currentColor"/><rect x="26" y="3.5" width="12" height="5" rx="1.2"/><path d="M43.5 4.5v3"/></svg></div><header><i data-shop-letter></i><b data-shop></b></header><div class="cb-chat" role="log" aria-label="Sample text messages"></div><footer><span class="cb-plus" aria-hidden="true">+</span><span class="cb-field"></span><button type="button" data-send aria-label="Send the text">${icon('<path d="M12 19V5M6 11l6-6 6 6"/>')}</button></footer><u aria-hidden="true"></u></div></div>
      <div class="cb-app"><nav class="cb-side" role="tablist" aria-label="Look at any of the screens" aria-orientation="vertical"><p><i data-shop-letter></i><b data-shop></b></p>${keys.map(key => `<button type="button" role="tab" data-node="${key}" aria-controls="cb-${key}">${icon(tools[key][1])}<span>${tools[key][0]}</span><em></em></button>`).join('')}<small>One customer record.<br>Every screen reads from it.</small></nav>
        <div class="cb-main"><header class="cb-bar"><b data-title></b><span data-date></span><span class="cb-owner">${face('Owner', 4)}Owner</span></header><div class="cb-screen">${keys.map(key => `<section id="cb-${key}" data-screen="${key}" role="tabpanel" aria-label="${tools[key][0]}, sample screen"></section>`).join('')}</div><p class="cb-toast" role="status"></p></div></div>
    </div>
    <div class="cb-cue"><div aria-live="polite"><small data-who></small><p data-say></p></div><button type="button" class="cb-go" data-go></button><a class="cb-go" data-ask href="/start?offer=custom">Ask about my tools</a><button type="button" class="cb-again" data-again>Play it again</button></div>
    <p class="cb-jump">Skip to: ${chapters.map((_, i) => `<button type="button" data-chapter="${i}"></button>`).join('')}<button type="button" data-act="watch">Watch a workflow</button></p>`;

  const go = $('[data-go]'), nodes = $$('[data-node]');

  function phone(sent, typing) {
    const b = co(), [, done, bill] = stamp(b);
    const lines = [[1, 'me', b.ask], [2, 'them', b.r1], [3, 'me', b.ask2], [4, 'them', b.r2], [6, 'them', `${b.bill}<b>Invoice 1048<em>${money(b.price)}</em></b>`]].filter(l => l[0] <= sent);
    const next = sent === 0 ? b.ask : sent === 2 && !typing ? b.ask2 : '', latest = lines.at(-1);
    $$('[data-shop]').forEach(el => { el.textContent = b.shop; }); $$('[data-shop-letter]').forEach(el => { el.textContent = b.shop[0]; });
    $('[data-clock]').textContent = ['8:42', '8:42', '8:44', '4:10', '4:12', done, bill][sent]; $('[data-phone-label]').textContent = `${b.first}’s phone`;
    const box = $('.cb-chat');
    box.innerHTML = `<small>Text Message<br>${sent < 5 ? 'Today' : days[b.visit[1][0]]}</small>` + lines.map(l => `<p class="is-${l[1]}${l[0] === sent ? ' is-fresh' : ''}">${l[2]}</p>`).join('') + (latest?.[1] === 'me' && !typing ? '<small class="is-right">Delivered</small>' : '') + (typing ? '<p class="is-them is-typing"><i></i><i></i><i></i></p>' : '');
    box.scrollTop = box.scrollHeight;
    $('.cb-field').textContent = next || 'Text Message';
    $('.cb-phone footer').classList.toggle('is-draft', Boolean(next));
  }

  function paint(key, s) {
    const b = co(), panel = $(`[data-screen="${key}"]`);
    if (key !== 'calendar' || panel.dataset.biz !== biz || panel.dataset.late !== String(Object.keys(ui.late))) { panel.innerHTML = screens[key](b, s); panel.dataset.biz = biz; panel.dataset.late = String(Object.keys(ui.late)); }
    if (key === 'calendar') placeCalendar(b, s);
    const talk = panel.querySelector('.cb-say'), letters = panel.querySelector('.cb-letters');
    if (talk) talk.scrollTop = talk.scrollHeight;
    if (letters) letters.scrollTop = 0;
  }

  function show(name) {
    if (name !== 'phone') screen = name;
    view = name;
    root.dataset.view = name === 'phone' ? 'phone' : 'app';
    $$('[data-screen]').forEach(p => { const on = p.dataset.screen === screen; p.classList.toggle('is-on', on); p.inert = !on; });
    $('[data-title]').textContent = tools[screen][0];
    nodes.forEach(n => { if (n.dataset.node === 'phone') return; const on = n.dataset.node === screen; n.setAttribute('aria-selected', String(on)); n.tabIndex = on ? 0 : -1; });
    $('[data-node=phone]').setAttribute('aria-pressed', String(name === 'phone')); $('[data-swap]').setAttribute('aria-pressed', String(name !== 'phone'));
    const strip = $('.cb-side'), node = nodes.find(n => n.dataset.node === screen);
    if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: node.offsetLeft - strip.clientWidth / 2 + node.offsetWidth / 2, behavior: still() ? 'auto' : 'smooth' });
  }

  function cue() {
    const b = co(), end = step === 6;
    const [name, text, label] = end ? ['That’s the whole visit', `${b.first} asked once. Nobody typed it in again.`, ''] : cues[step](b);
    $('[data-who]').textContent = name; $('[data-say]').textContent = text;
    go.textContent = label; go.hidden = end || busy; $('[data-ask]').hidden = $('[data-again]').hidden = !end || busy;
    root.classList.toggle('is-busy', busy); root.dataset.biz = biz;
    $$('[data-biz]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.biz === biz)));
    $$('[data-send]').forEach(btn => { btn.disabled = busy; });
    $$('[data-chapter]').forEach((el, i) => { el.textContent = chapters[i][0](b); el.setAttribute('aria-current', String(step >= chapters[i][1] && (i === 2 || step < chapters[i + 1][1]))); });
    $('[data-node=inbox] em').textContent = b.mail.slice(0, 2).filter((_, i) => !ui.read.has(String(i)) && !ui.gone.has(String(i))).length + (step === 1 || step === 3) || '';
    $('[data-node=invoices] em').textContent = step === 5 ? '1' : '';
    const d = today(b, step); $('[data-date]').textContent = `${days[d]}, June ${8 + d}`;
  }

  // Which screen holds the next Send button.
  const rest = s => s === 0 || s === 2 ? (small.matches ? 'phone' : s ? 'team' : 'home') : s === 1 || s === 3 ? 'inbox' : s === 4 ? 'team' : s === 5 ? 'invoices' : 'home';
  // Bring every screen back to the customer in the story.
  function follow(s) { Object.assign(ui, { mail: 'story', tab: 'all', room: 0, peek: null, person: null, bill: 'story', cal: co().view, day: co().view === 'day' ? co().visit[0][0] : 0, off: new Set() }); Object.assign(ui.open, { inbox: true, team: true, invoices: true }); if (!s) ui.mail = '0'; }

  function jump(to, clean) {
    run++; busy = false; step = to;
    if (clean || !ui) { flowRun++; ui = fresh(); }
    follow(to); phone(to); keys.forEach(key => paint(key, to)); show(rest(to)); cue();
  }
  const pause = ms => new Promise(done => setTimeout(done, still() ? 0 : ms));

  async function next() {
    if (busy || step >= 6) return;
    const me = ++run, b = co(), to = step + 1, held = root.contains(document.activeElement);
    const live = () => me === run;
    busy = true; flowRun++; follow(to); cue();
    if (to === 1 || to === 3) { show(small.matches ? 'phone' : view); phone(to); await pause(small.matches ? 900 : 650); }
    else if (to !== 5) { phone(step, true); setTimeout(() => { if (live()) phone(to); }, still() ? 0 : 900); }
    if (!live()) return;
    for (const [key, text] of tour[to]) {
      if (key === 'calendar') paint(key, to - 1);
      show(key);
      if (key === 'calendar') await pause(480);
      if (!live()) return;
      paint(key, to);
      const node = nodes.find(n => n.dataset.node === key); node.classList.add('is-now');
      if (text) { $('[data-who]').textContent = tools[key][0]; $('[data-say]').textContent = text(b); }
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

  let quiet;
  function toast(text) { const el = $('.cb-toast'); el.textContent = text; el.classList.add('is-on'); clearTimeout(quiet); quiet = setTimeout(() => el.classList.remove('is-on'), 2600); }

  // Everything a visitor can press inside the screens.
  async function act(name) {
    if (busy) jump(step + 1);
    const [what, id] = name.split(':'), b = co();
    const to = (key, change) => { Object.assign(ui, change); if (ui.open[key] === false) ui.open[key] = true; paint(key, step); show(key); };
    if (what === 'mail') { if (id !== 'story') ui.read.add(id); to('inbox', { mail: id }); }
    else if (what === 'tab') to('inbox', { tab: id });
    else if (what === 'back') { ui.open[id] = false; paint(id, step); }
    else if (what === 'archive') { ui.gone.add(ui.mail); to('inbox', { mail: step ? 'story' : ['0', '1', '2', '3'].find(i => !ui.gone.has(i)) }); toast('Archived'); }
    else if (what === 'flag') { const on = ui.flagged.has(ui.mail); ui.flagged[on ? 'delete' : 'add'](ui.mail); paint('inbox', step); }
    else if (what === 'unread') { ui.read.delete(ui.mail); paint('inbox', step); toast('Marked unread'); }
    else if (what === 'reply') { ui.replied.add(ui.mail); paint('inbox', step); toast('Sample reply sent'); }
    else if (what === 'today') to('calendar', { day: today(b, step), cal: b.view, peek: null });
    else if (what === 'cal') to('calendar', { cal: id, peek: null });
    else if (what === 'day') to('calendar', { day: +id, cal: 'day', peek: null });
    else if (what === 'crew') { ui.off[ui.off.has(+id) ? 'delete' : 'add'](+id); paint('calendar', step); }
    else if (what === 'event') { const e = id === 'story' ? visit(b, step) : b.events[id]; to('calendar', { peek: id === 'story' ? id : +id, day: e[0], off: new Set() }); $('.cb-peek button')?.focus({ preventScroll: true }); return cue(); }
    else if (what === 'unpeek') { const from = ui.peek; ui.peek = null; paint('calendar', step); $(`#cb-calendar [data-act="event:${from}"]`)?.focus({ preventScroll: true }); return; }
    else if (what === 'late') { const world = ui; for (const n of [1, 2, 3]) { world.late[id] = n; if (world !== ui) return; paint('calendar', step); await pause(800); } return; }
    else if (what === 'room') to('team', { room: +id });
    else if (what === 'say') { ui.said.add(ui.room); paint('team', step); }
    else if (what === 'person') to('customers', { person: id === 'story' ? id : +id });
    else if (what === 'unperson') { const from = ui.person; ui.person = null; paint('customers', step); $(`#cb-customers [data-act="person:${from}"]`)?.focus({ preventScroll: true }); return; }
    else if (what === 'bill') to('invoices', { bill: id });
    else if (what === 'nudge') { ui.nudged.add(ui.bill); paint('invoices', step); toast('Sample reminder sent'); }
    else if (what === 'go') show(id);
    else if (what === 'flow') { flowRun++; to('flows', { flow: +id, at: -1 }); }
    else if (what === 'run') { runFlow(0); }
    else if (what === 'approve') { runFlow(ui.at + 1); }
    else if (what === 'watch') { flowRun++; to('flows', { at: -1 }); if (small.matches) $('.cb-scene').scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); runFlow(0); return; }
    cue();
    // Repainting replaces the pressed button, so hand the focus back.
    if (document.activeElement === document.body) ($(`.cb-screen .is-on [data-act="${name}"]`) || $('.cb-screen .is-on .cb-main-go') || nodes.find(n => n.dataset.node === screen))?.focus({ preventScroll: true });
  }

  root.addEventListener('click', event => {
    const hit = event.target.closest('button');
    if (!hit) return;
    if (hit.dataset.act) act(hit.dataset.act);
    else if ('go' in hit.dataset || 'send' in hit.dataset) next();
    else if ('again' in hit.dataset) { jump(0, true); go.focus({ preventScroll: true }); }
    else if (hit.dataset.chapter) jump(chapters[hit.dataset.chapter][1]);
    else if (hit.dataset.biz) { biz = hit.dataset.biz; jump(0, true); }
    else if (hit.dataset.node || hit.dataset.look) look(hit.dataset.node || hit.dataset.look);
    else if ('swap' in hit.dataset) look(screen);
  });
  // Looking around never changes the story. It stops a tour that is running.
  function look(name) { if (busy) jump(step + 1); show(name); }
  $('.cb-side').addEventListener('keydown', event => {
    const seen = nodes.filter(n => n.dataset.node !== 'phone'), i = seen.indexOf(document.activeElement);
    const to = { ArrowDown: (i + 1) % seen.length, ArrowRight: (i + 1) % seen.length, ArrowUp: (i + seen.length - 1) % seen.length, ArrowLeft: (i + seen.length - 1) % seen.length, Home: 0, End: seen.length - 1 }[event.key];
    if (i < 0 || to === undefined) return;
    event.preventDefault(); look(seen[to].dataset.node); seen[to].focus();
  });
  root.addEventListener('keydown', event => { if (event.key !== 'Escape' || busy) return; if (screen === 'calendar' && ui.peek !== null) act('unpeek'); else if (screen === 'customers' && ui.person !== null) act('unperson'); });
  small.addEventListener('change', () => { if (!busy) show(rest(step)); });

  // Other parts of the site link straight to one screen.
  const linked = { email: 'inbox', crm: 'customers', sheet: 'customers', projects: 'team', notes: 'team', reports: 'home', workflows: 'flows' };
  const open = name => { if (name in linked) { jump(name === 'email' ? 1 : name === 'reports' ? 6 : 2); show(linked[name]); } };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('[data-workspace-link]');
    if (link && !event.defaultPrevented && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) open(link.dataset.workspaceLink);
  });

  jump(0, true); open(new URLSearchParams(location.search).get('tool'));
  // The floating chat button would cover the screens on a phone.
  new IntersectionObserver(([entry]) => document.documentElement.classList.toggle('board-in-view', entry.isIntersecting), { rootMargin: '-35% 0px -25% 0px' }).observe($('.cb-scene'));
})();
