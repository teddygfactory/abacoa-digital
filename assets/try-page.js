// Draws the sample call on /try and reads it aloud with a voice that is already on the visitor's device.
(() => {
  const T = window.TryCall, $ = id => document.getElementById(id);
  const views = { setup: $('trySetup'), call: $('tryCall'), done: $('tryDone') };
  const speech = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null;
  let call, sound = true, current, wait;

  // Only voices stored on the device: the others send the words, and so the business name, to an outside service.
  function voice() {
    const local = speech ? speech.getVoices().filter(v => v.localService && /^en/i.test(v.lang)) : [];
    return local.find(v => /^en[-_]US/i.test(v.lang)) || local[0];
  }
  function quiet() { current = null; clearTimeout(wait); if (speech && (speech.speaking || speech.pending)) speech.cancel(); document.body.classList.remove('is-speaking'); }
  function say(text) {
    const busy = speech && (speech.speaking || speech.pending);
    quiet();
    const v = voice();
    $('trySound').hidden = $('tryAgain').hidden = !v;
    $('tryNoVoice').hidden = !!v;
    if (!v || !sound) return;
    const words = current = new SpeechSynthesisUtterance(text);
    words.voice = v; words.lang = v.lang;
    words.onstart = () => { if (current === words) document.body.classList.add('is-speaking'); };
    words.onend = words.onerror = () => { if (current === words) document.body.classList.remove('is-speaking'); };
    // Some browsers drop a line that starts in the same moment another was cut off.
    if (busy) wait = setTimeout(() => speech.speak(words), 80); else speech.speak(words);
  }
  function show(name) { for (const key in views) views[key].hidden = key !== name; }
  function settle(el) {
    el.focus({ preventScroll: true });
    const { top, bottom } = $('tryCard').getBoundingClientRect();
    // Move only when part of the card is out of sight, so the page holds still between questions.
    if (top < 80 || (bottom > innerHeight && top > 110)) scrollTo({ top: scrollY + top - 100, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  function drawCall() {
    show('call');
    const step = T.STEPS.indexOf(call.step);
    $('tryBusiness').textContent = call.business;
    $('tryStep').textContent = `Question ${step + 1} of ${T.STEPS.length}`;
    $('tryTip').textContent = T.TIPS[call.step];
    $('tryLine').textContent = call.line;
    const last = call.log[call.log.length - 1];
    $('tryYou').textContent = last ? `You said: ${last.text}` : 'The phone rings, and it picks up.';
    $('tryChoices').replaceChildren(...T.choices(call).map(text => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => reply(text)); return b;
    }));
    // No typing at the phone number question, so nobody enters a real one.
    $('tryForm').hidden = call.step === 'number';
    $('tryInput').value = '';
    settle($('tryLine')); say(call.line);
  }
  function drawDone() {
    show('done');
    const m = T.message(call);
    $('tryMsgTitle').textContent = m.title; $('tryMsgFirst').textContent = m.first;
    $('tryMsgRows').replaceChildren(...m.rows.flatMap(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; return [dt, dd]; }));
    $('tryMsgNotes').hidden = !m.notes.length; $('tryMsgNotes').textContent = m.notes.join(' ');
    $('tryLog').replaceChildren(...call.log.map(({ who, text }) => { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = who === 'caller' ? 'You: ' : 'Receptionist: '; p.append(b, text); return p; }));
    $('tryWords').open = false;
    settle($('tryDoneTitle')); say(call.line);
  }
  function reply(text) { const next = T.answer(call, text); if (next === call) return $('tryInput').focus(); call = next; call.step === 'done' ? drawDone() : drawCall(); }
  function back() { quiet(); show('setup'); settle($('trySetupTitle')); }
  const kind = () => document.querySelector('input[name="tryKind"]:checked').value;

  $('trySetupForm').addEventListener('submit', e => { e.preventDefault(); call = T.start(kind(), $('tryName').value); drawCall(); });
  $('trySample').addEventListener('click', () => { call = T.start(kind(), ''); drawCall(); });
  $('tryForm').addEventListener('submit', e => { e.preventDefault(); reply($('tryInput').value); });
  $('tryAgain').addEventListener('click', () => { if (!sound) toggle(); else say(call.line); });
  function toggle() { sound = !sound; $('trySound').textContent = sound ? 'Turn sound off' : 'Turn sound on'; sound ? say(call.line) : quiet(); }
  $('trySound').addEventListener('click', toggle);
  $('tryRestart').addEventListener('click', back); $('tryOver').addEventListener('click', back);
  if (speech) speech.getVoices(); // Some browsers only load the list after the first ask.
  addEventListener('pagehide', quiet);
  $('tryStart').disabled = $('trySample').disabled = false;
})();
