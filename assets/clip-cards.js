// Short silent clips on the homepage cards. One plays at a time, and none play
// when the visitor prefers less motion or has used the Pause motion button.
(() => {
  const root = document.documentElement;
  const cards = [...document.querySelectorAll('.clip-card')];
  if (!cards.length) return;

  // Number the stand-in clips on previews only, never on the public site.
  if (!/^(www\.)?abacoadigital\.com$|^abacoa-digital\.vercel\.app$/.test(location.hostname)) root.classList.add('show-clip-slots');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => saver || reduced.matches || root.classList.contains('motion-paused');
  const saver = navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '');
  let active = null;

  // Nothing loads with the page. Once it has settled, clips near the screen are fetched so they start at once.
  function fetchNearby() {
    if (saver || reduced.matches) return;
    const near = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      near.unobserve(entry.target);
      entry.target.querySelector('video').preload = 'auto';
    }), { rootMargin: '300px 0px' });
    cards.forEach(card => near.observe(card));
  }
  if (document.readyState === 'complete') fetchNearby(); else addEventListener('load', fetchNearby, { once: true });
  cards.forEach(card => {
    const video = card.querySelector('video');
    video.addEventListener('playing', () => video.classList.add('is-playing'));
  });

  function activate(card) {
    if (active === card) return;
    active?.querySelector('video').pause();
    active = card;
    if (card && !still()) card.querySelector('video').play().catch(() => {});
  }
  function sync() {
    if (!active) return;
    const video = active.querySelector('video');
    if (still()) video.pause(); else video.play().catch(() => {});
  }
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  reduced.addEventListener('change', sync);

  if (matchMedia('(hover: hover)').matches) {
    cards.forEach(card => {
      card.addEventListener('pointerenter', () => activate(card));
      card.addEventListener('pointerleave', () => activate(null));
    });
  } else {
    // Touch: play the card crossing the middle of the screen.
    const middle = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) activate(entry.target);
      else if (active === entry.target) activate(null);
    }), { rootMargin: '-45% 0px -45% 0px' });
    cards.forEach(card => middle.observe(card));
  }
  cards.forEach(card => {
    card.addEventListener('focus', () => activate(card));
    card.addEventListener('blur', () => activate(null));
  });
})();
