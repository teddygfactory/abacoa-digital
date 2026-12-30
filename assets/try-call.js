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
    name: 'Use a made-up name or skip it.',
    number: 'It gets a number to call back. This sample uses a pretend one.',
    time: 'Last question. Then you’ll see the message your team would get.'
  };
  const SAMPLE_NUMBER = '(561) 555-0142';
  const tidy = (text, max) => String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, max);
  const danger = text => /\b(911|on fire|there(’|')?s a fire|smell(s|ing)? (of )?gas|gas (leak|smell)|chest pain|can(’|')?t breathe|not breathing|unconscious|overdose)\b/i.test(text);
  const asksPrice = text => /\b(how much|price|prices|pricing|cost|costs|charge|fee|fees|rates?)\b/i.test(text);
  const asksInsurance = text => /\binsurance\b/i.test(text);
  const normalize = text => text.toLowerCase().replace(/’/g, "'").replace(/\bcan'?t\b/g, 'cannot')
    .replace(/\bwon'?t\b/g, 'will not').replace(/\b(is|are|was|were|do|does|would|could)n'?t\b/g, '$1 not');
  const clauses = words => words.split(/[,;.!?]|\b(?:but|however|although|yet|except|and)\b/).map(s => s.trim());
  function asksPerson(words) {
    return clauses(words).some(part => {
      if (/\b(?:not|no|never) (?:want |need |like |to |a |an |the |real |live )*(?:speak|talk|connect|human|person|someone|agent|representative|operator|transfer|owner)\b/.test(part)) return false;
      // Direct requests can name a role or a specific person outside the prepared examples.
      if (/\b(?:can i|could i|may i|let me|i'd like to|i want to|i need to|i would like to) (?:please )?(?:speak|talk) (?:to|with) \S/.test(part)) return true;
      // “I need someone here today” is a service request. Look for a conversation or an explicit role.
      const conversation = /\b(?:speak|talk|connect|put me through|transfer)\b/.test(part);
      const target = /\b(?:person|somebody|someone|manager|agent|representative|operator|staff|team|rep|owner|supervisor|receptionist)\b/.test(part);
      return (conversation && target) || /\b(?:real person|live (?:person|agent|representative)|human(?! resources)|transfer me)\b/.test(part)
        || /(?:^|\b(?:please|get|have|want|need|like|request|ask for|send)(?: me)? )(?:(?:a|an|the) )?(?:person|agent|someone|representative|operator|manager)(?: on the line| now)?(?: please)?$/.test(part);
    });
  }
  function declinesCallback(words, step) {
    if (step === 'time' && /^(?:no(?:,? (?:thanks|thank you))?|never)[.!]*$/.test(words)) return true;
    return clauses(words).some(part => {
      // A limit on the time to call belongs in the schedule, not a blanket refusal.
      if (/\b(?:before|after(?! all\b)|until|earlier than|later than|during)\b/.test(part)) return false;
      // Match a refusal of contact itself. “No rush to call me” only declines priority.
      if (/\bcall (?:it|this|that) (?!number\b|phone\b|line\b)/.test(part)) return false;
      return /\b(?:cancel|decline|skip|stop|avoid|without|never|no|not)(?: (?:want|need|like|wish|consent|agree|reason|for|you|to|be|receive|get|a|the|any|another|more|further|ever|return|please)){0,8} (?:call[ -]?backs?|calls?|called|calling|phone calls?|phone me|ring|contact)\b/.test(part);
    });
  }

  // A negative applies to the next priority cue in the same clause. Keep both sides of a mixed reply.
  function priority(words) {
    let routine = false, urgent = false, yes = false, nonEmergency = false;
    const cues = /\b(?:urgent(?:ly)?|asap|as soon as possible|right away|emergency|today|tonight|this week|cannot wait|can not wait|soon|priority|rush(?:ed)?|hurry|deadline this week)\b/g;
    for (const part of clauses(words)) {
      if (/^(?:no|nope|nah)\b|\b(?:can wait|could wait|whenever)\b/.test(part)) routine = true;
      if (/\b(?:yes|yeah|yep)\b/.test(part)) yes = true;
      if (/\b(?:not sure|unsure|maybe)\b/.test(part)) return 'clarify';
      let start = 0;
      for (const cue of part.matchAll(cues)) {
        const prefix = part.slice(start, cue.index);
        if (!/\b(?:not|no|never|nothing)\b/.test(prefix)) urgent = true;
        else if (cue[0] === 'emergency') nonEmergency = true;
        else routine = true;
        start = cue.index + cue[0].length;
      }
    }
    // “Urgent, but not an emergency” still gives an explicit priority.
    if (routine || (nonEmergency && !urgent)) return urgent || yes ? 'clarify' : 'routine';
    return urgent || yes ? 'urgent' : null;
  }

  function start(kindKey, business) {
    const key = Object.prototype.hasOwnProperty.call(KINDS, kindKey) ? kindKey : 'other';
    const name = tidy(business, 50) || KINDS[key].sample;
    return { kind: key, business: name, step: 'reason', answers: {}, flags: [], urgent: false, log: [],
      line: `Thanks for calling ${name}. I’m an AI assistant. This call is turned into text so I can pass on your message. How can I help?` };
  }
  function choices(call) {
    const kind = KINDS[call.kind];
    return { reason: [...kind.reasons, 'Can I speak to a person?'], detail: kind.details, name: ['Jordan Lee', 'Sam Rivera', 'Skip my name'],
      number: ['Use the pretend number', 'I’d rather not say'], time: ['This afternoon', 'Tomorrow morning', 'Any time'] }[call.step] || [];
  }
  function answer(call, text) {
    const said = tidy(text, 160);
    if (!said || call.step === 'done') return call;
    const reply = call.step === 'number' && /\d/.test(said) ? '[Number omitted]' : said;
    const next = { ...call, answers: { ...call.answers }, flags: [...call.flags], log: [...call.log, { who: 'assistant', text: call.line }, { who: 'caller', text: reply }] };
    const kind = KINDS[call.kind], flag = note => { if (!next.flags.includes(note)) next.flags.push(note); };
    const words = normalize(said), person = asksPerson(words);
    const declined = declinesCallback(words, call.step);
    let before = '';
    if (danger(said)) { next.urgent = true; flag('Mentioned a possible emergency. Told to call 911.'); before = 'If anyone is in danger, please hang up and call 911 now. I can still take a message. '; }
    if (person) {
      flag('Asked to speak with a person.');
      before += 'I can’t transfer this sample call. I’ll note that you want to speak with a person. ';
    }
    if (declined) {
      next.noCallback = true;
      before += 'I’ll note that you don’t want a callback. ';
      if (call.step === 'number' || call.step === 'time') return finish(next, before);
    }
    // A request for a person can be the reason for calling, but never fills another field.
    if ((person || declined) && call.step !== 'reason') {
      const prompt = { detail: kind.detail, name: 'What name should I use? You can skip it.',
        number: 'Would you like to use the pretend number?',
        time: call.answers.number === SAMPLE_NUMBER ? 'When should the team call?' : 'When would you like to try us again?' };
      next.line = before + prompt[call.step];
      return next;
    }
    if (call.step === 'reason') {
      next.answers.reason = said;
      if (asksInsurance(said)) { flag('Asked about insurance. No answer given.'); before += 'I don’t want to guess about insurance, so the team will confirm that. '; }
      else if (asksPrice(said)) { flag('Asked about price. No price given.'); before += 'I don’t want to guess at a price, so the team will confirm that. '; }
      else if (!before) before = 'I can take that down for the team. ';
      next.step = 'detail'; next.line = before + kind.detail;
    } else if (call.step === 'detail') {
      if (call.kind !== 'salon' && !next.urgent) {
        const result = priority(words);
        if (result === 'clarify' || (call.clarifying && !result)) {
          next.clarifying = true;
          next.line = 'Should the team give this priority? Choose yes or no.';
          return next;
        }
        next.urgent = result === 'urgent';
      }
      next.clarifying = false;
      next.answers.detail = said;
      next.step = 'name'; next.line = before + 'Got it. Who am I speaking with?';
    } else if (call.step === 'name') {
      const skip = /^(?:skip(?: my name)?|anonymous|(?:i'd |i would )?rather not(?: say)?|no name|prefer not to say)[.!]?$/i.test(words);
      next.answers.name = skip ? 'Not given' : tidy(said.replace(/^(hi,?\s+)?(my name is|this is|i’m|i'm|it’s|it's)\s+/i, ''), 60) || said;
      if (next.noCallback) return finish(next, before);
      next.step = 'number';
      next.line = before + (skip ? 'That’s fine.' : 'Thanks, ' + next.answers.name + '.') + ' Would you like to use the pretend number for a callback?';
    } else if (call.step === 'number') {
      const gave = said === 'Use the pretend number';
      next.answers.number = gave ? SAMPLE_NUMBER : 'Not given';
      if (gave) next.log[next.log.length - 1].text = SAMPLE_NUMBER;
      next.step = 'time'; next.line = before + (gave ? 'Thank you. When is a good time for the team to call?' : 'That’s fine. When would you like to try us again?');
    } else {
      next.answers.time = said;
      return finish(next, before);
    }
    return next;
  }
  function finish(next, before) {
    next.step = 'done'; next.line = before + 'Thank you. Here’s the sample message. Nothing was sent.';
    next.log.push({ who: 'assistant', text: next.line });
    return next;
  }
  function message(call) {
    const a = call.answers, back = !call.noCallback && a.number === SAMPLE_NUMBER;
    const first = call.urgent ? (back ? 'Call this one first' : 'Priority message') : 'Can wait its turn';
    const followUp = call.noCallback ? ['Follow-up', 'No callback requested'] : [back ? 'Call back' : 'Will try again', a.time];
    return { title: `New call for ${call.business}`, first,
      rows: [['Caller', a.name], ['Number', call.noCallback ? 'Withheld' : a.number], ['Reason', a.reason], [KINDS[call.kind].short, a.detail], followUp], notes: call.flags };
  }
  const api = { KINDS, STEPS, TIPS, SAMPLE_NUMBER, start, choices, answer, message };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.TryCall = api;
})(typeof window === 'object' ? window : globalThis);
