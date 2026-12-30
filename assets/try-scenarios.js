// Fictional, in-memory calls. A run has at most one appointment and one assignment.
// The original open-ended five-question sample remains in try-call.js.
(function (root, T) {
  const settings = {
    home: { busy:'The owner is repairing an AC unit.', job:'an AC tune-up', urgent:'The shop AC is out and we open in an hour.', team:['Mia Chen', 'Alex Ortiz'] },
    salon: { busy:'The stylist is with a client.', job:'a haircut', urgent:'My event is today and my stylist just canceled.', team:['Avery Cruz', 'Robin Cole'] },
    clinic: { busy:'The front desk is checking in a patient.', job:'a dental cleaning', urgent:'My ride canceled and I need help with today’s visit.', team:['Jess Hall', 'Owen Reed'] },
    law: { busy:'The owner is in a client meeting.', job:'a lease review', urgent:'My lease deadline is today and I need to reach the office.', team:['Jamie Diaz', 'Rae Park'] },
    other: { busy:'The owner is helping another customer.', job:'a project consultation', urgent:'My order needs a change before it ships today.', team:['Casey Bell', 'Lee Stone'] }
  };
  const names = { missed:'Missed call', book:'New appointment', move:'Reschedule', urgent:'Urgent request', question:'Ask a question', human:'Human handoff' };
  const original = 'Monday, 9:00 AM';
  const slots = ['Tuesday, 10:30 AM', 'Wednesday, 2:00 PM'];
  const caller = 'Jordan Lee';

  function start(kind, business, scenario) {
    const sample = T.start(kind, business);
    const key = Object.hasOwn(names, scenario) ? scenario : 'missed';
    const state = {
      kind:sample.kind, business:sample.business, scenario:key, step:'ring',
      id:'DEMO-' + (101 + Object.keys(settings).indexOf(sample.kind) * 10 + Object.keys(names).indexOf(key)),
      booking:key === 'move' ? original : null, pending:null, worker:null, reason:null,
      captured:false, callback:false, handoff:key === 'human', log:[]
    };
    return enter(state, 'ring');
  }
  function request(s) {
    const { job, urgent } = settings[s.kind];
    return {
      missed:'I missed you earlier. Could we talk about ' + job + '?',
      book:'Could I book ' + job + ' this week?',
      move:'Can I move my Monday appointment for ' + job + '?',
      urgent, question:'How much does ' + job + ' cost?',
      human:'I need to speak to a person about ' + job + '.'
    }[s.scenario];
  }
  function scheduling(s) {
    return !s.handoff && (s.scenario === 'book' || s.scenario === 'move' || s.reason === 'schedule');
  }
  function problem(s) {
    if (s.reason === 'schedule') return 'I missed you earlier. Could I book ' + settings[s.kind].job + '?';
    return request(s);
  }
  function followUp(s) {
    const action = s.handoff ? 'A person should review this request.' : s.scenario === 'question'
      ? 'The team needs to confirm the price.' : 'Review the caller’s request.';
    return action + (s.callback ? ' Callback permitted at' : ' No callback requested.');
  }

  // Each option is [action, visible label]. The same options gate transitions.
  function view(s) {
    const cfg = settings[s.kind], moving = s.scenario === 'move';
    const keep = moving ? ' The original Monday appointment stays in place.' : ' No appointment was made.';
    const decline = moving ? 'Keep my Monday appointment' : 'Neither time works';
    const assign = cfg.team.map((name, i) => ['assign' + i, 'Assign to ' + name]);
    const priority = s.scenario === 'urgent' ? 'Priority · ' : '';
    switch (s.step) {
      case 'ring': return {
        title:'The phone rings.', note:cfg.busy + ' The owner can’t pick up. Choose what happens next.',
        choices:[['answer', 'Let the AI pick up'], ['miss', 'See what happens if nobody answers']]
      };
      case 'unanswered': return {
        title:'Nobody answered.', note:'The caller hangs up. No details were captured and no team message was created.' + keep, choices:[]
      };
      case 'answer': return {
        title:'The receptionist picks up.', line:'Thanks for calling ' + s.business + '. I’m an AI receptionist. How can I help?',
        note:'Play the caller. Pick a reply.', choices:[
          ['explain', request(s)],
          ...(s.scenario === 'missed' ? [['schedule', problem({ ...s, reason:'schedule' })]] : []),
          ...(s.scenario === 'human' ? [] : [['person', request(s) + ' Could I speak to a person?']])
        ]
      };
      case 'details': {
        const first = s.handoff ? 'I can flag this for a person. I can’t transfer this sample call.'
          : s.scenario === 'urgent' ? 'I’ll flag this for priority review.'
          : s.scenario === 'question' ? 'I don’t have a verified price. The team can confirm it.'
          : scheduling(s) ? 'I can check the sample calendar.' : 'I can take a message for the owner.';
        return {
          title:'Capture the details.', line:first + ' May I have your name and permission for a callback?',
          note:'This example only uses fictional details.', choices:[
            ['allow', 'Jordan Lee. You can call ' + T.SAMPLE_NUMBER + '.'],
            ['decline', 'Jordan Lee. Please don’t call me back.']
          ]
        };
      }
      case 'captured': return {
        title:moving ? 'Find a new time.' : 'Check availability.',
        line:moving ? 'I found your sample booking for Monday at 9 AM. I’ll keep it until you confirm a new time.' : 'I have your request for ' + cfg.job + '. Let’s see what’s available.',
        note:'Choose a fictional calendar to see how the call changes.',
        choices:[['check','Check openings'], ['full','Try a full calendar']]
      };
      case 'slots': return {
        title:'Two times are open.', line:'Would Tuesday at 10:30 AM or Wednesday at 2 PM work for you?',
        note:'Choose a time to review. The calendar hasn’t changed yet.',
        choices:[['slot0',slots[0]], ['slot1',slots[1]], ['pass',decline]]
      };
      case 'review': return {
        title:moving ? 'Confirm the change.' : 'Confirm the appointment.',
        line:(moving ? 'Should I move your Monday appointment to ' : 'Should I book ' + cfg.job + ' for ') + s.pending + '?',
        note:'Only your confirmation changes the sample calendar.',
        choices:[['confirm',moving ? 'Yes, move it' : 'Yes, book it'], ['change','Choose another time'], ['pass',decline]]
      };
      case 'full': return {
        title:'No times available.', line:'There are no openings this week.' + keep,
        note:'The team can review the request without adding an appointment.', choices:[]
      };
      case 'passed': return {
        title:moving ? 'Monday stays booked.' : 'No time selected.',
        line:moving ? 'I’ve left your original appointment unchanged.' : 'I’ll leave the request for the team. Nothing was booked.',
        note:'No new time was confirmed.', choices:[]
      };
      case 'message': return {
        title:priority + (s.handoff ? 'Human review requested.' : s.scenario === 'question' ? 'Price question for the team.' : 'Message ready for review.'),
        line:(s.handoff ? 'I’ve marked this for a person.' : s.scenario === 'urgent' ? 'I’ve marked your request as urgent.' : 'I have your message for the team.')
          + (s.callback ? ' I’ve included the sample callback number.' : ' I’ve noted no callback.'),
        note:'The team can review the caller’s request here.' + (moving ? keep : ''), choices:[]
      };
      case 'booked': return {
        title:moving ? 'Appointment moved.' : 'Appointment booked.',
        line:'Your sample appointment is now set for ' + s.booking + '.',
        note:'You’re the owner now. Choose who should handle this appointment.', choices:assign
      };
      case 'assigned': return {
        title:'Assigned to ' + s.worker + '.', note:'Both previews reflect the same appointment. Nothing was sent.', choices:[]
      };
    }
  }
  function notifications(s) {
    if (!s.captured) return [];
    const priority = s.scenario === 'urgent' ? 'Priority · ' : '';
    const contact = s.callback ? 'Callback permitted at ' + T.SAMPLE_NUMBER : 'No callback requested';
    const label = s.id + ' · ' + caller;
    if (s.step === 'booked' || s.step === 'assigned') {
      const task = settings[s.kind].job;
      const detail = task[0].toUpperCase() + task.slice(1) + ' · ' + s.booking;
      const owner = { to:'Owner', title:(s.scenario === 'move' ? 'Moved from ' + original : 'New appointment') + (s.worker ? ' · ' + s.worker : ' · Unassigned'), label, detail, contact };
      return s.worker ? [owner, { to:s.worker + '’s phone', title:'New assignment', label, detail, contact }] : [owner];
    }
    if (!['message','full','passed'].includes(s.step)) return [];
    const status = s.step === 'full' ? 'Calendar full' : s.step === 'passed' ? 'Time declined'
      : s.handoff ? 'Person requested' : s.scenario === 'question' ? 'Confirm pricing' : 'Message for review';
    return [{ to:'Owner', title:priority + status, label, detail:problem(s) + (s.booking ? ' Keep ' + s.booking + '.' : ''), contact:followUp(s) + (s.callback ? ' ' + T.SAMPLE_NUMBER : '') }];
  }

  function enter(s, step) {
    const next = { ...s, step };
    const frame = view(next);
    next.log = s.log.concat(frame.line ? [['AI receptionist',frame.line]] : [['Demo',frame.title + ' ' + frame.note]]);
    return next;
  }
  function advance(state, action) {
    const option = view(state).choices.find(([key]) => key === action);
    if (!option) return state;
    const role = ['answer','details','slots','review'].includes(state.step) ? 'Caller' : state.step === 'booked' ? 'Owner' : 'Demo';
    const s = { ...state, log:state.log.concat([[role,option[1]]]) };
    switch (action) {
      case 'answer': return enter(s,'answer');
      case 'miss': return enter(s,'unanswered');
      case 'person': case 'explain': case 'schedule':
        return enter({ ...s, reason:action, handoff:s.handoff || action === 'person' }, 'details');
      case 'allow': case 'decline':
        return enter({ ...s, captured:true, callback:action === 'allow' }, scheduling(s) ? 'captured' : 'message');
      case 'check': return enter(s,'slots');
      case 'full': return enter(s,'full');
      case 'slot0': case 'slot1': return enter({ ...s, pending:slots[Number(action.slice(-1))] },'review');
      case 'change': return enter({ ...s, pending:null },'slots');
      case 'pass': return enter({ ...s, pending:null },'passed');
      case 'confirm': return enter({ ...s, booking:s.pending, pending:null },'booked');
      case 'assign0': case 'assign1': return enter({ ...s, worker:settings[s.kind].team[Number(action.slice(-1))] },'assigned');
    }
    return state;
  }

  const api = { start, advance, view, notifications, names, settings, problem, scheduling, caller, original };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.TryScenarios = api;
})(typeof window === 'object' ? window : globalThis, typeof module === 'object' && module.exports ? require('./try-call.js') : window.TryCall);
