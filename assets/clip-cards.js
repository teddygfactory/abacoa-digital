// Short silent clips on the homepage cards. One plays at a time, and none play
// when the visitor prefers less motion or has used the Pause motion button.
(() => {
  const root = document.documentElement;
  const cards = [...document.querySelectorAll('.clip-card')];
  if (!cards.length) return;

  // Number the stand-in clips on previews only, never on the public site.
  if (!/^(www\.)?abacoadigital\.com$|^abacoa-digital\.vercel\.app$/.test(location.hostname)) root.classList.add('show-clip-slots');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || root.classList.contains('motion-paused');
  let active = null;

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
