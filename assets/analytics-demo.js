// Interactive map dashboard demo for Abacoa Digital. Load map-data.js first.
// Every number on screen is worked out in the browser from one generated list of
// sample phone calls. Nothing is sent or saved, and no real customer is shown.
(() => {
  'use strict';
  const MAP = window.ABACOA_MAP;
  if (!MAP) return;

  /* ---------- 1. The sample business ---------- */
  const DAY = 864e5;
  const now = new Date();
  // Whole days since 1970, taken from the visitor's own calendar date.
  const END = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY) - 1;
  const at = n => new Date(n * DAY);
  const dayNo = (y, m, d) => Math.round(Date.UTC(y, m, d) / DAY);
  const monthStart = (n, back = 0) => { const t = at(n); return dayNo(t.getUTCFullYear(), t.getUTCMonth() - back, 1); };
  const START = monthStart(END, 23);

  const SERVICES = [
    { id: 'Cooling', jobs: [['AC repair', .5, 420, .3], ['Tune-up', .25, 149, .08], ['System replacement', .07, 7900, .22], ['Duct work', .18, 780, .3]] },
    { id: 'Electrical', jobs: [['Outlets and switches', .4, 260, .3], ['Lighting', .3, 480, .35], ['EV charger', .18, 1150, .15], ['Panel upgrade', .12, 2600, .2]] },
    { id: 'Plumbing', jobs: [['Leak repair', .4, 360, .35], ['Drain clearing', .3, 240, .25], ['Water heater', .15, 1750, .15], ['Fixtures', .15, 430, .3]] },
    { id: 'Maintenance', jobs: [['AC plan visit', .6, 129, .05], ['Whole-home check', .15, 249, .08], ['Plumbing check', .25, 99, .05]] }
  ];
  const SVC = SERVICES.map(s => s.id);
  const AREAS = [['Jupiter', .3], ['Palm Beach Gardens', .24], ['Tequesta', .14], ['North Palm Beach', .13], ['Juno Beach', .1], ['Riviera Beach', .09]];
  const SOURCES = [['Google search', .34], ['Repeat customer', .26], ['Word of mouth', .18], ['Paid ads', .14], ['Yard signs', .08]];
  const CREW = [['Dana R.', [5, 1, 0, 3], .18], ['Luis M.', [5, 0, 1, 2], .1], ['Kofi A.', [0, 6, 0, 1], .14], ['Renee C.', [1, 5, 0, 1], .02], ['Tom B.', [0, 0, 6, 1], -.12], ['Priya S.', [1, 0, 5, 2], .2]];
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const HOURS = [6, 8, 10, 12, 14, 16, 18, 20];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SEASON = [.6, .62, .8, 1, 1.25, 1.5, 1.65, 1.62, 1.38, 1.05, .78, .62];
  const hourName = h => `${h % 12 || 12} ${h < 12 || h === 24 ? 'AM' : 'PM'}`;
  const weekday = n => (at(n).getUTCDay() + 6) % 7; // Monday is 0

  const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (random, list, weight) => { let left = random() * list.reduce((sum, x, i) => sum + weight(x, i), 0); for (let i = 0; i < list.length; i++) if ((left -= weight(list[i], i)) < 0) return i; return list.length - 1; };

  // One row for each phone call. A given date always gets the same calls.
  const CALLS = [], FIRST = [];
  const HOMES = [], byTown = {}, nextLead = {}; // customers, and the invented spot on the map for each caller
  for (const [town] of AREAS) byTown[town] = [];
  for (let day = START; day <= END; day++) {
    FIRST[day - START] = CALLS.length;
    const random = seeded(day * 7919), wd = weekday(day), season = SEASON[at(day).getUTCMonth()];
    const weights = [.44 * season, .17, .25, .14];
    const busy = 8 * (weights[0] + .56) * [1.18, 1.05, 1, 1, 1.08, .62, .4][wd] * (1 + .12 * (day - START) / 730);
    const count = Math.max(1, Math.round(busy * (.72 + random() * .56)));
    for (let i = 0; i < count; i++) {
      const s = pick(random, SERVICES, (_, k) => weights[k]), service = SERVICES[s];
      const job = service.jobs[pick(random, service.jobs, x => x[1])];
      const block = pick(random, HOURS, (_, k) => [.07, .19, .17, .13, .13, .14, .11, .06][k]);
      const weekend = wd > 4, closed = block === 0 || block > 5;
      const missed = random() < (closed ? .6 : weekend ? .42 : block === 3 ? .15 : .07);
      const source = pick(random, SOURCES, x => x[1]);
      const big = job[2] > 2000;
      const booked = !missed && random() < [.58, .84, .74, .4, .52][source] * (big ? .6 : 1);
      const row = { day, wd, block, cell: `${wd}-${block}`, hour: HOURS[block] + (random() < .5 ? 0 : 1), svc: service.id, job: job[0], area: AREAS[pick(random, AREAS, x => x[1])][0], src: SOURCES[source][0], out: missed ? 'missed' : booked ? 'booked' : 'open', crew: '', rev: 0, stars: 0 };
      const amount = Math.round(job[2] * Math.exp((random() + random() + random() - 1.5) * job[3] * 1.4));
      const member = pick(random, CREW, x => x[1][s]), review = random(), score = random() - CREW[member][2] * .5;
      if (booked) { row.crew = CREW[member][0]; row.rev = amount; if (review < .62) row.stars = score < .8 ? 5 : score < .94 ? 4 : score < .98 ? 3 : 2; }
      row.i = CALLS.length; row.guide = job[2];
      const spots = MAP.spots[row.area], homes = byTown[row.area], room = Math.floor(spots.length / 2 * .72);
      if (booked) {
        let home = homes.length && (homes.length >= room || random() < .55) ? homes[Math.floor(random() ** 1.5 * homes.length)] : null;
        if (!home) { const k = homes.length; home = { id: HOMES.length, area: row.area, x: spots[2 * k], y: spots[2 * k + 1], first: day, jobs: [] }; homes.push(home); HOMES.push(home); }
        home.jobs.push(row); row.home = home.id; row.x = home.x; row.y = home.y;
      } else {
        const k = room + (nextLead[row.area] = (nextLead[row.area] ?? -1) + 1) % (spots.length / 2 - room);
        row.x = spots[2 * k]; row.y = spots[2 * k + 1];
      }
      CALLS.push(row);
    }
  }
  FIRST[END - START + 1] = CALLS.length;

  /* ---------- 2. Filtering and adding up ---------- */
  const scan = (f, from, to, each) => {
    from = Math.max(from, START); to = Math.min(to, END);
    if (from > to) return;
    for (let i = FIRST[from - START], stop = FIRST[to - START + 1]; i < stop; i++) {
      const r = CALLS[i];
      if ((!f.svc || r.svc === f.svc) && (!f.area || r.area === f.area)) each(r);
    }
  };
  const comma = n => Math.round(n).toLocaleString('en-US');
  const money = n => '$' + comma(n);
  const brief = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? comma(n / 1e3) + 'K' : comma(n);
  const plural = (n, one, many = one + 's') => `${comma(n)} ${Math.round(n) === 1 ? one : many}`;
  const MEASURES = {
    rev: { name: 'Revenue', add: r => r.rev || 0, tile: n => '$' + brief(n), good: 1 },
    jobs: { name: 'Jobs booked', add: r => r.out === 'booked' ? 1 : 0, tile: comma, good: 1 },
    calls: { name: 'Calls', add: () => 1, tile: comma, good: 1 },
    missed: { name: 'Missed calls', add: r => r.out === 'missed' ? 1 : 0, tile: comma, good: -1 }
  };
  const sumBy = (f, from, to, m, key) => { const out = new Map(), add = MEASURES[m].add; scan(f, from, to, r => { const k = key(r); out.set(k, (out.get(k) || 0) + add(r)); }); return out; };
  const total = (f, from, to, m) => sumBy(f, from, to, m, () => 0).get(0) || 0;
  const YEAR = 365;

  /* ---------- 3. The screen ---------- */
  const COLORS = { Cooling: '#4f9be0', Electrical: '#d8704a', Plumbing: '#2f9f86', Maintenance: '#b07be0' };
  // The first look is Abacoa's own. The others show how it would look for a client.
  const LOOKS = [['#d4af37', 'Abacoa gold'], ['#45b5f0', 'Cool blue'], ['#5cc48c', 'Garden green'], ['#ff8a70', 'Coral']];
  const RANGES = [['90', '90 days', 'the last 90 days'], ['365', '1 year', 'the last 12 months'], ['730', '2 years', 'the last 24 months']];
  const spanOf = id => id === '730' ? [START, END] : id === '365' ? [monthStart(END, 11), END] : [END - 89, END];
  const ICONS = {
    home: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
    hot: 'M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2 2C10.5 19.5 4.5 13.5 4.5 6a2 2 0 0 1 2-2ZM15 4l5 5M20 4l-5 5',
    grow: 'M4 18l5.5-6 4 3.5L20 8M20 8h-5M20 8v5',
    rivals: 'M5 21V4M5 5h13l-3 4 3 4H5',
    vans: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 18.5a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4ZM17 18.5a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z',
    play: 'M8 5.5v13l10.5-6.5z', stop: 'M7 7h10v10H7z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', shut: 'M7 7l10 10M17 7 7 17', send: 'M12 19V5M6 11l6-6 6 6', big: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7', ask: 'M4 5h16v11H11l-4 4v-4H4zM8.5 9.5h7M8.5 12.5h4'
  };
  const icon = id => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`;
  const LENSES = [['home', 'Our customers'], ['hot', 'Missed calls'], ['grow', 'Where to grow'], ['rivals', 'Competitors'], ['vans', 'Vans today']];
  const TOPICS = [['hot', 'Missed calls'], ['grow', 'Growth'], ['rivals', 'Competitors']];
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('motion-paused');
  const dateText = n => `${MONTHS[at(n).getUTCMonth()]} ${at(n).getUTCDate()}`;
  const monthText = n => `${MONTHS_LONG[at(n).getUTCMonth()]} ${at(n).getUTCFullYear()}`;
  const clock = min => { const h = Math.floor(min / 60), m = Math.floor(min % 60); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const TOWNS = AREAS.map(a => a[0]);

  /* the vans: each gets a working day of drives and stops along real roads */
  const DAY_START = 480, DAY_LENGTH = 540, LOOP = 80;
  const VANS = MAP.vans.map((legs, v) => {
    const random = seeded(v * 97 + 5), paths = legs.map(raw => { const pts = []; let x = 0, y = 0, far = 0; for (let i = 0; i < raw.length; i += 2) { const px = x, py = y; x += raw[i]; y += raw[i + 1]; if (i) far += Math.hypot(x - px, y - py); pts.push([x, y, far]); } return { pts, far }; });
    const all = paths.reduce((s, p) => s + p.far, 0), drive = Math.min(230, all * 5 / 1000 / 50 * 60 + 40), stops = paths.length - 1, plan = [];
    const s = CREW[v][1].indexOf(Math.max(...CREW[v][1])), service = SERVICES[s]; let t = DAY_START + random() * 12;
    const work = (DAY_LENGTH - drive - 20) / stops;
    paths.forEach((p, i) => { const d = drive * p.far / all; plan.push({ from: t, to: t + d, path: p }); t += d; if (i < stops) { const w = work * (.85 + random() * .3); plan.push({ from: t, to: t + w, at: p.pts[p.pts.length - 1], job: service.jobs[pick(random, service.jobs, j => j[1])][0] }); t += w; } });
    const line = new Path2D(); paths.forEach(p => p.pts.forEach((q, i) => i ? line.lineTo(q[0], q[1]) : line.moveTo(q[0], q[1])));
    return { name: CREW[v][0], svc: service.id, plan, line, stops: plan.filter(p => p.at) };
  });
  const whereIs = (van, min) => {
    const step = van.plan.find(p => min < p.to) || van.plan[van.plan.length - 1];
    if (step.at) return { x: step.at[0], y: step.at[1], text: step.job, busy: true };
    const { pts, far } = step.path, goal = far * Math.min(1, Math.max(0, (min - step.from) / (step.to - step.from)));
    let i = 1; while (i < pts.length - 1 && pts[i][2] < goal) i++;
    const a = pts[i - 1], b = pts[i] || a, w = b[2] > a[2] ? (goal - a[2]) / (b[2] - a[2]) : 0, last = step === van.plan[van.plan.length - 1];
    return { x: a[0] + (b[0] - a[0]) * w, y: a[1] + (b[1] - a[1]) * w, text: last ? min >= step.to ? 'Back at the shop' : 'Heading back' : 'Driving' };
  };

  /* the drawn map, unpacked once */
  const shape = rings => { const p = new Path2D(); for (const raw of rings) { let x = 0, y = 0; for (let i = 0; i < raw.length; i += 2) { x += raw[i]; y += raw[i + 1]; i ? p.lineTo(x, y) : p.moveTo(x, y); } p.closePath(); } return p; };
  const strokes = lines => { const p = new Path2D(); for (const raw of lines) { let x = 0, y = 0; for (let i = 0; i < raw.length; i += 2) { x += raw[i]; y += raw[i + 1]; i ? p.lineTo(x, y) : p.moveTo(x, y); } } return p; };
  const LAND = { water: shape(MAP.water.flat()), green: shape(MAP.green.flat()), roads: [MAP.r0, MAP.r1, MAP.r2, MAP.r3].map(strokes), towns: Object.fromEntries(TOWNS.map(t => [t, shape(MAP.towns[t])])) };
  const MIDDLE = Object.fromEntries(TOWNS.map(t => { const h = byTown[t], mid = k => { const v = h.map(q => q[k]).sort((a, b) => a - b); return v[v.length >> 1]; }; return [t, [mid('x'), mid('y')]]; }));
  const BOUNDS = list => { const xs = list.map(p => p.x).sort((a, b) => a - b), ys = list.map(p => p.y).sort((a, b) => a - b), q = (v, k) => v[Math.floor((v.length - 1) * k)]; return [q(xs, .03), q(ys, .01), q(xs, .99), q(ys, .99)]; };
  const ALL = BOUNDS(HOMES);

  /* ---------- what is known about each spot ---------- */
  const HEX = 140, REACH = 161; // a tower covers about half a square mile, a tapped spot half a mile each way
  const hexAt = (x, y) => {
    const w = HEX * Math.sqrt(3), q0 = x / w - y / (3 * HEX), r0 = y * 2 / (3 * HEX); let q = Math.round(q0), z = Math.round(r0);
    const s = Math.round(-q0 - r0), dq = Math.abs(q - q0), dz = Math.abs(z - r0), ds = Math.abs(s + q0 + r0);
    if (dq > dz && dq > ds) q = -z - s; else if (dz > ds) z = -q - s;
    return { key: q + ',' + z, x: w * (q + z / 2), y: 1.5 * HEX * z };
  };
  // Homes are a rough guess: one for every 22 metres of neighborhood street.
  const HOUSES = [];
  { let left = 0; for (const raw of MAP.r3) { let x = 0, y = 0; for (let i = 0; i < raw.length; i += 2) { const px = x, py = y; x += raw[i]; y += raw[i + 1]; if (!i) continue; const far = Math.hypot(x - px, y - py); for (left += far; left > 4.4; left -= 4.4) { const w = 1 - (left - 4.4) / (far || 1); HOUSES.push(px + (x - px) * w, py + (y - py) * w); } } } }
  const GRID = new Map();
  for (const town of TOWNS) { const s = MAP.spots[town]; for (let i = 0; i < s.length; i += 2) { const h = hexAt(s[i], s[i + 1]), c = GRID.get(h.key) || GRID.set(h.key, { ...h, homes: 0, towns: {} }).get(h.key); c.towns[town] = (c.towns[town] || 0) + 1; } }
  for (let i = 0; i < HOUSES.length; i += 2) { const c = GRID.get(hexAt(HOUSES[i], HOUSES[i + 1]).key); if (c) c.homes++; }
  for (const c of GRID.values()) c.town = Object.entries(c.towns).sort((a, b) => b[1] - a[1])[0][0];
  const near = (x, y, px, py) => (x - px) ** 2 + (y - py) ** 2 <= REACH * REACH;

  // Both competitors are invented. Their share fades with distance from their shop.
  const RIVALS = [
    { name: 'Copperwhistle', home: 'Jupiter', off: [-60, 330], reach: 1150, pull: .085, best: 'Cooling', stars: 4.2, price: 'AC tune-up $179. Yours is $149.', doing: 'New ads in Juno Beach this month.', weak: 'Reviews complain about slow replies.', move: 'Promise a call back the same day.' },
    { name: 'Otterquill', home: 'North Palm Beach', off: [-300, 60], reach: 1250, pull: .08, best: 'Plumbing', stars: 4.7, price: 'Drain clearing $199. Yours is $240.', doing: 'Hiring two more plumbers.', weak: 'Closed on weekends.', move: 'Offer Saturday visits.' }
  ];
  for (const r of RIVALS) { r.x = MIDDLE[r.home][0] + r.off[0]; r.y = MIDDLE[r.home][1] + r.off[1]; }
  const shares = (x, y, ours, homes, svc) => {
    const us = Math.min(.4, homes ? ours / homes : 0), them = RIVALS.map(r => r.pull * (svc ? svc === r.best ? 1.35 : .65 : 1) * Math.exp(-((r.x - x) ** 2 + (r.y - y) ** 2) / r.reach ** 2) + .004), all = us + them[0] + them[1] + .045;
    return [us / all, them[0] / all, them[1] / all, .045 / all];
  };

  /* ---------- what each area adds up to ---------- */
  const homesIn = (svc, a, b) => HOMES.filter(h => h.jobs.some(j => j.day >= a && j.day <= b && (!svc || j.svc === svc)));
  // Compare local reach to the top fifth across all towns for the same service and dates.
  const moneyOf = (svc, a, b) => {
    const homes = homesIn(svc, a, b), rev = total({ svc }, a, b, 'rev'), ours = new Map(); for (const h of homes) { const k = hexAt(h.x, h.y).key; ours.set(k, (ours.get(k) || 0) + 1); }
    const rates = [...GRID.values()].filter(c => c.homes > 60).map(c => (ours.get(c.key) || 0) / c.homes).sort((p, q) => p - q);
    return { each: homes.length ? rev / homes.length : 0, best: rates[Math.floor(rates.length * .8)] || 0 };
  };
  // One entry for each area on the map: calls missed there, dollars to win, or who leads.
  const areasOf = (lens, { svc, area }, [a, b]) => {
    const cells = new Map(), money = lens === 'grow' && moneyOf(svc, a, b);
    for (const c of GRID.values()) if ((!area || c.town === area) && c.homes > 60) cells.set(c.key, { ...c, v: 0, ours: 0 });
    if (lens === 'hot') scan({ svc, area }, a, b, r => { if (r.out === 'missed') { const c = cells.get(hexAt(r.x, r.y).key); if (c) c.v++; } });
    else {
      for (const p of homesIn(svc, a, b)) { const c = cells.get(hexAt(p.x, p.y).key); if (c) c.ours++; }
      for (const c of cells.values()) {
        if (lens === 'grow') { c.more = Math.max(0, c.homes * money.best - c.ours); c.v = c.more * money.each; }
        else { c.share = shares(c.x, c.y, c.ours, c.homes, svc); const three = c.share.slice(0, 3); c.lead = three.indexOf(Math.max(...three)); c.gap = c.lead ? three[c.lead] - three[0] : 0; c.v = three[c.lead] - [...three].sort((p, q) => q - p)[1]; }
      }
    }
    return [...cells.values()].filter(c => c.v > 0).sort((p, q) => p.y - q.y || p.x - q.x);
  };
  const PARTS = [['Early mornings', r => r.wd < 5 && r.block === 0, 'in the early morning'], ['Workdays', r => r.wd < 5 && r.block > 0 && r.block < 6, 'during the workday'], ['Weekday evenings', r => r.wd < 5 && r.block > 5, 'on weekday evenings'], ['Weekends', r => r.wd > 4, 'on weekends']];
  // Everything known within half a mile of one spot.
  const studyAt = (x, y, { svc, area }, [a, b]) => {
    const f = { svc, area }, out = { calls: 0, missed: 0, parts: PARTS.map(() => 0), homes: 0, ours: 0, mix: {} };
    scan(f, a, b, r => { if (!near(r.x, r.y, x, y)) return; out.calls++; if (r.out === 'missed') { out.missed++; PARTS.forEach((p, i) => { if (p[1](r)) out.parts[i]++; }); } });
    const all = total(f, a, b, 'calls'), lost = total(f, a, b, 'missed'), rev = total(f, a, b, 'rev'); out.worth = all > lost ? out.missed * .5 * rev / (all - lost) : 0;
    for (let i = 0; i < HOUSES.length; i += 2) if (near(HOUSES[i], HOUSES[i + 1], x, y)) out.homes++;
    for (const h of homesIn(svc, a, b)) if ((!area || h.area === area) && near(h.x, h.y, x, y)) out.ours++;
    out.homes = Math.max(out.homes, out.ours); const M = moneyOf(svc, a, b); out.best = M.best; out.more = Math.max(0, out.homes * M.best - out.ours); out.add = out.more * M.each;
    let here = 0, every = 0; const wide = {}; scan({ svc }, a, b, r => { if (r.out !== 'booked') return; wide[r.svc] = (wide[r.svc] || 0) + 1; every++; if ((!area || area === r.area) && near(r.x, r.y, x, y)) { out.mix[r.svc] = (out.mix[r.svc] || 0) + 1; here++; } });
    out.here = here; out.thin = SVC.map(s => ({ s, here: here ? (out.mix[s] || 0) / here : 0, all: (wide[s] || 0) / (every || 1) })).sort((p, q) => q.all - q.here - (p.all - p.here))[0];
    out.share = shares(x, y, out.ours, out.homes, svc);
    let town = TOWNS[0], d = Infinity; for (const c of GRID.values()) { const q = (c.x - x) ** 2 + (c.y - y) ** 2; if (q < d) { d = q; town = c.town; } } out.town = area || town; return out;
  };
  const most = list => list.reduce((m, c) => !m || c.v > m.v ? c : m, null);
  // The area a competitor leads by the least.
  const closest = (list, f, when, rival) => list.filter(c => c.gap > 0 && (rival == null || c.lead === rival + 1)).sort((p, q) => p.gap - q.gap).slice(0, 12).find(c => { const v = studyAt(c.x, c.y, f, when).share; return Math.max(v[1], v[2]) - v[0] > .01 && (rival == null || v[rival + 1] >= Math.max(v[1], v[2])); }) || null;
  const pc = v => { const n = 100 * v; return (n > 0 && n < 10 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n)) + '%'; };
  const about = n => money(n >= 1e4 ? Math.round(n / 1e3) * 1e3 : Math.round(n / 100) * 100);

  /* ---------- 3. The assistant ----------
     It matches a typed question to one of the answers below, then works the answer
     out from the sample calls. It is not a language model and sends nothing anywhere. */
  const TOWN_WORDS = [['Palm Beach Gardens', /\b(palm beach gardens|the gardens|gardens|pbg)\b/], ['North Palm Beach', /\b(north palm( beach)?|npb)\b/], ['Riviera Beach', /\briv+i?era( beach)?\b/], ['Juno Beach', /\bjuno( beach)?\b/], ['Jupiter', /\bjup[ie]ter\b/], ['Tequesta', /\bteq[a-z]+\b/]];
  const SVC_WORDS = [['Maintenance', /\b(maintenance|tune[- ]?ups?|plan visits?|check ?ups?)\b/], ['Cooling', /\b(cooling|hvac|ac|a\/c|air con\w*|air)\b/], ['Electrical', /\b(electric\w*|lighting|panels?|ev chargers?)\b/], ['Plumbing', /\b(plumb\w*|drains?|leaks?|water heaters?)\b/]];
  const ASKS = [
    ['first', /what (should|can|do) i (do|fix|focus|work|change|improve|start)|\b(fix|start|focus|priorit\w+)\b|\bfirst\b|to ?do\b|biggest (problem|issue|win|opportunit\w+)|most important|improve|advice|recommend\w*|insights?|stands? out|help my business|make more money|more money|increase (sales|revenue)|suggest\w*/, 3],
    ['what', /what if|what would happen|if (i|we) (answer|pick|catch|got)/, 6],
    ['when', /\b(when|what time|which day|what day|time of day|hours?)\b.*\b(miss\w*|calls?|ring\w*|phones?|unanswered|los\w+)\b|\bafter[- ]hours\b|\bnight|evenings?\b|weekends?\b|\bstaff the phones?|\bhir(e|ing)\b/, 5],
    ['back', /call(ed|ing)? (them |people |someone )?back|callbacks?|win (them |people )?back|follow[- ]?ups?|still waiting|waiting|haven.?t booked|who should i call|still win|leads?\b(?! (in|here|each|this|the))|possible customers|potential customers|prospects?/, 5],
    ['missed', /miss(ed|ing|es)?\b|unanswered|ring(s|ing)? out|rang out|los(e|ing|t)\b|leak(ing)? money|voicemails?|pick(ing)? up|answer(ed|ing)? (the )?(phones?|calls?)|money (am i|are we) losing/, 4],
    ['grow', /\bgrow\w*|expand\w*|expansion|new (customers|business|homes|area)|room to|untapped|advertis\w*|market(ing)?\b|door hangers?|flyers?|more customers|target|opportunit\w+|next (town|area|neighborhood)/, 4],
    ['rivals', /compet\w+|rivals?|copper ?whistle|otter ?quill|who (leads|is winning|.?s winning|else)|leads? (in|here|each)|leader|beat(ing)?\b|against|market share|share\b|win .* from|other compan\w+|cheaper|undercut\w*/, 5],
    ['quiet', /haven.?t (heard|used|been|come|called)|stopped|quiet customers|gone quiet|lapsed|inactive|old customers|past customers|lost customers|reactivat\w*|not come back|long time|a while/, 6],
    ['best', /(best|top|biggest|loyal|valuable|vip|favorite) (\w+ )?(customers?|clients?|homes?|spenders?|accounts?)|who spends|spend(s|ing)? the most|customers? .*(most money|most valuable)/, 6],
    ['service', /\bservices?\b|which (work|jobs?|type)|what (sells|makes|work|jobs?)|most profitable|average (job|ticket)|ticket|makes? (me |us )?the most|by service/, 4],
    ['season', /\bseason\w*|busy|busiest|slow(est)?\b|(best|worst) months?|which months?|peak\b|time of year/, 5],
    ['crew', /\bcrew|\bteam|\btechs?\b|technicians?|vans?\b|trucks?|drivers?|employees?|workers?|dana|luis|kofi|renee|\btom\b|priya|where is every/, 5],
    ['source', /(where|how) (do|did|are) (my |our |the |most )?(new )?(customers|calls|people|jobs|they) (com\w+|find\w*|hear)|come from|coming from|find us|\bsources?\b|google|word of mouth|referrals?|yard signs?|\bads?\b (work|paying|worth)|are (my |our )?ads|channels?/, 6],
    ['stars', /reviews?\b|ratings?|\bstars?\b|happy|reputation|satisf\w+/, 4],
    ['ahead', /next (month|quarter|year)|forecast\w*|predict\w*|expect\w*|project(ed|ion)|coming up|going to (make|earn)/, 6],
    ['people', /how many (customers|clients|homes|people)|(new|repeat|returning) (vs|versus|or|and) |repeat (customers|business)|customer count/, 6],
    ['calls', /how many calls|call volume|number of calls|total calls/, 5],
    ['jobs', /how many jobs|jobs (did|have|booked)|number of jobs|booked/, 4],
    ['rev', /revenue|sales\b|income|how (are|am|is|.?re) (we|i|business|things|it) (doing|going)|doing (well|better|good|ok)|how much (did|have|do|money)|(made|earn\w*|making)\b|this year|last year|up or down|numbers\b|overview|summary/, 3],
    ['compare', /\b(compare\w*|versus|vs\.?|difference|better than)\b/, 3],
    ['cost', /how much (does|is|would|for) (this|it|one|a dashboard|the dashboard)|(price|cost|pricing) (of|for) (this|it|a dashboard)|get (this|one)|buy (this|one)|can i have (this|one)|sign up|abacoa/, 7],
    ['real', /(are you|is this|you) (an? )?(real|ai|bot|robot|human|chat ?gpt|claude|live|person)|is (this|it|the data) (real|fake|made up|live)|real (data|business|company|customers)|how do(es)? (you|this|it) work|who (are you|made)|what can (you|i ask)|what do you know/, 9],
    ['hello', /^(hi|hey|hello|yo|good (morning|afternoon|evening)|howdy|help)\b[ !.?]*$/, 9],
    ['thanks', /^(thanks?|thank you|thx|ok(ay)?|cool|nice|wow|great|awesome|got it)\b.{0,20}$/, 9],
    ['why', /^(but |and |ok |so )?(why|how come|how so|explain|tell me more|more detail|more|how did you (get|work)|says who)\b[^a-z]*(is|are|that|this|though|it|do you|say|so|\?)*[ ?.!]*$/, 12]
  ];
  const STARTERS = ['What should I fix first?', 'When do I miss the most calls?', 'Who should I call back?', 'Where can I grow?', 'How do I beat Copperwhistle?', 'What if I answered more calls?', 'Who are my best customers?', 'How are we doing this year?'];

  const fullDate = day => dateText(day) + ' ' + at(day).getUTCFullYear();
  const dates = ([a, b]) => fullDate(a) + ' – ' + fullDate(b);
  const periodHint = 'Sample dates run from ' + dates([START, END]) + '. Ask for a month, 90 days, 12 months or 24 months.';
  function period(q, was) {
    const range = was.range || '365', end = at(END), year = end.getUTCFullYear();
    const invalid = { error: periodHint };
    const months = MONTHS_LONG.map((_, i) => i).filter(i =>
      i === 4 ? /\b(?:in|for|during|this|last) may\b|\bmay(?: \d{4}\b|[?.!]*$)/.test(q) :
        new RegExp('\\b(' + MONTHS_LONG[i].toLowerCase() + '|' + MONTHS[i].toLowerCase() + ')\\b').test(q));
    if (months.length && /\b(next|upcoming|coming)\b/.test(q)) return invalid;
    const years = q.match(/\b(?:19|20)\d\d\b/g) || [];
    const m = months[0], y = years.length ? +years[0] : year - Number(m > end.getUTCMonth());
    if ((months.length && /\b\d{1,2}(?:st|nd|rd|th)?\b(?!%| percent)/.test(q)) || /\b\d{1,4}[-/]\d{1,2}|\b\d+-?(?:day|week|month|year)s?\b/.test(q)) return invalid;
    if (months.length > 1 || years.length > 1 || /\b(today|yesterday|tomorrow|tonight|weeks?|quarters?|q[1-4]|since|between|last night|this morning|this afternoon|this evening|next year)\b/.test(q)) return invalid;
    if (/\b(next (?!month\b)|upcoming|coming|future|previous day|last day|last \d+ hours?|past \d+ hours?)\b/.test(q) && /\b(day|days|hours?|months?|years?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(q)) return invalid;
    const durations = q.match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|thirty|sixty|ninety) (?:days?|months?|years?)\b/g) || [];
    if (durations.length > 1 || (durations.length && (months.length || years.length))) return invalid;
    if (durations.length) {
      const id = {'90 days':'90','ninety days':'90','12 months':'365','1 year':'365','one year':'365','24 months':'730','2 years':'730','two years':'730'}[durations[0]];
      return id ? { range:id, month:null } : invalid;
    }
    if (/\b(days|last [^ ]+ months?|past [^ ]+ months?|past [^ ]+ years?|last [^ ]+ years?)\b/.test(q)) return invalid;
    let month;
    if (months.length) month = [dayNo(y, m, 1), Math.min(dayNo(y, m + 1, 1) - 1, END)];
    else if (/\blast month\b/.test(q)) month = [monthStart(END, 1), monthStart(END) - 1];
    else if (/\bthis month\b/.test(q)) month = [monthStart(END), END];
    else if (years.length || /\b(this year|last year|ytd|year to date)\b/.test(q)) {
      const target = /\blast year\b/.test(q) ? year - 1 : y;
      month = [dayNo(target, 0, 1), Math.min(END, dayNo(target, 11, 31))];
    } else if (/\b(recent(ly)?|lately)\b/.test(q)) return { range:'90', month:null };
    else if (/\b(all time|ever)\b/.test(q)) return { range:'730', month:null };
    else if (/\bpast year\b/.test(q)) return { range:'365', month:null };
    if (month && (month[0] < START || month[0] > month[1])) return invalid;
    return { range, month:month || was.month || null };
  }

  const readQuestion = (raw, was = {}) => {
    const q = ' ' + raw.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(), said = q.trim(); let rest = q; const towns = [];
    for (const [town, re] of TOWN_WORDS) { const hit = rest.match(re); if (hit) { towns.push([hit.index, town]); rest = rest.replace(re, m => ' '.repeat(m.length)); } }
    towns.sort((a, b) => a[0] - b[0]);
    // Never reuse an earlier town for a place outside the sample.
    const place = rest.match(/\b(?:in|near|within|around) ([a-z]+)/);
    if (place && !/^(?:a|an|all|any|every|the|this|that|my|our|each|your|one|two|three|last|next|past|which|what|here|there|total|revenue|sales|calls|jobs|service|town|over|during|early|late)$/.test(place[1]) &&
        !MONTHS_LONG.some((month, i) => [month, MONTHS[i]].some(name => name.toLowerCase() === place[1])) &&
        !SVC_WORDS.some(([, re]) => re.test(place[1]))) {
      return { error:'Try one of the towns on the sample map. ' + TOWNS.join(', ') + '.' };
    }
    const services = SVC_WORDS.filter(([, re]) => re.test(rest));
    if (services.length > 1) return { error:'Choose one service or ask about all services. The map can filter one service at a time.' };
    const svc = services[0]?.[0] || null, out = { said, towns: towns.map(t => t[1]), svc: svc || (/\ball services\b/.test(q) ? null : was.svc || null), ...period(q, was) };
    if (/\b(profit\w*|margins?|net income|net earnings|expenses?|roi)\b/.test(q)) out.error = 'The sample has revenue and no cost data. Profit and margins require both. Try asking about revenue.';
    if (out.error) return out;
    const allTowns = /\b(all (areas|towns|cities)|everywhere)\b/.test(q);
    const share = q.match(/(\d{1,3}) ?(%|percent)/); out.share = share ? Math.min(100, +share[1]) : /\bhalf\b/.test(q) ? 50 : /\b(?:all|every)(?! (?:services|towns|areas|cities))\b/.test(q) ? 100 : null;
    out.rival = /copper ?whistle/.test(q) ? 0 : /otter ?quill/.test(q) ? 1 : null; out.crew = CREW.find(c => new RegExp(`\\b${c[0].split(' ')[0].toLowerCase()}\\b`).test(q));
    // Generic questions inherit the visible controls rather than a suggested hotspot.
    for (const [, pattern] of services) rest = rest.replace(pattern, '').replace(/\s+/g, ' ');
    rest = rest.replace(/\ball (?:services|towns|areas|cities)\b/g, '');
    const scores = ASKS.map(([id, re, w]) => [id, re.test(rest.trim()) ? w : 0]).sort((a, b) => b[1] - a[1]); let id = scores[0][1] ? scores[0][0] : null;
    if (id === 'calls' && /\b(miss(?:ed|ing)?|unanswered)\b/.test(q)) id = 'missed';
    if (/\bhow many\b/.test(q) && /\bcalls?\b/.test(q) && /\banswer(?:ed)?\b/.test(q) && !/\b(?:not|miss\w*|unanswered|didn'?t)\b/.test(q)) id = 'answered';
    if (out.towns.length > 1 && (!id || id === 'compare' || /\b(or|vs|versus|and|than|compare)\b/.test(q))) id = 'compare'; else if (id === 'compare') id = out.towns.length ? 'town' : 'towns';
    if ((!id || id === 'service') && /\b(which|what|best|worst|most profitable) (town|area|city|neighborhood)s?\b/.test(q)) id = 'towns';
    if (!id && /\b(which|what|best|worst) (town|area|city|neighborhood)s?\b/.test(q)) id = 'towns';
    if (!id && was.id && (out.towns.length || svc || /\b(what about|how about|and|in|for)\b/.test(q) && out.month) && said.split(' ').length < 9 && !['compare','first'].includes(was.id)) id = was.id;
    if (!id && out.towns.length) id = 'town'; if (!id && svc) id = 'service'; if (!id && out.month && out.month !== was.month) id = 'rev';
    out.id = id; out.area = ['compare', 'towns'].includes(id) || allTowns ? null : out.towns[0] || was.area || null; return out;
  };

  const answer = (raw, was = {}) => {
    const q = readQuestion(raw, was);
    const decline = text => ({ head:'Outside this sample', text, next:STARTERS.slice(0, 3), keep:true, ctx:was });
    if (q.error) return decline(q.error);
    const f = { svc: q.svc, area: q.area }, when = q.month || spanOf(q.range), [a, b] = when, during = q.month ? `in ${dates(q.month)}` : `in ${RANGES.find(r => r[0] === q.range)[2]}`;
    const where = q.area ? ` in ${q.area}` : '', kind = q.svc ? q.svc.toLowerCase() + ' ' : '', sum = m => total(f, a, b, m), show = { svc: q.svc, area: q.area, range: q.range, month: q.month };
    const other = t => TOWNS.find(x => x !== q.area && x !== t), rows = (list, text, color) => { const top = Math.max(...list.map(x => x[1]), 1e-9); return list.map(([name, v, c]) => ({ name, share: v / top, text: text(v), color: c || color || 'var(--mute)' })); };
    const lit = (list, i, color = 'var(--acc)') => list.map((r, k) => k === i ? { ...r, color } : r), upDown = (now, old) => { const p = Math.round(100 * (now - old) / old); return p ? `${p > 0 ? 'up' : 'down'} ${Math.abs(p)}%` : 'about the same'; };
    const calls = sum('calls'), missed = sum('missed'), rev = sum('rev'), each = calls > missed ? rev / (calls - missed) : 0, worth = missed * .5 * each;
    const missHow = `An answered call brings in ${money(each)} on average ${during}. This multiplies that by the calls you would catch.`;
    const worst = () => { const c = most(areasOf('hot', f, when)); return c && { ...c, v: studyAt(c.x, c.y, f, when).missed }; };
    const lost = () => { const n = PARTS.map(() => 0); scan(f, a, b, r => { if (r.out === 'missed') PARTS.forEach((p, i) => { if (p[1](r)) n[i]++; }); }); return n; };
    const callers = () => { const list = []; scan(f, a, b, r => { if (r.out === 'missed') list.push(r); }); const rate = calls > missed ? sum('jobs') / (calls - missed) : 0; return { list: list.sort((x, y) => y.guide - x.guide), worth: list.reduce((s, r) => s + r.guide, 0) * rate, rate }; };
    const partOf = r => r.block === 0 ? 'early morning' : r.block > 5 ? 'evening' : r.block < 3 ? 'morning' : 'afternoon';
    const five = list => [...list].sort((x, y) => y.v - x.v).slice(0, 5).reduce((s, c) => s + c.v, 0);

    const say = {
      missed() {
        if (!missed) return { head: `No missed calls${where}`, text: `Every ${kind}call was answered ${during}.`, go: { lens: 'hot' }, next: [`Where can I grow${where}?`] };
        const parts = lost(), i = parts.indexOf(Math.max(...parts)), spot = worst();
        return { head: `${comma(missed)} of ${comma(calls)} ${kind}${calls === 1 ? "call" : "calls"} missed`, text: `${Math.round(100 * missed / calls)}% went unanswered ${during}.${spot && !q.area ? ` The largest cluster was in ${spot.town}.` : ''}`, rows: lit(rows(PARTS.map((p, k) => [p[0], parts[k]]), comma), i, 'var(--bad)'),
          todo: ['Start here', `Have someone answer ${PARTS[i][2]}. That’s ${Math.round(100 * parts[i] / missed)}% of the calls you miss${where}.`], slide: { missed, each, at: 50 }, how: missHow, go: { lens: 'hot', m: 'missed', spot, note: spot && `${spot.v} missed` }, next: ['Who should I call back?', `When do I miss calls${where}?`, `What about ${other(spot && spot.town)}?`] };
      },
      what() { const x = say.missed(); if (!missed) return x; const at = q.share ?? 50; return { ...x, head: 'See what answering more is worth', text: `You missed ${comma(missed)} ${kind}calls${where} ${during}. Drag the slider. The red towers shrink as you catch more.`, rows: null, slide: { missed, each, at }, go: { ...x.go, spot: null }, next: ['When do I miss the most calls?', 'Who should I call back?', 'What should I fix first?'] }; },
      when() {
        if (!missed) return say.missed(); const cells = sumBy(f, a, b, 'missed', r => r.cell), slots = [...cells].sort((x, y) => y[1] - x[1]).slice(0, 4), name = c => { const [d, k] = c.split('-').map(Number); return `${WEEKDAYS_LONG[d]} ${hourName(HOURS[k])} to ${hourName(HOURS[k] + 2)}`; };
        const parts = lost(), told = /weekend|saturday|sunday/.test(q.said) ? 3 : /night|evening|after/.test(q.said) ? 2 : /early|morning/.test(q.said) ? 0 : -1, i = told < 0 ? parts.indexOf(Math.max(...parts)) : told, closed = missed - parts[1], spot = worst();
        return { head: told < 0 ? `${PARTS[i][0]} hurt the most${where}` : `${PARTS[i][0]} are ${Math.round(100 * parts[i] / missed)}% of the calls you miss${where}`, text: `${Math.round(100 * closed / missed)}% of missed ${kind}calls come in the evening, early morning or on a weekend. These are the worst two-hour stretches ${during}.`, rows: lit(rows(slots.map(([c, v]) => [name(c), v]), v => `${comma(v)} missed`), 0, 'var(--bad)'), todo: ['Try this', `Cover ${PARTS[i][0].toLowerCase()} first. Answering half of those could be worth about ${about(parts[i] * .5 * each)}.`], how: missHow, go: { lens: 'hot', m: 'missed', spot, note: spot && `${spot.v} missed` }, next: ['What if I answered more calls?', 'Who should I call back?', `Where can I grow${where}?`] };
      },
      back() {
        const c = callers(); if (!c.list.length) return { head: 'No missed calls', text: `No missed ${kind}callers${where} ${during}.`, go: { lens: 'home' }, next: STARTERS.slice(0, 3) };
        const top = c.list.slice(0, 5); return { head: `Review these ${plural(top.length, "call", "calls")}`, text: `${plural(c.list.length, `missed ${kind}caller`)}${where} ${during}. Check for a later booking before following up. Together they could be worth about ${about(c.worth)}. The biggest jobs are marked on the map.`, list: top.map(r => [r.job, `${r.area}, ${dateText(r.day)}, ${partOf(r)}`, `~${money(r.guide)}`]), todo: ['Try this', 'Confirm the request is still open and the caller wants a callback.'], how: `Uses the usual price of each job, times the ${Math.round(100 * c.rate)}% of answered callers who book.`, go: { lens: 'home', marks: top.map((r, i) => ({ x: r.x, y: r.y, text: String(i + 1) })) }, next: ['When do I miss the most calls?', 'Who has gone quiet?', 'What should I fix first?'] };
      },
      grow() {
        const list = areasOf('grow', f, when), spot = most(list); if (!spot) return { head: `No growth estimate${where}`, text: 'Try a longer period or another town.', go: { lens: 'grow' }, next: ['Where can I grow?'] };
        const s = studyAt(spot.x, spot.y, f, when), byTownSum = TOWNS.map(t => [t, five(list.filter(c => c.town === t))]).filter(t => t[1]).sort((x, y) => y[1] - x[1]);
        return { head: q.area ? `You could win about ${plural(s.more, 'customer')} in part of ${spot.town}` : `${spot.town} has the most room`, text: `About ${comma(Math.round(s.homes / 10) * 10)} homes sit around the ringed spot and ${s.ours} used you ${q.svc ? `for ${q.svc.toLowerCase()} ` : ''}${during}. Your best areas reach ${pc(s.best)}. Matching that here would add about ${plural(s.more, 'customer')}, worth about ${about(s.add)} for these dates.`, rows: q.area ? null : lit(rows(byTownSum, v => about(v)), 0), rowsTitle: 'Five best spots in each town',
          todo: ['Try this', `${!q.svc && s.here > 7 && s.thin.all - s.thin.here > .03 ? `Lead with ${s.thin.s.toLowerCase()}. It’s ${pc(s.thin.here)} of your jobs there and ${pc(s.thin.all)} overall.` : 'Leave a card at the five homes next door after every job there.'}`], how: 'Homes are estimated from the length of residential streets. “Best areas” means the top fifth across all towns for this service and period.', go: { lens: 'grow', spot, note: `+${about(s.add)}` }, next: [`Who leads in ${spot.town}?`, `How is ${spot.town} doing?`, `Where can I grow in ${other(spot.town)}?`] };
      },
      rivals() {
        const list = areasOf('rivals', f, when), led = [0, 1, 2].map(i => list.filter(c => c.lead === i).length), spot = closest(list, f, when, q.rival) || (q.rival == null ? null : closest(list, f, when)), names = ['You', ...RIVALS.map(r => r.name)], colors = ['var(--acc)', 'var(--rival0)', 'var(--rival1)'];
        if (!spot) return { head: `You lead${where || ' everywhere'}`, text: `No competitor is ahead of you${where}.`, rows: rows(names.map((n, i) => [n, led[i], colors[i]]), v => plural(v, 'area')), go: { lens: 'rivals' }, next: ['Where can I grow?'] };
        const s = studyAt(spot.x, spot.y, f, when), who = q.rival ?? (s.share[1] > s.share[2] ? 0 : 1), r = RIVALS[who], gap = Math.max(1, Math.round(100 * s.share[who + 1]) - Math.round(100 * s.share[0])), ahead = s.share[who + 1] > s.share[0];
        return { head: q.rival != null ? `How to beat ${r.name}` : led[0] === Math.max(...led) ? `You lead the most areas${where}` : `${names[led.indexOf(Math.max(...led))]} leads the most areas${where}`, text: `${ahead ? `Your closest win over ${r.name} is the ringed spot in ${spot.town}. They’re ahead by ${plural(gap, 'point')} there.` : `The closest win is in ${spot.town}.`} ${r.price}`, rows: rows(names.map((n, i) => [n, led[i], colors[i]]), v => plural(v, 'area')), rowsTitle: `Areas each one leads${where}`, todo: ['Your opening', `${r.weak} ${r.move}`], how: 'These competitors and their shares are invented. A real one would use public reviews, listed prices and ads.', go: { lens: 'rivals', spot, note: ahead ? `${gap} points behind` : 'Closest win' }, next: [`How do I beat ${RIVALS[1 - who].name}?`, `Where can I grow in ${spot.town}?`, 'How are my reviews?'] };
      },
      best() {
        const people = HOMES.filter(h => !f.area || h.area === f.area).map(h => ({ h, jobs: h.jobs.filter(j => j.day >= a && j.day <= b && (!f.svc || j.svc === f.svc)) })).filter(p => p.jobs.length).map(p => ({ ...p, rev: p.jobs.reduce((s, j) => s + j.rev, 0) })).sort((x, y) => y.rev - x.rev), top = people.slice(0, 5), fifth = people.slice(0, Math.ceil(people.length / 5)), share = fifth.reduce((s, p) => s + p.rev, 0) / (people.reduce((s, p) => s + p.rev, 0) || 1), bare = fifth.filter(p => !p.h.jobs.some(j => j.svc === 'Maintenance' && j.day >= a && j.day <= b));
        if (!top.length) return say.none(); return { head: `${Math.round(100 * share)}% of the money comes from a fifth of customers`, text: `These five spent the most${where} ${during}. They’re numbered on the map.`, list: top.map(p => [`Customer in ${p.h.area}`, `${plural(p.jobs.length, 'job')}, last visit ${dateText(p.jobs[p.jobs.length - 1].day)}`, money(p.rev)]), todo: ['Try this', `${comma(bare.length)} of your top ${comma(fifth.length)} customers had no maintenance visit in this period. Offer them a plan before the summer rush.`], how: 'Adds up every job at each home for the dates shown.', go: { lens: 'home', marks: top.map((p, i) => ({ x: p.h.x, y: p.h.y, text: String(i + 1) })) }, next: ['Who has gone quiet?', 'What service makes the most?', 'Where do customers come from?'] };
      },
      quiet() {
        const list = HOMES.filter(h => (!f.area || h.area === f.area) && h.jobs[h.jobs.length - 1].day < END - YEAR)
          .map(h => ({ ...h, paid:h.jobs.reduce((sum, j) => sum + (!f.svc || j.svc === f.svc ? j.rev : 0), 0) }))
          .filter(h => h.paid > 0);
        const paid = list.reduce((s, h) => s + h.paid, 0), top = [...list].sort((x, y) => y.paid - x.paid);
        const by = TOWNS.map(t => [t, list.filter(h => h.area === t).length]).filter(t => t[1]).sort((x, y) => y[1] - x[1]);
        if (!list.length) return { head: 'Nobody has gone quiet', text: `Every customer${where} has booked in the past year.`, go: { lens: 'home' }, next: STARTERS.slice(0, 3) };
        return { head: `${plural(list.length, 'customer')} went quiet${where}`, text: `They haven’t booked in over a year. Earlier ${kind}jobs in the sample totaled ${money(paid)}. Up to ten are marked on the map.`, rows: q.area ? null : lit(rows(by, comma), 0), todo: ['Try this', 'Send a short check-in before their season starts. They already know you, so they’re the easiest to win back.'], how: 'Checks the full history for earlier jobs in this service and no bookings of any kind for over 365 days.', go: { lens: 'home', marks: top.slice(0, 10).map(h => ({ x: h.x, y: h.y, text: '!' })) }, next: ['Who are my best customers?', 'Who should I call back?', 'Where can I grow?'] };
      },
      service() {
        const money1 = sumBy({ area: q.area }, a, b, 'rev', r => r.svc), jobs = sumBy({ area: q.area }, a, b, 'jobs', r => r.svc), all = [...money1.values()].reduce((s, v) => s + v, 0) || 1, order = SVC.map(s => [s, money1.get(s) || 0, COLORS[s]]).sort((x, y) => y[1] - x[1]), s = q.svc || order[0][0], n = jobs.get(s) || 0, avg = SVC.map(x => [x, jobs.get(x) ? (money1.get(x) || 0) / jobs.get(x) : 0]).sort((x, y) => y[1] - x[1]), kinds = new Map(); scan({ svc: s, area: q.area }, a, b, r => { if (r.rev) { const k = kinds.get(r.job) || kinds.set(r.job, [0, 0]).get(r.job); k[0] += r.rev; k[1]++; } }); const lead = [...kinds].sort((x, y) => y[1][0] - x[1][0])[0];
        if (!lead) return say.none();
        if (q.svc) return { head: `${s} averaged ${money(money1.get(s) / n)} per job`, text: `${money(money1.get(s))} from ${plural(n, 'job')}${where} ${during}. ${lead[0]} brought in the most.`, rows:rows([...kinds].map(([k,v])=>[k,v[0]]), money), how:'Revenue divided by booked jobs for the selected service.', go:{ lens:'home' } };
        return { head: /average|ticket/.test(q.said) ? `Your average job is ${money(all / [...jobs.values()].reduce((x, v) => x + v, 0))}${where}` : `${s} brings in ${Math.round(100 * (money1.get(s) || 0) / all)}% of your money${where}`, text: `${/average|ticket/.test(q.said) ? `${s} is the biggest service: ` : 'That’s '}${about(money1.get(s))} from ${plural(n, 'job')} ${during}, about ${money((money1.get(s) || 0) / n)} each. ${lead[0]} is the biggest part, at ${about(lead[1][0])} from ${plural(lead[1][1], 'job')}.`, rows: rows(order, v => '$' + brief(v)), todo: ['Worth knowing', `${avg[0][0]} jobs pay the most on average, at ${money(avg[0][1])}. ${avg[avg.length - 1][0]} pays the least, but it keeps you in the door.`], how: 'Adds up booked jobs by service for the dates shown.', go: { lens: 'home', svc: q.svc }, next: [`Where can I grow ${s.toLowerCase()}?`, 'Which months are busiest?', 'Who are my best customers?'] };
      },
      season() {
        const by = [...sumBy(f, a, b, 'rev', r => monthStart(r.day))];
        if (by.length < 2) return decline('Select at least two months with sample data to compare them.');
        const order = by.sort((x, y) => y[1] - x[1]), low = order[order.length - 1];
        const wd = [...sumBy(f, a, b, 'calls', r => r.wd)].sort((x, y) => y[1] - x[1])[0][0];
        return { head: /slow|worst/.test(q.said) ? `${MONTHS_LONG[at(low[0]).getUTCMonth()]} is your slowest month` : `${MONTHS_LONG[at(order[0][0]).getUTCMonth()]} is your biggest month`, text: `${MONTHS_LONG[at(order[0][0]).getUTCMonth()]} brought in ${about(order[0][1])}${where}, against ${about(low[1])} in ${MONTHS_LONG[at(low[0]).getUTCMonth()]}. ${WEEKDAYS_LONG[wd]} is the busiest day for calls.`, rows: lit(rows(order.slice(0, 4).map(([p, v]) => [monthText(p), v]), v => '$' + brief(v)), 0), todo: ['Try this', `Book maintenance visits in ${MONTHS_LONG[at(low[0]).getUTCMonth()]}. It fills the slow weeks and finds repairs before the rush.`], how: 'Compares monthly totals within your dates, including partial months.', go: { lens: 'home' }, next: ['What should we expect next month?', 'How are we doing this year?', 'What service makes the most?'] };
      },
      ahead() {
        const next = monthStart(END, -1), y = at(next), p = dayNo(y.getUTCFullYear() - 1, y.getUTCMonth(), 1), end = dayNo(y.getUTCFullYear() - 1, y.getUTCMonth() + 1, 1) - 1, [c, d] = spanOf('365'), up = total(f, c, d, 'rev') / (total(f, c - 365, d - 365, 'rev') || 1), was1 = total(f, p, end, 'rev'), guess = was1 * up, n = total(f, p, end, 'calls') * total(f, c, d, 'calls') / (total(f, c - 365, d - 365, 'calls') || 1);
        return { head: `${MONTHS_LONG[y.getUTCMonth()]} could bring in about ${about(guess)}`, text: `Last ${MONTHS_LONG[y.getUTCMonth()]} brought in ${about(was1)}${where}, and this year is running ${up >= 1 ? Math.round(100 * (up - 1)) + '% ahead' : Math.round(100 * (1 - up)) + '% behind'}. Expect about ${comma(n)} calls.`, rows: rows([['Last year', was1], ['Estimate', guess, 'var(--acc)']], v => about(v)), todo: ['Keep in mind', 'This is a rough guess from last year, not a promise. One big job can move it.'], how: 'Takes the same month last year and applies this year’s growth.', go: { lens: 'home' }, next: ['Which months are busiest?', 'What should I fix first?'] };
      },
      crew() {
        const by = new Map(); scan(f, a, b, r => { if (r.crew) { const k = by.get(r.crew) || by.set(r.crew, { rev: 0, n: 0, s: 0, c: 0 }).get(r.crew); k.rev += r.rev; k.n++; if (r.stars) { k.s += r.stars; k.c++; } } }); const list = [...by].sort((x, y) => y[1].rev - x[1].rev), one = q.crew ? list.find(x => x[0] === q.crew[0]) : list[0], star = [...list].filter(x => x[1].c > 9).sort((x, y) => y[1].s / y[1].c - x[1].s / x[1].c)[0]; if (!one) return say.none(); const first = one[0].split(' ')[0];
        return { head: q.crew ? `${first} brought in ${about(one[1].rev)}` : `${first} brings in the most`, text: `${first} finished ${plural(one[1].n, 'job')}${where} ${during}${one[1].c ? `, with ${(one[1].s / one[1].c).toFixed(1)} stars on average` : ''}. The map shows a sample workday${q.crew ? `, following ${first}` : ''}.`, rows: list.map(([n, k]) => ({ name: n, share: k.rev / list[0][1].rev, text: '$' + brief(k.rev), color: n === one[0] ? 'var(--acc)' : 'var(--mute)' })), todo: star ? ['Worth knowing', `${star[0].split(' ')[0]} has the best reviews, at ${(star[1].s / star[1].c).toFixed(1)} stars. ${first} averages ${money(one[1].rev / one[1].n)} a job.`] : null, how: 'Adds up booked jobs by who did them.', go: { lens: 'vans', van: q.crew ? VANS.findIndex(v => v.name === one[0]) : -1 }, next: ['How are my reviews?', 'What service makes the most?', 'What should I fix first?'] };
      },
      source() {
        const cash = sumBy(f, a, b, 'rev', r => r.src), n = sumBy(f, a, b, 'calls', r => r.src), won = sumBy(f, a, b, 'jobs', r => r.src), list = [...cash].sort((x, y) => y[1] - x[1]), rate = s => (won.get(s) || 0) / (n.get(s) || 1), best = [...n.keys()].sort((x, y) => rate(y) - rate(x)), low = best[best.length - 1]; if (!list.length) return say.none();
        return { head: /\bads?\b/.test(q.said) ? `Paid ads brought in ${about(cash.get('Paid ads') || 0)}${where}` : `${list[0][0]}${/r$/.test(list[0][0]) ? 's bring' : ' brings'} in the most`, text: `${list[0][0]}${/r$/.test(list[0][0]) ? 's' : ''} led to ${about(list[0][1])}${where} ${during}. Calls from ${/r$/.test(best[0]) ? best[0].toLowerCase() + 's' : best[0].toLowerCase()} turn into jobs most often, at ${Math.round(100 * rate(best[0]))}%.`, rows: lit(rows(list, v => '$' + brief(v)), 0), todo: ['Try this', `Calls from ${low.toLowerCase()} book only ${Math.round(100 * rate(low))}% of the time. Ask for more referrals before spending more there.`], how: 'Uses how each sample caller said they found the company.', go: { lens: 'home' }, next: ['Where can I grow?', 'Who are my best customers?', 'How are my reviews?'] };
      },
      stars() {
        const n = [0, 0, 0, 0, 0, 0], by = new Map(); let s = 0, c = 0, jobs = 0; scan(f, a, b, r => { if (r.out === 'booked') jobs++; if (r.stars) { n[r.stars]++; s += r.stars; c++; const k = by.get(r.svc) || by.set(r.svc, [0, 0]).get(r.svc); k[0] += r.stars; k[1]++; } }); if (!c) return say.none(); const low = [...by].filter(x => x[1][1] > 9).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1])[0];
        return { head: `You average ${(s / c).toFixed(1)} stars${where}`, text: `${plural(c, 'customer')} left a review ${during}. ${Math.round(100 * n[5] / c)}% gave five stars. Copperwhistle has ${RIVALS[0].stars} and Otterquill has ${RIVALS[1].stars}.`, rows: lit(rows([5, 4, 3, 2].map(k => [`${k} stars`, n[k]]), comma), 0), todo: ['Try this', `${comma(jobs - c)} finished jobs have no review. Ask by text the same day.${low ? ` ${low[0]} scores lowest, at ${(low[1][0] / low[1][1]).toFixed(1)}.` : ''}`], how: 'Averages the sample reviews left after each job.', go: { lens: 'rivals' }, next: ['How do I beat Otterquill?', 'Who are my best customers?', 'What should I fix first?'] };
      },
      people() { const now = new Set(), fresh = new Set(); for (const h of HOMES) { if (f.area && h.area !== f.area) continue; if (h.jobs.some(j => j.day >= a && j.day <= b && (!f.svc || j.svc === f.svc))) { now.add(h.id); if (h.first >= a) fresh.add(h.id); } } const old = now.size - fresh.size; return { head: `${plural(now.size, `${kind}customer`)}${where}`, text: `${comma(fresh.size)} were new and ${comma(old)} came back ${during}. New ones are the bright dots.`, rows: rows([['New', fresh.size, 'var(--acc)'], ['Returning', old, '#cfd4d6']], comma), how: 'Counts homes with at least one booked job.', go: { lens: 'home' }, next: ['Who are my best customers?', 'Who has gone quiet?', 'Where can I grow?'] }; },
      answered() {
        return { head:`${comma(calls - missed)} ${kind}calls answered${where}`, text:`${comma(calls)} total calls, ${comma(missed)} missed ${during}.`,
          how:'Total sample calls minus missed calls.', go:{ lens:'home', m:'calls' }, next:['When do I miss calls?','Who should I call back?'] };
      },
      calls() { return say.count('calls', 'calls came in'); }, jobs() { return say.count('jobs', 'jobs were booked'); },
      count(m, words) { const v = sum(m), old = a - 365 >= START - 1 ? total(f, a - 365, b - 365, m) : 0, by = [...sumBy(f, a, b, m, r => q.area ? r.svc : r.area)].sort((x, y) => y[1] - x[1]); return { head: `${comma(v)} ${kind}${words}${where}`, text: `That’s ${during}${old ? `, ${upDown(v, old)} from the year before` : ''}. ${missed ? `${comma(missed)} calls rang out.` : ''}`, rows: lit(rows(by, comma), 0), how: 'Counts every sample call for the dates shown.', go: { lens: 'home', m }, next: ['When do I miss the most calls?', 'How are we doing this year?'] }; },
      rev() {
        const past = a - 365 >= START - 1, sub = q.area ? 'svc' : 'area', old = past ? total(f, a - 365, b - 365, 'rev') : 0, now = sumBy(f, a, b, 'rev', r => r[sub]), then = past ? sumBy(f, a - 365, b - 365, 'rev', r => r[sub]) : new Map(), jobs = sum('jobs'), jobs0 = past ? total(f, a - 365, b - 365, 'jobs') : 0, list = [...now].sort((x, y) => y[1] - x[1]), moves = list.map(([k, v]) => [k, v - (then.get(k) || 0)]).sort((x, y) => y[1] - x[1]), low = moves[moves.length - 1]; if (!rev) return say.none();
        return { head: q.month ? `${about(rev)} in ${dates(q.month)}${where}` : old ? `${kind ? q.svc + ' revenue' : 'Revenue'} is ${upDown(rev, old)}${where}` : `${about(rev)} came in${where}`, text: old ? `The total was ${about(rev)} ${during}, against ${about(old)} the year before. You booked ${upDown(jobs, jobs0).replace(/^up (\d+%)/, '$1 more jobs').replace(/^down (\d+%)/, '$1 fewer jobs').replace('about the same', 'about the same number of jobs')}, and the average job was ${upDown(rev / jobs, old / jobs0)} at ${money(rev / jobs)}.` : `That’s ${plural(jobs, 'job')} ${during}, about ${money(rev / jobs)} each.`, rows: lit(rows(list, v => '$' + brief(v)), 0), todo: old && low ? ['Worth knowing', low[1] < 0 ? `${low[0]} slipped by ${about(-low[1])}. ${moves[0][0]} gained ${about(moves[0][1])}.` : `${moves[0][0]} drove it, with ${about(moves[0][1])} more than the year before.`] : null, how: 'Adds up booked jobs and compares the same dates a year earlier.', go: { lens: 'home', m: 'rev' }, next: ['What should I fix first?', 'What service makes the most?', 'What should we expect next month?'] };
      },
      town() {
        const all = total({ svc: q.svc }, a, b, 'rev') || 1, grow = five(areasOf('grow', f, when)), list = areasOf('rivals', f, when), led = [0, 1, 2].map(i => list.filter(c => c.lead === i).length), who = led.indexOf(Math.max(...led)), t = q.area;
        return { head: `${t} brings in ${about(rev)}`, text: `That’s ${Math.round(100 * rev / all)}% of your ${kind}money ${during}. ${who ? `${RIVALS[who - 1].name} leads the most areas there` : 'You lead the most areas there'}.`, list: [['Calls missed', `of ${comma(calls)}`, comma(missed)], ['Worth catching half', 'in answered calls', about(worth)], ['Room to grow', 'five best spots', about(grow)]], todo: ['Start here', worth > grow ? 'Answer more of the phone. It’s worth more than new customers there.' : 'Go after new homes. That’s worth more there than the calls you miss.'], how: missHow, go: { lens: 'home' }, next: [`When do I miss calls in ${t}?`, `Where can I grow in ${t}?`, `Compare ${t} and ${other(t)}`] };
      },
      towns() {
        const by = [...sumBy({ svc: q.svc }, a, b, 'rev', r => r.area)].sort((x, y) => y[1] - x[1]);
        if (by.length < 2) return decline('There are too few towns with calls to compare. Try a longer period or all services.');
        return { head: `${by[0][0]} is your strongest town`, text: `It brought in ${about(by[0][1])} ${during}. ${by[by.length - 1][0]} is the smallest, at ${about(by[by.length - 1][1])}.`, rows: lit(rows(by, v => '$' + brief(v)), 0), how: 'Adds up booked jobs by town.', go: { lens: 'home', m: 'rev' }, next: [`Compare ${by[0][0]} and ${by[1][0]}`, `How is ${by[by.length - 1][0]} doing?`, 'Where can I grow?'] }; },
      compare() {
        const two = q.towns.slice(0, 2), v = two.map(t => { const g = { svc: q.svc, area: t }, c = total(g, a, b, 'calls'), m = total(g, a, b, 'missed'); return { t, rev: total(g, a, b, 'rev'), jobs: total(g, a, b, 'jobs'), miss: c ? m / c : 0, grow: five(areasOf('grow', g, when)) }; }), [x, y] = v, up = x.rev >= y.rev ? x : y, room = x.grow >= y.grow ? x : y;
        return { head: `${up.t} earns more${room === up ? ' and has more room' : ''}`, text: room === up ? `It’s ahead now and still has the bigger upside of the two.` : `${room.t} has more room to grow.`, table: [['', x.t, y.t], ['Revenue', '$' + brief(x.rev), '$' + brief(y.rev)], ['Jobs', comma(x.jobs), comma(y.jobs)], ['Calls missed', pc(x.miss), pc(y.miss)], ['Room to grow', '$' + brief(x.grow), '$' + brief(y.grow)]], todo: ['Try this', room === (x.miss >= y.miss ? x : y) ? `Start in ${room.t}. It has more room to grow and misses more of its calls.` : `Put new ads in ${room.t}, and cover the phones first in ${x.miss >= y.miss ? x.t : y.t}.`], how: 'Room to grow adds up the five best spots in each town for these dates.', go: { lens: 'grow', area: null, towns: two }, next: [`Where can I grow in ${room.t}?`, `When do I miss calls in ${x.miss >= y.miss ? x.t : y.t}?`] };
      },
      first() {
        const c = callers(), g = areasOf('grow', f, when), spot = worst(), list = [['Answer half the calls you miss', worth, `When do I miss calls${where}?`], ['Win customers in your five best spots', five(g), `Where can I grow${where}?`], ['Follow up on missed calls', c.worth, `Who should I call back${where}?`]].sort((x, y) => y[1] - x[1]);
        if (!list[0][1]) return say.none();
        return { head: list[0][2].startsWith('When') ? 'Fix the phone first' : list[0][2].startsWith('Where') ? 'Go after new homes first' : 'Review callbacks first',
          text: `Estimated revenue${where} for the same dates. These options overlap. Choose one to inspect it.`,
          picks: list.map(([name, v, ask]) => ({ name, text: money(v), share: v / list[0][1], ask })),
          todo: ['Check the assumptions', 'Half the missed calls at average answered revenue, five areas at top-fifth reach, or callback job values at the booking rate.'],
          how: `${missed} missed out of ${calls} calls. Half × ${money(each)} per answered call. Callbacks use sample prices × ${pc(c.rate)} booked. Growth uses the top fifth across towns for the same service and dates.`,
          go: { lens:'hot', m:'missed', spot, note:spot && `${spot.v} missed` }, next: ['What if I answered more calls?', 'How do I beat Copperwhistle?', 'How are we doing this year?'] };
      },
      why() { return was.how ? { head: 'Here’s how I got that', text: was.how, next: was.next || STARTERS.slice(0, 3), keep: true } : say.first(); },
      real() { return { head: 'I’m a demo assistant', text: `I match your question to the sample numbers here and work out the answer. I’m not live AI, and ${'Lantern & Lark'} is made up. Yours could use your own calls and customers.`, next: STARTERS.slice(0, 3), keep: true }; },
      cost() { return { head: 'It depends on what you track', text: 'Tell us what you’d want to see on yours and we’ll price it before any work starts.', link: true, next: STARTERS.slice(0, 2), keep: true }; },
      hello() { return { head: 'Hi. Ask me anything about this business', text: 'Try calls, customers, competitors, crew or a town by name.', next: STARTERS.slice(0, 4), keep: true }; },
      thanks() { return { head: 'Happy to help', text: 'Want to look at something else?', next: STARTERS.slice(1, 5), keep: true }; },
      none() { return { head: 'Nothing matches that', text: 'There are no sample jobs for that mix. Try a longer stretch of time or another town.', next: STARTERS.slice(0, 3), keep: true }; }
    };
    if (/\bnext month\b/.test(q.said) && /\b(missed|unanswered|booked|jobs?|crew)\b/.test(q.said)) return decline(periodHint);
    if (q.id === 'ahead' && (q.month || q.range !== '365')) return decline('The next-month estimate requires the 1 year view. Select it to compare against the prior year.');
    if (q.id === 'quiet' && (q.month || q.range === '90')) return decline('To check for a year without a booking, select the 1 year or 2 years view.');
    if (q.towns.length > 2) return decline('Name just two sample towns to compare.');
    if ((['rev','source','season','people','towns','first','town'].includes(q.id) && !calls) || (q.id === 'rev' && !sum('jobs'))) return { ...say.none(), ctx:was };
    const out = q.id ? say[q.id]() : { head: 'I can’t answer that one here', text: 'This demo knows calls, jobs, customers, crew, reviews and competitors. One of these might be close.', next: STARTERS.slice(0, 4), keep: true, lost: true };
    if (out.go) {
      out.go = { ...show, ...out.go };
      const { area, svc, range, month } = out.go;
      out.scope = [svc || 'All services', out.go.towns?.join(' vs ') || area || 'All towns', dates(month || spanOf(range))].join(' · ');
      out.ctx = { id:q.id, area, svc, range, month, how:out.how, next:out.next };
    } else out.ctx = was;
    out.id = q.id; return out;
  };

  // The three things worth seeing first. Each has a numbered pin on the map.
  const STANDOUT = (() => {
    const f = {}, when = spanOf('365'), hot = most(areasOf('hot', f, when)), h = studyAt(hot.x, hot.y, f, when), grow = most(areasOf('grow', f, when)), g = studyAt(grow.x, grow.y, f, when), near1 = closest(areasOf('rivals', f, when), f, when), r = near1 && studyAt(near1.x, near1.y, f, when), who = r ? r.share[1] > r.share[2] ? 0 : 1 : 0;
    return [
      { icon: 'hot', town: hot.town, x: hot.x, y: hot.y, big: `${h.missed} missed calls`, text: `See when calls went unanswered in this area.`, ask: `Why are calls missed in ${hot.town}?` },
      { icon: 'grow', town: grow.town, x: grow.x, y: grow.y, big: `${about(g.add)} potential`, text: `Estimated annual revenue at higher local reach.`, ask: `Where can I grow in ${grow.town}?` },
      near1 && { icon: 'rivals', town: near1.town, x: near1.x, y: near1.y, big: `${Math.max(1, Math.round(100 * r.share[who + 1]) - Math.round(100 * r.share[0]))} points behind`, text: `Local market share compared with ${RIVALS[who].name}.`, ask: `How do I beat ${RIVALS[who].name} in ${near1.town}?` }
    ].filter(Boolean);
  })();

  const STORY = [
    ['Every dot is a customer. Watch two years of them arrive.', () => ({ lens: 'home', range: '730' }), 'play'],
    ['The towers are calls nobody answered. The tallest one is where to start.', () => ({ lens: 'hot', m: 'missed' })],
    ['These towers show where you could win more homes, and what they might be worth.', () => ({ lens: 'grow' })],
    ['Here’s who leads each area. The ringed one is the closest win.', () => ({ lens: 'rivals' })],
    ['Then just ask. Every answer comes from the numbers, and the map moves to show it.', () => ({ lens: 'home' }), 'ask'],
    ['Yours would use your own calls, customers and colors. Try a color, then tap around.', () => ({ lens: 'home' }), 'colors']
  ];
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, w) => a.map((c, i) => Math.round(c + (b[i] - c) * w));
  const css = (c, a = 1) => `rgba(${c.join()},${a})`;
  const hue = ([r, g, b]) => { const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return d ? 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0; };
  const light = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };

  const create = host => {
    const fresh = () => ({ lens: 'home', m: 'rev', range: '365', month: null, svc: null, area: null, look: LOOKS[0][0] });
    let S = fresh(), hits = [], picked = null, playing = null, follow = -1, minute = DAY_START + 95, shown = 0, story = -1, topic = 'hot', T = null;
    host.classList.add('ab');
    host.innerHTML = `
      <div class="ab-side">
        <div class="ab-brand"><span aria-hidden="true">L</span><div><strong>Lantern &amp; Lark</strong><small>Sample business</small></div></div>
        <button type="button" class="ab-start" data-act="story">${icon('play')}<span>One-minute tour</span></button>
        <div class="ab-lenses" role="group" aria-label="What the map shows">${LENSES.map(([id, text]) => `<button type="button" data-lens="${id}">${icon(id)}<span>${text}</span></button>`).join('')}</div>
        <div class="ab-looks"><h3>Try it in your colors</h3><div role="group" aria-label="Colors">${LOOKS.map(l => `<button type="button" data-look="${l[0]}" aria-label="${l[1]}" title="${l[1]}" style="--dot:${l[0]}"></button>`).join('')}<label title="Pick any color"><input type="color" value="#d4af37" aria-label="Pick your own color"></label></div></div>
      </div>
      <div class="ab-overview"><div class="ab-tiles">${Object.keys(MEASURES).map(m => `<button type="button" class="is-${m}" data-measure="${m}"><span>${MEASURES[m].name}</span><strong></strong><small></small><svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path/></svg></button>`).join('')}</div>
        <div class="ab-filters" tabindex="-1" role="group" aria-label="Map filters">
          <div class="ab-scope"><span class="ab-current"></span><button type="button" data-reset-scope hidden>Reset filters</button></div>
          <div class="ab-field"><h3>Dates</h3><div class="ab-dates" role="group" aria-label="Dates">${RANGES.map(r => `<button type="button" data-range="${r[0]}">${r[1]}</button>`).join('')}</div></div>
          <div class="ab-field"><h3>Service</h3><div class="ab-svcs" role="group" aria-label="Service">${SVC.map(s => `<button type="button" data-svc="${s}"><i style="background:${COLORS[s]}"></i>${s}</button>`).join('')}</div></div>
        </div>
      </div>
      <div class="ab-stage">
      <div class="ab-map" role="region" aria-label="Map">
        <canvas tabindex="0" role="img"></canvas>
        <div class="ab-says"><h3></h3><p></p></div>
        <div class="ab-legend"></div>
        <button type="button" class="ab-play" data-act="play"></button>
        <div class="ab-ticker" hidden><strong></strong><span></span></div>
        <div class="ab-zoom"><button type="button" data-zoom="1.6" aria-label="Zoom in">${icon('plus')}</button><button type="button" data-zoom=".625" aria-label="Zoom out">${icon('minus')}</button><button type="button" data-zoom="0" aria-label="Show the whole area">${icon('fit')}</button><button type="button" data-act="big" aria-label="Full screen" aria-pressed="false">${icon('big')}</button></div>
        <small class="ab-credit">Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, <a href="https://docs.overturemaps.org/attribution/">Overture Maps</a></small>
        <div class="ab-tip" hidden></div>
      </div>
      <div class="ab-ask" role="region" aria-label="Ask about this business">
        <div class="ab-top">${icon('ask')}<div><h3>Ask the map</h3><p>Based on fictional records</p></div><button type="button" data-to-filters>Filters ↑</button></div>
        <div class="ab-feed" role="log" aria-live="polite" tabindex="0" aria-label="Answers">
          <div class="ab-hello"><p>Three areas to explore · Last 12 months</p>${STANDOUT.map((x, i) => `<button type="button" class="ab-find is-${x.icon}" data-find="${i}"><i>${i + 1}</i><span><small>${x.town}</small><b>${x.big}</b>${x.text}</span></button>`).join('')}</div>
          <div class="ab-selection" hidden><p></p><button type="button" data-ask="How many calls did I miss?">Check missed calls →</button></div>
          <div class="ab-info" hidden></div>
        </div>
        <div class="ab-next" role="group" aria-label="Questions to try"></div>
        <form><input type="text" enterkeyhint="send" autocomplete="off" maxlength="160" placeholder="Ask a question" aria-label="Ask a question"><button type="submit" aria-label="Send">${icon('send')}</button></form>
      </div>
      </div>
      <div class="ab-card is-donut"><h3></h3><div><svg viewBox="0 0 200 200" role="img"></svg><ul></ul></div></div>
      <div class="ab-card is-towns"><h3></h3><div></div></div>
      <div class="ab-card is-months"><div class="ab-top"><h3></h3><p><i></i>This year<i></i>Year before</p></div><div></div></div>
      <div class="ab-card is-gauge"><h3>Calls answered</h3><svg viewBox="0 0 220 132" role="img"></svg><p></p></div>
      <div class="ab-card is-times"><h3>When calls ring out</h3><div></div><p></p></div>
      <div class="ab-chips" hidden></div>
      <div class="ab-story" role="status" aria-live="polite" hidden></div>
      <p class="ab-foot">Every customer, call, van and competitor here is invented. Dots sit near streets at random and don’t mark real customers.</p>`;
    const $ = q => host.querySelector(q), $$ = q => [...host.querySelectorAll(q)];
    const canvas = $('canvas'), ctx = canvas.getContext('2d'), tip = $('.ab-tip'), info = $('.ab-info'), feed = $('.ab-feed'), stage = $('.ab-stage');
    let marks = [], soft = 0, ctxNow = {}, hush = false;
    const span = () => S.month ? S.month : spanOf(S.range);
    const spanText = () => S.month ? dates(S.month) : RANGES.find(r => r[0] === S.range)[2];
    const filter = () => ({ svc: S.svc, area: S.area });

    /* numbers glide to their new values */
    const gliding = new Map();
    const glide = (key, goal, draw, time = 550) => {
      const old = gliding.get(key), from = goal.map((_, i) => old ? old.now[i] ?? 0 : 0); if (old) cancelAnimationFrame(old.frame);
      const job = { now: from.slice() }, begin = performance.now(); gliding.set(key, job);
      const step = t => { const p = calm() || document.hidden ? 1 : Math.min(1, Math.max(0, (t - begin) / time)), e = 1 - (1 - p) ** 3; job.now = goal.map((v, i) => from[i] + (v - from[i]) * e); draw(job.now); if (p < 1) job.frame = requestAnimationFrame(step); };
      step(begin);
    };

    /* ---- the map: camera ---- */
    let W = 0, H = 0, dpr = 1, cam = null, goal = null, tilt = 0, frame = 0, visible = true, last = 0, base = null, baseKey = '', bins = [], people = [], rise = 0, appear = 0, labels = [];
    const narrow = () => host.clientWidth < 700, tall = () => S.lens === 'hot' || S.lens === 'grow' || S.lens === 'rivals';
    const fitTo = ([x0, y0, x1, y1]) => {
      const pad = narrow() ? [18, tall() ? 137 : 126, 54, H < 420 ? 24 : 62] : [44, tall() ? 178 : 142, 60, 80], w = W - pad[0] - pad[2], h = H - pad[1] - pad[3], flat = tall() ? .7 : 1;
      const k = Math.min(w / (x1 - x0), h / ((y1 - y0) * flat), .5);
      return { k, x: (x0 + x1) / 2 + ((pad[2] - pad[0]) / 2) / k, y: (y0 + y1) / 2 + ((pad[3] - pad[1]) / 2) / k / flat };
    };
    const aim = () => { goal = fitTo(S.area ? BOUNDS(byTown[S.area]) : ALL); if (!cam || calm()) cam = { ...goal }; wake(); };
    const flat = () => 1 - .38 * tilt;
    const px = (x, y) => [W / 2 + (x - cam.x) * cam.k, H / 2 + (y - cam.y) * cam.k * flat()];
    const back = (sx, sy) => [cam.x + (sx - W / 2) / cam.k, cam.y + (sy - H / 2) / cam.k / flat()];
    const least = () => fitTo(ALL).k * .8, MOST = 1.3;
    const flyTo = (x, y, k) => { goal = { k: Math.min(MOST, k), x, y: y - (tall() ? (Math.min(H * .17, 112) * Math.min(1.9, Math.max(1, k / .1)) / 2 + 26) / k / .62 : 0) }; follow = -1; if (calm()) cam = { ...goal }; wake(); };
    const closeUp = () => Math.max(fitTo(ALL).k * 2.6, Math.min(W, H) * (tall() ? .15 : .2) / REACH);
    const zoom = (by, sx = W / 2, sy = H / 2, now) => {
      const from = goal || cam, k = Math.min(MOST, Math.max(least(), from.k * by)), dx = (sx - W / 2), dy = (sy - H / 2) / flat();
      goal = { k, x: from.x + dx / from.k - dx / k, y: from.y + dy / from.k - dy / k }; follow = -1; if (now || calm()) cam = { ...goal }; wake();
    };
    const keep = c => { c.x = Math.min(MAP.w - 200, Math.max(200, c.x)); c.y = Math.min(MAP.h - 200, Math.max(200, c.y)); };

    /* ---- the map: what is on it ---- */
    let peak = null;
    const gather = () => {
      const f = filter(), [a, b] = span();
      people = [];
      for (const home of HOMES) {
        if (f.area && home.area !== f.area) continue;
        let rev = 0, n = 0; for (const j of home.jobs) if (j.day >= a && j.day <= b && (!f.svc || j.svc === f.svc)) { rev += j.rev; n++; }
        if (n) people.push({ home, x: home.x, y: home.y, rev, n, isNew: home.first >= a, r: Math.min(9, 2.6 + Math.sqrt(rev) / 17) });
      }
      people.sort((p, q) => q.r - p.r);
      const old = new Map(bins.map(c => [c.x + '|' + c.y, c.tall]));
      bins = tall() ? areasOf(S.lens, f, [a, b]) : []; const top = Math.max(...bins.map(c => c.v), 1);
      for (const c of bins) { c.level = S.lens === 'rivals' ? .12 + .6 * c.v / top : (c.v / top) ** .8; c.was = old.get(c.x + '|' + c.y) || 0; c.tall = c.level; }
      const far = S.lens === 'rivals' ? closest(bins, f, [a, b]) : most(bins);
      peak = tall() ? far || bins[0] || null : null;
      rise = 0; appear = 0;
    };

    const paintBase = () => {
      const key = [S.look, W, H, cam.k.toFixed(5), cam.x.toFixed(2), cam.y.toFixed(2), tilt.toFixed(3), S.area].join(); if (key === baseKey) return; baseKey = key;
      if (!base) base = document.createElement('canvas'); if (base.width !== canvas.width || base.height !== canvas.height) { base.width = canvas.width; base.height = canvas.height; }
      const c = base.getContext('2d'), k = cam.k; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = css(T.land); c.fillRect(0, 0, W, H);
      c.setTransform(dpr * k, 0, 0, dpr * k * flat(), dpr * (W / 2 - cam.x * k), dpr * (H / 2 - cam.y * k * flat()));
      c.fillStyle = css(T.green); c.fill(LAND.green, 'evenodd');
      c.lineJoin = c.lineCap = 'round';
      const road = (i, color, wide) => { c.strokeStyle = color; c.lineWidth = wide / k; c.stroke(LAND.roads[i]); }, z = Math.min(3, Math.max(1, k / .11));
      road(3, css(T.acc, Math.min(.3, .07 + .5 * k)), .7 * z); 
      c.fillStyle = css(T.water); c.fill(LAND.water, 'evenodd'); c.strokeStyle = css(T.shore); c.lineWidth = .8 / k; c.stroke(LAND.water);
      road(2, css(T.acc, .24), .9 * z); road(1, css(T.acc, .4), 1.2 * z); road(0, css(T.bright, .62), 1.8 * z);
      for (const t of TOWNS) if (S.area === t) { c.fillStyle = css(T.acc, .1); c.fill(LAND.towns[t]); c.strokeStyle = css(T.bright); c.lineWidth = 1.6 / k; c.stroke(LAND.towns[t]); }
    };
    const dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 7); };
    const ramp = (stops, v) => { const p = Math.min(.9999, Math.max(0, v)) * (stops.length - 1), i = Math.floor(p); return mix(stops[i], stops[i + 1], p - i); };
    const towerColor = c => S.lens === 'rivals' ? T.sides[c.lead] : ramp(S.lens === 'hot' ? T.missed : T.more, c.level);
    const setLook = hex => {
      const acc = rgb(hex), dark = [13, 17, 22], cream = [241, 236, 225], pool = [[79, 155, 224], [209, 98, 143], [217, 164, 65]].map(c => { const d = Math.abs(hue(c) - hue(acc)); return [Math.min(d, 360 - d), c]; }).sort((p, q) => p[0] - q[0]).slice(1).map(p => p[1]);
      const readable = acc.map(v => v); let a = readable; while (light(a) < .3) a = mix(a, [255, 255, 255], .1);
      T = { acc: a, bright: mix(a, cream, .45), land: mix([18, 23, 29], a, .035), green: mix([17, 30, 30], a, .06), water: mix([12, 37, 47], a, .05), shore: mix([42, 92, 104], a, .25), sides: [a, ...pool], missed: [[74, 32, 42], [150, 52, 56], [226, 92, 72], [255, 170, 130]], more: [mix(dark, a, .3), mix(dark, a, .62), a, mix(a, cream, .55)] };
      S.look = hex; host.style.setProperty('--acc', css(a)); host.style.setProperty('--on', light(a) > .22 ? '#14110a' : '#fff'); RIVALS.forEach((r, i) => host.style.setProperty(`--rival${i}`, css(pool[i])));
      $$('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === hex)); $('.ab-looks input').value = hex; $('.ab-looks label').classList.toggle('is-on', !LOOKS.some(l => l[0] === hex)); baseKey = '';
    };
    const growth = i => Math.min(1, Math.max(0, appear * 1.9 - .9 * i));
    const drawPeople = t => {
      const z = Math.min(2.35, Math.max(.62, cam.k / .117)), until = playing ? playing.day : END, [a] = span(), n = people.length; hits = []; let count = 0;
      people.forEach((p, i) => {
        if (playing && p.home.first > until) return; count++;
        const [x, y] = px(p.x, p.y); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
        let r = p.r * z * (playing ? 1 : growth(i / n)); if (r <= 0) return;
        const age = until - p.home.first, isNew = playing ? age < 60 : p.isNew;
        if (playing && age < 26) { ctx.strokeStyle = css(T.bright, 1 - age / 26); ctx.lineWidth = 1.5; dot(x, y, r + age * .9); ctx.stroke(); }
        ctx.fillStyle = isNew ? css(T.acc, .80) : 'rgba(196,215,228,.52)'; dot(x, y, r); ctx.fill(); ctx.strokeStyle = 'rgba(8,32,46,.75)'; ctx.lineWidth = 1; ctx.stroke();
        hits.push({ x, y, r, p, kind: 'home' });
      });
      shown = count;
    };
    const drawTowers = () => {
      const size = HEX * .93 * cam.k, up = Math.min(H * .17, 112) * Math.min(1.9, Math.max(1, cam.k / .1)), f = flat(), e = 1 - (1 - rise) ** 3; hits = [];
      const cx = [0, .866, .866, 0, -.866, -.866].map(v => v * size), cy = [-1, -.5, .5, 1, .5, -.5].map(v => v * size * f);
      for (const c of bins) {
        const [x, y] = px(c.x, c.y); if (x < -60 || x > W + 60 || y < -90 || y > H + 260) continue;
        const now = c.was + (c.level - c.was) * e, h = up * now * tilt * (S.lens === 'hot' ? 1 - soft : 1) + 2, [r, g, b] = towerColor(c), on = picked && picked.kind === 'spot' && Math.hypot(picked.p.x - c.x, picked.p.y - c.y) < 2;
        const face = (p, q, w) => { ctx.beginPath(); ctx.moveTo(x + cx[p], y + cy[p]); ctx.lineTo(x + cx[q], y + cy[q]); ctx.lineTo(x + cx[q], y + cy[q] - h); ctx.lineTo(x + cx[p], y + cy[p] - h); ctx.closePath(); ctx.fillStyle = `rgba(${r * w | 0},${g * w | 0},${b * w | 0},.94)`; ctx.fill(); };
        face(4, 3, .72); face(3, 2, .52); if (tilt > .05) face(2, 1, .42);
        ctx.beginPath(); for (let i = 0; i < 6; i++) ctx[i ? 'lineTo' : 'moveTo'](x + cx[i], y + cy[i] - h); ctx.closePath(); ctx.fillStyle = `rgba(${r},${g},${b},.96)`; ctx.fill(); ctx.strokeStyle = on ? '#fff' : `rgba(255,255,255,${.12 + .3 * now})`; ctx.lineWidth = on ? 2.5 : .8; ctx.stroke();
        hits.push({ x, y: y - h, r: size, p: c, kind: 'hex', foot: y });
      }
    };
    const drawVans = () => {
      hits = []; const k = cam.k;
      VANS.forEach((van, i) => {
        const on = follow === i, faded = follow >= 0 && !on;
        ctx.save(); ctx.transform(k, 0, 0, k * flat(), W / 2 - cam.x * k, H / 2 - cam.y * k * flat()); ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = on ? css(T.bright, .95) : css(T.acc, faded ? .12 : .5); ctx.lineWidth = (on ? 3.5 : 2) / k; ctx.stroke(van.line); ctx.restore();
        if (!faded) for (const s of van.stops) { const [x, y] = px(s.at[0], s.at[1]), done = minute > s.to; dot(x, y, 5); ctx.fillStyle = done ? '#36d399' : '#141a20'; ctx.fill(); ctx.strokeStyle = done ? '#0c1a20' : '#f1ece1'; ctx.lineWidth = 1.6; ctx.stroke(); }
      });
      const [hx, hy] = px(...MAP.hub); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0c2a39'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx, hy - 10); ctx.lineTo(hx + 10, hy - 1); ctx.lineTo(hx + 7, hy - 1); ctx.lineTo(hx + 7, hy + 8); ctx.lineTo(hx - 7, hy + 8); ctx.lineTo(hx - 7, hy - 1); ctx.lineTo(hx - 10, hy - 1); ctx.closePath(); ctx.stroke(); ctx.fill();
      VANS.forEach((van, i) => {
        if (follow >= 0 && follow !== i) return;
        const w = whereIs(van, minute), [x, y] = px(w.x, w.y), name = van.name.split(' ')[0];
        ctx.fillStyle = w.busy ? 'rgba(54,211,153,.25)' : css(T.acc, .3); dot(x, y, 19); ctx.fill();
        ctx.fillStyle = w.busy ? '#36d399' : css(T.acc); dot(x, y, 12); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.save(); ctx.translate(x - 7.2, y - 7.6); ctx.scale(.6, .6); ctx.strokeStyle = '#0b2430'; ctx.lineWidth = 2.6; ctx.stroke(VAN_ICON); ctx.restore();
        label(name, x, y - 27, 15, '#fff', true); hits.push({ x, y, r: 17, p: i, kind: 'van' });
      });
    };
    const VAN_ICON = new Path2D(ICONS.vans);
    const label = (text, x, y, size, color, chip) => {
      ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(text).width;
      if (chip) { ctx.fillStyle = 'rgba(11,15,20,.84)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2 - 7, y - size * .8, w + 14, size * 1.6, 7) : ctx.rect(x - w / 2 - 7, y - size * .8, w + 14, size * 1.6); ctx.fill(); }
      else { ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,30,43,.85)'; ctx.lineWidth = 4; ctx.strokeText(text, x, y); }
      ctx.fillStyle = color; ctx.fillText(text, x, y); return w;
    };
    const FONT = getComputedStyle(host).fontFamily || 'sans-serif';
    // Town names stand beside the coast or over their homes, wherever there's room.
    const OFFSET = { 'Tequesta': [62, -26], 'Jupiter': [-84, 10], 'Juno Beach': [58, -4], 'Palm Beach Gardens': [-60, 6], 'North Palm Beach': [92, 12], 'Riviera Beach': [70, 16] };
    // Label hit areas follow the painted chips. Keep names away from controls and pins.
    const drawTowns = () => {
      labels = [];
      const hot = tall(), small = W < 540, size = small ? 13 : 14;
      const avoid = pins().map(pin => {
        const [x,y] = px(pin.x,pin.y);
        return {x,y:y-25,w:20,h:28};
      });
      avoid.push({x:W-30,y:narrow()?H-100:106,w:33,h:102});
      for (const t of TOWNS) {
        if (S.area && cam.k > fitTo(ALL).k * 1.7) continue;
        const [x0,y0] = px(...MIDDLE[t]);
        if (x0 < -8 || x0 > W+8 || y0 < -8 || y0 > H+8) continue;
        ctx.font = '600 '+size+'px '+FONT;
        const half = ctx.measureText(t).width/2+9;
        const [ox,oy] = OFFSET[t], dir = Math.sign(ox);
        const y = y0 + oy * (hot ? .4 : .8) + (hot ? 24 : 0);
        const dx = Math.max(Math.abs(ox)*(small ? .75 : 1),half+23);
        const spaces = [...avoid,...labels];
        let placed = false;
        for (const lift of [0,-23,23,-43,43]) {
          for (const side of [dir,-dir]) {
            const cx = Math.max(half+5,Math.min(W-half-5,x0+side*dx)), cy = y+lift;
            if (cy < 97 || cy > H-(small?60:56)) continue;
            if (spaces.some(b=>Math.abs(cx-b.x)<b.w+half+4 && Math.abs(cy-b.y)<b.h+12)) continue;
            label(t,cx,cy,size,S.area===t?css(T.bright):'#f6f7f8',true);
            labels.push({t,x:cx,y:cy,w:half,h:13});
            placed = true; break;
          }
          if (placed) break;
        }
      }
    };

    const drawRivals = () => RIVALS.forEach((r, i) => {
      const [x, y] = px(r.x, r.y), top = y - 46, on = picked && picked.p === r; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, top); ctx.stroke();
      ctx.font = `600 15px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(r.name).width / 2 + 11; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w, top - 16, w * 2, 32, 8) : ctx.rect(x - w, top - 16, w * 2, 32); ctx.fillStyle = css(T.sides[i + 1]); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = on ? 3 : 1.5; ctx.stroke(); ctx.fillStyle = '#0b0f14'; ctx.fillText(r.name, x, top + 1);
      hits.push({ x, y: top, r: 16, w, p: r, kind: 'rival' });
    });
    const drawSpot = t => {
      if (!picked || picked.kind !== 'spot') return; const [x, y] = px(picked.p.x, picked.p.y), r = REACH * cam.k, f = flat(), w = calm() ? 0 : t / 1800 % 1;
      const loop = (q, a, wide) => { if (!(q > 0)) return; ctx.beginPath(); ctx.ellipse(x, y, q, q * f, 0, 0, 7); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = wide; ctx.stroke(); };
      loop(r, .95, 2.2); if (!calm()) loop(r * (1 + w * .7), .7 * (1 - w), 1.6); if (picked.p.note) label(picked.p.note, x, y + r * f + 20, 16, '#fff', true);
    };

    // Numbered pins for the standout findings, and for the places an answer talks about.
    const pins = () => marks.length ? marks : S.lens === 'home' && !playing && !picked && story < 0 && !S.svc && !S.month && S.range === '365' ? STANDOUT.map((x, i) => ({ ...x, text: String(i + 1), find: i })).filter(p => !S.area || GRID.get(hexAt(p.x, p.y).key)?.town === S.area) : [];
    // Pointing at the map temporarily takes precedence over a focused finding.
    const findings = $$('.ab-find');
    let overPin = null, overCard = null, focusedCard = null, linked = null;
    const linkFinding = () => {
      const index = overPin ?? overCard ?? focusedCard;
      if (index === linked) return;
      linked = index;
      findings.forEach((card,i) => card.classList.toggle('is-linked',i === index));
      wake();
    };
    findings.forEach((card, i) => {
      card.addEventListener('focus', () => { focusedCard = i; linkFinding(); });
      card.addEventListener('blur', () => { focusedCard = null; linkFinding(); });
      card.addEventListener('pointerenter', e => {
        if (e.pointerType !== 'touch') { overCard = i; linkFinding(); }
      });
      card.addEventListener('pointerleave', () => { overCard = null; linkFinding(); });
    });
    const drawPins = t => {
      const w = calm() ? 0 : t / 1700 % 1;
      for (const p of pins()) {
        const [x, y] = px(p.x, p.y), top = y - 34; if (x < -30 || x > W + 30 || y < -10 || y > H + 60) continue;
        if (linked !== null && p.find === linked) {
          ctx.beginPath(); ctx.arc(x, top, 21, 0, Math.PI * 2);
          ctx.strokeStyle = '#0b0e13'; ctx.lineWidth = 6; ctx.stroke();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
        }
        if (!calm() && p.find == null) { ctx.strokeStyle = `rgba(255,255,255,${.8 * (1 - w)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 5 + 20 * w, 0, 7); ctx.stroke(); }
        ctx.fillStyle = ({hot:'#ff997d',grow:'#73ded1',rivals:'#c5b4ff'})[p.icon] || '#fff'; ctx.strokeStyle = 'rgba(8,12,16,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, top + 11); ctx.arc(x, top, 15, 2.2, .94); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.font = `700 16px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#10151b'; ctx.fillText(p.text, x, top + 1); if (p.find != null) hits.push({ x, y: top, r: 20, p: p.find, kind: 'pin' });
      }
    };

    const paint = t => {
      frame = 0; if (!W || !cam) return; const dt = Math.min(60, t - last || 16); last = t; let more = false;
      if (S.lens === 'vans' && !calm() && !paused) { minute += dt / 1000 * DAY_LENGTH / LOOP; if (minute > DAY_START + DAY_LENGTH + 25) minute = DAY_START; more = true; }
      if (follow >= 0 && S.lens === 'vans') { const w = whereIs(VANS[follow], minute); goal = { k: Math.max(goal ? goal.k : cam.k, fitTo(ALL).k * 2.3), x: w.x, y: w.y }; }
      if (goal) { const e = 1 - Math.exp(-dt / 170); keep(goal); for (const q of ['x', 'y', 'k']) cam[q] += (goal[q] - cam[q]) * e; if (Math.abs(goal.k / cam.k - 1) < .001 && Math.hypot(goal.x - cam.x, goal.y - cam.y) * cam.k < .2) { cam = { ...goal }; if (follow < 0) goal = null; } else more = true; }
      const lean = tall() ? 1 : 0; if (tilt !== lean) { tilt += (lean - tilt) * (calm() ? 1 : 1 - Math.exp(-dt / 190)); if (Math.abs(lean - tilt) < .004) tilt = lean; else more = true; }
      if (rise < 1) { rise = calm() ? 1 : Math.min(1, rise + dt / 900); more = more || tall(); }
      if (appear < 1) { appear = calm() ? 1 : Math.min(1, appear + dt / 1100); more = true; }
      if (playing) { playing.day += dt / 11000 * (END - START); if (playing.day >= END) { playing.day = END; tickerText(); stopPlay(true); } else more = true; }
      if (tall() && picked && !calm()) more = true;
      paintBase(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (S.lens === 'vans') { drawTowns(); drawVans(); } else { (tall() ? drawTowers : drawPeople)(t); drawTowns(); if (S.lens === 'rivals') drawRivals(); drawSpot(t); drawPins(t); if (marks.length && !calm()) more = true; }
      if (S.lens === 'home' && picked && picked.kind === 'spot' && !calm()) more = true;
      if (picked && picked.kind === 'home') { const h = hits.find(q => q.p === picked.p); if (h) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; dot(h.x, h.y, h.r + 5); ctx.stroke(); } }
      if (playing || S.lens === 'vans') tickerText();
      if (more && visible && !document.hidden) wake();
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(paint); };
    let paused = false, tickAt = 0;
    const tickerText = () => {
      const box = $('.ab-ticker'); if (S.lens === 'vans') { box.firstChild.textContent = clock(Math.min(minute, DAY_START + DAY_LENGTH)); box.lastChild.textContent = 'sample day'; if (performance.now() - tickAt > 500) { tickAt = performance.now(); crewStatus(); } }
      else if (playing) { box.firstChild.textContent = monthText(Math.floor(playing.day)); box.lastChild.textContent = plural(shown, 'customer'); }
    };
    const stopPlay = done => { if (!playing) return; playing = null; S.range = done ? '730' : S.range; draw(); };

    /* ---- words and cards on the map ---- */
    const key = rows => `<ul class="ab-key">${rows.map(r => `<li><i class="${r[0]}"></i>${r[1]}</li>`).join('')}</ul>`;
    const crewStatus = () => { $$('[data-van]').forEach(b => { const v = VANS[+b.dataset.van], w = whereIs(v, minute); b.classList.toggle('is-busy', !!w.busy); b.querySelector('small').textContent = w.text; }); };
    const drawInfo = () => {
      const p = picked && picked.p; drawLegend(); if (hush && S.lens !== 'vans') { info.hidden = true; return; } info.hidden = false; if (feed.lastElementChild !== info) feed.append(info);
      if (S.lens === 'vans') { info.innerHTML = `<h4>${follow >= 0 ? `Following ${VANS[follow].name.split(' ')[0]}` : 'Tap a van to follow it'}</h4><div class="ab-crew">${VANS.map((v, i) => `<button type="button" data-van="${i}" aria-pressed="${follow === i}"><i></i><b>${v.name}</b><small></small></button>`).join('')}</div>`; crewStatus(); return; }
      const shut = `<button type="button" class="ab-shut" data-act="unpick" aria-label="Close">${icon('shut')}</button>`;
      if (picked && picked.kind === 'home') { const [a,b] = span(), j = p.home.jobs.filter(job => job.day >= a && job.day <= b && (!S.svc || job.svc === S.svc)), l = j[j.length - 1]; info.innerHTML = `${shut}<h4>Customer in ${p.home.area}</h4><strong>${money(j.reduce((s, x) => s + x.rev, 0))}</strong><p>${plural(j.length, 'job')} · ${spanText()}</p><dl>${j.slice(-3).reverse().map(x => `<div><dt>${x.job}</dt><dd>${money(x.rev)}</dd></div>`).join('')}</dl><p>Last visit ${dateText(l.day)}${l.crew ? ` with ${l.crew.split(' ')[0]}` : ''}</p><button type="button" class="ab-more" data-act="around">What’s around here?</button>`; return; }
      if (picked && picked.kind === 'rival') { info.innerHTML = `${shut}<h4><i style="background:var(--rival${RIVALS.indexOf(p)})"></i>${p.name}</h4><p>Made-up competitor</p><dl><div><dt>Reviews</dt><dd>${p.stars} ★</dd></div><div><dt>Strongest in</dt><dd>${p.best}</dd></div></dl><p><b>Doing now:</b> ${p.doing}</p><p><b>Price:</b> ${p.price}</p><p><b>Weak spot:</b> ${p.weak}</p><p class="ab-do"><b>Your move</b>${p.move}</p>`; return; }
      if (picked) { info.innerHTML = shut + insight(p); return; }
      info.hidden = true; info.innerHTML = '';
    };
    const drawLegend = () => {
      const box = $('.ab-legend'); box.hidden = S.lens === 'vans';
      box.innerHTML = S.lens === 'home' ? key([['is-new', 'New'], ['is-reg', 'Returning'], ['is-size', 'Bigger spent more']]) : S.lens === 'rivals' ? `<ul class="ab-key"><li><i class="is-new"></i>You</li></ul>${RIVALS.map((r, i) => `<button type="button" class="ab-rival" data-rival="${i}"><i style="background:var(--rival${i})"></i>${r.name}</button>`).join('')}` : `<div class="ab-ramp is-${S.lens}"><span>${S.lens === 'hot' ? 'Fewer missed' : 'Less to win'}</span><i></i><span>More</span></div>`;
    };
    /* one spot, looked at three ways */
    const study = (x, y) => studyAt(x, y, filter(), span());
    const insight = p => {
      const s = p.data || (p.data = study(p.x, p.y)), bar = (name, v, top, text, color) => `<div class="ab-bar"><span>${name}</span><b>${text}</b><i><u style="width:${(100 * v / (top || 1)).toFixed(1)}%;background:${color}"></u></i></div>`; let body;
      if (topic === 'hot') {
        const top = Math.max(...s.parts), i = s.parts.indexOf(top), name = PARTS[i][0];
        body = !s.missed ? `<strong>No missed calls</strong><p>Every one of the ${plural(s.calls, 'call')} from here was answered.</p>` : `<strong>${plural(s.missed, 'missed call')}</strong><p>out of ${comma(s.calls)} in ${spanText()}</p>${s.parts.map((v, k) => bar(PARTS[k][0], v, top, v, k === i ? 'var(--bad)' : 'var(--mute)')).join('')}<p class="ab-do"><b>Start here</b>Have someone answer ${PARTS[i][2]}. Answering half of these could be worth about ${about(s.worth)}.</p>`;
      } else if (topic === 'grow') {
        const now = s.homes ? s.ours / s.homes : 0, thin = !S.svc && s.here > 7 && s.thin.all - s.thin.here > .03;
        body = `<strong>${comma(s.ours)} of about ${comma(Math.round(s.homes / 10) * 10 || s.homes)} homes</strong><p>used you in ${spanText()}</p>${bar('You, here', now, Math.max(now, s.best), pc(now), 'var(--acc)')}${bar('Your best areas', s.best, Math.max(now, s.best), pc(s.best), 'var(--mute)')}<p class="ab-do">${s.more >= 1 ? `<b>Room to grow</b>Matching your best areas would add about ${plural(s.more, 'customer')}, worth about ${about(s.add)} for this period.` : '<b>Already strong</b>This is one of your best areas. Ask happy customers here for reviews.'}</p>${thin ? `<p>Try leading with ${s.thin.s.toLowerCase()}. It’s ${pc(s.thin.here)} of your jobs here and ${pc(s.thin.all)} overall.</p>` : ''}`;
      } else {
        const v = s.share, who = v.slice(0, 3).indexOf(Math.max(...v.slice(0, 3))), rival = RIVALS[who ? who - 1 : v[1] > v[2] ? 0 : 1], names = ['You', ...RIVALS.map(r => r.name), 'Everyone else'], colors = ['var(--acc)', 'var(--rival0)', 'var(--rival1)', 'var(--mute)'];
        body = `<strong>${who ? `${rival.name} leads` : 'You lead here'}</strong><p>${who ? `by ${plural(Math.max(1, Math.round(100 * v[who]) - Math.round(100 * v[0])), 'point')}` : `${rival.name} is next`}</p>${v.map((x, i) => bar(names[i], x, Math.max(...v), Math.round(100 * x) + '%', colors[i])).join('')}<p class="ab-do"><b>${who ? 'Your opening' : 'Stay ahead'}</b>${rival.weak} ${rival.move}</p><p>Shares are invented. A real one would use public reviews, listed prices and ads.</p>`;
      }
      return `<h4>This spot in ${s.town}</h4><div class="ab-topics" role="group" aria-label="What do you want to know?">${TOPICS.map(t => `<button type="button" data-topic="${t[0]}" aria-pressed="${topic === t[0]}">${t[1]}</button>`).join('')}</div><div class="ab-body">${body}</div>`;
    };
    const says = () => {
      const where = S.area ? ` in ${S.area}` : '', what = S.svc ? S.svc.toLowerCase() + ' ' : ''; let h, p;
      if (S.lens === 'home') { const rev = people.reduce((s, x) => s + x.rev, 0), sorted = people.map(x => x.rev).sort((a, b) => b - a), top = sorted.slice(0, Math.ceil(sorted.length / 5)).reduce((s, x) => s + x, 0); h = people.length ? `${comma(people.length)} ${what}customers${where}` : 'No customers match'; p = people.length > 9 ? `The top 20% account for ${Math.round(100 * top / rev)}% of revenue.` : 'Try a longer date range.'; }
      if (S.lens === 'hot') { const f = filter(), [a, b] = span(), calls = total(f, a, b, 'calls'), n = total(f, a, b, 'missed'), jobs = total(f, a, b, 'rev'), worth = calls > n ? n * .5 * jobs / (calls - n) : 0; h = n ? `${plural(n, 'missed call')}${where}` : 'No missed calls'; p = n ? `Answering half could be worth about ${about(worth)}.` : 'Nothing rang out for these filters.'; }
      if (S.lens === 'grow') { const five = [...bins].sort((x, y) => y.v - x.v).slice(0, 5).reduce((s, c) => s + c.v, 0); h = peak ? `Most room to grow: ${peak.town}` : 'No clear gap here'; p = peak ? `The five best areas could add about ${about(five)} for this period.` : 'Try another service or town.'; }
      if (S.lens === 'rivals') { const mine = bins.filter(c => !c.lead).length; h = `You lead ${mine} of ${plural(bins.length, 'area')}${where}`; p = peak && peak.gap ? `The closest win is in ${peak.town}.` : ''; }
      if (S.lens === 'vans') { h = 'Where everyone is'; p = 'Six vans, one sample day.'; }
      if (playing) { h = 'Two years of growth'; p = 'The brighter dots are new customers.'; }
      $('.ab-says h3').textContent = h; $('.ab-says p').textContent = p; canvas.setAttribute('aria-label', `Map of north Palm Beach County. ${h}. ${p}`); wrapTitle();
      const play = $('.ab-play'); play.hidden = S.lens !== 'home' && S.lens !== 'vans'; const going = S.lens === 'vans' ? !paused : !!playing; play.innerHTML = icon(going ? 'stop' : 'play') + `<span>${S.lens === 'vans' ? paused ? 'Play' : 'Pause' : playing ? 'Stop' : 'Watch it grow'}</span>`; $('.ab-ticker').hidden = S.lens !== 'vans' && !playing;
    };

    /* ---- tiles and charts ---- */
    const drawTiles = () => {
      const f = filter(), [a, b] = span();
      for (const m of Object.keys(MEASURES)) {
        const M = MEASURES[m], el = $(`[data-measure="${m}"]`), v = total(f, a, b, m), before = a - 365 >= START - 1 ? total(f, a - 365, b - 365, m) : 0, change = before ? Math.round(100 * (v - before) / before) : null;
        el.setAttribute('aria-pressed', S.m === m); glide('t' + m, [v], ([n]) => { el.querySelector('strong').textContent = M.tile(n); });
        el.querySelector('small').textContent = change == null ? 'No prior comparison' : change ? `${change > 0 ? '▲' : '▼'} ${Math.abs(change)}% vs last year` : 'Same as last year';
        const n = 14, step = (b - a + 1) / n, vals = Array(n).fill(0); scan(f, a, b, r => { vals[Math.min(n - 1, Math.floor((r.day - a) / step))] += M.add(r); }); const top = Math.max(...vals, 1);
        el.querySelector('path').setAttribute('d', vals.map((q, i) => `${i ? 'L' : 'M'}${(100 * i / (n - 1)).toFixed(1)} ${(28 - 25 * q / top).toFixed(1)}`).join(''));
      }
    };
    const arc = (cx, cy, r, a, b) => { const p = q => `${(cx + r * Math.cos(q)).toFixed(2)} ${(cy + r * Math.sin(q)).toFixed(2)}`; return [p(a), p(b), b - a > Math.PI ? 1 : 0]; };
    const ring = (cx, cy, r, w, a, b) => { b = Math.min(b, a + 6.2829); const [p, q, big] = arc(cx, cy, r, a, b), [s, t] = arc(cx, cy, r - w, a, b); return `M${p}A${r} ${r} 0 ${big} 1 ${q}L${t}A${r - w} ${r - w} 0 ${big} 0 ${s}Z`; };
    const drawDonut = () => {
      const M = MEASURES[S.m], sums = sumBy({ area: S.area }, ...span(), S.m, r => r.svc), vals = SVC.map(s => sums.get(s) || 0), all = vals.reduce((a, b) => a + b, 0) || 1, svg = $('.is-donut svg');
      $('.is-donut h3').textContent = `${M.name} by service`;
      if (!svg.children.length) svg.innerHTML = SVC.map(s => `<path data-svc="${s}" fill="${COLORS[s]}"/>`).join('') + '<text class="ab-mid" x="100" y="101" text-anchor="middle"></text><text class="ab-sub" x="100" y="121" text-anchor="middle"></text>';
      glide('donut', vals.map(v => v / all), now => { let a = -Math.PI / 2; now.forEach((v, i) => { const s = SVC[i], on = S.svc === s, b = a + v * 2 * Math.PI, r = on ? 98 : 92; svg.children[i].setAttribute('d', v > .001 ? ring(100, 100, r, on ? 38 : 32, a, b) : ''); a = b; }); });
      SVC.forEach((s, i) => svg.children[i].classList.toggle('is-off', !!S.svc && S.svc !== s));
      svg.querySelector('.ab-mid').textContent = M.tile(S.svc ? sums.get(S.svc) || 0 : vals.reduce((a, b) => a + b, 0)); svg.querySelector('.ab-sub').textContent = S.svc || 'Total'; svg.setAttribute('aria-label', SVC.map((s, i) => `${s} ${M.tile(vals[i])}`).join(', '));
      $('.is-donut ul').innerHTML = SVC.map((s, i) => `<li><button type="button" data-svc="${s}" aria-pressed="${S.svc === s}"><i style="background:${COLORS[s]}"></i><span>${s}</span><b>${Math.round(100 * vals[i] / all)}%</b></button></li>`).join('');
    };
    const drawAreas = () => {
      const M = MEASURES[S.m], sums = sumBy({ svc: S.svc }, ...span(), S.m, r => r.area), rows = TOWNS.map(t => [t, sums.get(t) || 0]).sort((a, b) => b[1] - a[1]), top = Math.max(rows[0][1], 1), box = $('.is-towns div');
      $('.is-towns h3').textContent = `${M.name} by town`;
      if (!box.children.length) box.innerHTML = TOWNS.map(t => `<button type="button" data-area="${t}"><span>${t}</span><b></b><i><u></u></i></button>`).join('');
      rows.forEach(([t, v], i) => { const el = box.querySelector(`[data-area="${t}"]`); el.style.order = i; el.querySelector('b').textContent = M.tile(v); el.querySelector('u').style.width = 100 * v / top + '%'; el.setAttribute('aria-pressed', S.area === t); el.classList.toggle('is-off', !!S.area && S.area !== t); });
    };
    const drawMonths = () => {
      const M = MEASURES[S.m], f = filter(), list = Array.from({ length: 12 }, (_, i) => { const a = monthStart(END, 11 - i); return [a, Math.min(END, monthStart(END, 10 - i) - 1)]; }); list[11][1] = END;
      const now = list.map(([a, b]) => total(f, a, b, S.m)), was = list.map(([a, b]) => { const y = at(a), p = dayNo(y.getUTCFullYear() - 1, y.getUTCMonth(), 1); return total(f, p, p + b - a, S.m); }), top = Math.max(...now, ...was, 1), box = $('.is-months > div:last-child');
      $('.is-months h3').textContent = `${M.name} by month`;
      if (!box.children.length) box.innerHTML = list.map(() => '<button type="button"><b></b><span><i></i><i></i></span><small></small></button>').join('');
      const best = now.indexOf(Math.max(...now));
      list.forEach(([a, b], i) => { const el = box.children[i], on = S.month && S.month[0] === a && S.month[1] === b; el.dataset.month = `${a},${b}`; el.setAttribute('aria-pressed', !!on); el.classList.toggle('is-off', !!S.month && !on); el.setAttribute('aria-label', `${monthText(a)}: ${M.tile(now[i])}, year before ${M.tile(was[i])}`); el.querySelector('b').textContent = on || !S.month && i === best ? M.tile(now[i]) : ''; const [x, y] = el.querySelectorAll('i'); x.style.height = 100 * now[i] / top + '%'; y.style.height = 100 * was[i] / top + '%'; el.querySelector('small').textContent = MONTHS[at(a).getUTCMonth()]; el.title = `${monthText(a)}: ${M.tile(now[i])}`; });
    };
    const drawGauge = () => {
      const f = filter(), calls = total(f, ...span(), 'calls'), missed = total(f, ...span(), 'missed'), v = calls ? 1 - missed / calls : 0, svg = $('.is-gauge svg'), bands = [[0, .6, '#d9604c'], [.6, .8, '#d9a441'], [.8, 1, '#4fae83']];
      if (!svg.children.length) svg.innerHTML = bands.map(([a, b, c]) => `<path fill="${c}" d="${ring(110, 112, 100, 24, Math.PI * (1 + a) + (a ? .02 : 0), Math.PI * (1 + b) - (b < 1 ? .02 : 0))}"/>`).join('') + '<path class="ab-needle" d="M-5 0 0 -82 5 0Z"/><circle cx="110" cy="112" r="9"/>';
      glide('gauge', [v], ([n]) => svg.querySelector('.ab-needle').setAttribute('transform', `translate(110 112) rotate(${(-90 + 180 * n).toFixed(1)})`), 900);
      svg.setAttribute('aria-label', `${Math.round(v * 100)}% of calls answered`); $('.is-gauge p').innerHTML = `<strong>${Math.round(v * 100)}%</strong>${comma(missed)} of ${plural(calls, 'call')} rang out`;
    };
    const drawTimes = () => {
      const sums = sumBy(filter(), ...span(), 'missed', r => r.cell), box = $('.is-times div'), top = Math.max(...sums.values(), 1); let night = 0, all = 0; sums.forEach((v, c) => { all += v; const [d, b] = c.split('-').map(Number); if (d > 4 || b === 0 || b > 5) night += v; });
      if (!box.children.length) box.innerHTML = '<span></span>' + HOURS.map(h => `<span>${h % 12 || 12}${h < 12 ? 'a' : 'p'}</span>`).join('') + WEEKDAYS.map((d, i) => `<span>${d}</span>` + HOURS.map((_, k) => `<i data-cell="${i}-${k}"><u></u></i>`).join('')).join('');
      box.querySelectorAll('i').forEach(el => { const [d, k] = el.dataset.cell.split('-').map(Number), v = sums.get(el.dataset.cell) || 0, u = el.firstChild, p = v / top; u.style.setProperty('--s', v ? .24 + .76 * Math.sqrt(p) : 0); u.style.background = `color-mix(in oklab, #7a3a3c, #ff8a6b ${Math.round(100 * p)}%)`; el.title = `${WEEKDAYS[d]} ${hourName(HOURS[k])} to ${hourName(HOURS[k] + 2)}: ${v} missed`; });
      $('.is-times p').textContent = all ? `${Math.round(100 * night / all)}% come in the evening, early morning or on weekends.` : 'No missed calls here.';
    };
    const drawChips = () => {
      const chips = []; if (S.month) chips.push(['month', dates(S.month)]); if (S.svc) chips.push(['svc', S.svc]); if (S.area) chips.push(['area', S.area]);
      const box = $('.ab-chips'); box.hidden = !chips.length || story >= 0; box.innerHTML = `<span>Showing</span>` + chips.map(([k, t]) => `<button type="button" data-clear="${k}" aria-label="Remove ${t}">${t}${icon('shut')}</button>`).join('') + '<button type="button" data-clear="all">Show everything</button>';
      $$('[data-lens]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lens === S.lens)); $$('[data-range]').forEach(b => b.setAttribute('aria-pressed', !S.month && b.dataset.range === S.range)); $$('.ab-svcs [data-svc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.svc === S.svc));
      host.dataset.at = S.lens;
      const ranged = S.range !== '365' || !!S.month;
      const scoped = !!(S.svc || S.area || ranged);
      const period = S.month ? dates(S.month) : RANGES.find(r => r[0] === S.range)[1];
      $('.ab-current').textContent = [S.svc || 'All services', S.area || 'All towns', period].join(' · ');
      $('[data-reset-scope]').hidden = !scoped;
      $('.ab-hello').hidden = scoped || S.lens !== 'home';
      const current = $('.ab-selection');
      current.hidden = !scoped || S.lens !== 'home';
      if (!current.hidden) {
        const calls = total(filter(), ...span(), 'calls');
        current.querySelector('p').textContent = plural(calls, 'call') + ' in this selection. Ask about a service, a town or missed calls.';
      }
    };
    const wrapTitle = () => { $('.ab-ticker').classList.toggle('is-vans', S.lens === 'vans'); };
    const pickTop = () => { if (!tall()) return; topic = S.lens; if (peak && S.lens !== 'rivals' || peak && story >= 0) picked = { kind: 'spot', p: { x: peak.x, y: peak.y } }; };
    const tell = () => {
      const box = $('.ab-story'); box.hidden = story < 0; host.classList.toggle('is-touring', story >= 0); if (story < 0) return; const end = story === STORY.length - 1;
      box.innerHTML = `<p>${STORY[story][0]}</p><div><span>${story + 1} of ${STORY.length}</span>${story ? '<button type="button" data-act="prev">Back</button>' : ''}<button type="button" class="is-next" data-act="next">${end ? 'Look around' : 'Next'}</button></div>`; $('.ab-looks').classList.toggle('is-lit', STORY[story][2] === 'colors');
    };
    const flyToPeak = () => { const at = picked.p, n = story; setTimeout(() => { if (story === n && picked && picked.p === at) flyTo(at.x, at.y, fitTo(ALL).k * 1.8); }, 1900); };
    const goStory = n => {
      story = n < STORY.length ? n : -1; $('.ab-looks').classList.remove('is-lit'); follow = -1; if (playing) playing = null;
      if (story < 0) { set({ lens: 'home' }, true); tell(); return; }
      host.classList.remove('is-asking'); set({ ...fresh(), look: S.look, ...STORY[story][1]() }, true); if (STORY[story][2] === 'play' && !calm()) { playing = { day: START }; says(); wake(); } tell(); if (STORY[story][2] === 'ask') ask(STARTERS[0], true); else if (picked) { flyToPeak(); toEnd(info); }
      const r = $(narrow() && STORY[story][2] === 'colors' ? '.ab-looks' : '.ab-stage').getBoundingClientRect(), high = clear() + (narrow() ? 8 : 12); if (r.top < high - 60 || r.top > high + 120 || r.bottom > innerHeight + 80) scrollTo({ top: scrollY + r.top - high, behavior: calm() ? 'auto' : 'smooth' });
    };
    const draw = () => { picked = null; tip.hidden = true; overPin = overCard = null; linkFinding(); gather(); pickTop(); drawChips(); drawTiles(); drawDonut(); drawAreas(); drawMonths(); drawGauge(); drawTimes(); says(); drawInfo(); wake(); };

    /* ---- taps, drags and keys ---- */
    const find = (sx, sy, far) => {
      if (hits.some(h => h.kind === 'pin' && Math.hypot(h.x - sx, h.y - sy) < h.r)) return hits.find(h => h.kind === 'pin' && Math.hypot(h.x - sx, h.y - sy) < h.r);
      if (tall()) { const flag = hits.find(h => h.kind === 'rival' && Math.abs(sx - h.x) < h.w && Math.abs(sy - h.y) < 18); if (flag) return flag; for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (h.kind === 'hex' && Math.abs(sx - h.x) < h.r * .87 && sy > h.y - h.r * .6 && sy < h.foot + h.r * .6) return h; } return null; }
      let best = null, d = far; for (const h of hits) { if (h.kind === 'pin') continue; const q = Math.hypot(h.x - sx, h.y - sy) - h.r; if (q < d) { d = q; best = h; } } return best;
    };
    const place = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const fingers = new Map(); let moved = 0, pinch = 0;
    canvas.addEventListener('pointerdown', e => { fingers.set(e.pointerId, place(e)); moved = 0; pinch = 0; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      const p = place(e), was = fingers.get(e.pointerId);
      if (!was) { if (e.pointerType === 'touch') return; const h = find(...p, 5); overPin = h?.kind === 'pin' ? h.p : null; linkFinding(); canvas.style.cursor = h || labels.some(l => Math.abs(p[0] - l.x) < l.w && Math.abs(p[1] - l.y) < l.h) ? 'pointer' : 'grab'; tip.hidden = !h || h.kind === 'van' || h.kind === 'rival'; if (!tip.hidden) { tip.textContent = h.kind === 'pin' ? `${STANDOUT[h.p].big}. Tap to see why.` : h.kind === 'home' ? `${money(h.p.rev)}, ${plural(h.p.n, 'job')}` : `${h.p.town}: ${S.lens === 'hot' ? plural(h.p.v, 'missed call') : S.lens === 'grow' ? `about ${about(h.p.v)} for these dates` : `${h.p.lead ? RIVALS[h.p.lead - 1].name + ' leads' : 'you lead'}`}`; tip.style.left = Math.min(W - tip.offsetWidth - 6, Math.max(6, p[0] - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(6, p[1] - 44) + 'px'; } return; }
      const dx = p[0] - was[0], dy = p[1] - was[1]; moved += Math.hypot(dx, dy); if (moved < 5) return; fingers.set(e.pointerId, p); tip.hidden = true;
      if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, true); pinch = d; }
      const s = fingers.size; follow = -1; cam.x -= dx / cam.k / s; cam.y -= dy / cam.k / flat() / s; keep(cam); goal = null; wake();
    });
    const up = e => { const was = fingers.get(e.pointerId); fingers.delete(e.pointerId); pinch = 0; if (e.type === 'pointerup' && was && moved < 7) tap(...place(e), e.pointerType === 'touch'); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { tip.hidden = true; overPin = null; linkFinding(); });
    let passing = 0;
    addEventListener('wheel', e => { if (e.target !== canvas) passing = e.timeStamp; }, { passive: true });
    canvas.addEventListener('wheel', e => {
      const out = e.deltaY > 0, at = (goal || cam).k, stuck = out ? at <= least() * 1.02 : at >= MOST * .98, pinching = e.ctrlKey || e.metaKey;
      if (!pinching && !isBig() && (stuck || e.timeStamp - passing < 350)) { passing = e.timeStamp; return; }
      e.preventDefault(); const move = e.deltaY * (e.deltaMode ? 18 : 1); zoom(Math.exp(-Math.max(-160, Math.min(160, move)) / (pinching ? 160 : 420)), ...place(e));
    }, { passive: false });
    canvas.addEventListener('dblclick', e => zoom(1.7, ...place(e)));
    canvas.addEventListener('keydown', e => { const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (step) { e.preventDefault(); const g = goal || { ...cam }; goal = { k: g.k, x: g.x + step[0] * 80 / g.k, y: g.y + step[1] * 80 / g.k }; follow = -1; wake(); } else if (e.key === '+' || e.key === '=') zoom(1.6); else if (e.key === '-') zoom(.625); });
    const tap = (x, y, touch) => {
      tip.hidden = true;
      const town = labels.find(l => Math.abs(x - l.x) < l.w && Math.abs(y - l.y) < l.h), h = find(x, y, touch ? 14 : 6);
      const pin = hits.find(q => q.kind === 'pin' && Math.hypot(q.x - x, q.y - y) < q.r + 4); if (pin) { ask(STANDOUT[pin.p].ask); return; }
      if (h && h.kind === 'van') { followVan(h.p); return; }
      if (town ) { set({ area: S.area === town.t ? null : town.t }, true); return; }
      if (h && h.kind !== 'hex') picked = h;
      else if (S.lens !== 'vans') {
        const [mx, my] = h ? [h.p.x, h.p.y] : back(x, y), spot = { x: mx, y: my, data: study(mx, my) };
        picked = spot.data.homes > 9 ? { kind: 'spot', p: spot } : null;
      }
      marks = []; hush = false; if (picked) { if (picked.kind === 'spot' || picked.kind === 'home') flyTo(picked.p.x, picked.p.y, Math.max((goal || cam).k, closeUp())); ctxNow = { ...ctxNow, area: picked.kind === 'spot' ? picked.p.data.town : picked.kind === 'home' ? picked.p.home.area : ctxNow.area }; suggest(picked.kind === 'rival' ? [`How do I beat ${picked.p.name}?`] : [`How is ${ctxNow.area} doing?`, `When do I miss calls in ${ctxNow.area}?`, `Who leads in ${ctxNow.area}?`]); }
      drawInfo(); wake(); if (picked) toEnd(info);
    };
    const followVan = i => { follow = follow === i ? -1 : i; if (follow < 0) aim(); else goal = goal || { ...cam }; drawInfo(); wake(); };
    const set = (change, move) => {
      if (playing) playing = null;
      turn++; ctxNow = {};
      if (['range', 'month', 'area', 'svc'].some(key => key in change && S[key] !== change[key])) {
        feed.querySelectorAll('.ab-you,.ab-a').forEach(el => el.remove());
        feed.style.paddingBottom = ''; feed.scrollTop = 0;
        host.classList.remove('is-asking');
      }
      Object.assign(S, change); soft = 0; marks = []; hush = false; draw(); if (move) aim();
    };
    /* ---- the assistant ---- */
    const toEnd = el => {
      host.classList.add('is-asking'); feed.style.paddingBottom = ''; const last = [...feed.children].filter(x => !x.hidden).pop();
      feed.style.paddingBottom = Math.max(4, feed.clientHeight - 10 - (last.offsetTop + last.offsetHeight - el.offsetTop)) + 'px';
      feed.scrollTo({ top: el.offsetTop - 10, behavior: calm() ? 'auto' : 'smooth' });
    };
    const suggest = list => { $('.ab-next').innerHTML = list.slice(0, 4).map(q => `<button type="button" data-ask="${q}">${q}</button>`).join(''); };
    const barRow = x => `<div class="ab-bar"><span>${x.name}</span><b>${x.text}</b><i><u style="width:${(100 * x.share).toFixed(1)}%;background:${x.color}"></u></i></div>`;
    const worthText = (x, at) => about(x.missed * at / 100 * x.each);
    const answerHtml = x => [
      `${x.scope ? `<small>${x.scope}</small>` : ''}<strong>${x.head}</strong><p>${x.text}</p>`,
      x.slide && `<div class="ab-slide"><label><span>Answer <b>${x.slide.at}%</b> of missed calls</span><input type="range" min="0" max="100" step="1" value="${x.slide.at}" data-missed="${x.slide.missed}" data-each="${x.slide.each}"></label><div class="ab-estimate">Estimated revenue <output>${worthText(x.slide, x.slide.at)}</output></div><small>Based on ${money(x.slide.each)} per answered call.</small></div>`,
      x.picks && x.picks.map((p, i) => `<button type="button" class="ab-pick" data-ask="${p.ask}"><span>${i + 1}. ${p.name}</span><b>${p.text}</b><i><u style="width:${(100 * p.share).toFixed(1)}%"></u></i></button>`).join(''),
      x.rows && `${x.rowsTitle ? `<p class="ab-cap">${x.rowsTitle}</p>` : ''}${x.rows.map(barRow).join('')}`,
      x.list && `<ol class="ab-list">${x.list.map(r => `<li><span><b>${r[0]}</b>${r[1]}</span><em>${r[2]}</em></li>`).join('')}</ol>`,
      x.table && `<table>${x.table.map((r, i) => `<tr>${r.map((v, k) => i && k ? `<td>${v}</td>` : `<th scope="${i ? 'row' : 'col'}">${v}</th>`).join('')}</tr>`).join('')}</table>`,
      x.todo && `<p class="ab-do"><b>${x.todo[0]}</b>${x.todo[1]}</p>`,
      x.link && `<p><a class="ab-more" href="${host.dataset.contact || 'https://abacoadigital.com/contact'}">Talk to us</a></p>`,
      x.how && `<details><summary>How I worked this out</summary><p>${x.how}</p></details>`
    ].filter(Boolean).map((b, i) => `<div style="--i:${i}">${b}</div>`).join('');
    // Moves the map to whatever the answer is about.
    const show = go => {
      follow = -1; paused = false; if (playing) playing = null;
      Object.assign(S, { lens: go.lens, m: go.m || (go.lens === 'hot' ? 'missed' : S.m === 'missed' ? 'rev' : S.m), svc: go.svc || null, area: go.area || null, range: go.range || '365', month: go.month || null });
      soft = 0; marks = go.marks || []; hush = true; draw(); picked = null; aim();
      if (go.lens === 'vans' && go.van >= 0) followVan(go.van); if (go.lens === 'vans') { info.hidden = true; }
      if (go.spot) { picked = { kind: 'spot', p: { x: go.spot.x, y: go.spot.y, note: go.note } }; const at = go.spot; clearTimeout(show.later); show.later = setTimeout(() => { if (picked && picked.p.x === at.x) flyTo(at.x, at.y, Math.max(fitTo(ALL).k * 1.9, Math.min(goal ? goal.k : cam.k, closeUp()))); }, calm() ? 0 : 1100); }
      wake();
    };
    let turn = 0;
    const ask = async (text, touring) => {
      text = text.trim(); if (!text) return; if (story >= 0 && !touring) { story = -1; tell(); }
      const mine = ++turn; host.classList.add('is-asking'); $('.ab-form-note')?.remove();
      if (!info.hidden && picked) { const kept = info.cloneNode(true); kept.className = 'ab-info is-kept'; kept.querySelectorAll('button').forEach(b => b.remove()); kept.querySelector('.ab-topics')?.remove(); feed.append(kept); } info.hidden = true;
      feed.querySelectorAll('.is-live').forEach(x => x.classList.remove('is-live')); feed.querySelectorAll('.ab-wait').forEach(x => x.remove());
      const you = document.createElement('p'); you.className = 'ab-you'; you.textContent = text; const box = document.createElement('div'); box.className = 'ab-a ab-wait is-live'; box.innerHTML = '<i></i><i></i><i></i>'; feed.append(you, box); toEnd(you);
      const x = answer(text, touring ? {} : { ...ctxNow, svc:S.svc, area:S.area, month:S.month, range:S.range }); ctxNow = x.ctx; if (x.go) show(x.go);
      if (!calm()) await new Promise(done => setTimeout(done, 420)); if (mine !== turn) { you.remove(); box.remove(); return; }
      box.className = 'ab-a is-live'; box.innerHTML = answerHtml(x); if (x.slide && x.id === 'what') soften(x.slide.at); suggest(x.next || STARTERS); toEnd(you);
      while (feed.querySelectorAll('.ab-you').length > 12) { feed.querySelector('.ab-you').nextElementSibling.remove(); feed.querySelector('.ab-you').remove(); }
      if (!isBig() && !touring) { const q = stage.getBoundingClientRect(); const gap = clear() + 8; if (narrow() ? Math.abs(q.top - gap) > 30 : q.top < gap - 90 || q.bottom > innerHeight + 10 && q.top > gap + 10) scrollTo({ top: scrollY + q.top - gap, behavior: calm() ? 'auto' : 'smooth' }); }
    };
    const soften = at => { soft = S.lens === 'hot' ? at / 100 * .97 : 0; wake(); };
    host.addEventListener('input', e => { if (e.target.type !== 'range') return; const el = e.target, at = +el.value, box = el.closest('.ab-slide'); box.querySelector('b').textContent = at + '%'; box.querySelector('output').textContent = worthText({ missed: +el.dataset.missed, each: +el.dataset.each }, at); if (el.closest('.is-live')) soften(at); });
    $('.ab-ask form').addEventListener('submit', e => { e.preventDefault(); const field = e.target.querySelector('input'), text = field.value; field.value = ''; if (matchMedia('(pointer:coarse)').matches) field.blur(); ask(text); });
    const clear = () => { const nav = document.getElementById('nav'), h = nav && getComputedStyle(nav).position === 'fixed' ? nav.offsetHeight : 0; host.style.setProperty('--clear', h + 'px'); return h; }; clear(); addEventListener('resize', clear);
    const isBig = () => stage.classList.contains('is-big');
    const big = on => { stage.classList.toggle('is-big', on); document.documentElement.classList.toggle('ab-lock', on); const b = $('[data-act=big]'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); b.innerHTML = icon(on ? 'shut' : 'big'); };
    host.addEventListener('map-question', () => {
      if (story < 0) return;
      story = -1;
      $('.ab-looks').classList.remove('is-lit');
      stopPlay();
      tell();
    });
    const leaveMap = () => {
      if (isBig()) big(false);
      stopPlay();
    };
    host.closest('#owner-dashboard')?.addEventListener('demo-pause', leaveMap);
    window.addEventListener('hashchange', () => { if (isBig()) leaveMap(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && isBig()) big(false); });

    host.addEventListener('click', e => {
      const b = e.target.closest('button,[data-svc]'); if (!b || !host.contains(b)) return; const d = b.dataset;
      if (b.hasAttribute('data-reset-scope')) {
        set({ month:null, svc:null, area:null, range:'365' }, true);
        $('.ab-dates [aria-pressed=true]').focus({preventScroll:true});
        return;
      }
      if (b.hasAttribute('data-to-filters')) {
        $('.ab-filters').focus({preventScroll:true});
        $('.ab-filters').scrollIntoView({block:'start',behavior:'instant'});
        return;
      }
      if (d.lens) { follow = -1; paused = false; story = -1; tell(); host.classList.remove('is-asking'); set({ lens: d.lens, m: d.lens === 'hot' ? 'missed' : S.m === 'missed' ? 'rev' : S.m }, true); suggest(({ home: [STARTERS[0], STARTERS[6], STARTERS[7]], hot: [STARTERS[1], STARTERS[2], STARTERS[5]], grow: [STARTERS[3], STARTERS[0]], rivals: [STARTERS[4], 'Who are my competitors?'], vans: ['Which tech brings in the most?', 'How is Luis doing?'] })[d.lens]); if (!info.hidden) toEnd(info); }
      else if (d.ask) ask(d.ask);
      else if (d.find) ask(STANDOUT[+d.find].ask);
      else if (d.act === 'big') big(!isBig());
      else if (d.topic) { topic = d.topic; drawInfo(); }
      else if (d.look) { setLook(d.look); wake(); }
      else if (d.rival) { hush = false; picked = { kind: 'rival', p: RIVALS[+d.rival] }; drawInfo(); suggest([`How do I beat ${picked.p.name}?`, 'Who leads in Jupiter?']); wake(); toEnd(info); }
      else if (d.measure) d.measure === 'missed' ? set({ m: 'missed', lens: 'hot' }, S.lens !== 'hot') : set({ m: d.measure });
      else if (d.range) set({ range: d.range, month: null });
      else if (d.svc) set({ svc: S.svc === d.svc ? null : d.svc });
      else if (d.area) { follow = -1; set({ area: S.area === d.area ? null : d.area, lens: S.lens === 'vans' ? 'home' : S.lens }, true); }
      else if (d.month) { const m = d.month.split(',').map(Number); set({ month: S.month && S.month[0] === m[0] && S.month[1] === m[1] ? null : m }); }
      else if (d.clear) set(d.clear === 'all' ? { month: null, svc: null, area: null, range: '365' } : { [d.clear]: null }, true);
      else if (d.van) followVan(+d.van);
      else if (d.zoom) { if (+d.zoom) zoom(+d.zoom); else { follow = -1; if (S.area) set({ area: null }, true); else aim(); if (S.lens === 'vans') drawInfo(); } }
      else if (d.act === 'unpick') { picked = null; drawInfo(); wake(); }
      else if (d.act === 'around') { picked = { kind: 'spot', p: { x: picked.p.x, y: picked.p.y } }; drawInfo(); wake(); toEnd(info); }
      else if (d.act === 'story') goStory(0);
      else if (d.act === 'next') goStory(story + 1);
      else if (d.act === 'prev') goStory(story - 1);
      else if (d.act === 'play') {
        if (S.lens === 'vans') { paused = !paused; says(); wake(); }
        else if (playing) stopPlay();
        else { Object.assign(S, { range: '730', month: null }); draw(); if (calm()) return; playing = { day: START }; aim(); says(); }
      }
    });
    $('.ab-looks input').addEventListener('input', e => { setLook(e.target.value); wake(); });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; if (visible) wake(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => { last = 0; wake(); });
    const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || w === W && h === H) return; const first = !W; W = w; H = h; dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); baseKey = ''; if (first) cam = null; if (first || !picked) { aim(); cam = { ...goal }; } else wake(); };
    new ResizeObserver(size).observe(canvas); setLook(S.look); size(); draw(); suggest(STARTERS);
    return { get state() { return S; }, set state(v) { S = { ...fresh(), ...v }; if (!LENSES.some(l => l[0] === S.lens)) S.lens = 'home'; setLook(/^#[0-9a-f]{6}$/i.test(S.look) ? S.look : LOOKS[0][0]); draw(); aim(); }, look: () => ({ people, bins, picked, story, study, hits, labels, cam, marks, ctx: ctxNow, vans: VANS, minute }) };
  };

  const start = () => { const host = document.getElementById('analyticsDemo'); if (host) window.AbacoaAnalytics.demo = create(host); };
  window.AbacoaAnalytics = { engine: { answer, STANDOUT, CALLS, HOMES, START, END, scan, total, sumBy, spanOf }, create };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
