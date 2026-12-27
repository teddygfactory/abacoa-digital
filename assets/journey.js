// The before-and-after walkthrough on the homepage. Everything in it is sample data.
// Without this script the steps simply appear one after another.
(() => {
  const root = document.getElementById('journey');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[role=tab]')], panels = [...root.querySelectorAll('.jr-panel')];
  const back = document.getElementById('jrBack'), next = document.getElementById('jrNext'), count = document.getElementById('jrCount');
  const rail = root.querySelector('.jr-rail'), lines = [...root.querySelectorAll('.jr-lines li')], replay = document.getElementById('jrReplay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || navigator.connection?.saveData || document.documentElement.classList.contains('motion-paused');
  let at = 0, onScreen = false, timer, played = false;

  // The call plays by itself once, one line at a time, only while it can be seen.
  const PAUSE = [3200, 4600, 2600, 3200, 2800];
  function finishCall() { clearTimeout(timer); lines.forEach(line => line.classList.remove('is-waiting')); replay.textContent = 'Play the call again'; }
  function playCall() {
    clearTimeout(timer); played = true;
    if (still()) return finishCall();
    lines.forEach((line, i) => line.classList.toggle('is-waiting', i > 0)); replay.textContent = 'Show the whole call';
    let i = 1;
    const step = () => { if (i >= lines.length) return finishCall(); lines[i].classList.remove('is-waiting'); i++; timer = setTimeout(step, PAUSE[i - 1]); };
    timer = setTimeout(step, PAUSE[0]);
  }
  function sync() {
    if (!panels[1].hidden && onScreen) { if (!played) playCall(); else if (still()) finishCall(); }
    else finishCall();
  }
  function show(step, focusTab) {
    at = step;
    tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === at)); tab.tabIndex = i === at ? 0 : -1; tab.classList.toggle('is-past', i < at); });
    panels.forEach((panel, i) => { panel.hidden = i !== at; });
    back.disabled = at === 0;
    next.textContent = at === panels.length - 1 ? 'Start again' : 'Next: ' + tabs[at + 1].querySelector('span').textContent;
    count.textContent = `Step ${at + 1} of ${panels.length}`;
    rail.scrollTo({ left: tabs[at].offsetLeft - 20, behavior: reduced.matches ? 'auto' : 'smooth' });
    if (focusTab) tabs[at].focus({ preventScroll: true });
    sync();
  }
  // On a phone the next step can start above the screen, so bring its top back into view.
  function move(step) {
    show(step);
    if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'auto' : 'smooth' });
  }
  root.classList.add('is-ready');
  tabs.forEach((tab, i) => tab.addEventListener('click', () => show(i)));
  back.addEventListener('click', () => move(Math.max(0, at - 1)));
  next.addEventListener('click', () => move((at + 1) % panels.length));
  rail.addEventListener('keydown', event => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault(); show((to + tabs.length) % tabs.length, true);
  });

  replay.hidden = false;
  replay.addEventListener('click', () => lines.some(line => line.classList.contains('is-waiting')) ? finishCall() : playCall());

  const el = id => document.getElementById(id);
  const listing = el('jrListing'), sites = el('jrSites'), choices = [...root.querySelectorAll('[data-site]')];
  choices.forEach(button => button.addEventListener('click', () => {
    choices.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    const before = button.dataset.site === 'before';
    sites.classList.toggle('is-before', before);
    listing.classList.toggle('is-before', before); el('jrOpen').textContent = before ? 'Hours not listed' : 'Open · closes 6 PM';
    listing.setAttribute('aria-label', before ? 'The company’s old listing on a phone, with no photo, no hours and no call button.' : 'The company’s listing on a phone, with a photo, hours, a call button and a website button.');
    sites.querySelector('.is-new').setAttribute('aria-hidden', String(before)); sites.querySelector('.is-old').setAttribute('aria-hidden', String(!before));
  }));
  sites.querySelector('.is-old').setAttribute('aria-hidden', 'true');

  // The board: pick a person, take the next step, and every number that depends on it follows.
  const PEOPLE = {
    dana: { name: 'Dana', what: 'Runs but won’t cool. 81° inside since this morning.', where: '118 Heron Lane, Jupiter', phone: '(561) 555-0187', soon: 'Today, if possible', act: 'Add Dana at 3:00 PM', undo: 'Added. Undo', tag: 'New', done: '3:00' },
    luis: { name: 'Luis', what: 'Wants a price on a new system for a three-bedroom house.', where: 'Tequesta', phone: '(561) 555-0133', soon: 'This week', act: 'Mark the quote as sent', undo: 'Quote sent. Undo', tag: 'Quote', done: 'Sent' },
    joan: { name: 'Joan', what: 'Would like a tune-up before summer. Mornings are best.', where: 'Juno Beach', phone: '(561) 555-0168', soon: 'No rush', act: 'Mark as called back', undo: 'Called back. Undo', tag: 'Call', done: 'Called' }
  };
  const done = new Set(), people = [...root.querySelectorAll('[data-who]')];
  let who = 'dana';
  function drawBoard() {
    const p = PEOPLE[who], booked = done.has('dana');
    for (const [id, key] of [['jrWho', 'name'], ['jrWhat', 'what'], ['jrWhere', 'where'], ['jrPhone', 'phone'], ['jrSoon', 'soon']]) el(id).textContent = p[key];
    el('jrDo').textContent = done.has(who) ? p.undo : p.act; el('jrDo').classList.toggle('is-done', done.has(who));
    people.forEach(b => { const key = b.dataset.who; b.setAttribute('aria-pressed', String(key === who)); b.classList.toggle('is-done', done.has(key)); b.querySelector('em').textContent = done.has(key) ? PEOPLE[key].done : PEOPLE[key].tag; });
    el('jrWaiting').textContent = 3 - done.size; el('jrVisits').textContent = booked ? 4 : 3; el('jrUrgent').textContent = booked ? 0 : 1; el('jrUrgentTile').classList.toggle('is-red', !booked);
    el('jrSlot').className = booked ? 'is-booked' : 'is-open'; el('jrSlotName').textContent = booked ? 'Dana' : 'Open'; el('jrSlotWhat').textContent = booked ? 'AC not cooling' : 'One free spot';
  }
  people.forEach(b => b.addEventListener('click', () => { who = b.dataset.who; drawBoard(); }));
  el('jrDo').addEventListener('click', () => { done.has(who) ? done.delete(who) : done.add(who); drawBoard(); });

  new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; sync(); }).observe(root);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  show(0);
})();
