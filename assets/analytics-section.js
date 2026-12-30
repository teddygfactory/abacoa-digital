// Loads the business map only when a visitor gets near it, so the rest of the page stays quick.
(() => {
  const host = document.getElementById('analyticsDemo');
  if (!host) return;
  const add = (tag, props) => new Promise((done, fail) => { const el = Object.assign(document.createElement(tag), props, { onload: done, onerror: fail }); document.head.append(el); });
  let started = false;
  const load = async () => {
    if (started) return; started = true; watch.disconnect();
    try {
      await Promise.all([add('link', { rel: 'stylesheet', href: 'assets/analytics-demo.css' }), add('script', { src: 'assets/map-data.js' })]);
      await add('script', { src: 'assets/analytics-demo.js' });
      const shortcuts = document.querySelector('#owner-dashboard .map-shortcuts');
      if (shortcuts) {
        for (const button of shortcuts.querySelectorAll('[data-map-jump]')) {
          const ask = button.dataset.mapJump === 'ask';
          button.addEventListener('click', () => {
            if (ask) host.dispatchEvent(new Event('map-question'));
            const charts = button.dataset.mapJump === 'charts';
            const target = host.querySelector(charts ? '.is-donut h3' : ask ? '.ab-ask form input' : '.ab-map canvas');
            if (charts) target.tabIndex = -1;
            target.focus({ preventScroll: true });
            const anchor = ask || charts ? target : host.querySelector('.ab-filters');
            anchor.scrollIntoView({ block: ask || charts ? 'center' : 'start', behavior: 'instant' });
          });
        }
        shortcuts.hidden = false;
      }
    } catch {
      host.style.minHeight = 0; host.innerHTML = '<p class="map-wait">The map didn’t load. Refresh the page to try again.</p>';
    }
  };
  const watch = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) load(); }, { rootMargin: '900px 0px' });
  watch.observe(host);
  // The page's floating chat button would sit on top of the map's own question box.
  new IntersectionObserver(([e]) => document.documentElement.classList.toggle('map-in-view', e.isIntersecting), { rootMargin: '-45% 0px -35% 0px' }).observe(host);
})();
