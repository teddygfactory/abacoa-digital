// Draws the sample call on /try and reads it aloud with a voice that is already on the visitor's device.
(() => {
  const T = window.TryCall, $ = id => document.getElementById(id);
  const views = { setup: $('trySetup'), call: $('tryCall'), done: $('tryDone'), scene: $('tryScene') };
  const speech = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null;
  let call, sound = true, current, wait, voiceFailed = false;

  // Only voices stored on the device: the others send the words, and so the business name, to an outside service.
  function voice() {
    if (!speech || voiceFailed) return;
    let local;
    try { local = speech.getVoices().filter(v => v.localService && /^en/i.test(v.lang)); }
    catch (_) { voiceFailed = true; return; }
    return local.find(v => /^en[-_]US/i.test(v.lang)) || local[0];
  }
  function quiet() { current = null; clearTimeout(wait); if (speech && (speech.speaking || speech.pending)) speech.cancel(); document.body.classList.remove('is-speaking'); }
  function say(text) {
    const busy = speech && (speech.speaking || speech.pending);
    quiet();
    const v = voice();
    soundControls();
    if (!v || !sound) return;
    const words = current = new SpeechSynthesisUtterance(text);
    words.voice = v; words.lang = v.lang;
    words.onstart = () => { if (current === words) document.body.classList.add('is-speaking'); };
    words.onend = () => { if (current === words) document.body.classList.remove('is-speaking'); };
    function fallback() {
      if (current !== words) return;
      voiceFailed = true; quiet(); soundControls();
    }
    words.onerror = fallback;
    function speak() {
      if (current !== words) return;
      try { speech.speak(words); } catch (_) { fallback(); }
    }
    // Some browsers drop a line that starts in the same moment another was cut off.
    if (busy) wait = setTimeout(speak, 80); else speak();
  }
  function show(name) {
    for (const key in views) views[key].hidden = key !== name;
    $('tryPref').hidden = name !== 'setup';
    $('tryIntro').hidden = name === 'scene';
    $('scRecord').hidden = name !== 'scene';
    $('tryCard').parentElement.dataset.view = name;
  }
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
  // Story links select only an existing fictional industry. The visitor starts the call.
  const requested = new URLSearchParams(location.search).get('business');
  for (const option of document.querySelectorAll('input[name="tryKind"]')) {
    if (option.value === requested) option.checked = true;
  }
  const kind = () => document.querySelector('input[name="tryKind"]:checked').value;

  // The guided path uses its own fixed replies. No form, call or calendar request is made.
  const S = window.TryScenarios;
  let scene;
  const headline = [...$('tryHeadline').childNodes];
  const el = (tag, text) => { const node = document.createElement(tag); node.textContent = text; return node; };

  function drawScene() {
    show('scene');
    const s = scene, item = S.view(s), title = S.names[s.scenario];
    const custom = S.scheduling(s), alerts = S.notifications(s);
    $('tryHeadline').replaceChildren(el('em', title));
    $('scStatus').textContent = title + ' · Simulation';
    $('scRef').textContent = s.id;
    $('scBusiness').textContent = s.business;
    $('scTitle').textContent = item.title;
    $('scHint').textContent = item.note;
    $('scTitle').setAttribute('aria-describedby', (item.line ? 'scLast scLine ' : '') + (alerts.length ? 'scInbox ' : '') + 'scHint');

    const facts = [['Caller’s goal', S.problem(s)]];
    if (s.captured) {
      facts.push(['Caller', S.caller], ['Callback', s.callback ? T.SAMPLE_NUMBER : 'Declined']);
      if (s.scenario === 'urgent') facts.push(['Priority', 'Urgent']);
      if (s.handoff) facts.push(['Routing', 'Human review']);
    }
    facts.push(['Calendar', s.booking || 'No booking']);
    if (s.pending) facts.push(['Proposed', s.pending]);
    if (s.worker) facts.push(['Assigned to', s.worker]);
    $('scFacts').replaceChildren(...facts.flatMap(([key, val]) => [el('dt',key), el('dd',val)]));

    const previous = s.log.at(-2);
    $('scSpeech').hidden = !item.line;
    $('scLast').textContent = previous?.[0] === 'Caller' ? 'You said “' + previous[1] + '”' : 'AI receptionist';
    $('scLine').textContent = item.line || '';
    $('scInbox').replaceChildren(...alerts.map(alert => {
      const box = document.createElement('article');
      box.append(el('h3',alert.to + ' · Unsent preview'), el('strong',alert.title),
        el('p',alert.label), el('p',alert.detail), el('p',alert.contact));
      return box;
    }));
    $('scChoices').replaceChildren(...item.choices.map(([action, label]) => {
      const button = el('button', label);
      button.type = 'button';
      button.dataset.action = action;
      button.addEventListener('click', () => {
        if (scene !== s) return;
        scene = S.advance(s, action);
        drawScene();
      });
      return button;
    }));
    $('scLog').replaceChildren(...s.log.map(([who, text]) => {
      const p = document.createElement('p'); p.append(el('b',who + ' · '),text); return p;
    }));
    $('scWords').open = false;
    $('scScope').textContent = custom
      ? 'Custom scheduling example. No real booking or notification. The standard receptionist takes messages.'
      : 'Simulated call with prepared replies. No call, transfer or message leaves this page.';
    $('scNext').hidden = $('scWorkflow').hidden = !!item.choices.length;
    $('scNext').textContent = custom ? 'Discuss a booking workflow →' : 'Join the receptionist waitlist →';
    $('scNext').href = custom ? '/start?offer=workflows' : '/start?offer=receptionist';
    settle($('scTitle'));
    if (item.line) say(item.line); else quiet();
  }

  function launch(key) {
    scene = S.start(kind(), $('tryName').value, key);
    drawScene();
  }
  if (S) {
    $('scLaunch').hidden = $('scReady').hidden = false;
    const selectedKind = () => document.querySelector('input[name="tryKind"]:checked');
    const refreshKind = () => { $('scKind').textContent = selectedKind().parentElement.textContent.trim(); };
    $('trySetupForm').addEventListener('change', refreshKind);
    addEventListener('pageshow', refreshKind);
    refreshKind();
    function focusGroup(group, control) {
      control.focus({ preventScroll:true });
      group.scrollIntoView({ block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
    $('scChange').addEventListener('click', () => focusGroup(document.querySelector('.try-kinds'), selectedKind()));
    $('scOwn').addEventListener('click', () => focusGroup(document.querySelector('.try-open'), $('tryStart')));
    $('scReady').addEventListener('click', () => focusGroup($('trySetup'), document.querySelector('[data-scenario="missed"]')));
    // A new choice can appear under the first tap. Consume a second pointer
    // activation there, without delaying keyboard input or blocking other choices.
    let previousTap;
    $('tryCard').addEventListener('click', event => {
      if (!event.detail) { previousTap = null; return; }
      const at = { x:event.clientX, y:event.clientY, time:event.timeStamp };
      if (previousTap && at.time - previousTap.time < 400 &&
          Math.hypot(at.x - previousTap.x, at.y - previousTap.y) < 18) {
        previousTap = at;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      previousTap = event.target.closest('[data-action], [data-scenario], #scReplay, #scBack') ? at : null;
    }, true);
    document.querySelectorAll('[data-scenario]').forEach(button => {
      button.addEventListener('click', () => launch(button.dataset.scenario));
    });
    $('scReplay').addEventListener('click', () => launch(scene.scenario));
    $('scBack').addEventListener('click', () => {
      const previous = document.querySelector('[data-scenario="' + scene.scenario + '"]');
      scene = null;
      $('tryHeadline').replaceChildren(...headline);
      quiet(); show('setup'); previous.focus();
    });
    $('scAgain').addEventListener('click', repeat);
    $('scSound').addEventListener('click', toggle);
  }

  // A decorative waveform, drawn locally. Only the active device voice animates it.
  const svg = 'http://www.w3.org/2000/svg';
  for (let i = 0; i < 17; i++) {
    const path = document.createElementNS(svg, 'path'), points = [];
    for (let x = 0; x <= 480; x += 2) {
      const t = Math.min(x, 480 - x) / 240;
      const y = Math.sin(t * Math.PI) * (Math.sin(t * 17 + i / 6) * (12 + i * 1.8) + Math.sin(t * 9) * 14);
      points.push(x + ',' + (72 + y).toFixed(1));
    }
    path.setAttribute('d', 'M' + points.join(' '));
    path.setAttribute('opacity', String(0.2 + i / 32));
    $('tryWaves').append(path);
  }

  $('trySetupForm').addEventListener('submit', e => { e.preventDefault(); call = T.start(kind(), $('tryName').value); drawCall(); });
  $('trySample').addEventListener('click', () => { call = T.start(kind(), ''); drawCall(); });
  $('tryForm').addEventListener('submit', e => { e.preventDefault(); reply($('tryInput').value); });
  function soundControls() {
    const available = !!voice();
    $('tryRead').parentElement.hidden = !available;
    $('tryTextMode').hidden = available;
    $('tryRead').checked = sound;
    for (const prefix of ['try', 'sc']) {
      const button = $(prefix + 'Sound');
      button.hidden = $(prefix + 'Again').hidden = !available;
      button.textContent = sound ? 'Turn sound off' : 'Turn sound on';
    }
    $('tryNoVoice').hidden = $('scSilent').hidden = available;
  }
  function repeat() {
    sound = true;
    say(scene ? S.view(scene).line : call.line);
  }
  function toggle() {
    if (!sound) return repeat();
    sound = false; quiet(); soundControls();
  }
  $('tryRead').addEventListener('change', () => { sound = $('tryRead').checked; soundControls(); });
  $('tryAgain').addEventListener('click', repeat);
  $('trySound').addEventListener('click', toggle);
  $('tryRestart').addEventListener('click', back); $('tryOver').addEventListener('click', back);
  if (speech) speech.addEventListener?.('voiceschanged', soundControls);
  $('tryPref').hidden = false;
  soundControls();
  addEventListener('pagehide', quiet);
  $('tryStart').disabled = $('trySample').disabled = false;
})();
