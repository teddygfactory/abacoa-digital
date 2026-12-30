// The before-and-after walkthrough on the homepage. Everything in it is sample data.
// Without this script the steps simply appear one after another.
(() => {
  const root = document.getElementById('journey');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[role=tab]')], panels = [...root.querySelectorAll('.jr-panel')];
  const back = document.getElementById('jrBack'), next = document.getElementById('jrNext'), end = document.getElementById('jrEnd'), count = document.getElementById('jrCount');
  const rail = root.querySelector('.jr-rail'), lines = [...root.querySelectorAll('.jr-lines li')], replay = document.getElementById('jrReplay');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || navigator.connection?.saveData || document.documentElement.classList.contains('motion-paused');
  let at = 0, onScreen = false, timer, played = false;

  // The call plays by itself once, one line at a time, only while it can be seen.
  // Longer lines stay longer before the next one appears.
  const hold = line => 1300 + line.textContent.length * 34;
  function finishCall() { clearTimeout(timer); lines.forEach(line => line.classList.remove('is-waiting')); replay.textContent = 'Replay the conversation'; }
  function playCall() {
    clearTimeout(timer); played = true;
    if (still()) return finishCall();
    lines.forEach((line, i) => line.classList.toggle('is-waiting', i > 1)); replay.textContent = 'Show it all now';
    let i = 2;
    const step = () => { if (i >= lines.length) return finishCall(); lines[i].classList.remove('is-waiting'); timer = setTimeout(step, hold(lines[i])); i++; };
    timer = setTimeout(step, hold(lines[0]) + hold(lines[1]));
  }
  function sync() {
    if (!panels[1].hidden && onScreen) { if (!played) playCall(); else if (still()) finishCall(); }
    else finishCall();
  }
  function show(step, focusTab) {
    at = step;
    tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === at)); tab.tabIndex = i === at ? 0 : -1; });
    panels.forEach((panel, i) => { panel.hidden = i !== at; });
    back.disabled = at === 0;
    const last = at === panels.length - 1;
    if (last && document.activeElement === next) back.focus({ preventScroll: true });
    next.hidden = last; end.hidden = !last;
    if (!last) next.textContent = `Next: ${tabs[at + 1].textContent} →`;
    count.textContent = `Step ${at + 1} of ${panels.length}`;
    if (focusTab) tabs[at].focus({ preventScroll: true });
    sync();
  }
  // On a phone the next step can start above the screen, so bring its top back into view.
  function move(step, focusTab) {
    show(step, focusTab);
    // Replay focuses the tab. Respect the journey’s scroll margin even when the header only partly covers it.
    if (focusTab || root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'auto' : 'smooth' });
  }
  root.classList.add('is-ready');
  tabs.forEach((tab, i) => tab.addEventListener('click', () => show(i)));
  back.addEventListener('click', () => move(Math.max(0, at - 1)));
  next.addEventListener('click', () => {
    // WebKit need not focus a clicked button. Give focus to Back before Next disappears.
    if (at === panels.length - 2) back.focus({ preventScroll:true });
    move(Math.min(at + 1, panels.length - 1));
  });
  rail.addEventListener('keydown', event => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault(); show((to + tabs.length) % tabs.length, true);
  });

  replay.hidden = false;
  replay.addEventListener('click', () => lines.some(line => line.classList.contains('is-waiting')) ? finishCall() : playCall());

  const el = id => document.getElementById(id);
  // The same call with nobody there to take it.
  const calls = [...root.querySelectorAll('[data-call]')], call = el('jrCall');
  calls.forEach(button => button.addEventListener('click', () => {
    setMissed(button.dataset.call === 'before');
    finishCall();
  }));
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
    dana: { name: 'Dana', what: 'The AC is running, but the house isn’t cooling.', where: '118 Heron Lane, Jupiter', phone: '(561) 555-0187', via: 'By phone, 2:14 PM', soon: 'Today, if possible', act: 'Add Dana at 3:00 PM', undo: 'Added. Undo', tag: 'New', done: '3:00' },
    luis: { name: 'Luis', what: 'Wants a price on a new system for a three-bedroom house.', where: 'Tequesta', phone: '(561) 555-0133', via: 'Website form, 1:20 PM', soon: 'This week', act: 'Mark the quote as sent', undo: 'Quote sent. Undo', tag: 'Quote', done: 'Sent' },
    joan: { name: 'Joan', what: 'Would like a tune-up before summer. Mornings are best.', where: 'Juno Beach', phone: '(561) 555-0168', via: 'By phone, 11:45 AM', soon: 'No rush', act: 'Mark as called back', undo: 'Called back. Undo', tag: 'Call', done: 'Called' }
  };
  const done = new Set(), people = [...root.querySelectorAll('[data-who]')];
  let who = 'dana', missed = false;
  // A missed call stays visible for comparison, without any of the answered call’s intake details.
  const isMissed = key => missed && key === 'dana';
  const GONE = { name: 'Dana', what: 'Nobody answered. Dana called the next company.', where: '—', phone: '—', soon: '—', via: 'Missed call, 2:14 PM', act: 'See the call answered', tag: 'Missed' };
  const callCopy = el('jrCallCopy').textContent, boardCopy = el('jrBoardCopy').textContent;
  const boardHead = el('jrBoardHead').textContent, danaSummary = el('jrDanaSummary').textContent;
  function setMissed(on) {
    missed = on; if (on) done.delete('dana');
    calls.forEach(b => b.setAttribute('aria-pressed', String((b.dataset.call === 'before') === on)));
    call.classList.toggle('is-missed', on);
    el('jrCallHead').textContent = on ? 'You’re on a job. It rings out.' : 'You’re on a job. It picks up.';
    el('jrCallCopy').textContent = on ? 'Dana leaves no message. Your team gets no address or callback number.' : callCopy;
    el('jrBoardCopy').textContent = on ? 'The 3:00 spot stays open. Only requests that need your attention count as waiting.' : boardCopy;
    el('jrDanaSummary').textContent = on ? 'No message' : danaSummary;
    el('jrMapHead').textContent = on ? 'See where calls ring out.' : 'Now Dana is a dot on your map.';
    drawBoard();
  }
  function drawBoard() {
    const p = isMissed(who) ? GONE : PEOPLE[who], booked = done.has('dana');
    el('jrBoardHead').textContent = missed ? 'Dana never reaches your team.' : booked ? 'Dana has the 3:00 spot.' : boardHead;
    for (const [id, key] of [['jrWho', 'name'], ['jrWhat', 'what'], ['jrWhere', 'where'], ['jrPhone', 'phone'], ['jrVia', 'via'], ['jrSoon', 'soon']]) el(id).textContent = p[key];
    el('jrDo').textContent = done.has(who) ? p.undo : p.act; el('jrDo').classList.toggle('is-done', done.has(who));
    let waiting = 0;
    people.forEach(b => {
      const key = b.dataset.who, handled = done.has(key);
      if (!isMissed(key) && !handled) waiting++;
      b.setAttribute('aria-pressed', String(key === who));
      b.classList.toggle('is-done', handled);
      b.querySelector('em').textContent = isMissed(key) ? GONE.tag : handled ? PEOPLE[key].done : PEOPLE[key].tag;
    });
    el('jrWaiting').textContent = waiting; el('jrVisits').textContent = booked ? 4 : 3;
    el('jrSlot').className = booked ? 'is-booked' : 'is-open'; el('jrSlotName').textContent = booked ? 'Dana' : 'Open'; el('jrSlotWhat').textContent = booked ? 'AC not cooling' : 'One free spot';
  }
  people.forEach(b => b.addEventListener('click', () => { who = b.dataset.who; drawBoard(); }));
  el('jrDo').addEventListener('click', () => {
    if (isMissed(who)) { setMissed(false); move(1, true); return; }
    done.has(who) ? done.delete(who) : done.add(who); drawBoard();
  });

  new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; sync(); }).observe(root);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  show(0);
})();
