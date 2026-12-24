/* Made-up sample data for the three prototypes. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Samples = api;
})(this, function () {
  'use strict';
  return {
    cards: [
      { id: 'pine', name: 'Pine', balance: 1180, limit: 4000, apr: 24.99, dueDay: 19, min: 40, rewards: '1,120 points', color: 0 },
      { id: 'harbor', name: 'Harbor', balance: 416, limit: 2500, apr: 19.24, dueDay: 5, min: 25, rewards: '$18.20 cash back', color: 1 },
      { id: 'indigo', name: 'Indigo', balance: 2895, limit: 6000, apr: 27.49, dueDay: 12, min: 95, rewards: '3,540 miles', color: 2 }
    ],
    move: { place: 'Palm Court, Unit 3B', rent: 1850, deposit: 1850, inDays: 11, done: ['verify', 'lease', 'copy'] },
    lease: `RESIDENTIAL LEASE AGREEMENT (made-up sample)

1. TERM. The lease begins on February 1, 2027 and ends on January 31, 2028. If neither party gives notice, this lease will automatically renew on a month-to-month basis.

2. RENT. Tenant agrees to pay monthly rent of $1,850.00, due on the first day of each month. A late fee of $75 applies to any rent received after the 5th.

3. SECURITY DEPOSIT. Tenant shall pay a security deposit of $2,100 before receiving keys.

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
    transcript: `[00:12] Dana: Morning. First up is the Harbor Point job. Where are we?
[00:20] Luis: The pavers came in yesterday. We could start Friday if the permit clears.
[00:31] Dana: Okay. Let's not tell the client Friday until we have the permit.
[00:40] Priya: I'll call the county this afternoon and ask about the permit.
[01:05] Dana: What about the mulch?
[01:11] Luis: We need 40 yards for the Ocean Ridge beds.
[01:18] Priya: I'll place the mulch order today.
[01:52] Dana: Mr. Kessler still owes us 2,400 dollars on that last invoice.
[02:03] Priya: Should I send him a reminder about the invoice?
[02:07] Dana: Not yet. I'll talk to Mr. Kessler first.
[02:40] Luis: The blue truck needs brakes. I'll take it to the shop Thursday morning.
[03:02] Dana: Good. Let's move next week's meeting to 7:30 instead of 8.`
  };
});
