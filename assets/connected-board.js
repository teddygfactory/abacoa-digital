// A sample workspace you can make your own: a company name, the tools it uses, and one customer's visit to play through.
// The sample businesses live in connected-board-data.js. Everything is made up and nothing is sent anywhere.
(() => {
  const root = document.getElementById('app-workbench');
  const businesses = window.connectedBoardData, stack = window.connectedBoardStack, photos = window.connectedBoardPhotos, rules = window.connectedBoardRules, sheets = window.connectedBoardSheet;
  if (!root || !businesses || !stack || !photos || !rules || !sheets) return;

  const tools = {
    home: ['Dashboard', '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'],
    inbox: ['Mail', '<path d="M4 5h16v14H4z"/><path d="m4 7 8 6 8-6"/>'],
    calendar: ['Calendar', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>'],
    team: ['Team chat', '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>'],
    customers: ['Customers', '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.7-4 3.3-6 7-6s6.3 2 7 6"/>'],
    sheet: ['Sheet', '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M4 14.7h16M10 9.5V20"/>'],
    invoices: ['Payments', '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8h5M9.5 12h5"/>'],
    flows: ['Workflows', '<circle cx="6" cy="6" r="2.6"/><circle cx="18" cy="12" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.6 6H12a3 3 0 0 1 3 3v3M8.6 18H12a3 3 0 0 0 3-3v-3"/>']
  };
  const keys = Object.keys(tools);
  // The apps each screen borrows its habits from. Names only: these are other companies' products.
  const { slots, colors, questions } = stack;
  const mark = name => name.split(' and ').map(n => `<i class="cb-mark" style="--c:${colors[n]}">${n[0]}</i>`).join('');
  const setup = { name: '', suite: 'both', chat: 'teams', crm: 'notion', phone: 'quo', book: 'calendly', pay: 'stripe', books: 'quickbooks', files: 'onedrive', promo: 'greviews', auto: 'zapier', device: 'laptop' };
  const picked = slot => slots[slot].apps[setup[slot]];
  const app = key => ({ inbox: setup.suite === 'ms' ? 'Outlook' : 'Gmail', calendar: setup.suite === 'google' ? 'Google Calendar' : 'Outlook', team: picked('chat'), customers: picked('crm'), sheet: setup.suite === 'ms' ? 'Excel' : 'Google Sheets', invoices: picked('pay'), books: picked('books'), book: picked('book'), text: picked('phone'), files: picked('files'), promo: picked('promo'), auto: picked('auto'), weather: 'Weather' })[{ mail: 'inbox', chat: 'team', records: 'customers', pay: 'invoices' }[key] || key] || '';
  // With both kinds of mail, the inbox and the calendar each show two accounts.
  const both = () => setup.suite === 'both', calendars = ['Google Calendar', 'Outlook'];
  const source = key => both() && key === 'inbox' ? picked('suite') : both() && key === 'calendar' ? calendars.join(' and ') : app(key);
  // What each customer app calls its list, and the two ways it shows it.
  const lists = { notion: ['Customers', 'Table', 'Board'], hubspot: ['Contacts', 'List', 'Board'], jobber: ['Clients', 'List', 'Board'], housecall: ['Customers', 'List', 'Board'], airtable: ['Customers', 'Grid', 'Kanban'], monday: ['Customers', 'Main table', 'Kanban'], salesforce: ['Accounts', 'List', 'Kanban'], servicetitan: ['Customers', 'List', 'Board'], zoho: ['Contacts', 'List', 'Kanban'], followup: ['People', 'List', 'Board'] };
  const glyphs = {
    star: '<path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7l5.6-.7z"/>', find: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    reply: '<path d="M10 6 4 12l6 6M4 12h9a7 7 0 0 1 7 6"/>', archive: '<path d="M4 5h16v4H4zM6 9v10h12V9M10 13h4"/>', flag: '<path d="M6 21V4h11l-2 4 2 4H6"/>', unread: '<path d="M4 9v10h16V9l-8-5zM4 10l8 5 8-5"/>',
    back: '<path d="m14 6-6 6 6 6"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>', play: '<path d="M8 5.5v13l10.5-6.5z"/>', photo: '<path d="M4 6h4l1.5-2h5L16 6h4v13H4z"/><circle cx="12" cy="12.5" r="3.6"/>', call: '<path d="M6 4h4l1.6 4.4-2.3 1.8a11 11 0 0 0 4.5 4.5l1.8-2.3L20 14v4a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z"/>', rain: '<path d="M7 15a4 4 0 0 1 .6-8 5.5 5.5 0 0 1 10.3 1.6A3.3 3.3 0 0 1 17 15M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', tick: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>', note: '<path d="M5 4h14v16H5zM8.5 9h7M8.5 13h5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4"/>', link: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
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
    [['invoices', b => `${b.first} has the invoice, with a way to pay.`]],
    [['invoices', () => 'Paid, and written down in the books.'], ['home', () => 'The day adds itself up.']]
  ];
  const cues = [
    b => ['You’re the customer', b.opening, 'Send the text'],
    b => ['Now you’re the owner', 'A reply is written. Nothing goes out until you send it.', 'Send the reply'],
    b => ['Back to the customer', b.turn, b.button],
    b => ['You’re the owner', b.check, 'Send the reply'],
    b => [`Now you’re ${b.crew[0][0]}`, 'The visit went well.', 'Tell the team'],
    b => ['You’re the owner', 'Look over the invoice, then send it.', 'Send the invoice'],
    b => ['Back to the customer', `${b.first} can pay right from the text.`, `Pay ${money(b.price)}`]
  ];
  const chapters = [[() => 'They write in', 0], [b => b.chapter, 2], [() => 'The job is done', 4], [() => 'They pay', 6]], last = 7;

  // ---- small helpers
  const plain = text => String(text).replace(/&(amp|lt|gt|quot);/g, (_, c) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[c]);
  const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const money = n => '$' + n.toLocaleString('en-US');
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  // First names for people, the whole name for a business.
  const call = name => /^The |Cafe|Dental|Storage|Church|Yoga|Office|Fitness/.test(name) ? name : name.split(' ')[0];
  const face = (name, tone) => `<i class="cb-face" data-tone="${tone ?? name.length % 6}">${name.split(' ').map(w => w[0]).slice(0, 2).join('')}</i>`;
  const clock = h => { const hour = Math.floor(h); return `${hour > 12 ? hour - 12 : hour}${h % 1 ? ':' + String(Math.round(h % 1 * 60)).padStart(2, '0') : ''}`; };
  const time = h => `${clock(h)} ${h >= 12 ? 'PM' : 'AM'}`;
  const exact = (h, add) => { const hour = Math.floor(h), min = Math.round(h % 1 * 60) + add; return `${hour > 12 ? hour - 12 : hour}:${String(min).padStart(2, '0')}`; };
  const cap = text => text.replace(/^./, c => c.toUpperCase());
  const press = (act, inside, cls = '', more = '') => `<button type="button" class="${cls}" data-act="${act}" ${more}>${inside}</button>`;
  const pressed = on => `aria-pressed="${Boolean(on)}"`;

  const $ = selector => root.querySelector(selector);
  const $$ = selector => [...root.querySelectorAll(selector)];
  const small = matchMedia('(max-width: 860px)'), tiny = matchMedia('(max-width: 600px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => calm.matches || document.documentElement.classList.contains('motion-paused') || document.hidden;

  let biz = 'ac', step = 0, view = 'home', screen = 'home', busy = false, run = 0, flowRun = 0, ui;
  // The business on show, with the visitor's own name, wording and calendar moves laid over the sample.
  const co = () => {
    const b = businesses[biz], rows = ui?.sheet?.rows || [], owner = (key, i) => rows.find(r => r[key] === i);
    const all = [...b.events, ...(ui?.added || []).map(e => e.length > 6 ? e : [...e, `Booked online with ${app('book')}.`])];
    // The sheet, the calendar and the customer list are one set of records, so a name or a job changed in the sheet changes here.
    const named = i => { const r = owner('person', i); return r ? esc(r.name) : b.people[i][0]; };
    const people = rows.length ? [...b.people.map((p, i) => [named(i), ...p.slice(1)]), ...rows.filter(r => r.person >= b.people.length).sort((x, y) => x.person - y.person).map(r => [esc(r.name), esc(r.need), r.extra, r.where])] : b.people;
    const mail = rows.length ? b.mail.map(m => { const i = b.people.findIndex(p => p[0] === m[0]); return i < 0 ? m : [named(i), ...m.slice(1)]; }) : b.mail;
    return { ...b, people, mail, shop: esc(setup.name || b.shop), ...ui?.words, events: all.map((e, i) => { const at = ui?.moved[i] || [e[0], e[1], e[3]], r = owner('visit', i); return [at[0], at[1], e[2], at[2], r ? esc(r.need) : e[4], ...e.slice(5)]; }) };
  };
  // Where a visitor has clicked. The story never depends on it.
  // The person whose mail is on top is still talking; one who has paid is finished.
  const sorted = b => { const asking = b.people.findIndex(p => p[0] === b.mail[0][0]); return { [bills(b).find(x => x.state === 'Paid' && x.p !== asking).p]: 2, ...(asking >= 0 && { [asking]: 0 }) }; };
  const fresh = () => ({ mail: 'story', tab: 'all', acct: '', hide: new Set(), find: '', gone: new Set(), flagged: new Set(), read: new Set(['story']), replied: new Set(), words: {}, drafts: {}, room: 0, talk: {}, typing: null, liked: new Set(['0:1']), cal: businesses[biz].view, day: 0, off: new Set(), peek: null, moved: {}, told: {}, added: [], booking: false, bookDay: 0, person: null, layout: 'table', ticked: new Set(['story:0']), notes: {}, bill: 'story', nudged: new Set(), links: [], linking: false, flow: 0, at: -1, playing: false, heard: -1, mute: new Set(), power: new Set(['0']), lane: sorted(businesses[biz]), sent: {}, shots: {}, sheet: businesses[biz].sheet ? sheets.start(businesses[biz].sheet.rows) : null, own: { when: 0, then: [0, 2], ask: true }, open: { inbox: false, team: false, invoices: false, flows: false } });

  // ---- the business as it stands at one step of the story
  const slot = (b, s) => b.visit[s >= 4 ? 1 : 0];
  const now = (b, s) => { const [d, t, h] = b.visit[1]; return s >= 5 ? [d, t + h] : s >= 3 ? [0, 16.2] : [0, 8.7]; };
  const today = (b, s) => now(b, s)[0];
  const past = (b, s, e) => { const [d, t] = now(b, s); return e[0] < d || e[0] === d && e[1] + e[2] <= t; };
  const visit = (b, s) => [...slot(b, s), 0, b.job, -1];
  const booked = (b, s) => (s >= 2 ? [...b.events, visit(b, s)] : [...b.events]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const who = (b, i) => i < 0 ? [b.full, b.job, b.extra, b.where] : b.people[i];
  const short = e => `${days[e[0]].slice(0, 3)} ${time(e[1])}`;
  const mine = (b, s) => ['', 'New request', `Booked, ${short(slot(b, 0))}`, 'Wants a change', `Booked, ${short(slot(b, 4))}`, 'Visit done', 'Invoice sent', 'Paid'][s];
  const state = (b, s, i) => { if (i < 0) return mine(b, s); const next = b.events.find(e => e[5] === i && !past(b, s, e)); return next ? `Booked, ${short(next)}` : b.events.some(e => e[5] === i) ? 'Visit done' : lead(i) ? lead(i).status === 'Not a fit' ? 'Not a fit' : 'New request' : 'Quote sent'; };
  // Someone who first came in through the sheet, rather than one of the sample customers.
  const lead = i => i >= businesses[biz].people.length ? ui.sheet?.rows.find(r => r.person === i) : null;
  const badge = text => `<span class="cb-state" data-state="${/Paid|done|sent/i.test(text) ? 'ok' : /Booked/.test(text) ? 'set' : 'open'}">${text}</span>`;
  const bills = b => [2, 4, 3, 0].map((p, i) => ({ p, no: 1047 - i, total: b.price + [-40, 95, 180, 20][i], state: ['Paid', 'Paid', 'Due Friday', 'Paid'][i] }));
  const stamp = b => { const [d, t, h] = b.visit[1]; return [days[d].slice(0, 3), exact(t + h, 1), exact(t + h, 6), exact(t + h, 9)]; };

  // The picture that goes with a message: the customer's when they first write, the crew's when the work is done.
  const snap = (b, at) => { const n = b.snap[at === 1 ? 0 : at === 6 ? 1 : 2]; return n === undefined || n === null ? '' : press(`view:story:${n}`, photos(biz, n), 'cb-pic', `aria-label="Open the sample picture, ${b.files[n]}"`); };

  // ---- mail
  const thread = (b, s) => { const [day, , sent] = stamp(b); return [[1, 'in', b.ask, 'Mon 8:42 AM'], [2, 'out', b.r1, 'Mon 8:44 AM'], [3, 'in', b.ask2, 'Mon 4:10 PM'], [4, 'out', b.r2, 'Mon 4:12 PM'], [6, 'out', `${b.bill} <u>Invoice 1048, ${money(b.price)}</u>`, `${day} ${sent} PM`]].filter(m => m[0] <= s); };
  const via = (b, i) => b.mail[i][5] === 'Text' ? app('text') : both() ? ['Gmail', 'Outlook'][b.mail.slice(0, i).filter(m => m[5] !== 'Text').length % 2] : app('inbox');
  const letters = (b, s) => [...(s ? [{ id: 'story', from: b.full, subject: b.job, text: thread(b, s).at(-1)[2].replace(/<.*/, ''), when: s < 3 ? '8:42 AM' : s < 6 ? '4:10 PM' : stamp(b)[0], group: 'Today', by: 'Text', via: app('text'), unread: s === 1 || s === 3 }] : []),
    ...b.mail.map((m, i) => ({ id: String(i), from: m[0], subject: m[1], text: m[2].replace(/\|/g, ' '), when: m[3], group: m[4], by: m[5], via: via(b, i), brief: m[6], reply: ui.drafts[i] ?? m[7], unread: i < 2 && !ui.read.has(String(i)) }))];
  const mailList = (b, s) => { const find = ui.find.toLowerCase(); return letters(b, s).filter(m => (ui.tab === 'gone') === ui.gone.has(m.id) && (!ui.acct || m.via === ui.acct) && (ui.tab !== 'unread' || m.unread) && (ui.tab !== 'flagged' || ui.flagged.has(m.id)) && (!find || `${m.from} ${m.subject} ${m.text}`.toLowerCase().includes(find))); };
  function mailRows(b, s) {
    const list = mailList(b, s);
    return ['Today', 'Last week'].map(group => { const g = list.filter(m => m.group === group); return g.length ? `<h4>${group}</h4>` + g.map(m => press('mail:' + m.id, `<span class="cb-who">${face(m.from)}${both() || m.by === 'Text' ? mark(m.via) : ''}</span><span><b>${m.from}</b><time>${m.when}</time><strong>${m.subject}</strong><small>${m.text}</small></span>${ui.flagged.has(m.id) ? icon(setup.suite === 'google' ? glyphs.star : glyphs.flag) : ''}`, `cb-mail${m.id === ui.mail ? ' is-on' : ''}${m.unread ? ' is-unread' : ''}`, m.id === ui.mail ? 'aria-current="true"' : '')).join('') : ''; }).join('') || `<p class="cb-none">${ui.find ? 'No mail matches that.' : 'Nothing here.'}</p>`;
  }
  function inbox(b, s) {
    const ms = setup.suite !== 'google', all = letters(b, s), writing = ui.mail === 'new';
    const open = writing ? null : all.find(m => m.id === ui.mail && ui.gone.has(m.id) === (ui.tab === 'gone')) || mailList(b, s)[0];
    if (open) ui.mail = open.id;
    const story = open?.id === 'story', draft = story ? s === 1 ? b.r1 : s === 3 ? b.r2 : '' : open && !ui.replied.has(open.id) ? open.reply : '';
    const brief = story ? s === 1 ? b.short[0] : s === 3 ? b.short[1] : '' : open?.brief;
    const note = (from, to, when, text, cls = '', pic = '') => `<article class="${cls}"><header>${face(from, from === b.shop ? 4 : undefined)}<span><b>${from}</b><small>To ${to}</small></span><time>${when}</time></header><div>${text.split('|').map(p => `<p>${p}</p>`).join('')}${pic}</div></article>`;
    const body = !open ? '' : story ? thread(b, s).map(m => m[1] === 'in' ? note(b.full, b.shop, m[3], m[2], m[0] === s ? 'is-fresh' : '', snap(b, m[0])) : note(b.shop, b.first, m[3], m[2], 'is-ours' + (m[0] === s ? ' is-fresh' : ''), snap(b, m[0]))).reverse().join('')
      : (ui.replied.has(open.id) ? note(b.shop, open.from, 'Just now', open.reply, 'is-ours is-fresh') : '') + note(open.from, b.shop, open.when, b.mail[open.id][2]);
    const tabs = [['all', ms ? 'Inbox' : 'Primary'], ['unread', 'Unread'], ['flagged', ms ? 'Flagged' : 'Starred'], ['gone', icon(glyphs.archive) + '<span>Archive</span>']];
    const right = writing ? `<form class="cb-new" data-form="mail"><h3>New message</h3>${both() ? `<label>From<select name="from"><option>Gmail</option><option>Outlook</option></select></label>` : ''}<label>To<select name="to">${[...(s ? [b.full] : []), ...b.people.map(p => p[0])].map(n => `<option>${n}</option>`).join('')}</select></label><label>Message<textarea name="text" rows="4" maxlength="400" required placeholder="Write anything you like"></textarea></label><button class="cb-main-go">Send</button></form>`
      : open ? `<div class="cb-subject"><h3>${open.subject}</h3><i>${mark(open.via)}${open.by === 'Website form' ? 'Website form' : open.via}</i></div>${brief && draft ? `<p class="cb-brief"><b>In short</b>${brief}</p>` : ''}<div class="cb-letters">${body}</div>${draft ? `<div class="cb-draft"><small>${icon(glyphs.reply)}Reply to ${open.from}<em>Draft<span>, change anything</span></em></small><textarea rows="2" maxlength="300" aria-label="Reply to ${open.from}" data-write="${story ? s === 1 ? 'r1' : 'r2' : 'mail:' + open.id}">${draft}</textarea>${story ? '<button type="button" class="cb-main-go" data-send>Send</button>' : press('reply', 'Send', 'cb-main-go')}</div>` : ''}` : '<p class="cb-none">Pick a message to read it.</p>';
    return `<div class="cb-split cb-outlook${ui.open.inbox ? ' is-reading' : ''}"><div class="cb-pane"><div class="cb-find">${press('new', icon(ms ? glyphs.plus : glyphs.write) + (ms ? 'New mail' : 'Compose'), 'cb-main-go')}<label>${icon(glyphs.find)}<input type="search" data-find aria-label="Search mail" placeholder="Search" value="${esc(ui.find)}"></label></div>${both() ? `<div class="cb-accts" role="group" aria-label="Which inbox">${['', 'Gmail', 'Outlook', app('text')].map(n => press('acct:' + n, n ? mark(n) + `<span>${n}</span>` : 'All', '', `${pressed(ui.acct === n)} title="${n || 'Everything'}"`)).join('')}</div>` : ''}<div class="cb-tabs" role="group" aria-label="Show">${tabs.map(t => press('tab:' + t[0], t[1], '', pressed(ui.tab === t[0]))).join('')}</div><div class="cb-mails">${mailRows(b, s)}</div></div>
      <div class="cb-read"><div class="cb-tools">${press('back:inbox', icon(glyphs.back) + 'Inbox', 'cb-back')}${open ? press('archive', icon(glyphs.archive) + `<span>${ui.gone.has(open.id) ? 'Move back' : 'Archive'}</span>`, '', story ? 'disabled' : '') + press('flag', icon(ms ? glyphs.flag : glyphs.star) + `<span>${ms ? 'Flag' : 'Star'}</span>`, '', pressed(ui.flagged.has(open.id))) + press('unread', icon(glyphs.unread) + '<span>Mark unread</span>', '', story ? 'disabled' : '') : ''}</div>${right}</div></div>`;
  }

  // ---- calendar
  function calendar(b, s) {
    const box = (e, id, cls = '', tail = '') => press('event:' + id, `<b>${e[4]}</b><span>${who(b, e[5])[0]}</span><small>${tail || time(e[1])}</small>`, `cb-event ${cls}${e[2] <= 1 ? ' is-brief' : ''}`, `data-tone="${e[3]}" data-day="${e[0]}" data-src="${id === 'story' ? 1 : id % 2}" style="--d:${e[0]};--t:${e[1] - b.from};--h:${e[2]};--c:${e[3]}"`);
    const [d0, t0, h0] = b.visit[1];
    const month = Array.from({ length: 30 }, (_, i) => { const n = i + 1, d = n - 8; return d >= 0 && d < 5 ? press('day:' + d, n, '', `aria-label="${days[d]}, June ${n}"`) : `<span>${n}</span>`; }).join('');
    return `<div class="cb-cal"><div class="cb-tools">${press('today', 'Today')}<h3 data-range></h3><div class="cb-tabs" role="group" aria-label="View">${press('cal:day', 'Day')}${press('cal:week', 'Work week')}</div>${press('book', mark(app('book')) + '<span>Booking page</span>', 'cb-book-go', 'aria-label="Booking page"')}</div>
      <aside><b>June 2026</b><div class="cb-month">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<i>${d}</i>`).join('')}${month}</div>${both() ? `<b>Accounts</b><div class="cb-srcs">${calendars.map((n, i) => press('src:' + i, `${mark(n)}<span>${n}</span><u>${icon(glyphs.tick)}</u>`)).join('')}</div>` : ''}<b>${b.seat ? cap(b.seat) + 's' : 'Team'}</b>${b.crew.map((c, i) => press('crew:' + i, `<u>${icon(glyphs.tick)}</u>${c[0]}`, 'cb-crew', `data-tone="${i}"`)).join('')}</aside>
      <div class="cb-sheet"><div class="cb-days">${days.map((d, i) => press('day:' + i, `<span>${d.slice(0, 3)}</span><b>${8 + i}</b>`, '', `aria-label="${d}, June ${8 + i}"`)).join('')}${b.crew.map((c, i) => `<span class="cb-lane-name" data-tone="${i}">${c[0]}</span>`).join('')}</div>
      <div class="cb-grid">${Array.from({ length: 8 }, (_, i) => `<small style="--t:${i}">${time(b.from + i)}</small>`).join('')}<div class="cb-lanes">${b.events.map((e, i) => box(e, i, 'is-loose' + (ui.moved[i] ? ' is-late' : ''))).join('')}<p class="cb-event cb-hold" data-day="${d0}" style="--d:${d0};--t:${t0 - b.from};--h:${h0};--c:0"><b>Held for ${b.first}</b></p>${box(visit(b, s), 'story', 'cb-visit')}<hr></div></div></div><div class="cb-agenda"></div><div class="cb-peek" hidden></div><div class="cb-booker" role="group" aria-label="Sample booking page" hidden></div></div>`;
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
    box.querySelectorAll('.cb-lanes [data-day]').forEach(e => { const lane = e.style.getPropertyValue('--c'); e.classList.toggle('is-away', day && +e.dataset.day !== ui.day || lane !== '' && ui.off.has(+lane) || both() && ui.hide.has(e.dataset.src)); });
    // Two people can be busy at the same hour, so the week shows those visits next to each other.
    const drawn = [...b.events.map((e, i) => [e, box.querySelector(`.cb-lanes [data-act="event:${i}"]`)]), ...(s ? [[visit(b, s), el]] : []), ...(s === 3 ? [[[...b.visit[1], 0], box.querySelector('.cb-hold')]] : [])];
    rules.sideBySide(drawn.map(x => x[0])).forEach(([place, count], i) => { const node = drawn[i][1]; node.classList.toggle('is-shared', count > 1); node.classList.toggle('is-tight', count > 2); node.style.setProperty('--i', place); node.style.setProperty('--n', count); });
    box.querySelectorAll('[data-act^="src:"]').forEach((el, i) => el.setAttribute('aria-pressed', String(!ui.hide.has(String(i)))));
    box.querySelectorAll('[data-act^="day:"]').forEach(el => { const i = +el.dataset.act.slice(4); el.classList.toggle('is-today', i === nd); el.setAttribute('aria-pressed', String(day && i === ui.day)); });
    box.querySelectorAll('[data-act^="cal:"]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.act === 'cal:' + ui.cal)));
    box.querySelectorAll('.cb-crew').forEach((el, i) => el.setAttribute('aria-pressed', String(!ui.off.has(i))));
    // On a phone the grid gives way to one day at a time.
    const list = booked(b, s).filter(e => e[0] === ui.day), free = openTimes(b, ui.day).length;
    box.querySelector('.cb-agenda').innerHTML = `<div class="cb-strip">${days.map((n, i) => press('day:' + i, `<span>${n.slice(0, 3)}</span><b>${8 + i}</b><i>${'<u></u>'.repeat(Math.min(3, booked(b, s).filter(e => e[0] === i).length))}</i>`, i === nd ? 'is-today' : '', `${pressed(i === ui.day)} aria-label="${n}, June ${8 + i}"`)).join('')}</div><h3>${days[ui.day]}</h3><div class="cb-day-list">${list.map(e => press('event:' + (e[5] < 0 ? 'story' : b.events.indexOf(e)), `<time>${time(e[1])}<small>${e[2] === 1 ? '1 hour' : e[2] + ' hours'}</small></time><span><b>${e[4]}</b><small>${who(b, e[5])[0]}, with ${b.crew[e[3]][0]}</small></span>${past(b, s, e) ? icon(glyphs.tick) : ''}`, e[5] < 0 ? 'is-fresh' : '', `data-tone="${e[3]}"`)).join('') || '<p class="cb-none">Nothing booked.</p>'}</div>${free ? press('book:' + ui.day, `${icon(glyphs.plus)}${free} open ${free === 1 ? 'hour' : 'hours'}. Book one`, 'cb-open-go') : ''}`;
    const booker = box.querySelector('.cb-booker');
    booker.hidden = !ui.booking;
    if (ui.booking) booker.innerHTML = `<header><i class="cb-face" data-tone="4">${esc((setup.name || b.shop)[0].toUpperCase())}</i><span><b>Book with ${b.shop}</b><small>What your customers see. Pick a time as if you were one.</small></span>${press('unbook', icon(glyphs.close), '', 'aria-label="Close"')}</header><div class="cb-book-days">${days.map((n, i) => press('bookday:' + i, `<span>${n.slice(0, 3)}</span><b>${8 + i}</b>`, '', `${pressed(i === ui.bookDay)} aria-label="${n}, June ${8 + i}"${openTimes(b, i).length ? '' : ' disabled'}`)).join('')}</div><div class="cb-times">${openTimes(b, ui.bookDay).map(([t]) => press('take:' + t, time(t))).join('') || '<p class="cb-none">Nothing open that day.</p>'}</div><small class="cb-by">${mark(app('book'))}${app('book')}</small>`;
    const peek = box.querySelector('.cb-peek'), id = ui.peek;
    peek.hidden = id === null || id === 'story' && !s;
    if (peek.hidden) { peek.innerHTML = ''; return; }
    const e = id === 'story' ? visit(b, s) : b.events[id], person = who(b, e[5]), over = past(b, s, e), told = ui.told[id], moved = ui.moved[id];
    const text = `“Hi ${call(person[0])}, your new time is ${days[e[0]]} at ${time(e[1])} with ${b.crew[e[3]][0]}. Does that work?”`;
    peek.dataset.tone = e[3]; peek.classList.toggle('is-left', day ? e[3] === 2 : e[0] > 2);
    peek.innerHTML = `<header><b>${e[4]}</b>${press('unpeek', icon(glyphs.close), '', 'aria-label="Close"')}</header><p>${icon(glyphs.clock)}${days[e[0]]}, ${time(e[1])} to ${time(e[1] + e[2])}</p><p>${icon(glyphs.pin)}${person[3]}</p><p>${icon(glyphs.person)}${b.crew[e[3]].join(', ')}</p><p>${icon(glyphs.note)}${id === 'story' ? b.prep.replace(/^(Got it|Lovely)\. /, '') : e[6]}</p>
      ${told ? `<ol class="cb-ticks">${[both() ? 'Both calendars have the new time' : `${app('calendar')} has the new time`, `${person[0]} got a text`, `${b.crew[e[3]][0]} got a message in ${app('chat')}`].map((t, i) => `<li class="${told > i ? 'is-done' : ''}">${icon(glyphs.tick)}${t}</li>`).join('')}</ol>` : id !== 'story' && moved ? `<small>${text}</small>${press('tell:' + id, 'Let them know', 'cb-main-go')}` : id !== 'story' && !over ? `<div class="cb-two">${press('late:' + id, '30 minutes later', 'cb-main-go')}${press('free:' + id, 'Next free time', 'cb-plain')}</div>` : ''}${press('person:' + (e[5] < 0 ? 'story' : e[5]), 'See the customer', 'cb-plain')}`;
  }

  // ---- team chat
  function team(b, s) {
    const lead = b.crew[0][0], crew = b.crew.map(c => c[0]), [day, done] = stamp(b);
    const job = when => `<span class="cb-job"><b>${b.job}</b><span>${b.full}, ${b.where}</span><span>${when}</span></span>`;
    const at = v => `${days[v[0]]}, ${time(v[1])} to ${time(v[1] + v[2])}`;
    const story = [[0, crew[1], '7:52 AM', `Morning. ${b.crew[b.events[0][3]][0]} starts with ${b.people[b.events[0][5]][0]} at ${clock(b.events[0][1])}.`], [0, lead, '7:55 AM', 'On my way in.'], [2, 'Schedule', '8:44 AM', `New visit for ${lead}.` + job(at(slot(b, 0)))], [2, lead, '8:46 AM', b.prep], [4, 'Schedule', '4:12 PM', b.told + job(`<s>${at(slot(b, 0))}</s><br>${at(slot(b, 4))}`)], [5, lead, `${day} ${done} PM`, b.done]].filter(m => m[0] <= s);
    const said = b.rooms.map((r, i) => [...(i ? r[1].map(m => [0, crew[m[0]], m[1], m[2]]) : story), ...(ui.talk[i] || [])]);
    const room = ui.room, slack = setup.chat === 'slack', named = i => slack ? '# ' + b.rooms[i][0].toLowerCase().replace(/ /g, '-') : b.rooms[i][0];
    const draft = room === 0 ? s === 4 ? b.done : '' : ui.talk[room] ? '' : b.rooms[room][2];
    const heads = { teams: ['Chats', 'People'], slack: [b.shop, 'Direct messages'], gchat: ['Spaces', 'Direct messages'] }[setup.chat];
    const like = n => { const on = ui.liked.has(`${room}:${n}`); return press(`like:${room}:${n}`, `👍${on ? ' 1' : ''}`, 'cb-like', `${pressed(on)} aria-label="Thumbs up"`); };
    const bubble = (m, n, list) => `<li class="${m[1] === 'You' ? 'is-you' : m[1] === 'Schedule' ? 'is-tool' : ''}${m[0] && m[0] === s || n === list.length - 1 && ui.talk[room] ? ' is-fresh' : ''}">${m[1] === 'You' ? face('You', 4) : m[1] === 'Schedule' ? `<i class="cb-face cb-bot">${icon(tools.calendar[1])}</i>` : face(m[1], crew.indexOf(m[1]) + 1)}<span><small><b>${m[1]}</b>${m[2]}</small><span class="cb-bubble">${m[3]}</span>${like(n)}</span></li>`;
    return `<div class="cb-split cb-chats${ui.open.team ? ' is-reading' : ''}"><div class="cb-pane"><h4>${heads[0]}</h4>${b.rooms.map((r, i) => { const m = said[i].at(-1); return press('room:' + i, `<i class="cb-face" data-tone="${i + 2}">${r[0][0]}</i><span><b>${named(i)}</b><time>${/^[A-Z]/.test(m[2]) ? m[2].split(' ')[0] : m[2]}</time><small>${m[1]}: ${m[3].replace(/<.*/, '')}</small></span>`, `cb-mail${i === room ? ' is-on' : ''}`, i === room ? 'aria-current="true"' : ''); }).join('')}<h4>${heads[1]}</h4>${b.crew.map((c, i) => press('at:' + i, `${face(c[0], i + 1)}<span><b>${c[0]}</b><small>${c[1]}</small></span>`, 'cb-mate', `aria-label="Mention ${c[0]}"`)).join('')}</div>
      <div class="cb-read"><header class="cb-room">${press('back:team', icon(glyphs.back) + 'Chats', 'cb-back')}<b>${named(room)}</b><span>${crew.map((c, i) => face(c, i + 1)).join('')}</span></header><ol class="cb-say">${said[room].map(bubble).join('')}${ui.typing?.[0] === room ? `<li>${face(ui.typing[1], crew.indexOf(ui.typing[1]) + 1)}<span><span class="cb-bubble is-typing"><i></i><i></i><i></i></span></span></li>` : ''}</ol>
      <form class="cb-compose${draft ? ' is-draft' : ''}" data-form="chat"><textarea name="text" rows="1" maxlength="200" aria-label="Message ${b.rooms[room][0]}" placeholder="${slack ? 'Message ' + named(room) : 'Type a message'}"${room === 0 && draft ? ' data-write="done"' : ''}>${draft}</textarea>${room === 0 && draft ? '<button type="button" class="cb-main-go" data-send>Send</button>' : '<button class="cb-main-go">Send</button>'}</form></div></div>`;
  }
  // Short sample answers, picked by what the visitor typed.
  function answer(text) {
    return /thank|great|nice|good (job|work)/i.test(text) ? 'Anytime. Happy to help.' : /late|behind|traffic/i.test(text) ? 'No problem. I’ll let the next one know.' : /\?/.test(text) ? 'Let me check and get right back to you.' : /^(hi|hey|hello|morning)/i.test(text) ? 'Hey! What’s up?' : 'Got it. I’m on it.';
  }

  // ---- customers
  const stages = ['Talking', 'Booked', 'Finished'];
  function customers(b, s) {
    const rows = [...(s ? [-1] : []), ...b.people.keys()], open = ui.person === 'story' ? (s ? -1 : null) : ui.person;
    const key = i => i < 0 ? 'story' : i, board = ui.layout === 'board', names = lists[setup.crm];
    const row = i => { const p = who(b, i); return `<tr class="${i < 0 ? 'is-fresh' : ''}${i === open ? ' is-on' : ''}"><td>${press('person:' + key(i), face(p[0]) + `<b>${p[0]}</b>`)}</td><td>${p[1]}</td><td>${p[2]}</td><td>${status(i)}</td></tr>`; };
    const natural = i => [/request|change|Quote/, /Booked/, /./].findIndex(test => test.test(state(b, s, i))), stage = i => ui.lane[key(i)] ?? natural(i);
    const status = i => badge(stage(i) === natural(i) ? state(b, s, i) : ['Needs a reply', 'Booked', 'All done'][stage(i)]);
    const lanes = stages.map((name, n) => [name, rows.filter(i => stage(i) === n)]);
    let card = '';
    if (open !== null) {
      const p = who(b, open), i = b.mail.findIndex(m => m[0] === p[0]), bill = bills(b).find(x => x.p === open);
      const texts = ui.sent[key(open)] || [], shots = ui.shots[key(open)] || new Set(), first = call(p[0]);
      const log = [...texts.map(t => ['Now', t[0] === 'me' ? `You: ${t[1]}` : `${first}: ${t[1]}`, 'write:', 'text']).reverse(), ...(open < 0 ? [['Mon', 'Sent a text', 'mail:story', 'mail'], ...(s >= 2 ? [[short(slot(b, s)), `${b.job} with ${b.crew[0][0]}`, 'event:story', 'calendar']] : []), ...(s >= 5 ? [[stamp(b)[0], `Invoice 1048, ${money(b.price)}`, 'bill:story', 'pay']] : [])] : [...(i >= 0 ? [[b.mail[i][3], b.mail[i][1], 'mail:' + i, 'mail']] : []), ...b.events.map((e, n) => [e, n]).filter(x => x[0][5] === open).map(([e, n]) => [short(e), `${e[4]} with ${b.crew[e[3]][0]}`, 'event:' + n, 'calendar']), ...(lead(open)?.call ? [[lead(open).at, `Missed call from ${lead(open).number}`, 'go:sheet', 'text']] : []), ...(bill ? [['June 5', `Invoice ${bill.no}, ${money(bill.total)}`, 'bill:' + bill.no, 'pay']] : [])])];
      card = `<div class="cb-card"><header><span><b>${p[0]}</b><small>${p[3]}</small></span>${press('unperson', icon(glyphs.close), '', 'aria-label="Close"')}</header><dl><dt>${b.cols[0]}</dt><dd>${p[1]}</dd><dt>${b.cols[1]}</dt><dd>${p[2]}</dd><dt>Status</dt><dd>${status(open)}</dd></dl>
        <div class="cb-stage-pick" role="group" aria-label="Stage">${stages.map((n, i) => press(`stage:${key(open)}:${i}`, n, '', pressed(stage(open) === i))).join('')}</div>
        <form class="cb-quick-text" data-form="text">${mark(app('text'))}<input name="text" maxlength="160" autocomplete="off" aria-label="Text ${p[0]}" placeholder="Text ${first}"><button class="cb-main-go">Send</button></form>
        <h4>To do</h4>${b.todo.map((t, n) => press(`tick:${key(open)}:${n}`, `<u>${icon(glyphs.tick)}</u><span>${t}</span>`, 'cb-todo', pressed(ui.ticked.has(`${key(open)}:${n}`)))).join('')}<h4>Files in ${app('files')}</h4><div class="cb-shots">${b.files.map((n, i) => press(`view:${key(open)}:${i}`, `<i data-shot>${photos(biz, i)}</i>${n}${shots.has(i) ? `<u>${icon(glyphs.tick)}</u>` : ''}`, shots.has(i) ? 'is-shared' : '', `aria-label="Open ${n}${shots.has(i) ? ', shared' : ''}"`)).join('')}</div>${shots.size ? `<small class="cb-shared">${shots.size} shared with ${first}</small>` : ''}<h4>Everything so far</h4>${log.map(l => press(l[2], `${mark(app(l[3]))}<span>${l[1]}</span><time>${l[0]}</time>`, 'cb-log')).join('')}<label class="cb-jot">Notes<textarea rows="2" maxlength="300" data-write="note:${key(open)}" placeholder="Write a note for next time">${ui.notes[key(open)] || ''}</textarea></label></div>`;
    }
    return `<div class="cb-page"><header><h3>${names[0]}</h3><div class="cb-tabs" role="group" aria-label="Layout">${press('layout:table', names[1], '', pressed(!board))}${press('layout:board', names[2], '', pressed(board))}</div><span>${(s ? 128 : 127) + b.people.length - businesses[biz].people.length} people</span></header>${board ? `<div class="cb-lanes3">${lanes.map((l, n) => `<div data-lane="${n}"><h4>${l[0]} <i>${l[1].length}</i></h4>${l[1].map(i => press('person:' + key(i), `<b>${who(b, i)[0]}</b><small>${who(b, i)[1]}</small>${status(i)}`, 'is-card')).join('')}</div>`).join('')}</div>` : `<table><thead><tr><th>Name</th><th>${b.cols[0]}</th><th>${b.cols[1]}</th><th>Status</th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`}${card}</div>`;
  }

  // ---- payments
  function invoices(b, s) {
    const [d] = b.visit[1], paid = s >= 7;
    const all = [...ui.links.map((l, i) => ({ id: 'link' + i, no: 1049 + i, ...l, date: `June ${8 + today(b, s)}` })).reverse(), ...(s >= 5 ? [{ id: 'story', no: 1048, p: -1, total: b.price, state: paid ? 'Paid' : s === 6 ? 'Sent' : 'Ready to check', lines: b.lines, date: `June ${8 + d}` }] : []), ...bills(b).map(x => ({ ...x, id: String(x.no), state: ui.nudged.has(String(x.no)) ? 'Reminder sent' : x.state, lines: [[b.people[x.p][1], x.total]], date: 'June 5' }))];
    const x = all.find(i => i.id === ui.bill) || all[0], p = who(b, x.p), sum = list => list.reduce((n, i) => n + i.total, 0);
    const got = sum(all.filter(i => i.state === 'Paid')), due = sum(all.filter(i => i.state !== 'Paid')), line = [0, .16, .16, .4, .52, .52, 1].map((v, i) => [i * 40, 42 - v * 36 * Math.min(1, got / (b.price * 6))]);
    const right = ui.linking ? `<form class="cb-new" data-form="link"><h3>New payment link</h3><label>Who is it for?<select name="to">${b.people.map((n, i) => `<option value="${i}">${n[0]}</option>`).join('')}</select></label><label>Amount in dollars<input name="total" type="number" min="1" max="9999" step="1" value="95" required></label><p>They get a text with a secure page to pay on.</p><button class="cb-main-go">Send the link</button></form>`
      : `<div class="cb-desk-go">${press('back:invoices', icon(glyphs.back) + 'All payments', 'cb-back')}${badge(x.state)}${x.state === 'Paid' ? `<span class="cb-books">${mark(app('books'))}In ${app('books')}</span>` : ''}${x.id === 'story' && s === 5 ? '<button type="button" class="cb-main-go" data-send>Send invoice</button>' : /Due/.test(x.state) ? press('nudge', 'Send a reminder', 'cb-main-go') : ''}</div>
      <div class="cb-paper${x.id === 'story' && s === 5 ? ' is-fresh' : ''}"><header><b>${b.shop}</b><span>Invoice ${x.no}<small>${x.date}, 2026</small></span></header><p><small>Bill to</small>${p[0]}<br>${/chair|table/.test(p[3]) ? 'Jupiter' : p[3]}</p><table><tbody>${x.lines.map(l => `<tr><td>${l[0]}</td><td>${money(l[1])}.00</td></tr>`).join('')}</tbody><tfoot><tr><td>${x.state === 'Paid' ? 'Paid' : 'Total'}</td><td>${money(x.total)}.00</td></tr></tfoot></table><p class="cb-thanks">${x.state === 'Paid' ? 'Visa ending 4242. ' : ''}Thank you for your business.</p></div>`;
    return `<div class="cb-money"><header><div><small>Paid in June</small><b class="${paid && s === 7 ? 'is-fresh' : ''}">${money(got)}</b></div><svg viewBox="0 0 240 46" preserveAspectRatio="none" aria-hidden="true"><path d="M${line.map(q => q.join(' ')).join('L')}"/></svg><div><small>Still to come</small><b>${money(due)}</b></div>${press('link', icon(glyphs.plus) + 'Payment link', 'cb-main-go')}</header>
      <div class="cb-split cb-bills${ui.open.invoices ? ' is-reading' : ''}"><div class="cb-pane">${all.map(i => press('bill:' + i.id, `<span><b>${money(i.total)}</b>${badge(i.state)}<small>${who(b, i.p)[0]}</small><time>${i.date}</time></span>`, `cb-mail${i === x && !ui.linking ? ' is-on' : ''}`, i === x && !ui.linking ? 'aria-current="true"' : '')).join('')}</div><div class="cb-desk">${right}</div></div></div>`;
  }

  // ---- workflows: a map of the steps, and under it what each step looks like in the app that does it
  const own = {
    when: [['A text or call comes in', 'A new customer needs help.', 'text'], ['Someone fills in the website form', 'Name, address and what they need.', 'mail'], ['Someone books online', 'They picked an open time.', 'book'], ['A payment lands', 'Paid by card, right on time.', 'pay'], ['A job is marked done', 'The crew says it went well.', 'chat'], ['Photos are added', 'Before and after, from the job.', 'files'], ['Rain is on the way', 'Thursday morning looks wet.', 'weather'], ['Every Friday at 4', 'Time to wrap up the week.', 'calendar'], ['Something changes in another app', 'A new row, form or file.', 'auto']],
    then: [['Text the customer', '“Thanks for reaching out. We’ll take it from here.”', 'text'], ['Put it on the calendar', 'In the next open spot that fits.', 'calendar'], ['Tell the team', 'The right people see it, once.', 'chat'], ['Update the customer page', 'Everything in one place for next time.', 'records'], ['Send a payment link', 'They can pay from their phone.', 'pay'], ['Email me a summary', 'One short list, no digging.', 'mail'], ['Save the photos', 'Sorted by customer and date.', 'files'], ['Ask how it went', '“How did we do? We’d love to hear from you.”', 'text'], ['Add it to the books', 'Ready for your bookkeeper.', 'books'], ['Ask for a review', '“Thanks for having us. Would you leave us a short review?”', 'promo']]
  };
  const usual = { in: 'text', look: 'records', write: 'text', send: 'calendar' };
  // Each step as [kind, title, detail, tool]. The owner's step keeps its button label instead of a tool.
  const flowSteps = b => { if (ui.flow !== 'own') return b.flows[ui.flow][2].map(s => s[0] === 'ask' ? s : [s[0], s[1], s[2], s[3] || usual[s[0]]]); const { when, then, ask } = ui.own, [t, d, a] = own.when[when]; return [['in', t, d, a], ...(ask ? [['ask', 'You take a look', 'Nothing goes out until you say so.', 'Looks good']] : []), ...then.map(i => ['send', ...own.then[i]])]; };
  const quote = text => text.match(/“(.+)”/)?.[1];
  // A small picture of the step, drawn the way that app would show it.
  function scene(b, [kind, title, text, tool]) {
    const said = quote(text), lead = b.crew[0][0], people = b.people.slice(0, 3), line = `<p class="cb-tell"><b>${title}</b>${said || tool === 'chat' || tool === 'text' ? '' : text}</p>`;
    if (tool === 'text') return said ? `<div class="cb-mini is-text"><p class="${kind === 'in' ? 'is-in' : 'is-out'}">${said}</p><small>${kind === 'in' ? 'Just now' : 'Ready to send'}</small></div>${line}` : `<div class="cb-mini is-ring"><i>${icon(glyphs.call)}</i><b>${text}</b></div>${line}`;
    if (tool === 'promo') return `<div class="cb-mini is-stars"><span>${icon(glyphs.star).repeat(5)}</span><p>${said || text}</p></div>${line}`;
    if (tool === 'auto') return `<div class="cb-mini is-link">${['records', 'auto', 'chat'].map(k => mark(app(k))).join('<u></u>')}</div>${line}`;
    if (tool === 'mail') return `<div class="cb-mini is-letter"><small>${kind === 'in' ? 'From your website' : 'To the point'}</small><b>${title}</b><p>${said || text}</p></div>${line}`;
    if (tool === 'chat') return `<div class="cb-mini is-room">${face(lead, 1)}<span><small><b>${lead}</b>Just now</small><p>${text}</p></span></div>${line}`;
    if (tool === 'calendar') return `<div class="cb-mini is-week">${days.map((d, i) => `<span><small>${d.slice(0, 3)}</small>${b.events.filter(e => e[0] === i).slice(0, 2).map(e => `<i data-tone="${e[3]}"></i>`).join('')}${i === 3 ? '<i class="is-new"></i>' : ''}</span>`).join('')}</div>${line}`;
    if (tool === 'pay' || tool === 'books') return `<div class="cb-mini is-paid"><small>${tool === 'pay' ? b.shop : 'Income'}</small><b>${money(b.price)}.00</b><span>${icon(glyphs.tick)}${tool === 'books' ? 'Recorded' : kind === 'in' ? 'Paid' : 'Link ready'}</span></div>${line}`;
    if (tool === 'weather') return `<div class="cb-mini is-sky">${icon(glyphs.rain)}<span>${[10, 5, 20, 80, 45].map((v, i) => `<i style="--v:${v}%"><small>${days[i][0]}</small></i>`).join('')}</span></div>${line}`;
    if (tool === 'files') return `<div class="cb-mini is-files">${[0, 1, 2].map(i => `<i data-shot>${photos(biz, i)}<small>${b.files[i]}</small></i>`).join('')}</div>${line}`;
    if (tool === 'book') return `<div class="cb-mini is-slots">${[9, 10, 11, 13, 14, 15].map(t => `<span class="${t === 11 ? 'is-on' : ''}">${time(t)}</span>`).join('')}</div>${line}`;
    return `<div class="cb-mini is-list">${people.map((p, i) => `<span>${face(p[0])}<b>${p[0]}</b><small>${p[1]}</small>${i < 2 ? `<u>${icon(glyphs.tick)}</u>` : ''}</span>`).join('')}</div>${line}`;
  }
  const picture = (kind, title, tool) => tool === 'text' && / call\b|missed/i.test(' ' + title) ? glyphs.call : ({ text: tools.team, chat: tools.team, mail: tools.inbox, calendar: tools.calendar, book: tools.calendar, records: tools.customers, pay: tools.invoices, books: tools.invoices })[tool]?.[1] || ({ files: glyphs.photo, promo: glyphs.star, auto: glyphs.link, weather: glyphs.rain })[tool] || glyphs.note;
  function flows(b) {
    const mineNow = ui.flow === 'own', [name, when] = mineNow ? ['Your own workflow', 'Pick what starts it and what happens next'] : b.flows[ui.flow], steps = flowSteps(b), at = ui.at, ended = at >= steps.length, on = ui.power.has(String(ui.flow));
    const item = (id, title, text, tone, glyph) => press('flow:' + id, `<i class="cb-face" data-tone="${tone}">${icon(glyphs[glyph])}</i><span><b>${title}</b><small>${text}</small></span>${ui.power.has(String(id)) ? '<em>On</em>' : ''}`, `cb-mail${String(id) === String(ui.flow) ? ' is-on' : ''}`, String(id) === String(ui.flow) ? 'aria-current="true"' : '');
    const map = `<ol class="cb-map${ui.playing ? ' is-playing' : at < 0 ? ' is-idle' : ''}" style="--n:${steps.length}">${steps.map(([kind, title, , tool], i) => { const you = kind === 'ask', label = you ? 'You' : app(tool); return `<li class="${i < at ? 'is-done' : i === at ? 'is-now' : ''}${you ? ' is-you' : ''}">${press('step:' + i, `<i style="--c:${you ? '#29302f' : colors[label]}">${icon(you ? glyphs.person : picture(kind, title, tool))}</i><b>${title}</b><small>${you ? '' : mark(label)}${label}</small>`, '', `aria-label="Step ${i + 1}, ${title}, ${label}"${i === at ? ' aria-current="step"' : ''}`)}</li>`; }).join('')}</ol>`;
    const chips = (list, act, on) => list.map((w, i) => { const n = on(i); return press(`${act}:${i}`, `${mark(app(w[2]))}${w[0]}${n > 0 ? `<i>${n}</i>` : ''}`, '', pressed(n !== false)); }).join('');
    const build = `<div class="cb-build"><h4>When this happens</h4><div>${chips(own.when, 'when', i => ui.own.when === i ? 0 : false)}</div><h4>Do these, in this order</h4><div>${chips(own.then, 'then', i => { const n = ui.own.then.indexOf(i); return n < 0 ? false : n + 1; })}</div>${press('check', '<u></u>Check with me first', 'cb-switch', pressed(ui.own.ask))}</div>`;
    const now = steps[at], last = now?.[0] === 'ask' && steps[at - 1]?.[0] === 'write' && quote(steps[at - 1][2]) ? steps[at - 1] : null;
    const stage = ended ? `<div class="cb-stage is-end"><i>${icon(glyphs.tick)}</i><h3>All done</h3><p>${steps.length} steps${steps.some(x => x[0] === 'ask') ? ', and one tap from you' : ''}.</p><ul>${[...new Set(steps.filter(x => x[0] !== 'ask').map(x => app(x[3])))].map(n => `<li>${mark(n)}${n}</li>`).join('')}</ul></div>`
      : at < 0 ? `<div class="cb-stage is-start">${press('run', icon(glyphs.play), 'cb-play', 'aria-label="Watch it run"')}<h3>Watch it run</h3><p>Or click any step to look inside.</p></div>`
      : now[0] === 'ask' ? `<div class="cb-stage is-ask"><header>${face('You', 4)}Your call<span>${at + 1} of ${steps.length}</span></header>${last ? `<blockquote>${quote(last[2])}</blockquote>` : ''}<p class="cb-tell"><b>${now[1]}</b>${now[2]}</p>${press('approve', now[3], 'cb-main-go')}</div>`
      : `<div class="cb-stage" style="--c:${colors[app(now[3])]}"><header>${mark(app(now[3]))}${app(now[3])}<span>${at + 1} of ${steps.length}</span></header>${scene(b, now)}${ui.playing ? '' : press('approve', 'Next step', 'cb-plain')}</div>`;
    return `<div class="cb-split cb-flows${ui.open.flows ? ' is-reading' : ''}"><div class="cb-pane"><h4>Built for ${b.shop}</h4>${b.flows.map((f, i) => item(i, f[0], f[1], i + 2, f[2][0][0])).join('')}<h4>Make one up</h4>${item('own', 'Build your own', 'Pick the pieces and try it', 5, 'plus')}</div>
      <div class="cb-read"><header class="cb-room">${press('back:flows', icon(glyphs.back) + 'Workflows', 'cb-back')}<span class="cb-flow-name"><b>${name}</b><small>${when}</small></span>${press('power', `<u></u>${on ? 'On' : 'Off'}`, 'cb-switch', `${pressed(on)} aria-label="Turn this workflow on"`)}${mineNow && at >= 0 ? press('edit', 'Change it', 'cb-plain') : ''}${press('run', at < 0 ? mineNow ? 'Try it' : 'Watch it run' : ended ? 'Run it again' : 'Start over', at < 0 || ended ? 'cb-main-go' : 'cb-plain')}</header>
      <div class="cb-canvas${mineNow && at < 0 ? ' is-building' : ''}">${map}<p class="cb-linked">${mark(app('auto'))}Linked by ${app('auto')}</p>${mineNow && at < 0 ? build : `<div aria-live="polite" class="cb-stage-box">${stage}</div>`}</div></div></div>`;
  }
  async function runFlow(from) {
    const me = ++flowRun, steps = flowSteps(co());
    for (let i = from; i <= steps.length; i++) {
      ui.at = i; ui.playing = i < steps.length && steps[i][0] !== 'ask'; paint('flows', step);
      if (!ui.playing) return;
      await pause(3800);
      if (me !== flowRun) return;
    }
  }

  // ---- dashboard. Each business gets the two big panels it would care about.
  const panels = {
    goal(b, s) {
      const goal = b.price * 25, billed = b.price * (s >= 7 ? 20 : 19), ticks = 27;
      const gauge = Array.from({ length: ticks }, (_, i) => `<rect x="-4" y="-104" width="8" height="25" rx="4" transform="rotate(${-90 + i * 180 / (ticks - 1)})" class="${(i + .5) / ticks <= billed / goal ? 'is-full' : ''}"/>`).join('');
      const source = (name, count, sizes, tone, on) => `<li><span>${name}<b class="${on ? 'is-fresh' : ''}">${count}</b></span><svg viewBox="0 0 324 30" aria-hidden="true"><path d="M0 15H324"/>${sizes.map((v, i) => `<circle cx="${8 + i * 24}" cy="15" r="${v}" class="is-${tone}"/>`).join('')}</svg></li>`;
      return `<button type="button" class="cb-panel cb-goal is-5" data-look="invoices"><strong>This week’s goal</strong><svg viewBox="-120 -110 240 122" aria-hidden="true">${gauge}</svg><span class="cb-goal-text"><b class="${s === 7 ? 'is-fresh' : ''}">${money(billed)}</b>of ${money(goal)}</span></button>
        <div class="cb-panel cb-sources is-7"><strong>Where requests come from</strong><ul>${source('Text and email', s ? 7 : 6, [3, 5, 2, 6, 3, 2, 7, 4, 3, 5, 2, 4, 6, s ? 9 : 3], 'gold', s === 1)}${source('Phone calls', 5 + calls().length, [2, 4, 6, 3, 2, 5, 3, 8, 3, 2, 4, 3, 5, calls().length ? 7 : 4], 'teal')}${source('Website', 3, [2, 2, 4, 2, 3, 2, 2, 5, 2, 4, 2, 3, 2, 4], 'ink')}</ul></div>`;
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
      const block = (e, id, cls = '') => press('event:' + id, `<b>${call(who(b, e[5])[0])}</b><small>${e[4]}</small>`, cls, `data-tone="${e[3]}" style="--t:${e[1] - b.from};--h:${e[2]}" aria-label="${who(b, e[5])[0]}, ${e[4]}, ${time(e[1])}"`);
      const used = rows.reduce((sum, x) => sum + x[0][2], 0) + (s ? h : 0), full = Math.round(used / 24 * 100), r = 46, round = 2 * Math.PI * r;
      return `<div class="cb-panel cb-chairs is-8"><strong>${days[d]}’s ${b.seat}s</strong><div class="cb-hours">${[0, 2, 4, 6].map(i => `<small>${time(b.from + i)}</small>`).join('')}</div>${b.crew.map((c, i) => `<div class="cb-chair"><span>${c[0]}</span><div>${rows.filter(x => x[0][3] === i).map(x => block(...x)).join('')}${!i && s ? block([d, t, h, 0, b.job, -1], 'story', 'cb-visit' + (s === 1 ? ' is-held' : '') + (s === 2 || s === 4 ? ' is-fresh' : '')) : ''}</div></div>`).join('')}</div>
        <button type="button" class="cb-panel cb-ring is-4" data-look="calendar"><strong>${cap(b.seat)}s filled</strong><svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="${r}"/><circle r="${r}" class="is-full" stroke-dasharray="${round * full / 100} ${round}" transform="rotate(-90)"/></svg><span><b>${full}%</b>${days[d]}</span></button>`;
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
      goal: [['customers', (s ? 15 : 14) + calls().length, 'New requests', 1], ['calendar', week.length, 'Visits this week', 2], ['invoices', s >= 6 ? 18 : 17, 'Invoices sent', 6]],
      board: [['customers', s ? 10 : 9, 'Open leads', 1], ['calendar', week.length, 'Jobs this week', 2], ['customers', 6, 'Estimates out', 0]],
      chairs: [['calendar', week.length, 'Bookings', 2], ['calendar', wed, 'Open hours Wed', s === 2 ? 2 : 4], ['customers', s ? 4 : 3, 'New faces', 1]],
      homes: [['calendar', week.length, 'Homes this week', 2], ['calendar', hours, 'Hours booked', 2], ['team', s >= 5 ? 4 : 3, 'Keys on the hook', 5]]
    }[b.kind];
    const called = calls().find(c => c.status === 'New'), story = +(s === 1 || s === 3 || s === 5), waiting = story + (called ? 1 : 0);
    const card = ([to, value, label, at], tone = '') => `<button type="button" class="cb-stat ${tone}${at && at === s ? ' is-fresh' : ''}" data-look="${to}"><b>${value}</b><span>${icon(tools[to][1])}${label}</span></button>`;
    const next = week.filter(e => !past(b, s, e) && e[1] >= (e[0] === today(b, s) ? now(b, s)[1] - .8 : 0)).slice(0, 3);
    const latest = [...b.people.keys()].filter(lead).reverse().concat(s ? [-1] : [], [3, 0, 4]).slice(0, 3);
    const tasks = { 1: ['inbox', `${b.first} is waiting for a reply`, b.short[0]], 3: ['inbox', `${b.first} is waiting for a reply`, b.short[1]], 5: ['invoices', 'An invoice is ready', `Look it over, then send it to ${b.first}.`] }[s] || (called && ['sheet', `${esc(called.name)} called`, 'Nobody could pick up. It’s in the sheet.']) || ['inbox', 'You’re all caught up', 'Nothing needs you right now.'];
    const quick = [['book', 'calendar', 'Book'], ['new', 'inbox', 'Email'], ['link', 'invoices', 'Get paid'], ['flow:own', 'flows', 'Automate']];
    const pocket = `<div class="cb-pocket"><small>${days[today(b, s)]}, June ${8 + today(b, s)}</small><h3>Good ${now(b, s)[1] < 12 ? 'morning' : 'afternoon'}</h3><button type="button" class="cb-need${waiting ? ' is-fresh' : ''}" data-look="${tasks[0]}">${icon(waiting ? tools[tasks[0]][1] : glyphs.tick)}<span><b>${tasks[1]}</b><small>${tasks[2]}</small></span></button>
      <div class="cb-quick">${quick.map(q => press(q[0], `<i>${icon(tools[q[1]][1])}</i>${q[2]}`)).join('')}</div>
      <div class="cb-tiles">${stats.map(x => `<button type="button" data-look="${x[0]}"><b>${x[1]}</b>${x[2]}</button>`).join('')}</div>
      <h4>Coming up</h4><div class="cb-day-list">${next.map(e => press('event:' + (e[5] < 0 ? 'story' : b.events.indexOf(e)), `<time>${time(e[1])}<small>${e[0] === today(b, s) ? 'Today' : days[e[0]]}</small></time><span><b>${e[4]}</b><small>${who(b, e[5])[0]}</small></span>`, '', `data-tone="${e[3]}"`)).join('') || '<p class="cb-none">That’s everything for this week.</p>'}</div></div>`;
    return `${pocket}<div class="cb-home is-${b.kind}"><div class="cb-stats">${stats.map(x => card(x)).join('')}${card([s === 5 ? 'invoices' : called && !story ? 'sheet' : 'inbox', waiting, 'Waiting on you'], 'is-gold')}</div>${panels[b.kind](b, s)}
      <div class="cb-panel cb-next is-5"><strong>Coming up ${press('go:calendar', 'Calendar')}</strong>${next.length ? next.map(e => press('event:' + (e[5] < 0 ? 'story' : b.events.indexOf(e)), `<time>${e[0] === today(b, s) ? clock(e[1]) + (e[1] % 1 ? '' : ':00') : days[e[0]].slice(0, 3)}</time><span><b>${e[4]}</b><small>${who(b, e[5])[0]}</small></span>`, 'cb-line-item', `data-tone="${e[3]}"`)).join('') : '<p class="cb-none">That’s everything for this week.</p>'}</div>
      <div class="cb-panel cb-latest is-7"><strong>Latest customers ${press('go:customers', 'See all')}</strong>${latest.map((p, i) => press('person:' + (p < 0 ? 'story' : p), `${face(who(b, p)[0])}<b>${who(b, p)[0]}</b>${badge(state(b, s, p))}`, `cb-line-item${p < 0 && !i ? ' is-fresh' : ''}`)).join('')}</div></div>`;
  }

  // ---- the sheet: inquiries as rows. A booked row reads its person and time from the calendar.
  const calls = () => (ui.sheet?.rows || []).filter(r => r.call);
  const over = (b, s, row) => sheets.booked(row) && past(b, s, b.events[row.visit]);
  // Sample clock times: each change is a minute after the last thing that happened in the story.
  const beat = (b, s) => s >= 5 ? [b.visit[1][0], Math.round((b.visit[1][1] + b.visit[1][2]) * 60) + [1, 6, 9][s - 5]] : [0, [492, 522, 524, 970, 972][s]];
  const clockAt = ([d, m]) => `${days[d].slice(0, 3)} ${exact(Math.floor(m / 60), m % 60)} ${m >= 720 ? 'PM' : 'AM'}`;
  // Who did what, where it can be seen, and who was told. note is [kind, text] for the bell.
  function record(who_, what, to, note) {
    if (!ui.sheet) return;
    const b = co(), [d, m] = beat(b, step), log = ui.sheet.log;
    log.push({ at: [d, m + log.filter(e => e.step === step).length + 1], step, who: who_, what, to, note, seen: false });
  }
  function activity(b, s) {
    const told = [[1, b.first, 'texted about a repair', 'mail:story', 'You got a notification'], [2, 'You', `booked ${b.first} with ${b.crew[0][0]}, ${short(slot(b, 0))}`, 'event:story', `${b.crew[0][0]} got the job in ${app('team')}`], [3, b.first, 'asked for another day', 'mail:story', 'You got a notification'], [4, 'You', `moved ${b.first} to ${short(slot(b, 4))}`, 'event:story', `${b.crew[0][0]} and ${b.first} were told`], [5, b.crew[0][0], `finished at ${b.first}’s`, 'go:team', 'You got a notification'], [6, 'You', `sent ${b.first} an invoice`, 'bill:story', `${b.first} got a text`], [7, b.first, `paid ${money(b.price)}`, 'bill:story', 'You got a notification']];
    return [...told.filter(t => t[0] <= s).map(t => ({ at: beat(b, t[0]), who: t[1], what: t[2], to: t[3], told: t[4] })), ...ui.sheet.log.map(e => ({ ...e, told: e.note?.[1] }))].map((e, i) => [e, i]).sort((x, y) => y[0].at[0] - x[0].at[0] || y[0].at[1] - x[0].at[1] || y[1] - x[1]).map(x => x[0]);
  }
  function sheet(b, s) {
    if (!ui.sheet) return '';
    const rows = ui.sheet.rows, call = calls()[0], from = now(b, s);
    const pick = (row, field, label, list, off = '') => `<select data-cell="${row.id}:${field}" aria-label="${label}, ${esc(row.name)}"${off ? ' disabled' : ''}>${list}</select>`;
    const line = (row, i) => {
      const e = sheets.booked(row) ? b.events[row.visit] : null, done = over(b, s, row), is = sheets.status(row, done), crew = e ? e[3] : row.crew, name = esc(row.name);
      const type = (field, value, label, more = '') => `<input data-cell="${row.id}:${field}" value="${value}" aria-label="${label}, row ${i + 2}" autocomplete="off" ${more}>`;
      const long = e ? e[2] : 1, busy = busyTimes(b, e ? row.visit : -1), here = e && `${e[0]}:${e[1]}`;
      const hours = crew === undefined ? '' : days.map((d, n) => { const list = Array.from({ length: 8 }, (_, k) => b.from + k).concat(e && e[0] === n && e[1] % 1 ? [e[1]] : []).sort((x, y) => x - y).filter(t => `${n}:${t}` === here || t + long <= b.from + 8 && (n > from[0] || n === from[0] && t > from[1])); return hours_(d, n, list, here, t => sheets.clash(busy, [n, t, long, crew])); }).join('');
      const open = e ? 'event:' + row.visit : row.person !== undefined ? 'person:' + row.person : '';
      return `<tr data-row="${row.id}" class="${ui.sheet.hot === row.id ? 'is-hot' : ''}"><th scope="row">${open ? press(open, i + 2, '', `aria-label="Row ${i + 2}, open ${name} in ${e ? 'the calendar' : 'customers'}"`) : i + 2}</th><td data-label="Name">${type('name', name, 'Name', 'maxlength="40"')}</td><td data-label="Needs">${type('need', esc(row.need), 'Needs', 'maxlength="40"')}</td><td data-label="Value">${type('value', money(row.value), 'Value', 'inputmode="decimal" maxlength="12"')}</td>
        <td data-label="Status" data-is="${is}">${pick(row, 'status', 'Status', sheets.statuses.map(x => `<option${x === is ? ' selected' : ''}>${x}</option>`).join(''))}</td>
        <td data-label="Person">${is === 'New' || is === 'Not a fit' ? '<span>Qualify first</span>' : pick(row, 'crew', 'Person', `${crew === undefined ? '<option value="">Pick a person</option>' : ''}${b.crew.map((c, n) => `<option value="${n}"${n === crew ? ' selected' : ''}>${c[0]}</option>`).join('')}`, done)}</td>
        <td data-label="Time">${is === 'New' || is === 'Not a fit' ? '<span></span>' : crew === undefined ? '<span>Pick a person</span>' : pick(row, 'time', 'Time', (e ? '' : '<option value="">Pick a time</option>') + hours, done)}</td></tr>`;
    };
    const story = s ? { name: b.full, need: b.job, value: b.price, status: s >= 5 ? 'Done' : s >= 2 ? 'Booked' : 'New' } : null;
    const all = [...rows.map(row => ({ value: row.value, status: sheets.status(row, over(b, s, row)) })), ...(story ? [story] : [])], sum = sheets.summary(all);
    const e = call && sheets.booked(call) ? b.events[call.visit] : null, first = call && esc(call.name.split(' ')[0]), n = call && rows.indexOf(call) + 2;
    const hint = !call ? ['Start with a missed call', 'Then follow it across the workspace.', press('missed', icon(glyphs.call) + 'Play the missed call', 'cb-main-go')]
      : e ? [`${first} is booked`, `${b.crew[e[3]][0]}, ${short(e)}. See where it went.`, [['event:' + call.visit, 'Calendar'], ['person:' + call.person, 'Customer'], ['go:team', 'Team chat'], ['go:home', 'Dashboard']].map(x => press(x[0], x[1], 'cb-plain')).join('')]
      : call.status === 'Not a fit' ? [`${first} isn’t a fit`, 'Nothing was booked. Change the status to pick it up again.', '']
      : call.status === 'New' ? [`${first} called and nobody could pick up`, `The details are in row ${n}. Change the status to Qualified.`, press('cell:' + call.id + ':status', `Go to row ${n}`, 'cb-plain')]
      : call.crew === undefined ? [`${first} is a good lead`, 'Now pick who should go.', press('cell:' + call.id + ':crew', 'Pick a person', 'cb-plain')]
      : [`${b.crew[call.crew][0]} will go`, `Pick a time in row ${n}. Busy times are marked.`, press('cell:' + call.id + ':time', 'Pick a time', 'cb-plain')];
    const list = activity(b, s);
    return `<div class="cb-ledger"><div class="cb-hint" aria-live="polite"><span><b>${hint[0]}</b><small>${hint[1]}</small></span><span>${hint[2]}</span></div>
      <div class="cb-cells" tabindex="0" role="region" aria-label="Inquiries, scrolls sideways on small screens"><table><caption>Sample inquiries. Change any cell.</caption><thead><tr><th scope="col"><span>Row</span></th>${['Name', 'Needs', 'Value', 'Status', 'Person', 'Time'].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(line).join('')}${story ? `<tr class="is-story"><th scope="row">${press(s >= 2 ? 'event:story' : 'person:story', rows.length + 2, '', `aria-label="Row ${rows.length + 2}, open ${b.full}"`)}</th><td data-label="Name">${b.full}</td><td data-label="Needs">${b.job}</td><td data-label="Value">${money(b.price)}</td><td data-label="Status" data-is="${story.status}">${story.status}</td><td data-label="Person">${s >= 2 ? b.crew[0][0] : ''}</td><td data-label="Time">${s >= 2 ? short(slot(b, s)) : ''}</td></tr>` : ''}</tbody></table></div>
      <dl class="cb-sums"><div><dt>Rows</dt><dd data-sum="rows">${sum.rows}</dd></div>${sheets.statuses.map(x => `<div data-is="${x}"><dt>${x}</dt><dd data-sum="${x}">${sum.counts[x]}</dd></div>`).join('')}<div><dt>Total value</dt><dd data-sum="total">${money(sum.total)}</dd></div></dl>
      <div class="cb-latest-change">${list.length ? `<span><b>${list[0].who}</b> ${list[0].what}</span>` : '<span>Every change is written down, with who was told.</span>'}${press('trail', `Activity <i>${list.length}</i>`, 'cb-plain', `aria-expanded="${Boolean(ui.sheet.wide)}" aria-controls="cb-trail"`)}</div>
      <div class="cb-trail${ui.sheet.wide ? ' is-open' : ''}" id="cb-trail"><h3>Activity</h3>${list.length ? `<ol>${list.map(x => `<li>${press(x.to, `<time>${clockAt(x.at)}</time><span><b>${x.who}</b> ${x.what}<small${x.told ? '' : ' class="is-quiet"'}>${x.told ? icon(glyphs.bell) + x.told : 'Nobody was notified'}</small></span>`)}</li>`).join('')}</ol>` : '<p>Nothing yet. Every change shows up here, with who was told.</p>'}</div></div>`;
  }
  const hours_ = (day, n, list, here, taken) => list.length ? `<optgroup label="${day}">${list.map(t => { const hit = `${n}:${t}` !== here && taken(t); return `<option value="${n}:${t}"${`${n}:${t}` === here ? ' selected' : ''}>${day.slice(0, 3)} ${time(t)}${hit ? ', busy' : ''}</option>`; }).join('')}</optgroup>` : '';
  const screens = { home, inbox, calendar, team, customers, sheet, invoices, flows };

  root.innerHTML = `
    <div class="cb-setup"><div>
      <label class="cb-name"><span>Your company</span><input type="text" data-name maxlength="26" autocomplete="off" placeholder="Type your company name"></label>
      <div class="cb-pick" role="group" aria-label="Pick a kind of business">${Object.entries(businesses).map(([key, b]) => `<button type="button" data-biz="${key}">${b.label.replace(/^an? /, '').replace(/ company$/, '').replace(/^./, c => c.toUpperCase())}</button>`).join('')}</div>
      </div><div>
      <div class="cb-choice" role="group" aria-label="How to choose your apps"><span>Your stack</span><div><button type="button" data-mode="pick">Pick it yourself</button><button type="button" data-mode="ask">Pick it for me</button></div></div>
      <div class="cb-choice cb-on" role="group" aria-label="See it on"><span>See it on</span><div>${['desktop', 'laptop', 'tablet', 'phone'].map(d => `<button type="button" data-set="device:${d}">${d.replace(/^./, c => c.toUpperCase())}</button>`).join('')}</div></div>
    </div><div class="cb-stack" data-stack role="group"></div></div>
    <div class="cb-swap" role="group" aria-label="Phone or dashboard"><button type="button" data-node="phone" data-phone-label></button><button type="button" data-swap>The business</button></div>
    <div class="cb-scene">
      <div class="cb-phone" id="cb-phone"><small class="cb-cap">Your customer’s</small><div class="cb-glass"><div class="cb-status" aria-hidden="true"><span data-clock></span><i></i><svg viewBox="0 0 46 12"><path d="M0 9h2v3H0zM4 7h2v5H4zM8 4h2v8H8zM12 1h2v11h-2z"/><rect x="24" y="1.5" width="18" height="9" rx="2.8" fill="none" stroke="currentColor"/><rect x="26" y="3.5" width="12" height="5" rx="1.2"/><path d="M43.5 4.5v3"/></svg></div><header><i data-shop-letter></i><b data-shop></b></header><div class="cb-chat" role="log" aria-label="Sample text messages"></div><div class="cb-pay" aria-live="polite"></div><footer><span class="cb-plus" aria-hidden="true">+</span><span class="cb-field"></span><button type="button" data-send aria-label="Send the text">${icon('<path d="M12 19V5M6 11l6-6 6 6"/>')}</button></footer><u aria-hidden="true"></u></div></div>
      <div class="cb-device"><small class="cb-cap">Your phone</small><div class="cb-frame"><div class="cb-app"><div class="cb-top" aria-hidden="true"><span data-clock></span><svg viewBox="0 0 46 12"><path d="M0 9h2v3H0zM4 7h2v5H4zM8 4h2v8H8zM12 1h2v11h-2z"/><rect x="24" y="1.5" width="18" height="9" rx="2.8" fill="none" stroke="currentColor"/><rect x="26" y="3.5" width="12" height="5" rx="1.2"/><path d="M43.5 4.5v3"/></svg></div><nav class="cb-side" role="tablist" aria-label="Look at any of the screens" aria-orientation="vertical"><p><i data-shop-letter></i><b data-shop></b></p>${keys.map(key => `<button type="button" role="tab" data-node="${key}" aria-controls="cb-${key}">${icon(tools[key][1])}<span>${tools[key][0]}</span><em></em></button>`).join('').replace('<span>Dashboard<', '<span><b>Dashboard</b><i>Home</i><').replace('<span>Team chat<', '<span><b>Team chat</b><i>Chat</i><')}<button type="button" class="cb-more-go" data-more aria-expanded="false">${icon(glyphs.more)}<span>More</span><em></em></button><div class="cb-uses" data-uses></div></nav>
        <div class="cb-more" hidden>${['customers', 'sheet', 'invoices', 'flows'].map(key => `<button type="button" data-look="${key}">${icon(tools[key][1])}${tools[key][0]}</button>`).join('')}</div>
        <div class="cb-main"><header class="cb-bar"><b data-title></b><span class="cb-from" data-from></span><span data-date></span><form class="cb-ask" data-form="ask" role="search"><label>${icon(glyphs.find)}<input name="text" maxlength="80" autocomplete="off" aria-label="Ask about your week" placeholder="Ask about your week"></label><div class="cb-answers" aria-live="polite" hidden></div></form><button type="button" class="cb-bell" data-bell aria-expanded="false" aria-label="Notifications">${icon(glyphs.bell)}<em></em></button><button type="button" class="cb-add" data-add aria-expanded="false">${icon(glyphs.plus)}New</button></header><div class="cb-alerts" hidden></div><div class="cb-menu" hidden>${[['book', 'calendar', 'Book a visit'], ['new', 'inbox', 'Write an email'], ['write:0', 'customers', 'Text a customer'], ['link', 'invoices', 'Send a payment link'], ['flow:own', 'flows', 'Build a workflow']].map(m => press(m[0], icon(tools[m[1]][1]) + m[2])).join('')}</div><div class="cb-screen">${keys.map(key => `<section id="cb-${key}" data-screen="${key}" role="tabpanel" aria-label="${tools[key][0]}, sample screen"></section>`).join('')}</div><p class="cb-toast" role="status"></p></div></div></div></div>
    </div>
    <div class="cb-cue"><div aria-live="polite"><small data-who></small><p data-say></p></div><button type="button" class="cb-go" data-go></button><span class="cb-ride" hidden><button type="button" data-hold></button><button type="button" class="cb-go" data-on>Next</button></span><a class="cb-go" data-ask href="/start?offer=custom">Build mine</a><button type="button" class="cb-again" data-again>Play it again</button></div>
    <p class="cb-jump">Skip to: ${chapters.map((_, i) => `<button type="button" data-chapter="${i}"></button>`).join('')}<button type="button" data-act="watch">Watch a workflow</button></p><dialog class="cb-view" aria-label="Sample picture"></dialog>`;

  const go = $('[data-go]'), nodes = $$('[data-node]');

  function phone(sent, typing, paying) {
    const b = co(), [, done, bill, settled] = stamp(b);
    const lines = [[1, 'me', b.ask], [2, 'them', b.r1], [3, 'me', b.ask2], [4, 'them', b.r2], [6, 'them', `${b.bill}<b>Invoice 1048<em>${money(b.price)}</em></b>${sent >= 7 ? '<strong>Paid</strong>' : `<button type="button" data-send>Pay ${money(b.price)}</button>`}`], [7, 'them', `Payment received. Thank you, ${b.first}!`]].filter(l => l[0] <= sent);
    // Only what just arrived moves, not the message before it.
    const arrived = n => n === sent && !typing && !paying ? ' is-fresh' : '', next = sent === 0 ? b.ask : sent === 2 && !typing ? b.ask2 : '', latest = lines.at(-1);
    $$('[data-shop]').forEach(el => { el.innerHTML = b.shop; }); $$('[data-shop-letter]').forEach(el => { el.textContent = (setup.name || b.shop)[0].toUpperCase(); });
    const clockNow = ['8:42', '8:42', '8:44', '4:10', '4:12', done, bill, settled][sent]; $$('[data-clock]').forEach(el => { el.textContent = clockNow; }); $('[data-phone-label]').textContent = `${b.first}’s phone`;
    const box = $('.cb-chat');
    box.innerHTML = `<small>Text Message<br>${sent < 5 ? 'Today' : days[b.visit[1][0]]}</small>` + lines.map(l => `${snap(b, l[0]).replace('cb-pic', `cb-pic is-${l[1]}${arrived(l[0])}`)}<p class="is-${l[1]}${arrived(l[0])}">${l[2]}</p>`).join('') + (latest?.[1] === 'me' && !typing ? '<small class="is-right">Delivered</small>' : '') + (typing ? '<p class="is-them is-typing"><i></i><i></i><i></i></p>' : '');
    box.scrollTop = box.scrollHeight;
    $('.cb-pay').innerHTML = paying ? `<div><small>Pay ${b.shop}</small><b>${money(b.price)}.00</b><p><i>VISA</i>ending 4242</p><span class="${paying === 'done' ? 'is-done' : ''}">${paying === 'done' ? icon(glyphs.tick) + 'Paid' : 'Paying…'}</span><small>Secure checkout by ${app('pay')}</small></div>` : '';
    $('.cb-field').textContent = next || 'Text Message';
    $('.cb-phone footer').classList.toggle('is-draft', Boolean(next));
  }

  function paint(key, s) {
    const b = co(), panel = $(`[data-screen="${key}"]`);
    // The sheet is repainted while someone moves through its cells, so keep their place.
    const cell = key === 'sheet' && panel.contains(document.activeElement) && document.activeElement.dataset, was = panel.querySelector('.cb-cells'), spot = was && [was.scrollLeft, was.scrollTop, panel.scrollTop, panel.firstElementChild.scrollTop];
    if (key !== 'calendar' || panel.dataset.biz !== biz || panel.dataset.moved !== JSON.stringify([ui.moved, ui.added, setup, ui.sheet?.rows])) { panel.innerHTML = screens[key](b, s); if (key !== 'sheet') panel.dataset.biz = biz; panel.dataset.moved = JSON.stringify([ui.moved, ui.added, setup, ui.sheet?.rows]); }
    if (key === 'calendar') placeCalendar(b, s);
    if (cell && panel.firstElementChild) {
      const to = panel.querySelector(cell.cell ? `[data-cell="${cell.cell}"]` : `[data-act="${cell.act}"]`) || panel.querySelector('.cb-hint button, .cb-cells');
      [panel.querySelector('.cb-cells').scrollLeft, panel.querySelector('.cb-cells').scrollTop, panel.scrollTop, panel.firstElementChild.scrollTop] = spot;
      to.focus({ preventScroll: true });
    }
    const talk = panel.querySelector('.cb-say'), letters = panel.querySelector('.cb-letters');
    if (talk) talk.scrollTop = talk.scrollHeight;
    if (letters) letters.scrollTop = 0;
  }

  function show(name) {
    if (name !== 'phone') screen = name;
    view = name;
    root.dataset.view = name === 'phone' ? 'phone' : 'app'; root.dataset.screen = screen;
    $$('[data-screen]').forEach(p => { const on = p.dataset.screen === screen; p.classList.toggle('is-on', on); p.inert = !on; });
    $('[data-title]').textContent = tools[screen][0]; $('[data-from]').innerHTML = app(screen) ? mark(source(screen)) + source(screen) : '';
    nodes.forEach(n => { if (n.dataset.node === 'phone') return; const on = n.dataset.node === screen; n.setAttribute('aria-selected', String(on)); n.tabIndex = on ? 0 : -1; });
    $('[data-node=phone]').setAttribute('aria-pressed', String(name === 'phone')); $('[data-swap]').setAttribute('aria-pressed', String(name !== 'phone'));
    $('[data-more]').classList.toggle('is-on', ['customers', 'sheet', 'invoices', 'flows'].includes(screen)); fold();
    if (name === 'phone') $('.cb-chat').scrollTop = 1e6;
  }

  // ---- ask about the week: fixed rules that look things up in the sample data
  const questionsToAsk = ['Who still owes us?', 'Who needs a reply?', 'What’s next?', 'When are we free?', 'How is the week going?'];
  function lookUp(b, s, text) {
    const q = text.toLowerCase(), week = booked(b, s), who_ = [...(s ? [[-1, b.full]] : []), ...b.people.map((p, i) => [i, p[0]])].find(([, n]) => q.includes(call(n).toLowerCase()));
    if (who_) { const [i, name] = who_; return [`${name}: ${state(b, s, i).replace(/^./, c => c.toLowerCase())}. ${b.cols[1]}: ${who(b, i)[2]}.`, 'person:' + (i < 0 ? 'story' : i), 'Open their page']; }
    if (/ow(e|es|ing)|paid|pay|money|invoice|bill/.test(q)) { const due = bills(b).find(x => /Due/.test(x.state)); return [`${b.people[due.p][0]} owes ${money(due.total)}, due Friday.${s === 6 ? ` ${b.full} has a ${money(b.price)} invoice to pay.` : s === 5 ? ` ${b.full}’s invoice is ready for you to send.` : ''}`, 'bill:' + due.no, 'See the invoice']; }
    if (/repl|answer|mail|message|waiting|inbox/.test(q)) { const list = letters(b, s).filter(m => m.unread && !ui.gone.has(m.id) && !ui.replied.has(m.id)); return list.length ? [`${list.map(m => m.from).join(', ').replace(/, ([^,]+)$/, ' and $1')} ${list.length > 1 ? 'are' : 'is'} waiting to hear back. ${list.length > 1 ? 'Replies are' : 'A reply is'} written for you to check.`, 'mail:' + list[0].id, 'Read the first one'] : ['Nobody. Every message has been read.', 'go:inbox', 'Open mail']; }
    if (/free|open|avail|room|slot|fit/.test(q)) { const d = days.findIndex((_, i) => openTimes(b, i).length); if (d < 0) return ['This week is full.', 'go:calendar', 'Open the calendar']; const [t, c] = openTimes(b, d)[0]; return [`${b.crew[c][0]} is free ${days[d]} at ${time(t)}.`, 'book:' + d, 'Book it']; }
    if (/week|going|busy|many|how/.test(q)) { const hours = week.reduce((n, e) => n + e[2], 0), most = days.map((d, i) => [week.filter(e => e[0] === i).length, d]).sort((a, z) => z[0] - a[0])[0]; return [`${week.length} visits and ${hours} hours booked. ${most[1]} is the busiest day, with ${most[0]}.`, 'go:calendar', 'See the week']; }
    if (/next|today|tomorrow|schedule|visit|job/.test(q)) { const [d, t] = now(b, s), e = week.filter(x => x[0] > d || x[0] === d && x[1] >= t).sort((a, z) => a[0] - z[0] || a[1] - z[1])[0]; return e ? [`${e[4]} with ${who(b, e[5])[0]}, ${e[0] === d ? 'today' : days[e[0]]} at ${time(e[1])}. ${b.crew[e[3]][0]} has it.`, 'event:' + (e[5] < 0 ? 'story' : b.events.indexOf(e)), 'Open it'] : ['That’s everything for this week.', 'go:calendar', 'Open the calendar']; }
    return ['Try a customer’s name, a payment, the schedule or open times.'];
  }
  function tell(found) {
    const box = $('.cb-answers');
    box.innerHTML = found ? `<p>${found[0]}</p>${found[1] ? press(found[1], found[2], 'cb-found') : ''}<small>Looked up in this sample week.</small>${press('asks', 'Ask something else', 'cb-else')}` : `<small>Try one</small>${questionsToAsk.map((q, i) => press('ask:' + i, q)).join('')}`;
    box.hidden = false;
  }

  // ---- notifications: what happened, newest first, and which kinds to hear about
  const kinds = { mail: 'New messages', team: 'Your team', calendar: 'Schedule changes', pay: 'Payments' };
  const alerts = (b, s) => sorted_(b, [...(ui.sheet?.log || []).filter(e => e.note).map(e => [e.step, e.note[0], e.note[1], e.to, '', !e.seen, e.at]), [7, 'pay', `${b.first} paid ${money(b.price)}`, 'bill:story'], [6, 'pay', `${b.first} has the invoice`, 'bill:story'], [5, 'pay', 'An invoice is ready for you to check', 'bill:story'], [4, 'calendar', b.moved, 'event:story'], [3, 'text', `${b.first} asked for a change`, 'mail:story'], [2, 'team', `${b.crew[0][0]} has the job`, 'go:team'], [1, 'text', `${b.full} wrote to you`, 'mail:story'], ...b.mail.slice(0, 2).map((m, i) => [0, 'mail', `${m[0]}: ${m[1]}`, 'mail:' + i, via(b, i)])].filter(n => (n[6] || n[0] <= s) && !ui.mute.has(n[1] === 'text' ? 'mail' : n[1])));
  // Changes in the sheet take their place among the story's own news, newest first.
  const sorted_ = (b, list) => { const at = n => n[6] || (n[0] ? beat(b, n[0]) : [0, 0]); return ui.sheet?.log.length ? list.map((n, i) => [n, i]).sort((x, y) => at(y[0])[0] - at(x[0])[0] || at(y[0])[1] - at(x[0])[1] || (x[0][6] && y[0][6] ? y[1] - x[1] : x[1] - y[1])).map(x => x[0]) : list; };
  const unheard = n => n[5] ?? n[0] > ui.heard;
  function paintAlerts() {
    const list = alerts(co(), step).slice(0, 5);
    $('.cb-alerts').innerHTML = `<h4>Notifications</h4>${list.map(n => press(n[3], `${mark(n[4] || app(n[1]))}<span>${n[2]}</span>`, unheard(n) ? 'is-new' : '')).join('') || '<p>Nothing to see. Turn one on below.</p>'}<h4>Tell me about</h4><div>${Object.entries(kinds).map(([k, label]) => press('mute:' + k, label, '', pressed(!ui.mute.has(k)))).join('')}</div>`;
  }

  // A closer look at one of the sample pictures, with the other two a tap away.
  function viewer(id, n, from = 'view') {
    const b = co(), box = $('.cb-view'), person = who(b, id === 'story' ? -1 : +id)[0], first = call(person), shared = ui.shots[id]?.has(n) || false;
    box.innerHTML = `<header><b>${b.files[n]}</b><small>${person}, in ${app('files')}</small><button type="button" data-shut aria-label="Close">${icon(glyphs.close)}</button></header>${photos(biz, n)}<div>${b.files.map((f, i) => press(`view:${id}:${i}`, `${photos(biz, i)}<span>${f}</span>`, '', i === n ? 'aria-current="true"' : '')).join('')}</div><footer>${press(`share:${id}:${n}`, shared ? `${icon(glyphs.tick)}Shared with ${first}` : `Share with ${first}`, 'cb-main-go', pressed(shared))}<small>Sample picture, drawn for this demo.</small></footer>`;
    if (!box.open) { box.dataset.from = `view:${id}:${n}`; box.showModal(); }
    else box.querySelector(`[data-act="${from}:${id}:${n}"]`).focus({ preventScroll: true });
  }

  // The New menu, and the More sheet on a phone.
  function fold(name) {
    $('.cb-answers').hidden = true;
    if (name === 'bell') { paintAlerts(); ui.heard = step; ui.sheet?.log.forEach(e => { e.seen = true; }); }
    [['add', '.cb-menu'], ['more', '.cb-more'], ['bell', '.cb-alerts']].forEach(([key, box]) => { const open = key === name && $(box).hidden; $(box).hidden = !open; $(`[data-${key}]`).setAttribute('aria-expanded', String(open)); if (open) $(box + ' button').focus({ preventScroll: true }); });
  }

  // Captions change in one place, and fade in so the eye can keep up.
  function say(name, text) {
    const who_ = $('[data-who]'), line = $('[data-say]');
    if (who_.textContent === name && line.textContent === text) return;
    who_.textContent = name; line.textContent = text;
    if (!still()) line.parentElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
  }

  function cue() {
    const b = co(), end = step === last;
    const [name, text, label] = end ? ['That’s the whole visit', `${b.first} asked once. Nobody typed it in twice.`, ''] : cues[step](b);
    say(name, text); paintRide();
    go.textContent = label; go.hidden = end || busy; $('[data-ask]').hidden = $('[data-again]').hidden = !end || busy;
    root.classList.toggle('is-busy', busy); Object.assign(root.dataset, { biz, sheet: ui.sheet ? 'yes' : 'no', suite: setup.suite, chat: setup.chat, crm: setup.crm, pay: setup.pay, device: tiny.matches ? 'phone' : setup.device });
    $$('.cb-on [data-set]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.set === 'device:' + setup.device)));
    $('[data-uses]').innerHTML = '<small>Working together</small>' + [['go:inbox', 'inbox'], ['go:team', 'team'], ['go:customers', 'customers'], ['go:invoices', 'invoices'], ['write:0', 'text'], ['book', 'book'], ['booked', 'books'], ['files', 'files'], ['flow:own', 'promo'], ['go:flows', 'auto']].filter(([, k], i, all) => all.findIndex(x => app(x[1]) === app(k)) === i).map(([to, k]) => press(to, mark(app(k)) + `<span>${app(k)}</span>`, '', `title="${app(k)}" aria-label="${app(k)}"`)).join('');
    $('[data-ask]').textContent = setup.name ? `Build this for ${setup.name}` : 'Build one for my company';
    $$('[data-biz]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.biz === biz)));
    $$('[data-send]').forEach(btn => { btn.disabled = busy; });
    $$('[data-chapter]').forEach((el, i) => { el.textContent = chapters[i][0](b); el.setAttribute('aria-current', String(step >= chapters[i][1] && (i === chapters.length - 1 || step < chapters[i + 1][1]))); });
    $('[data-node=inbox] em').textContent = b.mail.slice(0, 2).filter((_, i) => !ui.read.has(String(i)) && !ui.gone.has(String(i))).length + (step === 1 || step === 3) || '';
    $('[data-node=invoices] em').textContent = $('[data-more] em').textContent = step === 5 ? '1' : '';
    const fresh = alerts(b, step).filter(unheard).length; $('.cb-bell em').textContent = fresh || ''; $('.cb-bell').setAttribute('aria-label', `Notifications, ${fresh} new`);
    const d = today(b, step); $('[data-date]').textContent = `${days[d]}, June ${8 + d}`;
  }

  // Which screen holds the next Send button.
  const rest = s => s === 0 || s === 2 ? (small.matches ? 'phone' : s ? 'team' : 'home') : s === 1 || s === 3 ? 'inbox' : s === 4 ? 'team' : s === 5 ? 'invoices' : s === 6 ? (small.matches ? 'phone' : 'invoices') : 'home';
  // Bring every screen back to the customer in the story.
  function follow(s) { Object.assign(ui, { mail: 'story', tab: 'all', acct: '', hide: new Set(), room: 0, peek: null, person: null, bill: 'story', linking: false, find: '', booking: false, cal: co().view, day: s ? slot(co(), s)[0] : co().view === 'day' ? co().visit[0][0] : 0, off: new Set() }); Object.assign(ui.open, { inbox: s > 0, team: s > 0, invoices: s > 0 }); if (!s) ui.mail = '0'; }

  function jump(to, clean) {
    run++; busy = false; waiting?.drop(); dim(); step = to;
    if (clean || !ui) { flowRun++; ui = fresh(); }
    follow(to); phone(to); keys.forEach(key => paint(key, to)); show(rest(to)); cue();
  }
  const pause = ms => new Promise(done => setTimeout(done, still() ? 0 : ms));

  // The tour moves one thing at a time and leaves each caption up long enough to read. Pause holds it there, and Next goes on.
  const calmed = () => calm.matches || document.documentElement.classList.contains('motion-paused');
  const settleIn = 900, reading = text => Math.max(3400, 1800 + plain(text).length * 50);
  let waiting = null, rush = false, stopped = false, began = 0;
  // A wait the visitor can hold or skip. Only the time for reading holds, so Pause never leaves a screen half changed.
  function wait(ms, read) {
    if (rush || calmed()) return Promise.resolve();
    return new Promise(done => {
      let left = ms, since = 0, timer = 0;
      const end = () => { clearTimeout(timer); waiting = null; done(); }, play = () => { since = performance.now(); timer = setTimeout(end, left); };
      waiting = { end, play, read, hold() { clearTimeout(timer); left -= performance.now() - since; }, drop() { clearTimeout(timer); waiting = null; } };
      if (!read || !stopped) play();
    });
  }
  const dim = () => $$('.is-now[data-node],.is-now[data-more]').forEach(el => el.classList.remove('is-now'));
  function holdTour(on) {
    stopped = on; if (waiting?.read) waiting[on ? 'hold' : 'play']();
    paintRide();
  }
  function skip() { rush = true; waiting?.end(); }
  function paintRide() { $('.cb-ride').hidden = !busy || calmed(); $('[data-hold]').innerHTML = icon(stopped ? glyphs.play : '<path d="M9 6v12M15 6v12"/>') + (stopped ? 'Play' : 'Pause'); }

  async function next() {
    if (busy || step >= last) return;
    const me = ++run, b = co(), to = step + 1, held = root.contains(document.activeElement);
    const live = () => me === run, stops = tour[to].filter(stop => stop[1]).length;
    busy = true; rush = stopped = false; began = performance.now(); flowRun++; follow(to); cue();
    if (held && !calmed()) $('[data-on]').focus({ preventScroll: true });
    // What the customer does comes first, on their phone, before any screen changes.
    if (to === 7) { show(small.matches ? 'phone' : view); phone(6, false, 'now'); await wait(1900); if (!live()) return; phone(6, false, 'done'); await wait(1700); if (!live()) return; phone(7); await wait(2200, true); }
    else if (to === 1 || to === 3) { show(small.matches ? 'phone' : view); phone(to); await wait(2200, true); }
    if (!live()) return;
    let n = 0, answered = ![2, 4, 6].includes(to);
    for (const [key, text] of tour[to]) {
      rush = false;
      const words = text && text(b), tab = nodes.find(x => x.dataset.node === key), node = tab.offsetParent || !$('[data-more]').offsetParent ? tab : $('[data-more]');
      paint(key, key === 'calendar' ? to - 1 : to);
      show(key); node.classList.add('is-now');
      if (words) say(tools[key][0] + (stops > 1 ? `, ${++n} of ${stops}` : ''), words);
      if (!answered) phone(step, true);
      // A stop with nothing to say is where the visitor takes over, so the next caption goes up with it.
      if (!words) break;
      await wait(settleIn); if (!live()) return;
      // The screen is still by now, so the change on it is the only thing that moves.
      if (key === 'calendar') paint(key, to);
      if (!answered) { answered = true; await wait(900); if (!live()) return; phone(to); }
      await wait(reading(words), true); if (!live()) return;
      node.classList.remove('is-now');
    }
    rush = false; step = to; busy = false; dim();
    keys.forEach(key => { if (key !== view) paint(key, to); });
    if (small.matches && (to === 2 || to === 6)) show('phone');
    cue();
    if (held) (step === last ? $('[data-ask]') : go).focus({ preventScroll: true });
  }

  let quiet;
  function toast(text) { const el = $('.cb-toast'); el.textContent = plain(text); el.classList.add('is-on'); clearTimeout(quiet); quiet = setTimeout(() => el.classList.remove('is-on'), 4200); }

  // Everything a visitor can press inside the screens.
  async function act(name) {
    if (busy) jump(step + 1);
    const [what, id] = name.split(':'), b = co();
    const to = (key, change) => { Object.assign(ui, change); if (ui.open[key] === false) ui.open[key] = true; paint(key, step); show(key); };
    if (what === 'ask' || what === 'asks') { if (id) $('.cb-ask input').value = questionsToAsk[id]; else $('.cb-ask input').value = ''; tell(id && lookUp(b, step, questionsToAsk[id])); $(id ? '.cb-found' : '.cb-answers button').focus({ preventScroll: true }); return; }
    if (what === 'mute') { ui.mute[ui.mute.has(id) ? 'delete' : 'add'](id); paintAlerts(); cue(); $(`[data-act="${name}"]`).focus({ preventScroll: true }); return; }
    if (what === 'missed') return missed();
    if (what === 'trail') { ui.sheet.wide = !ui.sheet.wide; return paint('sheet', step); }
    if (what === 'cell') { const el = $(`[data-cell="${name.slice(5)}"]`); bring(behavior => el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior })); el.focus({ preventScroll: true }); return; }
    if (what === 'mail') { if (id !== 'story') ui.read.add(id); if (ui.gone.has(id) !== (ui.tab === 'gone')) ui.tab = ui.gone.has(id) ? 'gone' : 'all'; to('inbox', { mail: id }); }
    else if (what === 'new') to('inbox', { mail: 'new' });
    else if (what === 'acct') { to('inbox', { acct: id, tab: 'all', find: '', mail: '' }); if (tiny.matches || setup.device === 'phone') { ui.open.inbox = false; paint('inbox', step); } }
    else if (what === 'tab') to('inbox', { tab: id, find: '', mail: '' });
    else if (what === 'back') { ui.open[id] = false; ui.linking = false; paint(id, step); }
    else if (what === 'archive') { const away = !ui.gone.has(ui.mail); ui.gone[away ? 'add' : 'delete'](ui.mail); to('inbox', { mail: '' }); toast(away ? 'Archived' : 'Moved back to the inbox'); }
    else if (what === 'flag') { ui.flagged[ui.flagged.has(ui.mail) ? 'delete' : 'add'](ui.mail); paint('inbox', step); }
    else if (what === 'unread') { ui.read.delete(ui.mail); paint('inbox', step); toast('Marked unread'); }
    else if (what === 'reply') { ui.replied.add(ui.mail); paint('inbox', step); toast('Sample reply sent'); }
    else if (what === 'book') { const first = id ? +id : days.findIndex((_, i) => openTimes(b, i).length); to('calendar', { booking: true, peek: null, bookDay: Math.max(0, first) }); $('.cb-booker [aria-pressed=true]')?.focus({ preventScroll: true }); return cue(); }
    else if (what === 'bookday') to('calendar', { bookDay: +id });
    else if (what === 'unbook') { ui.booking = false; paint('calendar', step); $('.cb-book-go').focus({ preventScroll: true }); return; }
    else if (what === 'take') { const [t, crew] = openTimes(b, ui.bookDay).find(x => x[0] === +id), people = [...businesses[biz].people.keys()].reverse(), idle = people.filter(p => !b.events.some(e => e[5] === p && !past(b, step, e))), p = idle[0] ?? people[ui.added.length % people.length]; ui.added.push([ui.bookDay, t, 1, crew, b.people[p][1], p]); Object.assign(ui, { booking: false, peek: b.events.length, day: ui.bookDay, off: new Set() }); if (ui.sheet) { ui.sheet.rows.push({ id: 'r' + (ui.sheet.rows.length + 1), name: plain(b.people[p][0]), need: plain(b.people[p][1]), value: 0, status: 'Qualified', person: p, visit: b.events.length }); delete ui.lane[p]; tellTeam(b.events.length); record(b.people[p][0], `booked online with ${b.crew[crew][0]}, ${short([ui.bookDay, t])}`, 'event:' + b.events.length, ['calendar', `${b.people[p][0]} booked online`]); } keys.forEach(key => paint(key, step)); show('calendar'); toast(`${b.people[p][0]} booked online`); $('.cb-peek button')?.focus({ preventScroll: true }); return cue(); }
    else if (what === 'booked') to('invoices', { bill: '1047', linking: false });
    else if (what === 'today') to('calendar', { day: today(b, step), cal: b.view, peek: null });
    else if (what === 'cal') to('calendar', { cal: id, peek: null });
    else if (what === 'day') to('calendar', { day: +id, cal: 'day', peek: null });
    else if (what === 'src') { ui.hide[ui.hide.has(id) ? 'delete' : 'add'](id); paint('calendar', step); }
    else if (what === 'crew') { ui.off[ui.off.has(+id) ? 'delete' : 'add'](+id); paint('calendar', step); }
    else if (what === 'event') { const e = id === 'story' ? visit(b, step) : b.events[id]; to('calendar', { peek: id === 'story' ? id : +id, day: e[0], off: new Set(), hide: new Set() }); $('.cb-peek button')?.focus({ preventScroll: true }); return cue(); }
    else if (what === 'unpeek') { const from = ui.peek; ui.peek = null; paint('calendar', step); $(`#cb-calendar [data-act="event:${from}"]`)?.focus({ preventScroll: true }); return; }
    else if (what === 'late' || what === 'free') { const e = b.events[id], spot = what === 'late' && fits(+id, e[0], e[1] + .5, e[3]) ? [e[0], e[1] + .5, e[3]] : opening(+id); if (spot) move(+id, spot); else toast('This week is full'); }
    else if (what === 'tell') { const world = ui; for (const n of [1, 2, 3]) { world.told[id] = n; if (world !== ui) return; if (n === 3 && ui.sheet) { const e = b.events[id], person = who(b, e[5])[0]; tellTeam(+id); record('You', `let ${person} and ${b.crew[e[3]][0]} know the new time`, 'event:' + id, ['team', `${b.crew[e[3]][0]} has the new time`]); keys.forEach(key => key !== 'calendar' && paint(key, step)); cue(); } paint('calendar', step); await pause(1100); } return; }
    else if (what === 'room') to('team', { room: +id });
    else if (what === 'like') { const n = name.slice(5); ui.liked[ui.liked.has(n) ? 'delete' : 'add'](n); paint('team', step); }
    else if (what === 'at') { to('team', {}); const box = $('#cb-team textarea'); box.value = `@${b.crew[id][0]} `; box.focus({ preventScroll: true }); return; }
    else if (what === 'layout') to('customers', { layout: id, person: null });
    else if (what === 'tick') { const n = name.slice(5); ui.ticked[ui.ticked.has(n) ? 'delete' : 'add'](n); paint('customers', step); }
    else if (what === 'link') to('invoices', { linking: true });
    else if (what === 'person') to('customers', { person: id === 'story' ? id : +id });
    else if (what === 'unperson') { const from = ui.person; ui.person = null; paint('customers', step); $(`#cb-customers [data-act="person:${from}"]`)?.focus({ preventScroll: true }); return; }
    else if (what === 'bill') to('invoices', { bill: id, linking: false });
    else if (what === 'nudge') { ui.nudged.add(ui.bill); paint('invoices', step); toast('Sample reminder sent'); }
    else if (what === 'go') show(id);
    else if (what === 'flow') { flowRun++; to('flows', { flow: id === 'own' ? id : +id, at: -1, playing: false }); }
    else if (what === 'write' || what === 'files') { const who = id || (ui.person ?? 0); to('customers', { person: who === 'story' ? who : +who }); if (what === 'write') { $('.cb-quick-text input').focus({ preventScroll: true }); return cue(); } $('.cb-shots').scrollIntoView({ block: 'nearest' }); }
    else if (what === 'stage') setStage(id, +name.split(':')[2]);
    else if (what === 'view') viewer(id, +name.split(':')[2]);
    else if (what === 'share') { const set = ui.shots[id] ||= new Set(), n = +name.split(':')[2]; set[set.has(n) ? 'delete' : 'add'](n); paint('customers', step); viewer(id, n, 'share'); }
    else if (what === 'when') { ui.own.when = +id; paint('flows', step); }
    else if (what === 'then') { const list = ui.own.then, n = list.indexOf(+id); if (n >= 0) { if (list.length > 1) list.splice(n, 1); } else if (list.length < 5) list.push(+id); else toast('Five is plenty for one workflow'); paint('flows', step); }
    else if (what === 'check') { ui.own.ask = !ui.own.ask; paint('flows', step); }
    else if (what === 'edit') { flowRun++; Object.assign(ui, { at: -1, playing: false }); paint('flows', step); }
    else if (what === 'step') { flowRun++; Object.assign(ui, { at: +id, playing: false }); paint('flows', step); }
    else if (what === 'power') { const n = String(ui.flow), on = !ui.power.has(n); ui.power[on ? 'add' : 'delete'](n); paint('flows', step); toast(on ? 'This workflow is on' : 'This workflow is off'); }
    else if (what === 'run') runFlow(0);
    else if (what === 'approve') runFlow(ui.at + 1);
    else if (what === 'watch') { flowRun++; to('flows', { at: -1 }); cue(); if (small.matches) $('.cb-scene').scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); runFlow(0); return; }
    cue();
    // Repainting replaces the pressed button, so hand the focus back.
    if (document.activeElement === document.body) [...$$(`.cb-screen .is-on [data-act="${name}"]`), ...$$('.cb-screen .is-on .cb-main-go'), ...nodes].find(el => el.offsetParent && (el.dataset.node ? el.dataset.node === screen : !el.disabled))?.focus({ preventScroll: true });
  }

  // A customer's stage. For someone who came in through the sheet, it follows the visit, the same as their row.
  function setStage(id, n) {
    const row = lead(+id), b = co(), name = who(b, id === 'story' ? -1 : +id)[0];
    if (row) toast(sheets.booked(row) ? 'The stage follows the visit on the calendar' : n ? `Book ${call(name)} in the sheet and this moves by itself` : `${call(name)} is waiting for a time`);
    else { if ((ui.lane[id] ?? -1) !== n) record('You', `moved ${name} to ${stages[n]}`, 'person:' + id); ui.lane[id] = n; toast(`Moved to ${stages[n]}`); }
    keys.forEach(key => paint(key, step)); cue();
  }

  // ---- changes made in the sheet
  function tellTeam(id) {
    const b = co(), e = b.events[id], [d, m] = beat(b, step), n = ui.sheet.log.filter(x => x.step === step).length + 1;
    (ui.talk[0] ||= []).push([0, 'Schedule', clockAt([d, m + n]).slice(4), `${b.crew[e[3]][0]} has this one.<span class="cb-job"><b>${e[4]}</b><span>${who(b, e[5]).filter((_, i) => i % 3 === 0).join(', ')}</span><span>${days[e[0]]}, ${time(e[1])} to ${time(e[1] + e[2])}</span></span>`]);
  }
  // Bring a row into view. A short way glides. A long way would rush every row past, so the sheet fades in at the right place instead.
  function bring(move) {
    const boxes = ['.cb-ledger', '.cb-cells'].map(q => $(q)), was = boxes.map(box => box.scrollTop);
    move('auto');
    if (still()) return;
    if (boxes.some((box, i) => Math.abs(box.scrollTop - was[i]) > box.clientHeight)) { boxes[0].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' }); return; }
    boxes.forEach((box, i) => { box.scrollTop = was[i]; }); move('smooth');
  }
  // On a phone the rows scroll the next step out of sight, so bring it back after a booking.
  function seeNext() { const box = $('.cb-ledger'); if (box.scrollTop < 40) return; bring(behavior => box.scrollTo({ top: 0, behavior })); $('.cb-hint button')?.focus({ preventScroll: true }); }
  function settle(id, text) { ui.sheet.hot = id; keys.forEach(key => paint(key, step)); ui.sheet.hot = null; cue(); if (text) toast(text); }
  function missed() {
    const { row, added } = sheets.addCall(ui.sheet.rows, businesses[biz].sheet.call), n = ui.sheet.rows.indexOf(row) + 2;
    if (added) { record(esc(row.name), `called from ${row.number} and nobody could pick up`, 'go:sheet', ['text', `Missed call from ${esc(row.name)}`]); row.at = clockAt(ui.sheet.log.at(-1).at); }
    settle(row.id, added ? '' : `That call is already in row ${n}`);
    const el = $(`[data-cell="${row.id}:status"]`); if (el) bring(behavior => el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior })); el?.focus({ preventScroll: true });
  }
  // Why a person can't take a time, in words.
  function inTheWay(b, id, spot, long) {
    const hit = sheets.clash(busyTimes(b, id), [spot[0], spot[1], long, spot[2]]), who_ = b.crew[spot[2]][0];
    return !hit ? '' : hit[5] === undefined ? `${who_}’s ${short(hit)} is kept for ${b.first}` : `${who_} is with ${call(who(b, hit[5])[0])} then`;
  }
  // One cell changed. Returns the reason when it can't be, and then nothing changes anywhere.
  function edit(id, field, value) {
    const row = ui.sheet.rows.find(x => x.id === id), b = co(), name = esc(row.name), e = sheets.booked(row) ? b.events[row.visit] : null;
    const log = (what, note) => record('You', what, sheets.booked(row) ? 'event:' + row.visit : row.person !== undefined ? 'person:' + row.person : 'go:sheet', note);
    if (field === 'name' || field === 'need') {
      const text = String(value).trim().replace(/\s+/g, ' ');
      if (!text) return field === 'name' ? 'Every row needs a name' : 'Say what they need';
      if (text === row[field]) return '';
      ui.sheet.rows.forEach(x => { if (x === row || field === 'name' && row.person !== undefined && x.person === row.person) x[field] = text; });
      log(field === 'name' ? `renamed ${name} to ${esc(text)}` : `changed what ${name} needs to ${esc(text)}`);
    } else if (field === 'value') {
      const n = sheets.readValue(value);
      if (n === null) return 'Type an amount, such as 250';
      if (n === row.value) return '';
      log(`changed ${name}’s value from ${money(row.value)} to ${money(n)}`); row.value = n;
    } else if (field === 'status') {
      const no = sheets.refuse(row, value);
      if (no) return no;
      row.status = value;
      if (value === 'Qualified' && row.person === undefined) row.person = b.people.length;
      if (value !== 'Qualified') delete row.crew;
      log(`marked ${name} ${value}`);
    } else if (field === 'crew') {
      if (value === '') return '';
      const c = +value;
      if (!e) { row.crew = c; log(`picked ${b.crew[c][0]} for ${name}`); return ''; }
      const no = inTheWay(b, row.visit, [e[0], e[1], c], e[2]);
      if (no) return no;
      move(row.visit, [e[0], e[1], c]);
    } else if (field === 'time') {
      if (value === '') return '';
      const [d, t] = value.split(':').map(Number), c = e ? e[3] : row.crew, no = inTheWay(b, e ? row.visit : -1, [d, t, c], e ? e[2] : 1);
      if (no) return no;
      if (e) { move(row.visit, [d, t, c]); return ''; }
      ui.added.push([d, t, 1, c, row.need, row.person, row.call ? 'Came in as a missed call.' : 'Booked from the sheet.']);
      row.visit = b.events.length; delete ui.lane[row.person]; tellTeam(row.visit);
      log(`booked ${name} with ${b.crew[c][0]}, ${short([d, t])}`, ['team', `${b.crew[c][0]} has the job with ${name}`]);
      toast(`Booked. ${b.crew[c][0]} knows, and it’s on the calendar`);
    }
    return '';
  }
  root.addEventListener('change', event => {
    const el = event.target.closest('[data-cell]');
    if (!el) return;
    const [id, field] = el.dataset.cell.split(':'), value = el.value, world = ui;
    // Wait for the focus to reach the next cell, so the repaint can put it back there.
    setTimeout(() => { if (world !== ui) return; if (busy) jump(step + 1); const no = edit(id, field, value); settle(id, no); if (field === 'time' && !no) seeNext(); });
  });
  root.addEventListener('keydown', event => {
    const el = event.target.closest('input[data-cell]');
    if (!el || event.isComposing) return;
    if (event.key === 'Escape') { el.value = el.defaultValue; el.select(); event.stopPropagation(); }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const [id, field] = el.dataset.cell.split(':'), ids = ui.sheet.rows.map(x => x.id), next = ids[ids.indexOf(id) + 1];
    el.blur(); $(`[data-cell="${next || id}:${field}"]`).focus();
  });

  // Escape closes only the picture, and the focus goes back to where it was opened from.
  $('.cb-view').addEventListener('keydown', event => { if (event.key === 'Escape') event.stopPropagation(); });
  $('.cb-view').addEventListener('close', event => { const from = event.currentTarget.dataset.from; $$(`[data-act="${from}"]`).find(el => el.offsetParent)?.focus({ preventScroll: true }); });
  $('.cb-view').addEventListener('click', event => { if (event.target === event.currentTarget || event.target.closest('[data-shut]')) event.currentTarget.close(); });
  root.addEventListener('click', event => {
    const hit = event.target.closest('button');
    if (!hit || dragged) return;
    const sheet = ['add', 'more', 'bell'].find(k => k in hit.dataset);
    if (sheet) { fold(sheet); return cue(); }
    if (hit.closest('.cb-menu')) fold();
    if (hit.dataset.act) act(hit.dataset.act);
    else if ('go' in hit.dataset || 'send' in hit.dataset) next();
    else if ('hold' in hit.dataset) holdTour(!stopped);
    // The start button was just here, so a double click must not skip the first step.
    else if ('on' in hit.dataset) { if (performance.now() - began > 600) skip(); }
    else if ('again' in hit.dataset) { jump(0, true); go.focus({ preventScroll: true }); }
    else if (hit.dataset.chapter) jump(chapters[hit.dataset.chapter][1]);
    else if (hit.dataset.set) choose(...hit.dataset.set.split(':'));
    else if (hit.dataset.mode) { mode = hit.dataset.mode; drawStack(hit.closest('[data-stack]') ? '[data-slot]' : ''); }
    else if (hit.dataset.slot) { opened = opened === hit.dataset.slot ? '' : hit.dataset.slot; drawStack(`[data-slot="${hit.dataset.slot}"]`); }
    else if (hit.dataset.quiz) { const [q, v] = hit.dataset.quiz.split(':'); answers[q] = v; if (done()) { const set = stack.suggest(answers); for (const k in set) setup[k] = set[k][0]; refresh(); look(answers.first); } drawStack(`[data-quiz="${q}:${v}"]`); }
    else if (hit.dataset.biz) { biz = hit.dataset.biz; jump(0, true); }
    else if (hit.dataset.node || hit.dataset.look) look(hit.dataset.node || hit.dataset.look);
    else if ('swap' in hit.dataset) look(screen);
  });

  // ---- the stack: pick each app, or answer four questions and get a set with reasons
  let mode = 'pick', opened = '';
  const answers = {}, done = () => Object.keys(questions).every(q => answers[q]);
  function drawStack(focus) {
    const box = $('[data-stack]');
    $$('[data-mode]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.mode === mode)));
    box.setAttribute('aria-label', mode === 'pick' ? 'Pick your apps' : 'Four quick questions');
    const chips = opened && slots[opened];
    if (mode === 'pick') box.innerHTML = `<div class="cb-slots">${Object.entries(slots).map(([key, v]) => `<button type="button" data-slot="${key}" aria-expanded="${key === opened}" aria-label="${v.label}: ${picked(key)}"><small>${v.label}</small><span>${mark(picked(key))}<b>${picked(key)}</b>${icon('<path d="m7 10 5 5 5-5"/>')}</span></button>`).join('')}</div>${chips ? `<div class="cb-apps" role="group" aria-label="${chips.label}"><h4>${chips.label}</h4>${Object.entries(chips.apps).map(([key, name]) => `<button type="button" data-set="${opened}:${key}" ${pressed(setup[opened] === key)}>${mark(name)}${name}</button>`).join('')}<p>Use something else? <a href="/start?offer=custom">Tell us</a> and we’ll check it.</p></div>` : ''}`;
    else {
      const set = done() && stack.suggest(answers);
      box.innerHTML = `<div class="cb-quiz">${Object.entries(questions).map(([q, [text, options]]) => `<div role="group" aria-label="${text}"><b>${text}</b>${Object.entries(options).map(([v, label]) => `<button type="button" data-quiz="${q}:${v}" ${pressed(answers[q] === v)}>${label}</button>`).join('')}</div>`).join('')}</div>
        <div class="cb-pick-out" aria-live="polite">${set ? `<h3>${setup.name ? `A good start for ${esc(setup.name)}` : 'A good start for you'}</h3><ul>${Object.entries(set).map(([key, [id, why]]) => `<li>${mark(slots[key].apps[id])}<span><small>${slots[key].label}</small><b>${slots[key].apps[id]}</b>${why}</span></li>`).join('')}</ul><p>It’s set up below, so click around. This is a starting point from your four answers. We go over it with you before anything is built.</p><div><button type="button" class="cb-swap-one" data-mode="pick">Swap an app</button><a href="/start?offer=custom">Ask us to build it</a></div>` : `<p>${Object.keys(answers).length ? `${4 - Object.keys(answers).length} to go.` : 'Four taps and we’ll set up the workspace below for you.'}</p>`}</div>`;
    }
    if (focus) $(focus)?.focus({ preventScroll: true });
  }
  // Show the screen the new app changes.
  const shows = { suite: () => screen === 'calendar' ? screen : 'inbox', chat: () => 'team', crm: () => 'customers', pay: () => 'invoices', books: () => 'invoices', book: () => 'calendar', phone: () => 'customers', files: () => 'customers', promo: () => 'flows', auto: () => 'flows' };
  function choose(key, value) {
    setup[key] = value;
    if (key === 'crm') ui.person = null;
    if (key === 'books') Object.assign(ui, { bill: '1047', linking: false });
    if (key === 'promo') { const n = own.then.findIndex(x => x[2] === 'promo'), list = ui.own.then; flowRun++; if (!list.includes(n)) { if (list.length > 4) list.pop(); list.push(n); } Object.assign(ui, { flow: 'own', playing: false, at: list.indexOf(n) + 1 + ui.own.ask }); ui.open.flows = true; }
    refresh();
    if (key === 'device') return;
    look(shows[key]()); drawStack(`[data-set="${key}:${value}"]`);
    if (key === 'phone' || key === 'files') { if (ui.person === null) ui.person = 0; paint('customers', step); if (key === 'files') { const card = $('.cb-card'); card.scrollTop = $('.cb-shots').offsetTop - 60; } }
    if (key === 'book') { act('book').then(() => $(`[data-set="${key}:${value}"]`)?.focus({ preventScroll: true })); }
  }
  // Take the chosen apps along to the sign-up form, in this browser tab only.
  root.addEventListener('click', event => {
    const link = event.target.closest('a[href^="/start"]');
    if (!link) return;
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    try { rules.savePicks(sessionStorage, { name: setup.name, apps: [...new Set(Object.keys(slots).map(picked))] }, id, Date.now()); link.href = `/start?offer=custom&picks=${id}`; } catch { /* The form still works without it. */ }
  });

  // Repaint every screen where it stands, for a new name or a new tool.
  function refresh() { if (busy) jump(step + 1); phone(step); keys.forEach(key => paint(key, step)); show(view); cue(); }
  root.addEventListener('input', event => {
    const el = event.target;
    if ('name' in el.dataset) { setup.name = el.value.trim(); refresh(); if (mode === 'ask' && done()) drawStack(); }
    else if ('find' in el.dataset) { ui.find = el.value; $('.cb-mails').innerHTML = mailRows(co(), step); }
    else if (el.dataset.write) {
      const [what, id] = el.dataset.write.split(':'), text = esc(el.value);
      if (what === 'note') ui.notes[id] = text; else if (what === 'mail') ui.drafts[id] = text; else if (text.trim()) ui.words[what] = text; else delete ui.words[what];
    }
  });
  root.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const form = event.target, data = new FormData(form), text = esc(String(data.get('text') || '').trim()), b = co(), world = ui;
    if (form.dataset.form === 'ask') { tell(text ? lookUp(b, step, String(data.get('text'))) : null); return; }
    if (form.dataset.form === 'mail') { if (!text) return; ui.mail = ''; ui.tab = 'all'; paint('inbox', step); toast(`Sample mail to ${data.get('to')} sent${data.get('from') ? ' from ' + data.get('from') : ''}`); $('#cb-inbox .cb-mail')?.focus({ preventScroll: true }); }
    else if (form.dataset.form === 'link') {
      const p = +data.get('to'), total = Math.min(9999, Math.max(1, Math.round(+data.get('total') || 95))), link = { p, total, state: 'Sent', lines: [['Payment link', total]] };
      ui.links.push(link); Object.assign(ui, { linking: false, bill: 'link' + (ui.links.length - 1) }); paint('invoices', step); toast(`Sample link sent to ${b.people[p][0]}`);
      await pause(2400); link.state = 'Paid'; if (world === ui && !busy) { paint('invoices', step); toast(`${b.people[p][0]} paid ${money(total)}`); }
    } else if (form.dataset.form === 'text') {
      if (!text) return;
      const who = ui.person, list = ui.sent[who] ||= [], again = there => { paint('customers', step); if (there) $('.cb-quick-text input')?.focus({ preventScroll: true }); };
      list.push(['me', text]); again(true); toast(`Sample text sent with ${app('text')}`);
      await pause(1700); if (world !== ui || busy) return;
      const box = $('.cb-quick-text input'), typed = ui.person === who && box?.value, there = document.activeElement === box;
      list.push(['them', answer(text)]); again(there); if (typed) $('.cb-quick-text input').value = typed;
    } else if (form.dataset.form === 'chat') {
      if (room0(form)) return next();
      if (!text) return;
      const room = ui.room, talk = ui.talk[room] ||= [], name = (b.crew.find(c => text.includes(c[0])) || b.crew[(talk.length >> 1) % 3])[0];
      talk.push([0, 'You', 'Just now', text]); ui.typing = [room, name]; paint('team', step); $('#cb-team textarea').focus({ preventScroll: true });
      await pause(1500); if (world !== ui) return;
      talk.push([0, name, 'Just now', answer(text)]); ui.typing = null; if (busy) return;
      const typed = $('#cb-team textarea').value, there = document.activeElement === $('#cb-team textarea'); paint('team', step); const box = $('#cb-team textarea'); if (typed && room === ui.room) box.value = typed; if (there) box.focus({ preventScroll: true });
    }
  });
  const room0 = form => Boolean(form.querySelector('[data-send]'));

  // Drag a visit to a new time, or to someone else in the day view. The buttons in its card do the same.
  // Both times in the story stay clear at every step, because a visitor can jump back and play it again.
  const kept = b => b.visit.map(v => [...v, 0]);
  const busyTimes = (b, skip) => [...b.events.filter((_, i) => i !== skip), ...kept(b)];
  const fits = (id, d, t, c) => { const b = co(); return rules.isFree(b.from, busyTimes(b, id), [d, t, b.events[id][2], c]); };
  // Hours a customer could still book, each with the first person who is free.
  function openTimes(b, d) {
    return rules.openTimes(b.from, b.crew.length, busyTimes(b, -1), d, now(b, step));
  }
  const opening = id => { const b = co(), e = b.events[id]; for (let d = e[0]; d < 5; d++) for (let t = d === e[0] ? e[1] + .5 : b.from + 1; t + e[2] <= b.from + 8; t += .5) if (fits(id, d, t, e[3])) return [d, t, e[3]]; return null; };
  function move(id, spot) {
    const old = co().events[id], same = old[0] === spot[0] && old[1] === spot[1] && old[3] === spot[2];
    ui.moved[id] = spot;
    if (!same) { const b = co(), e = b.events[id], name = who(b, e[5])[0], text = `${name} is now ${short(e)} with ${b.crew[e[3]][0]}`; record('You', `moved ${name} to ${short(e)} with ${b.crew[e[3]][0]}`, 'event:' + id, ['calendar', text]); }
    delete ui.told[id]; Object.assign(ui, { peek: id, day: spot[0] }); keys.forEach(key => paint(key, step)); }
  let dragged = false;
  root.addEventListener('pointerdown', event => {
    const el = event.target.closest('.is-loose'); dragged = false;
    if (!el || busy || event.button || event.pointerType === 'touch') return;
    const id = +el.dataset.act.slice(6), b = co(), e = b.events[id], box = $('.cb-lanes').getBoundingClientRect(), day = ui.cal === 'day', cols = day ? 3 : 5, x = event.clientX, y = event.clientY;
    const grab = (y - el.getBoundingClientRect().top) / box.height * 8;
    let spot = null;
    const drag = ev => {
      if (!spot && Math.hypot(ev.clientX - x, ev.clientY - y) < 5) return;
      const col = Math.max(0, Math.min(cols - 1, Math.floor((ev.clientX - box.left) / box.width * cols))), t = b.from + Math.max(0, Math.min(8 - e[2], Math.round(((ev.clientY - box.top) / box.height * 8 - grab) * 2) / 2));
      spot = day ? [e[0], t, col] : [col, t, e[3]]; dragged = true;
      el.classList.add('is-dragged'); el.classList.toggle('is-clash', !fits(id, ...spot));
      Object.entries({ '--d': spot[0], '--t': t - b.from, '--c': spot[2] }).forEach(([k, v]) => el.style.setProperty(k, v)); el.querySelector('small').textContent = time(t);
    };
    const drop = () => { removeEventListener('pointermove', drag); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); if (!spot) return; const ok = fits(id, ...spot); $('#cb-calendar').dataset.moved = ''; if (ok) move(id, spot); else { paint('calendar', step); const b = co(), e = [spot[0], spot[1], b.events[id][2], spot[2]]; toast(rules.isFree(b.from, kept(b), e) ? 'That time is taken' : `Keep that time open for ${b.first}`); } cue(); setTimeout(() => { dragged = false; }, 0); };
    addEventListener('pointermove', drag); addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  });

  // On the board, a customer card can be dragged to another stage. The buttons on the customer's page do the same.
  root.addEventListener('pointerdown', event => {
    const el = event.target.closest('.is-card');
    if (!el || busy || event.button || event.pointerType === 'touch') return;
    dragged = false;
    const x = event.clientX, y = event.clientY, id = el.dataset.act.slice(7), columns = $$('[data-lane]');
    let over = null;
    const under = ev => columns.find(c => { const box = c.getBoundingClientRect(); return ev.clientX >= box.left && ev.clientX <= box.right; });
    const drag = ev => {
      if (!dragged && Math.hypot(ev.clientX - x, ev.clientY - y) < 6) return;
      dragged = true; over = under(ev); el.classList.add('is-lifted'); el.style.translate = `${ev.clientX - x}px ${ev.clientY - y}px`;
      columns.forEach(c => c.classList.toggle('is-over', c === over));
    };
    const drop = () => { removeEventListener('pointermove', drag); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); if (!dragged) return; if (over) setStage(id, +over.dataset.lane); else paint('customers', step); setTimeout(() => { dragged = false; }, 0); };
    addEventListener('pointermove', drag); addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  });

  // Looking around never changes the story. It stops a tour that is running.
  function look(name) { if (busy) jump(step + 1); show(name); }
  $('.cb-side').addEventListener('keydown', event => {
    const seen = nodes.filter(n => n.dataset.node !== 'phone' && n.offsetParent), i = seen.indexOf(document.activeElement);
    const to = { ArrowDown: (i + 1) % seen.length, ArrowRight: (i + 1) % seen.length, ArrowUp: (i + seen.length - 1) % seen.length, ArrowLeft: (i + seen.length - 1) % seen.length, Home: 0, End: seen.length - 1 }[event.key];
    if (i < 0 || to === undefined) return;
    event.preventDefault(); look(seen[to].dataset.node); seen[to].focus();
  });
  // Enter sends a chat message, the way chat apps do. Shift and Enter starts a new line.
  root.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.target.matches('.cb-compose textarea')) { event.preventDefault(); event.target.form.requestSubmit(); } });
  root.addEventListener('keydown', event => { if (event.key !== 'Escape' || busy) return; if (!$('.cb-answers').hidden) { tell(); $('.cb-ask input').focus({ preventScroll: true }); $('.cb-answers').hidden = true; return; } const sheet = !$('.cb-menu').hidden ? 'add' : !$('.cb-more').hidden ? 'more' : !$('.cb-alerts').hidden ? 'bell' : ''; if (sheet) { fold(); $(`[data-${sheet}]`).focus({ preventScroll: true }); } else if (screen === 'calendar' && ui.booking) act('unbook'); else if (screen === 'calendar' && ui.peek !== null) act('unpeek'); else if (screen === 'customers' && ui.person !== null) act('unperson'); });
  $('.cb-ask').addEventListener('focusin', event => { if (event.target.matches('input') && $('.cb-answers').hidden) { fold(); tell(); } });
  $('.cb-ask').addEventListener('focusout', event => { if (event.relatedTarget && !$('.cb-ask').contains(event.relatedTarget)) $('.cb-answers').hidden = true; });
  document.addEventListener('pointerdown', event => { if (!event.target.closest?.('.cb-ask')) $('.cb-answers').hidden = true; });
  small.addEventListener('change', () => { if (!busy) show(view === 'phone' ? rest(step) : screen); });
  tiny.addEventListener('change', cue);

  // Other parts of the site link straight to one screen.
  const linked = { email: 'inbox', crm: 'customers', sheet: 'sheet', projects: 'team', notes: 'team', reports: 'home', workflows: 'flows' };
  const open = name => { let to = rules.lookup(linked, name); if (to === 'sheet' && !ui.sheet) to = 'customers'; if (to) { jump(name === 'email' ? 1 : name === 'reports' ? last : 2); show(to); } };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('[data-workspace-link]');
    if (link && !event.defaultPrevented && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) open(link.dataset.workspaceLink);
  });

  jump(0, true); drawStack(); open(new URLSearchParams(location.search).get('tool'));
  // The floating chat button would cover the screens on a phone.
  new IntersectionObserver(([entry]) => document.documentElement.classList.toggle('board-in-view', entry.isIntersecting), { rootMargin: '-35% 0px -25% 0px' }).observe($('.cb-scene'));
})();
