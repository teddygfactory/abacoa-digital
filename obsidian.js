(() => {
  const root = document.documentElement;
  const toggle = document.getElementById('themeToggle');
  const meta = document.querySelector('meta[name="theme-color"]');
  function apply(choice) {
    root.dataset.theme = choice === 'light' ? 'light' : 'dark';
    const label = root.dataset.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    toggle?.setAttribute('aria-label', label);
    toggle?.setAttribute('title', label);
    meta?.setAttribute('content', root.dataset.theme === 'light' ? '#fbf0d7' : '#0d0f12');
    document.dispatchEvent(new Event('abacoa-theme-change'));
  }
  apply(root.dataset.theme);
  toggle?.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    apply(next);
    try { localStorage.setItem('abacoa-theme', next); } catch (_) {}
  });
  window.addEventListener('storage', event => {
    if (event.key === 'abacoa-theme' || event.key === null) apply(event.newValue);
  });
})();

(() => {
  const video = document.getElementById('elliotFilm');
  const play = document.getElementById('filmPlay');
  const label = document.getElementById('filmPlayLabel');
  const group = document.querySelector('.film-chapters');
  if (!video || !play) return;
  // Some engines leave the default caption track disabled. Initialize once so
  // later changes made through the native player still belong to the viewer.
  const captions = video.querySelector('track[kind="captions"][default]')?.track;
  if (captions?.mode === 'disabled' && !Array.from(video.textTracks).some(t => t.mode === 'showing')) {
    captions.mode = 'showing';
  }
  const chapters = [...(group?.querySelectorAll('[data-film-seek]') || [])];
  let pendingSeek = null;
  play.hidden = false; if (group) group.hidden = false;
  function updateChapter() {
    let active = 0;
    chapters.forEach((chapter, i) => { if (video.currentTime >= Number(chapter.dataset.filmSeek)) active = i; });
    chapters.forEach((chapter, i) => {
      if (i === active) chapter.setAttribute('aria-current', 'step');
      else chapter.removeAttribute('aria-current');
    });
  }
  function applySeek() {
    if (pendingSeek === null || video.readyState < 1) return;
    video.currentTime = Math.min(pendingSeek, Math.max(0, (video.duration || 40.042) - .1));
    pendingSeek = null;
    updateChapter();
  }
  // A source error may leave play() pending. Keep the next step and transcript usable.
  const notice = document.createElement('p');
  notice.className = 'media-notice';
  notice.hidden = true;
  notice.setAttribute('role', 'status');
  video.closest('figure').after(notice);
  let retry = false;
  function unavailable() {
    retry = true;
    play.hidden = false;
    label.textContent = 'Try the film again';
    notice.textContent = 'The film couldn’t load. Retry or read the transcript below.';
    notice.hidden = false;
  }
  video.addEventListener('error', event => {
    if (event.target === video || event.target.tagName === 'SOURCE') unavailable();
  }, true);
  video.addEventListener('playing', () => { retry = false; notice.hidden = true; });
  function start(at) {
    if (retry) { retry = false; video.load(); }
    if (Number.isFinite(at)) { pendingSeek = at; applySeek(); }
    const playback = video.play();
    playback?.catch(() => { play.hidden = false; });
    video.focus({ preventScroll: true });
    // A chapter may have been chosen below the fold on a small screen.
    const bounds = video.getBoundingClientRect();
    const header = document.getElementById('nav')?.getBoundingClientRect().bottom || 0;
    if (bounds.top < header || bounds.bottom > innerHeight) {
      video.scrollIntoView({ block:'center', behavior:'instant' });
    }
  }
  play.addEventListener('click', () => start(video.ended ? 0 : undefined));
  chapters.forEach(chapter => chapter.addEventListener('click', () => start(Number(chapter.dataset.filmSeek))));
  video.addEventListener('loadedmetadata', applySeek);
  video.addEventListener('play', () => { play.hidden = true; });
  video.addEventListener('ended', () => { play.hidden = false; label.textContent = 'Watch again'; });
  video.addEventListener('timeupdate', updateChapter);
  updateChapter();
})();
