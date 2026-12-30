/* Made-up sample data for the three prototypes. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Samples = api;
})(this, function () {
  'use strict';
  return {
    /* Made-up cards from made-up banks. rates = percent back, "all" covers everything else. full = paid in full each month. */
    cards: [
      { id: 'pine', name: 'Pine', bank: 'Larkwell', last: '2291', art: 'pine', balance: 1180, limit: 4000, apr: 24.99, dueDay: 19, min: 40, full: false, earned: 11.2, rates: { all: 1, groceries: 3 }, color: 0 },
      { id: 'harbor', name: 'Harbor', bank: 'Tidewren', last: '7046', art: 'harbor', balance: 416, limit: 2500, apr: 19.24, dueDay: 5, min: 25, full: true, earned: 18.2, rates: { all: 1.5, dining: 3 }, color: 1 },
      { id: 'nightjar', name: 'Nightjar', bank: 'Osprelle', last: '5518', art: 'nightjar', balance: 2895, limit: 6000, apr: 27.49, dueDay: 12, min: 95, full: false, earned: 35.4, rates: { all: 1, travel: 4 }, color: 2 }
    ],
    gallery: [
      { id: 'cedar', name: 'Cedar', bank: 'Fennmoor', last: '3860', art: 'cedar', balance: 640, limit: 3000, apr: 22.9, dueDay: 27, min: 30, full: true, earned: 6.4, rates: { all: 1, groceries: 4, home: 3 }, color: 3 },
      { id: 'papaya', name: 'Papaya', bank: 'Larkwell', last: '9174', balance: 85, limit: 1500, apr: 26.4, dueDay: 8, min: 25, full: true, earned: 2.1, rates: { all: 1, dining: 4, gas: 2 }, color: 4 },
      { id: 'driftwood', name: 'Driftwood', bank: 'Tidewren', last: '6602', balance: 0, limit: 5000, apr: 15.9, dueDay: 15, min: 25, full: true, earned: 0, rates: { all: 2 }, color: 5 }
    ],
    spent: { pine: [['Gull & Grain', 71.4, 2], ['Tern Fuel', 38.2, 6], ['Paper Crane Books', 24, 11]], harbor: [['Night Heron Noodles', 31.75, 1], ['Little Tern Coffee', 6.5, 3], ['Gull & Grain', 54.1, 8]], nightjar: [['Skiff Airways', 286, 5], ['Low Tide Inn', 412, 13]], cedar: [['Plank & Anchor', 118.6, 4], ['Gull & Grain', 82.3, 7]], papaya: [['Night Heron Noodles', 44, 2]], driftwood: [] },
    shops: [
      { id: 'market', name: 'Gull & Grain', kind: 'groceries', amount: 84.2 }, { id: 'noodles', name: 'Night Heron Noodles', kind: 'dining', amount: 38.5 }, { id: 'fuel', name: 'Tern Fuel', kind: 'gas', amount: 46 },
      { id: 'air', name: 'Skiff Airways', kind: 'travel', amount: 312 }, { id: 'tools', name: 'Plank & Anchor', kind: 'home', amount: 127.9 }, { id: 'coffee', name: 'Little Tern Coffee', kind: 'dining', amount: 6.5 }
    ],
    move: { place: 'Courtyard one-bedroom, Unit 3B', rent: 1850, deposit: 1850, inDays: 20, done: ['verify'] },
    lease: `RESIDENTIAL LEASE AGREEMENT (made-up sample)

1. TERM. The lease begins on {start} and ends on {end}. If neither party gives notice, this lease will automatically renew on a month-to-month basis.

2. RENT. Tenant agrees to pay monthly rent of {rent}, due on the first day of each month. A late fee of $75 applies to any rent received after the 5th.

3. SECURITY DEPOSIT. Tenant shall pay a security deposit of {deposit} before receiving keys.

4. UTILITIES. Tenant is responsible for electricity and internet. Landlord pays for water and trash.

5. INSURANCE. Tenant must carry renters insurance with at least $100,000 in liability coverage.

6. NOTICE. Tenant must give at least sixty (60) days written notice before vacating at the end of the term.

7. PETS. One pet is allowed with a $300 fee and $35 in monthly pet rent.

8. ENTRY. Landlord may enter the unit for repairs with 24 hours notice.`,
    notes: `- The Harbor Point job starts Friday.
- Priya will call the county about the permit this afternoon.
- Luis will order 60 yards of mulch for Ocean Ridge.
- Priya will send Mr. Kessler a reminder about the $2,400 invoice.
- Next week's meeting moves to 7:30.
- The team approved hiring a second crew.`,
    transcript: `[00:00] Dana: Morning. First up is the Harbor Point job. Where are we?
[00:04] Luis: The pavers came in yesterday. We could start Friday if the permit clears.
[00:09] Dana: Okay. Let's not tell the client Friday until we have the permit.
[00:13] Priya: I'll call the county this afternoon and ask about the permit.
[00:17] Dana: What about the mulch?
[00:19] Luis: We need 40 yards for the Ocean Ridge beds.
[00:22] Priya: I'll place the mulch order today.
[00:24] Dana: Mr. Kessler still owes us 2,400 dollars on that last invoice.
[00:29] Priya: Should I send him a reminder about the invoice?
[00:32] Dana: Not yet. I'll talk to Mr. Kessler first.
[00:35] Luis: The blue truck needs brakes. I'll take it to the shop Thursday morning.
[00:39] Dana: Good. Let's move next week's meeting to 7:30 instead of 8.`,
    /* Start and end of each spoken sentence in audio/meeting.mp3, in seconds. */
    // Peak envelope of meeting.mp3, 144 equal intervals. Heights use square-root scaling.
    waveform: [2,24,21,10,28,26,28,28,24,19,12,27,16,3,2,21,28,26,28,21,23,29,28,26,28,23,14,2,2,27,19,28,29,25,24,24,18,8,28,25,20,15,2,5,28,29,24,27,22,16,29,29,23,21,2,2,26,26,21,7,2,22,23,28,29,24,25,28,25,5,2,28,26,28,23,24,20,2,2,29,25,16,28,26,21,23,28,24,21,25,25,21,12,3,2,28,25,24,25,21,26,20,7,2,2,25,19,28,26,25,23,22,15,2,6,26,28,28,28,20,28,26,28,28,26,22,2,2,23,22,29,24,23,20,23,18,26,21,8,25,25,10,2,2],
    cues: [[0.5, 1.05], [1.21, 3.23], [3.39, 4.1], [4.76, 6.18], [6.34, 8.32], [9.1, 9.66], [9.82, 12.99], [13.57, 16.73], [17.51, 18.46], [19.07, 21.53], [22.18, 23.76], [24.5, 28.8], [29.44, 31.78], [32.46, 33.11], [33.27, 34.95], [35.5, 36.87], [37.03, 38.95], [39.68, 40.15], [40.31, 43.78]]
  };
});
