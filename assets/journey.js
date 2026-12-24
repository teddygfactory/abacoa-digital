// The before-and-after walkthrough on the homepage. Everything in it is sample data.
// Without this script the steps simply appear one after another.
(() => {
  const root = document.getElementById('journey');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[role=tab]')], panels = [...root.querySelectorAll('.jr-panel')];
  const back = document.getElementById('jrBack'), next = document.getElementById('jrNext'), count = document.getElementById('jrCount');
  const video = root.querySelector('.jr-scene video'), rail = root.querySelector('.jr-rail');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || navigator.connection?.saveData || document.documentElement.classList.contains('motion-paused');
  let at = 0, onScreen = false;

  function sync() {
    if (panels[at].contains(video) && onScreen && !still()) video.play().catch(() => {});
    else video.pause();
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

  const compare = document.getElementById('jrCompare'), slider = compare.querySelector('input');
  const slide = () => {
    compare.style.setProperty('--at', slider.value + '%');
    slider.setAttribute('aria-valuetext', slider.value > 60 ? 'Mostly the old website' : slider.value < 40 ? 'Mostly the new website' : 'Half and half');
  };
  slider.addEventListener('input', slide); slide();

  const slot = document.getElementById('jrSlot'), book = document.getElementById('jrBook'), note = document.getElementById('jrDayNote');
  book.addEventListener('click', () => {
    const added = slot.classList.toggle('is-added');
    book.textContent = added ? 'Dana · AC not cooling' : 'Add Dana at 3:00 PM';
    note.textContent = added ? 'Dana is on the list' : 'One open spot';
  });

  new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; sync(); }).observe(root);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  show(0);
})();
