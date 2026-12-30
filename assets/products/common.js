/* Shared helpers for the Briar, Bramble and Polish prototypes. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Kit = api;
})(this, function () {
  'use strict';
  const DAY = 86400000;
  /* While the demo plays, nothing is saved, copied or downloaded. */
  const flags = { touring: false };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n, cents) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  /* Dates are compared at noon UTC so a daylight-saving change never shifts a day. */
  const dayNumber = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  const daysBetween = (a, b) => dayNumber(b) - dayNumber(a);
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fromIso = s => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return iso(d) === s ? d : null;
  };
  const short = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const long = d => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const when = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? plural(-n, 'day') + ' ago' : 'in ' + plural(n, 'day');

  /* Calendar files: escape per RFC 5545 and fold lines at 75 octets. */
  const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([;,])/g, '\\$1');
  const fold = line => {
    const out = []; let part = '', size = 0;
    for (const ch of line) {
      const n = unescape(encodeURIComponent(ch)).length;
      if (size + n > 74) { out.push(part); part = ' '; size = 1; }
      part += ch; size += n;
    }
    return out.concat(part).join('\r\n');
  };
  const calendar = (events, now) => {
    const stamp = (now || new Date()).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Abacoa Digital//Prototype//EN', 'CALSCALE:GREGORIAN'];
    for (const e of events) {
      lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@abacoadigital.com', 'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + iso(e.date).replace(/-/g, ''), 'SUMMARY:' + icsText(e.title));
      if (e.note) lines.push('DESCRIPTION:' + icsText(e.note));
      if (e.rule) lines.push('RRULE:' + e.rule);
      if (e.alarmDays) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(e.title), 'TRIGGER:-P' + e.alarmDays + 'D', 'END:VALARM');
      lines.push('END:VEVENT');
    }
    return lines.concat('END:VCALENDAR').map(fold).join('\r\n') + '\r\n';
  };

  // Inputs are decimal strings. Keep validation separate from display rounding.
  const validAmount = (value, min = 0, max = 999999999.99) =>
    /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(String(value)) && Number(value) >= min && Number(value) <= max;
  const fieldIssue = (input, message) => {
    let notice = input.parentElement.querySelector('.field-issue');
    if (!message && !notice) return;
    if (message && !notice) input.dataset.hint = input.getAttribute('aria-describedby') || '';
    if (message && !notice) {
      notice = document.createElement('small');
      notice.className = 'field-issue';
      notice.id = 'issue-' + (input.id || input.dataset.plan || input.name);
      notice.setAttribute('role', 'alert');
      input.after(notice);
    }
    if (message) {
      notice.textContent = message;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', notice.id);
    } else {
      notice?.remove();
      input.removeAttribute('aria-invalid');
      if (input.dataset.hint) input.setAttribute('aria-describedby', input.dataset.hint);
      else input.removeAttribute('aria-describedby');
    }
  };

  /* Browser-only helpers. Saved data stays in this browser. */
  const store = key => ({
    load() { try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; } },
    save(v) { if (flags.touring) return true; try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (_) { return false; } },
    clear() { if (flags.touring) return true; try { localStorage.removeItem(key); return true; } catch (_) { return false; } }
  });
  const download = (name, text, type) => {
    if (flags.touring) return;
    const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const copy = async text => {
    if (flags.touring) return true;
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {
      const t = document.createElement('textarea');
      t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) {}
      t.remove(); return ok;
    }
  };
  /* Redraw without losing the keyboard position. */
  const draw = (el, html, focusKey) => {
    const active = document.activeElement;
    const key = focusKey || (active && el.contains(active) && active.dataset.key);
    el.innerHTML = html;
    if (key) { const next = el.querySelector('[data-key="' + CSS.escape(key) + '"]'); if (next) next.focus({ preventScroll: true }); }
  };
  /* A question before something is erased. Closing it any other way, such as with Escape, keeps what the visitor has. */
  const asker = id => {
    const box = document.createElement('dialog'); box.id = id; box.setAttribute('aria-labelledby', id + 'Title'); box.setAttribute('aria-describedby', id + 'Body'); document.getElementById('app').append(box);
    return (words, yes) => {
      box.innerHTML = `<form method="dialog"><h2 id="${id}Title">${esc(words.title)}</h2><p id="${id}Body">${esc(words.text)}</p><div class="row"><button class="btn" value="keep" autofocus>${words.keep}</button><button class="btn quiet" value="replace">${words.replace}</button></div></form>`;
      const inTour = flags.touring;
      box.returnValue = '';
      box.onclose = () => { if (box.returnValue === 'replace' && inTour === flags.touring) yes(); };
      box.showModal();
      // A second tap at the opener must never accept the destructive choice.
      const confirm = box.querySelector('[value=replace]');
      confirm.disabled = true;
      setTimeout(() => { confirm.disabled = false; }, 450);
    };
  };
  /*
   * One undo at a time, for the last thing removed or recorded. It sits right after the tool in
   * tab order and has no time limit: it goes when it is used, closed or replaced. The demo never offers one.
   */
  const undoBar = view => {
    const bar = document.createElement('div'), [text, run, close] = ['p', 'button', 'button'].map(t => document.createElement(t)); let back = null;
    bar.className = 'undo'; text.setAttribute('role', 'status'); run.type = close.type = 'button'; run.dataset.undo = 'run'; close.dataset.undo = 'close'; run.textContent = 'Undo'; close.textContent = '\u00d7'; close.setAttribute('aria-label', 'Close this message');
    bar.append(text, run, close); view.after(bar);
    const set = (words, fn) => { back = fn; text.textContent = words; run.hidden = close.hidden = !fn; bar.classList.toggle('on', !!fn); };
    const clear = () => { if (!flags.touring) set('', null); };
    /* The button that had the focus is gone now, so hand the focus to something real. */
    const settle = () => { if (!document.activeElement || document.activeElement === document.body) document.querySelector('.tabs [aria-selected=true]').focus({ preventScroll: true }); };
    run.addEventListener('click', () => { const fn = back; clear(); if (fn) fn(); settle(); });
    close.addEventListener('click', () => { clear(); settle(); });
    set('', null);
    return { offer(words, fn) { if (!flags.touring) set(words, fn); }, clear };
  };
  return { validAmount, fieldIssue, asker, undoBar, flags, esc, money, startOfDay, addDays, daysBetween, iso, fromIso, short, long, plural, when, calendar, store, download, copy, draw };
});
