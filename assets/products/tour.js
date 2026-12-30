/* Plays a demo by clicking and typing in the real tool. The visitor's own data is put back afterward. */
(function () {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, STOP = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  Kit.tour = function ({ steps, begin, end, relabel, outro }) {
    const app = document.getElementById('app'), marks = [...document.querySelectorAll('[data-step]')];
    const dock = document.createElement('section'), arrow = document.createElement('div');
    dock.className = 'dock'; dock.hidden = true; dock.setAttribute('aria-label', 'Demo');
    dock.innerHTML = '<div class="dock-text" aria-live="polite"><p class="dock-count"></p><h2></h2><p class="dock-body"></p></div><div class="dock-prop"></div><div class="dock-ctl"><button data-do="back">Back</button><button data-do="play">Pause</button><button data-do="next" class="lead">Next</button><a class="dock-ask" hidden>Discuss a similar app</a><button data-do="close">Close</button></div>';
    arrow.className = 'cursor'; arrow.hidden = true; arrow.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.6.9L16 21l-3 1.4-3.5-6.7L4 20z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.body.append(dock, arrow);
    const part = q => dock.querySelector(q), btn = k => part('[data-do=' + k + ']');
    let soundAllowed = false, on = false, now = -1, token = 0, playing = false, clean = false, busy = false, over = false, from = null;

    /* Fully visible, both on the page above the caption and inside any scrolling panel. */
    /* Stops any sound that a step started. */
    const hold = () => document.dispatchEvent(new Event('demohold'));
    const inView = el => {
      const r = el.getBoundingClientRect(); let top = 8, bottom = innerHeight - 8;
      const d = dock.getBoundingClientRect(); if (r.left < d.right && r.right > d.left) bottom = d.top - 8;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && getComputedStyle(p).overflowY === 'auto') { const b = p.getBoundingClientRect(); top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
      return r.top >= top && r.bottom <= bottom;
    };
    /* Browsers scroll at different speeds, so wait until the element stops moving. */
    const settle = async (el, wait) => { for (let i = 0, still = 0, last = null; i < 24 && still < 3; i++) { await wait(50); const y = el.getBoundingClientRect().top; still = y === last ? still + 1 : 0; last = y; } };
    const kit = (id, fast) => {
      const alive = () => { if (id !== token) throw STOP; };
      const wait = async ms => { if (!fast) await sleep(calm ? 0 : ms); alive(); };
      const find = q => typeof q === 'function' ? q() : app.querySelector(q);
      const reach = async (q, speed = 1) => {
        const el = find(q); if (!el || fast) return el;
        if (!inView(el)) { el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.5 ? 'start' : 'center', behavior: calm || speed < 1 ? 'auto' : 'smooth' }); await settle(el, wait); }
        const r = el.getBoundingClientRect();
        if (!calm) { arrow.hidden = false; arrow.style.transitionDuration = 460 * speed + 'ms'; arrow.style.transform = `translate(${r.left + Math.min(r.width * 0.5, 160)}px,${r.top + Math.min(r.height * 0.55, 60)}px)`; await wait(520 * speed); }
        return el;
      };
      return {
        wait, live: !fast && !calm, sound: soundAllowed && !fast && !calm,
        async look(q) { const el = await reach(q); if (!el || fast) return; el.classList.add('spot'); await wait(1300); el.classList.remove('spot'); },
        async click(q, speed = 1) { const el = await reach(q, speed); if (!el) return; if (!fast) { arrow.classList.remove('tap'); void arrow.offsetWidth; arrow.classList.add('tap'); await wait(170 * speed); } el.click(); await wait(480 * speed); },
        async type(q, text) {
          const el = await reach(q, 0.6); if (!el) return;
          if (!fast && !calm) for (let i = 1; i <= text.length; i++) { el.value = text.slice(0, i); await wait(text.length > 30 ? 14 : 34); }
          el.value = text; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); await wait(260);
        },
        async slide(q, to) {
          const el = await reach(q); if (!el) return; const a = +el.value;
          for (let i = fast || calm ? 24 : 1; i <= 24; i++) { el.value = a + (to - a) * i / 24; el.dispatchEvent(new Event('input', { bubbles: true })); await wait(55); }
        }
      };
    };
    part('.dock-ask').href = document.querySelector('.pitch-actions .btn').href;
    const hush = () => document.querySelectorAll('.toast').forEach(t => t.classList.remove('on'));
    const paint = () => {
      dock.classList.toggle('over', over); part('.dock-ask').hidden = !over; btn('back').hidden = over;
      const s = steps[now];
      part('.dock-count').textContent = 'Step ' + (now + 1) + ' of ' + steps.length; part('h2').textContent = s.title; part('.dock-body').textContent = s.text;
      part('.dock-prop').innerHTML = s.prop || ''; btn('back').disabled = now === 0; btn('next').textContent = now === steps.length - 1 ? 'Finish' : 'Next'; btn('play').textContent = playing ? 'Pause' : 'Play';
      btn('play').hidden = calm;
      marks.forEach(m => { const n = +m.dataset.step; m.toggleAttribute('data-done', n < now); if (n === now) m.setAttribute('aria-current', 'step'); else m.removeAttribute('aria-current'); });
      const li = marks[now] && marks[now].closest('li'); if (li) for (const k of ['x', 'y']) document.body.style.setProperty('--k' + k, li.style.getPropertyValue('--' + k)); document.documentElement.style.scrollPaddingBottom = dock.offsetHeight + 24 + 'px';
    };
    /* The last screen stays up, with what just happened and where to go from here. */
    const finish = async () => {
      const id = ++token; hold();
      try { if (!clean) { begin(); for (const s of steps) await s.run(kit(id, true)); hush(); } } catch (e) { if (e === STOP) return; stop(); throw e; }
      over = clean = true; playing = busy = false; arrow.hidden = true; app.querySelectorAll('.spot').forEach(e => e.classList.remove('spot')); paint();
      part('.dock-count').textContent = 'That’s the demo'; part('h2').textContent = outro.title; part('.dock-body').textContent = outro.text; part('.dock-prop').innerHTML = '';
      btn('play').hidden = false; btn('play').textContent = 'Play again'; btn('next').textContent = 'Try it yourself';
      marks.forEach(m => { m.removeAttribute('aria-current'); m.setAttribute('data-done', ''); });
    };
    // Demo data and personal edits never share reset or shortcut actions.
    const personal = document.querySelectorAll('#reset, #tryFriday, #tryFlight, #compareSample');
    const showPhone = () => { if (app.classList.contains('phone')) app.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
    const go = async n => {
      const id = ++token; over = false; hold();
      try {
        if (!on) {
          if (document.querySelector('dialog[open]')) return;
          personal.forEach(b => { b.disabled = true; });
          on = true; from = document.activeElement; Kit.flags.touring = true; dock.hidden = false; document.body.classList.add('touring'); showPhone(); }
        if (!clean || n !== now + 1) { begin(); for (let i = 0; i < n; i++) await steps[i].run(kit(id, true)); if (n) hush(); }
        now = n; clean = false; busy = true; paint();
        await steps[n].run(kit(id, false));
        clean = true; busy = false; arrow.hidden = true;
        if (n === steps.length - 1) { if (playing) { await sleep(2600); if (id === token && playing) finish(); } }
        else if (playing) { await sleep(Math.min(6500, 1200 + steps[n].text.length * 28)); if (id === token && playing) go(n + 1); }
      } catch (e) { if (e !== STOP) { stop(); throw e; } }
    };
    const stop = () => {
      if (!on) return;
      hold(); token++; soundAllowed = false; on = playing = clean = busy = over = false; now = -1; dock.hidden = arrow.hidden = true; document.body.classList.remove('touring'); document.body.style.removeProperty('--kx'); document.body.style.removeProperty('--ky'); document.documentElement.style.scrollPaddingBottom = '';
      marks.forEach(m => { m.removeAttribute('aria-current'); m.removeAttribute('data-done'); });
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      personal.forEach(b => { b.disabled = false; });
      end(); Kit.flags.touring = false; if (relabel) relabel(); if (from && from.isConnected) from.focus({ preventScroll: true });
    };
    const pause = () => { if (!on || !playing) return; hold(); playing = false; if (busy) { token++; clean = busy = false; } arrow.hidden = true; paint(); };
    dock.addEventListener('click', e => {
      const k = e.target.dataset.do;
      if (k === 'close') stop();
      if (k === 'back') { if (now > 0) go(now - 1); }
      if (k === 'next') { if (now === steps.length - 1 && !over) finish(); else if (over) { stop(); app.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); Kit.say('Your turn. Change anything you like.'); } else go(now + 1); }
      if (k === 'play') { soundAllowed = true; if (playing) pause(); else { playing = !calm; go(over ? 0 : clean && now < steps.length - 1 ? now + 1 : now); } }
    });
    document.addEventListener('click', e => {
      if (e.target.closest('[data-tour]')) { soundAllowed = true; playing = !calm; go(0); }
      const m = e.target.closest('[data-step]'); if (marks.includes(m)) { playing = false; go(+m.dataset.step); }
    });
    /* A link ending in #demo opens the page with the demo already running. */
    const linked = () => { if (location.hash === '#demo') { soundAllowed = false; history.replaceState(null, '', location.pathname); playing = !calm; go(0); } };
    addEventListener('hashchange', linked);
    if (document.readyState === 'complete') linked(); else addEventListener('load', linked);
    document.addEventListener('keydown', e => { if (on && e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); stop(); } });
    /* A real tap inside the tool pauses the demo so the visitor can look around. */
    app.addEventListener('pointerdown', e => { if (on && e.isTrusted && !e.target.closest('[data-tour],[data-step]')) { pause(); clean = false; } }, true);
  };
})();
