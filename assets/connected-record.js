// Public, fictional example. Only enumerated choices can enter the saved record.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ConnectedRecord = api;
})(globalThis, () => {
  'use strict';
  const times = ['Tue 10:00 AM', 'Tue 2:00 PM', 'Wed 11:00 AM', 'Thu 3:00 PM'];
  const owners = ['Alex', 'Jordan'];
  const targets = ['Six weeks', 'Three months'];
  const budgets = ['$4,000', '$8,000'];
  const key = 'abacoa.sam.v1';
  const initial = () => ({
    id:'SAM-104', target:null, budget:null, slot:null, owner:null, hold:false, cancelled:false,
    log:['Inbox · Missed call linked to Sam’s email about a second location.']
  });
  function describe(s) {
    const booked = !!s.slot;
    const stage = s.cancelled ? 'Cancelled' : s.owner ? 'Assigned' : booked ? 'Booked' :
      s.target ? 'Qualified' : s.hold ? 'Awaiting reply' : 'Owner review';
    const next = s.cancelled ? 'Review the cancellation' : s.owner ? 'Check the team phone' :
      booked ? 'Assign a teammate' : s.target ? 'Book discovery' : s.hold ? 'Wait for Sam’s reply' : 'Clarify timing and budget';
    return { stage, next, booked, review:!s.target && !s.cancelled };
  }

  function apply(s, action, values = {}) {
    function change(fields, message) {
      return { ...s, ...fields, log:[message, ...s.log].slice(0, 6) };
    }
    if (s.cancelled) throw Error('This inquiry is closed. Reset to try another path.');
    switch (action) {
      case 'hold':
        if (s.target || s.hold) break;
        return change({ hold:true }, 'Owner · No reply from Sam. Booking is on hold.');
      case 'edit': {
        const { target, budget } = values;
        if (!targets.includes(target) || !budgets.includes(budget)) throw Error('Choose a launch target and budget from Sam’s example reply.');
        if (s.target === target && s.budget === budget) return s;
        return change({ target, budget, hold:false }, `Owner · ${s.target ? 'Updated' : 'Confirmed'} launch in ${target.toLowerCase()} and ${budget} budget.${s.slot ? ' Meeting unchanged.' : ''}`);
      }
      case 'book':
      case 'move': {
        const { slot } = values;
        if (!s.target || !!s.slot !== (action === 'move')) break;
        if (!times.includes(slot)) throw Error('Choose a time in the sample week.');
        if (slot === times[1]) throw Error('Tue 2:00 PM conflicts with a site visit. Choose another time. Nothing changed.');
        if (slot === s.slot) throw Error('Already booked then. Choose another time to move this meeting.');
        const event = s.slot ? `Moved from ${s.slot} to` : 'Booked discovery for';
        return change({ slot }, `Calendar · ${event} ${slot}.${s.owner ? ' Updated for ' + s.owner + '.' : ''}`);
      }
      case 'assign': {
        const { owner } = values;
        if (!s.slot || !owners.includes(owner)) break;
        if (s.owner === owner) return s;
        return change({ owner }, `Team · ${owner} took the ${s.slot} meeting${s.owner ? ' from ' + s.owner : ''}.`);
      }
      case 'cancel':
        if (!s.slot) break;
        return change({ cancelled:true, slot:null, owner:null }, `Owner · Cancelled ${s.slot}.${s.owner ? ' ' + s.owner + ' released.' : ''}`);
    }
    throw Error('That step is unavailable. Check the current status before continuing.');
  }

  // Restore through the same validation as the UI. Never render storage strings directly.
  function restore(raw) {
    let record = initial();
    if (!raw) return record;
    try {
      const events = JSON.parse(raw);
      if (!Array.isArray(events)) return record;
      for (const [action, values] of events) record = apply(record, action, values);
      return record;
    } catch { return initial(); }
  }
  return { times, owners, targets, budgets, key, initial, describe, apply, restore };
});
