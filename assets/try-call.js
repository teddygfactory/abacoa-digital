// The sample call behind /try. Prepared answers chosen by simple rules: no live AI, nothing sent, nothing saved.
(function (root) {
  const KINDS = {
    home: {
      label: 'Home services', sample: 'Sample Air & Plumbing',
      reasons: ['My AC stopped cooling', 'I’d like a quote', 'How much is a visit?'],
      short: 'Urgent?', detail: 'Is this something that can’t wait?', details: ['Yes, it’s urgent', 'No, it can wait']
    },
    salon: {
      label: 'Salon or spa', sample: 'Sample Street Salon',
      reasons: ['I’d like to book a haircut', 'I need to move my appointment', 'How much is a color?'],
      short: 'Usual person?', detail: 'Is there someone you usually see?', details: ['Yes, I usually see Dana', 'No, anyone is fine']
    },
    clinic: {
      label: 'Dental or medical', sample: 'Sample Family Dental',
      reasons: ['I’m a new patient', 'I have a toothache', 'Do you take my insurance?'],
      short: 'Seen soon?', detail: 'Do you need to be seen soon?', details: ['Yes, as soon as possible', 'No, any time is fine']
    },
    law: {
      label: 'Law or accounting', sample: 'Sample Law Office',
      reasons: ['I need help with a lease', 'I’d like a consultation', 'How much do you charge?'],
      short: 'Deadline?', detail: 'Is there a deadline coming up?', details: ['Yes, this week', 'No deadline']
    },
    other: {
      label: 'Something else', sample: 'Sample & Company',
      reasons: ['I’d like a quote', 'I have a question about my order', 'How much do you charge?'],
      short: 'Urgent?', detail: 'Is this something that can’t wait?', details: ['Yes, it’s urgent', 'No, it can wait']
    }
  };
  const STEPS = ['reason', 'detail', 'name', 'number', 'time'];
  const TIPS = {
    reason: 'You’re the customer now. Tap a reason for calling, or type your own.',
    detail: 'It asks one thing that helps your team know what to do first.',
    name: 'It gets a name. A made-up one is fine here.',
    number: 'It gets a number to call back. This sample uses a pretend one.',
    time: 'Last question. Then you’ll see the message your team would get.'
  };
  const SAMPLE_NUMBER = '(561) 555-0142';
  const tidy = (text, max) => String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, max);
  const danger = text => /\b(911|on fire|there(’|')?s a fire|smell(s|ing)? (of )?gas|gas (leak|smell)|chest pain|can(’|')?t breathe|not breathing|unconscious|overdose)\b/i.test(text);
  const asksPrice = text => /\b(how much|price|prices|pricing|cost|costs|charge|fee|fees|rates?)\b/i.test(text);
  const asksInsurance = text => /\binsurance\b/i.test(text);
  const asksPerson = text => /\b(real person|human|speak to (someone|a person)|talk to (someone|a person))\b/i.test(text);
  // A negated word ("not urgent", "it isn't an emergency") is taken out before looking for a yes.
  const NEGATED = /\b(not|no|never|isn[’']?t|aren[’']?t|wasn[’']?t|don[’']?t|doesn[’']?t|won[’']?t|nothing)\b((\s+|,\s*)(really|that|too|very|super|exactly|quite|so|an?|any|at all|need(ed)?|to|be|it|it[’']?s|done|by|until|in|a big))*(\s+|,\s*)(urgent(ly)?|emergency|asap|right away|today|tonight|this week|rush(ed)?|hurry)\b/gi;
  const isYes = text => {
    if (/^\s*(no|nope|not|nah)\b/i.test(text) || /\b(can wait|no rush|no hurry|whenever)\b/i.test(text)) return false;
    return /\b(yes|yeah|yep|urgent|urgently|asap|as soon as possible|right away|emergency|today|tonight|this week)\b/i.test(text.replace(NEGATED, ' '));
  };

  function start(kindKey, business) {
    const key = Object.prototype.hasOwnProperty.call(KINDS, kindKey) ? kindKey : 'other';
    const name = tidy(business, 50) || KINDS[key].sample;
    return { kind: key, business: name, step: 'reason', answers: {}, flags: [], urgent: false, log: [],
      line: `Thanks for calling ${name}. I’m an AI assistant. This call is turned into text so I can pass on your message. How can I help?` };
  }
  function choices(call) {
    const kind = KINDS[call.kind];
    return { reason: kind.reasons, detail: kind.details, name: ['Jordan Lee', 'Sam Rivera'],
      number: ['Use the pretend number', 'I’d rather not say'], time: ['This afternoon', 'Tomorrow morning', 'Any time'] }[call.step] || [];
  }
  function answer(call, text) {
    const said = tidy(text, 160);
    if (!said || call.step === 'done') return call;
    const next = { ...call, answers: { ...call.answers }, flags: [...call.flags], log: [...call.log, { who: 'assistant', text: call.line }, { who: 'caller', text: said }] };
    const kind = KINDS[call.kind], flag = note => { if (!next.flags.includes(note)) next.flags.push(note); };
    let before = '';
    if (danger(said)) { next.urgent = true; flag('Mentioned a possible emergency. Told to call 911.'); before = 'If anyone is in danger, please hang up and call 911 now. I can still take a message. '; }
    if (asksPerson(said)) { flag('Asked to speak with a person.'); before += 'I’ll note that you’d like to speak with a person. '; }
    if (call.step === 'reason') {
      next.answers.reason = said;
      if (asksInsurance(said)) { flag('Asked about insurance. No answer given.'); before += 'I don’t want to guess about insurance, so the team will confirm that. '; }
      else if (asksPrice(said)) { flag('Asked about price. No price given.'); before += 'I don’t want to guess at a price, so the team will confirm that. '; }
      else if (!before) before = 'I can take that down for the team. ';
      next.step = 'detail'; next.line = before + kind.detail;
    } else if (call.step === 'detail') {
      next.answers.detail = said;
      if (call.kind !== 'salon' && isYes(said)) next.urgent = true;
      next.step = 'name'; next.line = before + 'Got it. Who am I speaking with?';
    } else if (call.step === 'name') {
      next.answers.name = tidy(said.replace(/^(hi,?\s+)?(my name is|this is|i’m|i'm|it’s|it's)\s+/i, ''), 60) || said;
      next.step = 'number'; next.line = before + `Thanks, ${next.answers.name}. What’s the best number to reach you?`;
    } else if (call.step === 'number') {
      const gave = said === 'Use the pretend number';
      next.answers.number = gave ? SAMPLE_NUMBER : 'Not given';
      next.log[next.log.length - 1].text = gave ? SAMPLE_NUMBER : said;
      next.step = 'time'; next.line = (gave ? 'Thank you.' : 'That’s fine.') + (gave ? ' When is a good time for the team to call?' : ' When would you like to try us again?');
    } else {
      next.answers.time = said;
      next.step = 'done'; next.line = before + `Thank you. I’ll pass this on to the team at ${next.business}. Goodbye.`;
      next.log.push({ who: 'assistant', text: next.line });
    }
    return next;
  }
  function message(call) {
    const a = call.answers, back = a.number === SAMPLE_NUMBER;
    return { title: `New call for ${call.business}`, first: call.urgent ? 'Call this one first' : 'Can wait its turn',
      rows: [['Caller', a.name], ['Number', a.number], ['Reason', a.reason], [KINDS[call.kind].short, a.detail], [back ? 'Call back' : 'Will try again', a.time]], notes: call.flags };
  }
  const api = { KINDS, STEPS, TIPS, SAMPLE_NUMBER, start, choices, answer, message };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.TryCall = api;
})(typeof window === 'object' ? window : globalThis);
