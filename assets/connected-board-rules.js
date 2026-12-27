// The plain rules behind the connected tools example: open times, links to a screen, and the picks taken to the sign-up form.
// No page needed, so tests/connected-board.test.js can check them directly.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.connectedBoardRules = make();
})(typeof window === 'undefined' ? globalThis : window, function () {
  const HOURS = 8;
  // An event is [day, start hour, hours, person, ...].
  const meet = (a, b) => a[0] === b[0] && a[1] < b[1] + b[2] && b[1] < a[1] + a[2];

  // A person is free when nothing of theirs overlaps. The view on screen has no say in it.
  function isFree(from, busy, spot) {
    return spot[1] >= from && spot[1] + spot[2] <= from + HOURS && !busy.some(e => e[3] === spot[3] && meet(e, spot));
  }

  // The hours someone could still book on a day, each with the first person who is free.
  function openTimes(from, crew, busy, day, now) {
    return Array.from({ length: HOURS }, (_, i) => from + i)
      .filter(t => day > now[0] || day === now[0] && t > now[1])
      .map(t => [t, Array.from({ length: crew }, (_, c) => c).find(c => isFree(from, busy, [day, t, 1, c]))])
      .filter(x => x[1] !== undefined);
  }

  // Where each event sits when two people are busy at once: [place, how many share the space].
  function sideBySide(events) {
    const out = events.map(() => [0, 1]), order = events.map((_, i) => i).sort((a, b) => events[a][0] - events[b][0] || events[a][1] - events[b][1]);
    let group = [], end = 0;
    const close = () => {
      const ends = [];
      group.forEach(i => { const e = events[i]; let at = ends.findIndex(t => t <= e[1]); if (at < 0) at = ends.length; ends[at] = e[1] + e[2]; out[i][0] = at; });
      group.forEach(i => { out[i][1] = ends.length; });
      group = []; end = 0;
    };
    order.forEach(i => {
      const e = events[i];
      if (group.length && (events[group[0]][0] !== e[0] || e[1] >= end)) close();
      group.push(i); end = Math.max(end, e[1] + e[2]);
    });
    close();
    return out;
  }

  // Only names on the list count, not ones every object inherits, such as "constructor".
  const lookup = (list, name) => typeof name === 'string' && Object.prototype.hasOwnProperty.call(list, name) ? list[name] : null;

  // Picks go along with one click on a sign-up link. The link carries the same id, so another visit to the form never finds old picks.
  const KEY = 'abacoaStack', KEEP = 30 * 60 * 1000;
  function savePicks(store, picks, id, now) {
    store.setItem(KEY, JSON.stringify({ id, at: now, name: picks.name, apps: picks.apps }));
  }
  function readPicks(store, id, now) {
    let kept = null;
    try { kept = JSON.parse(store.getItem(KEY)); } catch { /* Unreadable picks are dropped below. */ }
    const fine = kept && typeof kept === 'object' && id && kept.id === id && now >= kept.at && now - kept.at <= KEEP && Array.isArray(kept.apps) && kept.apps.every(a => typeof a === 'string');
    if (!fine) { store.removeItem(KEY); return null; }
    return { name: typeof kept.name === 'string' ? kept.name : '', apps: kept.apps };
  }
  const clearPicks = store => store.removeItem(KEY);

  return { isFree, openTimes, sideBySide, lookup, savePicks, readPicks, clearPicks };
});
