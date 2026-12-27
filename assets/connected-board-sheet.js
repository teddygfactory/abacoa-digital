// The plain rules behind the Sheet screen: which rows exist, what each status allows, and what the totals add up to.
// A row never keeps its own copy of a visit. It points at one on the calendar, so the two can't disagree.
// No page needed, so tests/connected-sheet.test.js can check them directly.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.connectedBoardSheet = make();
})(typeof window === 'undefined' ? globalThis : window, function () {
  const statuses = ['New', 'Qualified', 'Booked', 'Done', 'Not a fit'], MOST = 999999;

  // Every visitor starts from a fresh copy of the sample rows.
  const start = rows => ({ rows: rows.map((r, i) => ({ id: 'r' + (i + 1), ...r })), log: [] });
  const booked = row => row.visit !== undefined;

  // The calendar decides once there is a visit. Until then it is whatever was last chosen.
  const status = (row, over) => booked(row) ? over ? 'Done' : 'Booked' : row.status;

  // The same call, played twice, is still one inquiry.
  function addCall(rows, call) {
    const had = rows.find(r => r.call === call.call);
    if (had) return { row: had, added: false };
    const row = { id: 'r' + (rows.length + 1), status: 'New', ...call };
    rows.push(row);
    return { row, added: true };
  }

  // Why a status can't be chosen, or nothing if it can.
  function refuse(row, to) {
    if (!statuses.includes(to)) return 'Pick one from the list';
    if (booked(row)) return 'The status follows the visit on the calendar';
    if (to === 'Done') return 'It turns to Done after the visit';
    if (to === 'Booked') return row.status === 'Qualified' ? 'Pick a person and a time to book it' : 'Mark it Qualified first';
    return '';
  }

  // "$1,250" is a number, an empty cell is nothing, and anything else is refused.
  function readValue(text) {
    const plain = String(text).trim().replace(/^\$\s*/, '');
    if (!plain) return 0;
    if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(plain)) return null;
    const n = Math.round(+plain.replace(/,/g, ''));
    return n <= MOST ? n : null;
  }

  function summary(list) {
    const counts = Object.fromEntries(statuses.map(s => [s, 0]));
    let total = 0;
    list.forEach(r => { counts[r.status]++; total += r.value; });
    return { counts, total, rows: list.length };
  }

  // The first visit in the way of a new one, or nothing. The same overlap rule as the calendar.
  const clash = (busy, spot) => busy.find(e => e[3] === spot[3] && e[0] === spot[0] && e[1] < spot[1] + spot[2] && spot[1] < e[1] + e[2]) || null;

  return { statuses, start, booked, status, addCall, refuse, readValue, summary, clash };
});
