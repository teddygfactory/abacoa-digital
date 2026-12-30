// Short silent clips on the homepage cards. One plays at a time, and none play
// when the visitor prefers less motion or has used the Pause motion button.
(() => {
  const root = document.documentElement;
  // Services use native controls. Opening a service only reveals its still.
  const examples = [...document.querySelectorAll('.service-film video')];
  examples.forEach(video => {
    const detail = video.closest('details');
    const message = document.createElement('p');
    message.className = 'media-notice';
    message.setAttribute('role', 'status');
    message.hidden = true;
    video.closest('figure').after(message);
    video.addEventListener('error', event => {
      if (event.target !== video && event.target.tagName !== 'SOURCE') return;
      message.textContent = 'The clip couldn’t load. The description and links below are still available.';
      message.hidden = false;
    }, true);
    video.addEventListener('playing', () => { message.hidden = true; });
    detail.addEventListener('toggle', () => { if (!detail.open) video.pause(); });
    video.addEventListener('play', () => {
      examples.forEach(other => { if (other !== video || !detail.open) other.pause(); });
    });
  });

  const cards = [...document.querySelectorAll('.clip-card')];
  if (!cards.length) return;

  // Number the stand-in clips on previews only, never on the public site.
  if (!/^(www\.)?abacoadigital\.com$|^abacoa-digital\.vercel\.app$/.test(location.hostname)) root.classList.add('show-clip-slots');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => saver || reduced.matches || root.classList.contains('motion-paused');
  const saver = navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '');
  let active = null;

  // Leave the stills in place until the visitor reaches the clips.
  function fetchNearby() {
    if (still()) return;
    const near = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting || still()) return;
      near.unobserve(entry.target);
      entry.target.querySelector('video').preload = 'metadata';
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

  // Focus can stay on an offscreen link after the visitor scrolls away.
  const onScreen = new IntersectionObserver(entries => {
    for (const entry of entries) if (!entry.isIntersecting && active === entry.target) activate(null);
  });
  cards.forEach(card => onScreen.observe(card));
  document.addEventListener('visibilitychange', () => { if (document.hidden) activate(null); });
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
