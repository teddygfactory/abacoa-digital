(() => {
  const menu = document.getElementById('mainNavLinks');
  const toggle = document.getElementById('navMenuToggle');
  if (!menu || !toggle) return;
  // A scrollable list can itself be a tab stop in Firefox. Tab into the first link.
  menu.tabIndex = -1;
  // Keep links in document order when WebKit uses controls-only tabbing.
  menu.querySelectorAll('a[href]').forEach(link => { link.tabIndex = 0; });
  const mobile = matchMedia('(max-width: 1100px)');
  function closeMenu(returnFocus = false) {
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') !== 'true';
    menu.classList.toggle('is-open', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') closeMenu(true);
  });
  document.addEventListener('click', event => {
    if (event.target.closest('#mainNavLinks a')) closeMenu();
    else if (!event.target.closest('#nav')) closeMenu();
  });
  // The desktop links precede the actions. In compact mode Tab follows Menu
  // into the visible list, then moves on to the other header controls.
  const actions = toggle.parentElement;
  function orderMenu() {
    const focusedLink = menu.contains(document.activeElement) ? document.activeElement : null;
    closeMenu();
    if (mobile.matches) toggle.after(menu);
    else actions.before(menu);
    if (focusedLink) {
      const visibleLink = focusedLink.getClientRects().length ? focusedLink : menu.querySelector('a');
      (mobile.matches ? toggle : visibleLink).focus({ preventScroll:true });
    }
  }
  menu.addEventListener('focusout', event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget) && event.relatedTarget !== toggle) closeMenu();
  });
  toggle.addEventListener('focusout', event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) closeMenu();
  });
  mobile.addEventListener('change', orderMenu);
  orderMenu();

  function revealTarget(hash) {
    let target;
    try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch (_) { return; }
    if (!target) return;
    const ancestors = [];
    for (let element = target; element; element = element.parentElement) {
      if (element.tagName === 'DETAILS') ancestors.push(element);
    }
    ancestors.reverse().forEach(details => { details.open = true; });
    return target;
  }
  // Open before default anchor scrolling, including links added by the demos.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && !link.hasAttribute('data-brain-node') && !link.hasAttribute('data-agent-topic')) revealTarget(link.hash);
  }, true);
  // The small-screen directory keeps each demo in the DOM, including any edits.
  // Without scripts or in print the original continuous page stays available.
  const compact = matchMedia('(max-width: 760px)');
  const directory = document.getElementById('demo-index');
  const showAll = document.getElementById('showAllDemos');
  if (directory && showAll) {
    const sections = [...document.querySelectorAll('main > section[id]')];
    const pager = document.createElement('nav');
    pager.className = 'demo-pager container';
    pager.setAttribute('aria-label', 'Browse demos');
    pager.innerHTML = '<a href="#demo-index">↑ All demos</a><span></span><a>Next demo →</a>';
    let continuous = false;
    function showSelection() {
      const target = revealTarget(location.hash);
      let active = sections.find(section => section.contains(target));
      if (!location.hash) {
        const query = new URLSearchParams(location.search);
        if (query.has('story')) active = document.getElementById('system-film');
        else if (query.has('tool')) active = document.getElementById('connected-tools');
      }
      const single = compact.matches && !continuous;
      showAll.hidden = !compact.matches;
      showAll.textContent = continuous ? 'Show one demo at a time' : 'Show all demos on one page';
      for (const section of sections) {
        const parked = single && section !== active;
        if (parked && !section.classList.contains('demo-parked')) {
          section.querySelectorAll('video').forEach(video => video.pause());
          section.dispatchEvent(new Event('demo-pause'));
        }
        section.classList.toggle('demo-parked', parked);
      }
      if (single && active) {
        const i = sections.indexOf(active);
        pager.querySelector('span').textContent = (i + 1) + ' / ' + sections.length;
        pager.lastElementChild.href = '#' + sections[(i + 1) % sections.length].id;
        if (pager.parentNode !== active) active.prepend(pager);
      } else pager.remove();
    }
    showAll.addEventListener('click', () => {
      continuous = !continuous;
      showSelection();
    });
    compact.addEventListener('change', () => {
      // Reflow can move a live editor by several screens. Keep the choice of
      // reading mode and return to the same field even if its panel moved.
      const focused = document.activeElement;
      const editor = sections.find(section => section.contains(focused));
      const current = revealTarget(location.hash);
      const anchor = editor ? focused : current;
      if (compact.matches && !continuous && editor && !editor.contains(current)) {
        history.replaceState(history.state, '', '#' + editor.id);
      }
      showSelection();
      if (!anchor) return;
      requestAnimationFrame(() => {
        if (!anchor.getClientRects().length) return;
        if (editor && document.activeElement !== focused) focused.focus({ preventScroll:true });
        if (editor && focused !== editor && focused.id !== 'app-workbench') {
          // WebKit may finish scrolling a newly opened disclosure one frame later.
          function centerEditor() {
            if (document.activeElement !== focused || !focused.getClientRects().length) return;
            const rect = focused.getBoundingClientRect();
            const header = document.getElementById('nav').getBoundingClientRect().bottom;
            const offset = (rect.top + rect.bottom - innerHeight - header) / 2;
            window.scrollBy({ top:offset, behavior:'instant' });
          }
          centerEditor();
          requestAnimationFrame(centerEditor);
        } else alignTarget(anchor);
      });
    });
    function showLocation() {
      showSelection();
      if (!compact.matches) return;
      const target = revealTarget(location.hash);
      // WebKit can deliver hashchange after popstate has focused the section
      // and a keyboard user has already moved on to the next demo link.
      if (target?.contains(document.activeElement) && document.activeElement.matches('input,textarea,select,.demo-pager a')) return;
      if (target && (target === directory || sections.some(section => section.contains(target)))) {
        if (!target.hasAttribute('tabindex') && !target.matches('a,button,select,input,textarea,summary')) target.tabIndex = -1;
        target.focus({ preventScroll:true });
      }
    }
    window.addEventListener('hashchange', showLocation);
    window.addEventListener('popstate', showLocation);
    showSelection();
  }

  const extras = document.querySelectorAll('.home-extra');
  if (extras.length) {
    function layoutExtras() {
      for (const group of extras) {
        if (!compact.matches || group.contains(document.activeElement)) group.open = true;
        else if (location.hash !== '#' + group.id) group.open = false;
      }
    }
    layoutExtras();
    compact.addEventListener('change', layoutExtras);
    if (compact.matches) document.querySelectorAll('.home-faq details').forEach(item => { item.open = false; });
  }

  // A direct link to a board tool should reveal that screen below the header.
  // Preserve an actively edited field when rotating.
  function alignTarget(target) {
    if (target.id === 'app-workbench' && innerWidth <= 860 &&
        target.dataset.explicitTool === new URLSearchParams(location.search).get('tool')) {
      const scene = target.querySelector('.cb-scene');
      const top = document.getElementById('nav').getBoundingClientRect().bottom + 12;
      if (scene) {
        window.scrollBy({top:scene.getBoundingClientRect().top - top, behavior:'instant'});
        return;
      }
    }
    target.scrollIntoView({block:'start',behavior:'instant'});
  }

  function revealHash() {
    const target = revealTarget(location.hash);
    if (!target) return;
    requestAnimationFrame(() => {
      // A user may already be editing by the time WebKit scrolls to an anchor.
      if (target.contains(document.activeElement) && document.activeElement.matches('input,textarea,select')) return;
      if (target.getClientRects().length) alignTarget(target);
    });
  }
  window.addEventListener('hashchange', revealHash);
  window.addEventListener('popstate', revealHash);
  revealHash();
  // Native fragment scrolling can run after the first frame on a cold load.
  // Only correct a landing on the chooser, never move an active edit.
  if (location.hash === '#app-workbench' && new URLSearchParams(location.search).has('tool')) {
    window.addEventListener('load', () => requestAnimationFrame(() => {
      const board = document.getElementById('app-workbench');
      if (location.hash !== '#app-workbench' || !board || innerWidth > 860) return;
      if (document.activeElement !== document.body && document.activeElement !== board) return;
      if (Math.abs(board.getBoundingClientRect().top) < 160) alignTarget(board);
    }), {once:true});
  }
})();
