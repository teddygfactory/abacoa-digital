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

  /* Browser-only helpers. Saved data stays in this browser. */
  const store = key => ({
    load() { try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; } },
    save(v) { if (flags.touring) return true; try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (_) { return false; } },
    clear() { if (flags.touring) return; try { localStorage.removeItem(key); } catch (_) {} }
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
  return { flags, esc, money, startOfDay, addDays, daysBetween, iso, fromIso, short, long, plural, when, calendar, store, download, copy, draw };
});
