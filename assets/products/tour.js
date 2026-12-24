/* Plays a demo by clicking and typing in the real tool. The visitor's own data is put back afterward. */
(function () {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, STOP = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  Kit.tour = function ({ steps, begin, end, relabel }) {
    const app = document.getElementById('app'), marks = [...document.querySelectorAll('[data-step]')];
    const dock = document.createElement('section'), arrow = document.createElement('div');
    dock.className = 'dock'; dock.hidden = true; dock.setAttribute('aria-label', 'Demo');
    dock.innerHTML = '<div class="dock-text" aria-live="polite"><p class="dock-count"></p><h2></h2><p class="dock-body"></p></div><div class="dock-prop"></div><div class="dock-ctl"><button data-do="back">Back</button><button data-do="play">Pause</button><button data-do="next" class="lead">Next</button><button data-do="close">Close</button></div>';
    arrow.className = 'cursor'; arrow.hidden = true; arrow.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.6.9L16 21l-3 1.4-3.5-6.7L4 20z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.body.append(dock, arrow);
    const part = q => dock.querySelector(q), btn = k => part('[data-do=' + k + ']');
    let on = false, now = -1, token = 0, playing = false, clean = false, busy = false, from = null;

    /* Fully visible, both on the page above the caption and inside any scrolling panel. */
    const inView = el => {
      const r = el.getBoundingClientRect(); let top = 8, bottom = innerHeight - 8;
      const d = dock.getBoundingClientRect(); if (r.left < d.right && r.right > d.left) bottom = d.top - 8;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && getComputedStyle(p).overflowY === 'auto') { const b = p.getBoundingClientRect(); top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
      return r.top >= top && r.bottom <= bottom;
    };
    const kit = (id, fast) => {
      const alive = () => { if (id !== token) throw STOP; };
      const wait = async ms => { if (!fast) await sleep(calm ? 0 : ms); alive(); };
      const find = q => typeof q === 'function' ? q() : app.querySelector(q);
      const reach = async (q, speed = 1) => {
        const el = find(q); if (!el || fast) return el;
        if (!inView(el)) { el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.5 ? 'start' : 'center', behavior: calm || speed < 1 ? 'auto' : 'smooth' }); await wait(420 * speed); }
        const r = el.getBoundingClientRect();
        if (!calm) { arrow.hidden = false; arrow.style.transitionDuration = 460 * speed + 'ms'; arrow.style.transform = `translate(${r.left + Math.min(r.width * 0.5, 160)}px,${r.top + Math.min(r.height * 0.55, 60)}px)`; await wait(520 * speed); }
        return el;
      };
      return {
        wait,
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
    const paint = () => {
      const s = steps[now];
      part('.dock-count').textContent = 'Step ' + (now + 1) + ' of ' + steps.length; part('h2').textContent = s.title; part('.dock-body').textContent = s.text;
      part('.dock-prop').innerHTML = s.prop || ''; btn('back').disabled = now === 0; btn('next').textContent = now === steps.length - 1 ? 'Your turn' : 'Next'; btn('play').textContent = playing ? 'Pause' : 'Play';
      btn('play').hidden = calm;
      marks.forEach(m => { const n = +m.dataset.step; m.toggleAttribute('data-done', n < now); if (n === now) m.setAttribute('aria-current', 'step'); else m.removeAttribute('aria-current'); });
      const li = marks[now] && marks[now].closest('li'); if (li) for (const k of ['x', 'y']) document.body.style.setProperty('--k' + k, li.style.getPropertyValue('--' + k)); document.documentElement.style.scrollPaddingBottom = dock.offsetHeight + 24 + 'px';
    };
    const showPhone = () => { if (app.classList.contains('phone')) app.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
    const go = async n => {
      const id = ++token;
      try {
        if (!on) { on = true; from = document.activeElement; Kit.flags.touring = true; dock.hidden = false; document.body.classList.add('touring'); showPhone(); }
        if (!clean || n !== now + 1) { begin(); for (let i = 0; i < n; i++) await steps[i].run(kit(id, true)); }
        now = n; clean = false; busy = true; paint();
        await steps[n].run(kit(id, false));
        clean = true; busy = false; arrow.hidden = true;
        if (playing && n < steps.length - 1) { await sleep(Math.min(6500, 1200 + steps[n].text.length * 28)); if (id === token && playing) go(n + 1); }
        else if (playing) { playing = false; paint(); }
      } catch (e) { if (e !== STOP) { stop(); throw e; } }
    };
    const stop = () => {
      if (!on) return;
      token++; on = playing = clean = busy = false; now = -1; dock.hidden = arrow.hidden = true; document.body.classList.remove('touring'); document.body.style.removeProperty('--kx'); document.body.style.removeProperty('--ky'); document.documentElement.style.scrollPaddingBottom = '';
      marks.forEach(m => { m.removeAttribute('aria-current'); m.removeAttribute('data-done'); });
      end(); Kit.flags.touring = false; if (relabel) relabel(); if (from && from.isConnected) from.focus({ preventScroll: true });
    };
    const pause = () => { if (!on || !playing) return; playing = false; if (busy) { token++; clean = busy = false; } arrow.hidden = true; paint(); };
    dock.addEventListener('click', e => {
      const k = e.target.dataset.do;
      if (k === 'close') stop();
      if (k === 'back' && now > 0) go(now - 1);
      if (k === 'next') { if (now === steps.length - 1) { stop(); app.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); Kit.say('Your turn. Change anything you like.'); } else go(now + 1); }
      if (k === 'play') { if (playing) pause(); else { playing = true; go(now === steps.length - 1 ? 0 : clean ? now + 1 : now); } }
    });
    document.addEventListener('click', e => {
      if (e.target.closest('[data-tour]')) { playing = !calm; go(0); }
      const m = e.target.closest('[data-step]'); if (m) { playing = false; go(+m.dataset.step); }
    });
    document.addEventListener('keydown', e => { if (on && e.key === 'Escape') { e.preventDefault(); stop(); } });
    /* A real tap inside the tool pauses the demo so the visitor can look around. */
    app.addEventListener('pointerdown', e => { if (on && e.isTrusted && !e.target.closest('[data-tour],[data-step]')) { pause(); clean = false; } }, true);
  };
})();
