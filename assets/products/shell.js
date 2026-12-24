/* Tabs, saving, and the small status message used by all three prototypes. */
(function () {
  'use strict';
  const toast = document.createElement('div');
  toast.className = 'toast'; toast.setAttribute('role', 'status'); document.body.append(toast);
  let timer;
  Kit.say = text => { toast.textContent = text; toast.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove('on'), 2600); };
  Kit.copyAndSay = async (text, done) => Kit.say(Kit.flags.touring ? 'Outside the demo, this copies the text.' : await Kit.copy(text) ? done : 'Copying is blocked in this browser. Select the text instead.');
  Kit.tabs = change => {
    const list = document.querySelector('.tabs'), all = [...list.children], panel = document.getElementById('view');
    const pick = (b, focus) => {
      all.forEach(x => { x.setAttribute('aria-selected', x === b); x.tabIndex = x === b ? 0 : -1; });
      panel.setAttribute('aria-labelledby', b.id); if (focus) b.focus(); change(b.dataset.view);
    };
    list.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b); });
    list.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
      e.preventDefault(); pick(all[(all.indexOf(document.activeElement) + step + all.length) % all.length], true);
    });
    return name => pick(all.find(b => b.dataset.view === name));
  };
})();
