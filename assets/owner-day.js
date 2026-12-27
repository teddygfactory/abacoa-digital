// One sample workday for an owner: six moments, one tap each, on whichever screen is closest.
// Everything is made up, follows a fixed script and sends nothing.
(() => {
  const root = document.getElementById('owner-day'), stack = window.connectedBoardStack, photos = window.connectedBoardPhotos;
  if (!root || !stack || !photos) return;
  const { colors } = stack, crew = ['Luis', 'Ana', 'Rob'];
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const icons = {
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>', laptop: '<path d="M5 5h14v11H5zM2.500 19h19"/>', desktop: '<path d="M3 4h18v12H3zM12 16v4M8 20h8"/>',
    play: '<path d="M8 5.500v13l10.500-6.500z"/>', pause: '<path d="M8 5v14M16 5v14"/>', tick: '<path d="m5 12.500 4.500 4.500L19 7.500"/>'
  };
  // Each moment: when, where, which screen, what already happened, the one thing to decide, and what follows from it.
  const day = [
    { time: '6:45 AM', at: 'at the kitchen table', name: 'Kitchen', on: 'phone',
      people: [['Theo Banks', 'Our AC quit at midnight. Is anyone open?']], auto: [['Quo', 'Texted Theo back at 12:06 AM'], ['Gmail', 'Sorted 9 emails and kept 2 for you']],
      ask: ['Theo has no AC', '“Morning, Theo. Luis can be there at 8.”', 'Send it'], jobs: [['Luis', '8 AM', 'Theo Banks', 'No cooling']],
      then: [['Theo Banks', 'Thank you! I’ll be home.'], ['Luis', 'Got it. On my way.']], runs: [['Google Calendar', 'Put Theo on Luis’s day'], ['Teams', 'Told Luis, with the address']] },
    { time: '8:30 AM', at: 'at the office', name: 'Office', on: 'desktop',
      people: [['Marta Cole', 'Could someone do a tune-up today?']], auto: [['Notion', 'Made a page for Marta from the website form']],
      ask: ['Marta would like a tune-up', 'Ana is free at 1 PM, ten minutes away.', 'Book 1 PM'], jobs: [['Ana', '1 PM', 'Marta Cole', 'Tune-up']],
      then: [['Marta Cole', 'Perfect. See you at 1.'], ['Ana', 'I’ll bring the filters.']], runs: [['Google Calendar', 'Booked Ana for 1 PM'], ['Quo', 'Set a reminder text for noon']] },
    { time: '10:15 AM', at: 'out on a job', name: 'Job', on: 'phone',
      people: [['Luis', 'Theo’s is clean and cooling.', 1], ['Nadia Frost', 'Water is dripping by our vent.']], auto: [['Quo', 'Texted Nadia back after a missed call'], ['OneDrive', 'Saved Luis’s photo to Theo’s page']],
      ask: ['Nadia has a drip', 'Rob has 3 PM open. Offer it?', 'Offer 3 PM'], jobs: [['Rob', '3 PM', 'Nadia Frost', 'Drip by the vent']],
      then: [['Nadia Frost', 'Yes please, 3 works.'], ['Rob', 'I’ll bring the drain kit.']], runs: [['Google Calendar', 'Booked Rob for 3 PM'], ['Teams', 'Sent Rob the notes']] },
    { time: '12:30 PM', at: 'at lunch', name: 'Lunch', on: 'laptop',
      people: [['Harbor Dental', 'Could you send the quote for the second unit?']], auto: [['Notion', 'Filled in the quote from your price list']],
      ask: ['Harbor Dental’s quote is ready', 'Second rooftop unit, $1,840.', 'Send the quote'], jobs: [],
      then: [['Harbor Dental', 'Approved. When can you start?']], runs: [['OneDrive', 'Filed the signed quote'], ['Calendly', 'Offered them Thursday or Friday']] },
    { time: '3:05 PM', at: 'in the truck', name: 'Truck', on: 'phone',
      people: [['Ana', 'All done at Marta’s.']], auto: [['Stripe', 'Wrote the invoice for Marta’s tune-up']],
      ask: ['Marta’s invoice is ready', 'Tune-up and a new filter, $135.', 'Send the invoice'], jobs: [], paid: 135,
      then: [['Marta Cole', 'Just paid. Thanks, Ana was great!']], runs: [['Stripe', 'Took the $135 payment'], ['QuickBooks', 'Put it in the books'], ['Google Reviews', 'Asked Marta for a review']] },
    { time: '5:30 PM', at: 'at home', name: 'Home', on: 'laptop',
      people: [['Rob', 'Nadia’s drip is fixed. Heading home.']], auto: [['Gmail', 'Wrote tomorrow’s plan and sent it to the team']], jobs: [], then: [], runs: [] }
  ];
  const team = new Set(crew), end = day.length - 1;
  let at = 0, done = false, front = day[0].on, playing = 0, fresh = 0;
  const $ = s => root.querySelector(s), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const still = () => calm.matches || document.documentElement.classList.contains('motion-paused');
  const initials = name => name.split(' ').map(w => w[0]).join('');
  const mark = name => `<i class="od-mark" style="--c:${colors[name]}">${name[0]}</i>`;
  // Everything up to now, oldest first.
  const so = (before, after) => day.slice(0, at + 1).flatMap((m, i) => [...m[before], ...(i < at || done ? m[after] : [])]);
  const jobs = () => day.slice(0, at + 1).flatMap((m, i) => i < at || done ? m.jobs : []);
  const paid = () => day.slice(0, at + 1).reduce((sum, m, i) => sum + (m.paid && (i < at || done) ? m.paid : 0), 0);
  const taps = () => at + (done ? 1 : 0);

  root.innerHTML = `<div class="od-top"><div class="od-where"><span data-place></span></div><div class="od-pick" role="group" aria-label="Which screen you are on">${['desktop', 'laptop', 'phone'].map(d => `<button type="button" data-on="${d}">${svg(icons[d])}${d.replace(/^./, c => c.toUpperCase())}</button>`).join('')}</div><button type="button" class="od-play" data-play></button></div>
    <div class="od-body"><section class="od-feed" aria-label="Your people"><h3>Your people <b data-count="people"></b></h3><ul data-list="people"></ul></section>
      <div class="od-desk"><i class="od-sun" aria-hidden="true"></i>${['desktop', 'laptop', 'phone'].map(d => `<div class="od-device is-${d}" data-device="${d}"><div class="od-glass"></div></div>`).join('')}</div>
      <section class="od-feed is-auto" aria-label="Done on its own"><h3>Done on its own <b data-count="auto"></b></h3><ul data-list="auto"></ul></section></div>
    <ol class="od-line">${day.map((m, i) => `<li><button type="button" data-at="${i}"><i></i><b>${m.time.replace(' ', '<small> ')}</small></b><span>${m.name}</span></button></li>`).join('')}</ol><p class="od-say" role="status"></p>`;

  function glass(device) {
    const m = day[at], list = jobs(), last = at === end;
    const count = [['taps from you', taps()], ['messages from people', so('people', 'then').length], ['things done on their own', so('auto', 'runs').length], ['paid today', '$' + paid()]];
    const board = `<div class="od-jobs"><h4>Today’s jobs</h4>${crew.map(c => { const j = list.find(x => x[0] === c); return `<p class="${j ? 'is-set' : ''}"><b>${c}</b><span>${j ? `${j[2]}<small>${j[1]}<em>, ${j[3]}</em></small>` : 'Open'}</span></p>`; }).join('')}</div>`;
    const card = last ? `<div class="od-card is-end"><small>That’s the day</small><dl>${count.map(c => `<div><dd>${c[1]}</dd><dt>${c[0]}</dt></div>`).join('')}</dl><a href="/start?offer=custom">Build mine</a></div>`
      : done ? `<div class="od-card is-done"><small>${svg(icons.tick)}Done</small><h4>${m.ask[0]}</h4><p>Your people and your apps have it from here.</p><button type="button" data-next>Next, ${day[at + 1].time}</button></div>`
      : `<div class="od-card"><small>Needs you</small><h4>${m.ask[0]}</h4><p>${m.ask[1]}</p><button type="button" data-yes>${m.ask[2]}</button></div>`;
    return `<header><b>Palm Cooling</b><span>${m.time}</span></header><div class="od-two">${card}${last ? '' : board}</div>`;
  }
  const feed = (key, before, after, row) => { const all = so(before, after), n = all.length; $(`[data-count=${key}]`).textContent = n; $(`[data-list=${key}]`).innerHTML = all.map((x, i) => [x, n - i]).reverse().slice(0, 5).map(([x, back]) => row(x, back <= fresh[key] ? 'is-new' : '')).join(''); };

  function paint(from) {
    const m = day[at], size = k => done ? m[k === 'people' ? 'then' : 'runs'].length : m[k].length;
    fresh = { people: size('people'), auto: size('auto') };
    Object.assign(root.dataset, { front, moment: at });
    $('[data-place]').innerHTML = `${svg(icons[front])}<b>${m.time}</b> You’re ${m.at}`;
    root.querySelectorAll('[data-device]').forEach(el => { const on = el.dataset.device === front; el.firstElementChild.innerHTML = glass(el.dataset.device); el.classList.toggle('is-front', on); el.inert = !on; });
    root.querySelectorAll('[data-on]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.on === front)));
    root.querySelectorAll('[data-at]').forEach((el, i) => { el.classList.toggle('is-past', i < at || i === at && done); if (i === at) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
    $('[data-play]').innerHTML = playing ? svg(icons.pause) + 'Pause' : svg(icons.play) + (at === end ? 'Play it again' : 'Play the day');
    feed('people', 'people', 'then', ([who, text, pic], cls) => `<li class="${cls}${team.has(who) ? ' is-team' : ''}"><i>${initials(who)}</i><span><b>${who}<small>${team.has(who) ? 'Your team' : 'Customer'}</small></b>${text}${pic === undefined ? '' : `<em>${photos('ac', pic)}</em>`}</span></li>`);
    feed('auto', 'auto', 'runs', ([app, text], cls) => `<li class="${cls}">${mark(app)}<span>${text}<small>${app}</small></span></li>`);
    $('.od-say').textContent = done ? `${m.ask[2]}: done. ${m.then.length} ${m.then.length === 1 ? 'person' : 'people'} answered and ${m.runs.length} things ran on their own.` : at === end ? `You tapped ${taps()} times today.` : `${m.time}, ${m.at}, on your ${front}. ${m.ask[0]}.`;
    if (from) fly();
  }
  // A spark from the screen to each thing it set off.
  function fly() {
    if (still()) return;
    const box = root.getBoundingClientRect(), a = $('.is-front').getBoundingClientRect(), x = a.left + a.width / 2 - box.left, y = a.top + a.height / 2 - box.top;
    root.querySelectorAll('.is-new').forEach((el, i) => {
      const b = el.getBoundingClientRect(), dot = document.createElement('i'); dot.className = 'od-spark'; root.append(dot);
      const tx = b.left + 20 - box.left, ty = b.top + 20 - box.top, wait = i * 140;
      el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: wait + 520, fill: 'backwards', easing: 'ease-out' });
      dot.animate([{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translate(${(x + tx) / 2}px,${Math.min(y, ty) - 46}px)`, offset: .5 }, { transform: `translate(${tx}px,${ty}px)`, opacity: 1 }], { duration: 1000, delay: wait, fill: 'backwards', easing: 'ease-in-out' }).finished.then(() => dot.remove(), () => dot.remove());
    });
  }
  function go(i) { at = i; done = false; front = day[i].on; paint(); }
  function yes() { if (done || at === end) return; done = true; paint(true); }
  function stop() { clearTimeout(playing); playing = 0; }
  function step() {
    if (!root.isConnected) return;
    if (done) go(at + 1); else yes();
    playing = at === end ? 0 : setTimeout(step, done ? 4600 : 4200);
    paintPlay();
  }
  const paintPlay = () => { $('[data-play]').innerHTML = playing ? svg(icons.pause) + 'Pause' : svg(icons.play) + (at === end ? 'Play it again' : 'Play the day'); };

  root.addEventListener('click', event => {
    const el = event.target.closest('button');
    if (!el) return;
    const auto = playing; stop();
    if ('play' in el.dataset) { if (!auto) { if (at === end) go(0); playing = setTimeout(step, 900); } paintPlay(); return; }
    if ('yes' in el.dataset) yes();
    else if ('next' in el.dataset) go(at + 1);
    else if (el.dataset.at) go(+el.dataset.at);
    else if (el.dataset.on) { front = el.dataset.on; paint(); }
    // The pressed button is drawn again, so hand the focus back.
    if (document.activeElement === document.body) $('.is-front :is(button,a)').focus({ preventScroll: true });
  });
  // Stop the show when nobody can see it.
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && playing) { stop(); paintPlay(); } }).observe(root);
  paint();
})();
