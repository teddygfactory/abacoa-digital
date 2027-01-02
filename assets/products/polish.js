(function () {
  'use strict';
  const { esc, plural } = Kit, L = PolishLogic, P = window.PolishPeople, view = document.getElementById('view');
  const importButton = document.getElementById('import'), summaryButton = document.getElementById('summaryJump');
  const ask = Kit.asker('erase');
  const icons = {
    play: 'M7 4v16l13-8z', pause: 'M8 5v14M16 5v14', down: 'M12 4v16m-6-6 6 6 6-6',
    pencil: 'm4 16-1 5 5-1L21 7l-4-4zM14 6l4 4', remove: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 5v5m4-5v5',
    note: 'M5 3h14v14l-4 4H5zM9 8h6m-6 4h4m2 9v-5h4', wave: 'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
    search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM16 16l6 6', check: 'M4 12l5 5L20 6',
    copy: 'M9 9h12v12H9zM15 6V3H3v12h3', download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3', undo: 'M4 9h10a6 6 0 0 1 0 12h-2M9 4 4 9l5 5',
    alert: 'M12 8v5m0 3v.1M12 2a10 10 0 1 0 .01 0z', plus: 'M12 5v14m-7-7h14',
    up: 'M12 20V4m-6 6 6-6 6 6', quote: 'M3 6h7v7l-4 5H3l4-5H3zM14 6h7v7l-4 5h-3l4-5h-4z'
  };
  const icon = name => `<svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  const names = { found: 'Found', review: 'Check', missing: 'Not found' };
  const sound = new Audio(), OURS = '/assets/products/audio/meeting.mp3';
  sound.preload = 'metadata';
  let own = null, audioError = false, cues, now = -1, until = null;
  let notes = Samples.notes, script = Samples.transcript, result, stage = null, form = null;
  let on, act, extra, drafts, editing, filter, search, withSources, linking;
  let library;
  const sample = () => notes === Samples.notes && script === Samples.transcript && !own;
  const heard = () => !audioError && (sample() || !!own);
  const hush = () => { until = null; sound.pause(); };
  const label = () => {
    document.getElementById('dataLabel').textContent = Kit.flags.touring ? 'Demo' : form || !sample() ? 'Local only' : 'Sample meeting';
    document.getElementById('meetingName').textContent = form ? (sample() ? 'Import a meeting' : 'Edit meeting') : sample() ? 'Weekly crew meeting' : 'Your meeting';
    importButton.querySelector('span').textContent = sample() ? 'Import meeting' : 'Edit meeting';
    importButton.disabled = Kit.flags.touring || !!form;
    summaryButton.hidden = !!form || Kit.flags.touring;
    if (window.PolishAudio) {
      const fresh = document.getElementById('newRecording');
      if (fresh) fresh.hidden = !!form || Kit.flags.touring;
      importButton.classList.remove('btn');
      if (sample()) importButton.querySelector('span').textContent = 'Use text';
      if (!form && result.generated) document.getElementById('meetingName').textContent = 'Recording review';
    }
    library?.sync();
  };
  const textOf = n => act[n.n]?.text || n.note;
  const assessed = n => {
    const decision = act[n.n];
    const report = decision?.done === 'edited' ? decision : n;
    if (!decision?.linked) return report;
    return { ...report, lead:decision.linked, rows:[decision.linked], parts:null, check:true };
  };
  const tasks = () => result.notes.filter(n => n.kind === 'Action' && act[n.n]?.done !== 'removed')
    .map(n => ({ n, owner:P.owner(n,assessed(n)) }));
  const taskLabel = n => {
    if (!P || n.kind!=='Action') return '';
    return [P.asText(n,assessed(n)),window.PolishLibrary?.planText(n)].filter(Boolean).join(' · ');
  };
  const unresolved = n => act[n.n]?.done !== 'removed' &&
    (n.generated && !act[n.n] || (assessed(n).check ?? (n.status !== 'found')));
  const pending = n => unresolved(n) && !act[n.n];
  const matchesFilter = n => filter === 'all' || (filter === 'drafts' ? drafts.has(n.n) :
    filter === 'check' ? unresolved(n) : filter === 'Action' && result.voices ?
    n.kind === filter && act[n.n]?.done !== 'removed' && (result.byOwner == null || P.owner(n,assessed(n)).name === result.byOwner) : n.kind === filter);
  const run = checked => {
    hush();
    search = { query: '', index: 0 };
    result = checked || L.check(notes, script);
    now = -1;
    cues = sample() ? Samples.cues : L.makeCues(result.rows);
    act = {}; extra = []; drafts = new Map(); editing = false;
    filter = 'all'; withSources = false; linking = false;
    on = result.notes.find(pending)?.n ?? 0;
    label();
  };
  const setAudio = file => {
    hush();
    if (own) URL.revokeObjectURL(own.url);
    own = file ? { url: URL.createObjectURL(file), file } : null;
    audioError = false;
    if (own || sample()) sound.src = own?.url || OURS;
    else { sound.removeAttribute('src'); sound.load(); }
  };
  // Keep edits for the same meeting, but re-evaluate against the current rows.
  const recheck = checked => {
    const was = result, did = act, added = extra.map(i => was.missed[i]);
    run(checked);
    const lines = new Set(result.rows.map(r => r.text));
    const different = was.rows.filter(r => lines.has(r.text)).length * 2 < was.rows.length;
    const sameNotes = JSON.stringify(was.notes.map(n => n.note)) === JSON.stringify(result.notes.map(n => n.note));
    if (different && !sameNotes) return;
    if (was.library) result.library=was.library;
    const signature = n => JSON.stringify([n.status, n.flags, [...n.rows, ...n.context].map(r => [r.text, r.speaker, r.time, r.end])]);
    const left = was.notes.slice();
    for (const n of result.notes) {
      const i = left.findIndex(o => o.note === n.note);
      if (i < 0) continue;
      const [old] = left.splice(i, 1), d = did[old.n];
      if (old.plan && !different && old.lead?.text===n.lead?.text && old.lead?.speaker===n.lead?.speaker) {
        n.plan=old.plan;n.assigned=old.assigned;n.kind=old.kind;n.priorKind=old.priorKind;n.basis=old.basis;n.owner=old.owner;
      }
      if (!d || (different && d.done !== 'edited')) continue;
      if (['confirmed','kept'].includes(d.done) && signature(old) !== signature(n)) continue;
      if (d.done === 'edited') act[n.n] = L.checkEdit(d.text, result.rows);
      else if (d.done !== 'linked') act[n.n] = { done:d.done };
      // A hand-picked quotation only survives a recheck if it is still unique and unchanged.
      if (d.linked && !(act[n.n]?.lead || n.lead)) {
        const matches = result.rows.filter(r => r.text === d.linked.text && r.speaker === d.linked.speaker && r.time === d.linked.time);
        if (matches.length === 1) act[n.n] = { ...act[n.n], done:d.done, linked:matches[0] };
      }
    }
    for (const r of added) {
      const i = result.missed.findIndex((m, k) => m.text === r.text && m.speaker === r.speaker && !extra.includes(k));
      if (i >= 0) extra.push(i);
    }
    on = result.notes.find(pending)?.n ?? result.notes.find(unresolved)?.n ?? 0;
  };

  const clock = n => {
    const h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60);
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
  };
  const stamp = row => sample() ? clock(cues[row.i][0]) : row.time;
  const playable = r => heard() && r && cues[r.i] && (!sound.duration || cues[r.i][0] < sound.duration);
  const firstCue = n => {
    const row = assessed(n).lead;
    return playable(row) ? cues[row.i][0] : null;
  };
  const playFrom = (a, b) => {
    if (!heard() || a == null) return;
    sound.currentTime = a;
    until = b;
    sound.play().catch(error => { if (!Kit.flags.touring && error.name !== 'AbortError') Kit.say('Unable to play the recording.'); });
  };
  const cueNote = n => {
    const time = firstCue(n);
    if (sound.paused && time !== null && !Kit.flags.touring) {
      until = null;
      sound.currentTime = time;
    }
  };

  // Only the supplied meeting has a precomputed amplitude envelope.
  const rail = control => {
    if (!sample() || own) return control;
    const bars = stride => Samples.waveform.map((v,i,peaks) => {
      if (i % stride) return '';
      const high = Math.max(...peaks.slice(i,i+stride));
      return 'M' + (i * 4 + 2 * stride) + ' ' + (32 - high) + 'v' + (2 * high);
    }).join(' ');
    return `<label class="sound-rail"><svg aria-hidden="true" viewBox="0 0 576 64" preserveAspectRatio="none">
        <defs><linearGradient id="heard-time"><stop offset="0" stop-color="#ffb63d"/><stop offset="0" stop-color="#a4a3ae"/></linearGradient></defs>
        <path d="${bars(1)}" stroke="url(#heard-time)" stroke-width="2.5" stroke-linecap="round"/>
        <path d="${bars(3)}" stroke="url(#heard-time)" stroke-width="6" stroke-linecap="round"/>
      </svg>${control}</label>`;
  };
  const bookmarks = () => {
    if (!sample()) return '';
    return `<div class="wave-cues" role="group" aria-label="Jump to a topic">${['Friday', 'Permit', 'Mulch'].map((topic, i) => {
      const cue = cues[result.notes[i].lead.i][0];
      return `<button type="button" ${i === 0 ? 'id="tryFriday"' : ''} data-act="cue" data-n="${i}" data-key="cue${i}" aria-pressed="${on === i}" ${Kit.flags.touring ? 'disabled' : ''}>${topic} <small>${clock(cue)}</small></button>`;
    }).join('')}</div>`;
  };
  const player = () => heard() ? `<div class="player">
    <button class="go" data-act="sound" data-key="sound" aria-label="Play the meeting"></button>
    ${rail(`<input type="range" id="seek" min="0" max="${sound.duration || 45}" step="0.01" value="${sound.currentTime}" aria-label="Place in the recording" data-key="seek">`)}
    <span class="timecode"><span id="clock">${clock(sound.currentTime)}</span><span id="length"></span></span>
    <button data-act="speed" data-key="speed" aria-label="Change playback speed">${sound.playbackRate}×</button>
  </div>` : `<div class="nosound">${audioError ? 'Recording unavailable. You can still review the transcript.' : 'Transcript only'} ${sample() ? '' : '<button class="link" data-act="record" data-key="record">Add recording</button>'}</div>`;

  const lineTop = (line, box) => line.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
  const follow = () => {
    const t = sound.currentTime;
    if (until != null && t >= until) hush();
    const seek = view.querySelector('#seek');
    if (!seek) return;
    if (Number.isFinite(sound.duration)) seek.max = sound.duration;
    seek.value = t;
    view.querySelector('#clock').textContent = clock(t);
    view.querySelector('#length').textContent = Number.isFinite(sound.duration) ? ' / ' + clock(sound.duration) : '';
    const offset = Math.min(1, t / (+seek.max || 1)).toFixed(3);
    view.querySelectorAll('#heard-time stop').forEach(stop => stop.setAttribute('offset', offset));
    seek.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(+seek.max));
    view.querySelector('.player').classList.toggle('on', !sound.paused);
    view.querySelector('.go').setAttribute('aria-label', sound.paused ? 'Play the meeting' : 'Pause the meeting');
    const preview = view.querySelector('[data-act=hear]');
    if (preview) {
      const playing = !sound.paused && until != null;
      preview.classList.toggle('playing', playing);
      preview.setAttribute('aria-label', playing ? 'Pause excerpt' : 'Hear what was said');
    }
    let i = -1;
    for (let k = 0; k < cues.length; k++) {
      const span = cues[k];
      if (span && span[0] <= t + 0.01 && t < span[1] && (i < 0 || cues[i][0] < span[0])) i = k;
    }
    if (i === now) return;
    now = i;
    view.querySelector('.line.now')?.classList.remove('now');
    const line = view.querySelector('.line[data-i="' + i + '"]'), box = view.querySelector('.script');
    if (line) {
      line.classList.add('now');
      if (!sound.paused) {
        const y = lineTop(line, box);
        if (y < box.scrollTop || y + line.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = y - 48;
      }
    }
  };
  for (const k of ['timeupdate', 'play', 'pause', 'ended', 'loadedmetadata', 'seeked']) sound.addEventListener(k, follow);
  sound.addEventListener('loadedmetadata', () => {
    // A local file may be shorter than its captions. Remove unavailable play
    // controls after the browser discovers its duration, even on a slow load.
    if (own && !form && cues.some(c => c && c[0] >= sound.duration)) draw(null, false);
  });
  sound.addEventListener('error', () => {
    if (!sound.error || !sound.hasAttribute('src') || Kit.flags.touring) return;
    audioError = true;
    if (!form) draw(null, false);
  });
  let ticking = 0;
  sound.addEventListener('play', () => {
    cancelAnimationFrame(ticking);
    const tick = () => { follow(); if (!sound.paused) ticking = requestAnimationFrame(tick); };
    tick();
  });
  document.addEventListener('demohold', hush);

  const paste = () => `<div class="import-panel">
    <p class="privacy">${icon('lock')} Your files stay on this device. Choose Save meeting to keep a copy.</p>
    <div class="paste">
      <div><label for="notes">Meeting notes</label><p class="sub">One claim per line · TXT or Markdown</p>
        <textarea id="notes" data-key="notes" autocomplete="off" spellcheck="false" placeholder="The delivery is confirmed for Monday.">${esc(form.notes)}</textarea>
        <button class="link" data-act="open" data-for="notes" data-key="f1">Open notes file</button></div>
      <div><label for="script">Transcript</label><p class="sub">Include timestamps to link audio · TXT, VTT or SRT</p>
        <textarea id="script" class="t" data-key="script" autocomplete="off" spellcheck="false" placeholder="[00:14] Sam: We could deliver Monday if the parts arrive.">${esc(form.script)}</textarea>
        <button class="link" data-act="open" data-for="script" data-key="f2">Open transcript file</button></div>
    </div>
    <div class="attachment"><button class="secondary" data-act="record" data-key="record">${icon('wave')} ${form.file ? 'Replace recording' : 'Add recording'}</button>
      ${form.file ? `<span>${esc(form.file.name)}</span><button class="link" data-act="detach">Remove file</button>` : '<span class="sub">Optional · For playback with existing text</span>'}
    </div>
    <div class="acts"><button class="btn" data-act="check" data-key="check">Check notes</button><button data-act="return">Cancel</button></div>
  </div>`;

  const lines = (hit, near, upto) => result.rows.slice(0, upto).map(row => {
    const tap = playable(row), time = stamp(row), speaker = result.voices ? P.speaker(row) : row.speaker || 'Transcript';
    const color = result.people.indexOf(row.speaker) % 5;
    const init = speaker.split(/\s+/).slice(0, 2).map(s => s[0]).join('');
    return `<div class="line${hit.has(row.i) ? ' hit' : near.has(row.i) ? ' near' : ''}${row.i === now ? ' now' : ''}${tap ? ' tap' : ''}" data-i="${row.i}">
      <span class="avatar speaker-${color}" aria-hidden="true">${esc(init)}</span>
      <span class="speech"><span class="speaker">${result.voices ? `<button class="who rename-line" data-act="line" data-n="${row.i}" data-key="line${row.i}" aria-label="Change speaker for ${esc(time)}, ${esc(speaker)}">${esc(speaker)} ${icon('pencil')}</button>` : `<span class="who">${esc(speaker)}</span>`}
        ${tap ? `<button class="time" data-act="from" data-n="${row.i}" data-key="from-${row.i}" aria-label="Play ${esc(speaker)} from ${esc(time)}">${esc(time)}</button>` : `<time>${esc(time)}</time>`}
      </span>${esc(row.text)}${linking ? `<button class="jump attach" data-act="attach" data-n="${row.i}">${icon('plus')} Link this line</button>` : ''}</span></div>`;
  }).join('');

  /* The demo shows the meeting before any notes are checked. */
  const live = () => `<div class="sheet"><div><h2>${stage.notes ? 'Notes from the AI notetaker' : 'Meeting in progress'}</h2>${stage.notes ? result.notes.map(n => `<div class="claim"><p class="raw">${esc(n.note)}</p></div>`).join('') : '<p class="sub" style="margin-top:8px">The notes show up when the meeting ends.</p>'}</div><div class="heard">${player()}${bookmarks()}<div class="script" id="script" role="region" aria-label="Transcript" tabindex="0">${lines(new Set(), new Set(), stage.rows)}</div></div></div>`;
  const findBar = () => `<div class="find-line" role="search" aria-label="Transcript">
    ${icon("search")}<input id="findLine" type="search" placeholder="Search transcript" spellcheck="false" aria-label="Search transcript" autocomplete="off" maxlength="200">
    <output id="matches" for="findLine" aria-live="polite"></output>
    <button type="button" data-shift="-1" aria-label="Previous match" disabled>↑</button>
    <button type="button" data-shift="1" aria-label="Next match" disabled>↓</button>
  </div>`;

  const findLine = (delta = 0, restoring = false) => {
    const field = view.querySelector('#findLine'), box = view.querySelector('.script');
    const query = field.value.trim().toLowerCase();
    const all = [...box.querySelectorAll('.line')];
    const hits = all.filter(line => {
      const r = result.rows[+line.dataset.i];
      const match = !!query && (r.speaker + ' ' + r.text).toLowerCase().includes(query);
      line.classList.toggle('search-hit', match);
      return match;
    });
    const previous = box.querySelector('.search-current'), total = hits.length;
    const index = restoring && total ? Math.min(search.index, total - 1) : delta && total ? (hits.indexOf(previous) + delta + total) % total : 0;
    search = { query: field.value, index };
    previous?.classList.remove('search-current');
    view.querySelector('#matches').textContent = !query ? '' : total ? (index + 1) + ' of ' + total : 'No matches';
    view.querySelectorAll('[data-shift]').forEach(b => { b.disabled = total < 2; });
    const current = hits[index];
    if (current) {
      current.classList.add('search-current');
      if (!restoring) box.scrollTop = lineTop(current, box) - (box.clientHeight - current.offsetHeight) / 2;
    }
  };
  view.addEventListener('input', e => { if (e.target.id === 'findLine') findLine(); });
  view.addEventListener('keydown', e => {
    if (e.target.id !== 'findLine' || e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); findLine(e.shiftKey ? -1 : 1); }
    if (e.key === 'Escape') { e.preventDefault(); e.target.value = ''; findLine(); }
  });
  view.addEventListener('click', e => {
    const move = e.target.closest('[data-shift]');
    if (move) findLine(+move.dataset.shift);
  });
  const sourceRows = part => {
    if (part.parts) return part.parts.flatMap(sourceRows);
    if (!part.lead) return [];
    return part.rows.filter(r => r.i >= part.lead.i).concat(part.context);
  };
  const sourcesFor = n => {
    const report = assessed(n);
    const parts = report.parts || [report];
    const rows = parts.flatMap(part => part.lead ? sourceRows(part) : [null]);
    return [...new Set(rows)].map(r => r ? { speaker: result.voices ? P.speaker(r) : r.speaker, time: stamp(r), text: r.text, manual: !!act[n.n]?.linked } : {});
  };
  const suggestions = [
    'Harbor Point may start Friday if the permit clears.', null,
    'Priya will order 40 yards of mulch for Ocean Ridge.'
  ];
  const why = n => {
    const report = assessed(n), a = act[n.n], row = report.lead, moment = firstCue(n);
    const hint = sample() && !a && suggestions[n.n];
    let explanation = report.flags.map(f => f.text).join(' ') || 'The wording matches. Check the passage for context.';
    if (hint && n.n === 0) explanation = 'Friday depends on the permit. Luis didn’t confirm a start date.';
    if (a?.done === 'removed') return `<div class="why"><p>Excluded from your summary.</p><div class="acts"><button data-act="undo" data-key="undo">${icon('undo')} Undo removal</button></div></div>`;
    if (a?.linked) explanation = 'You linked this passage. The wording still needs a check.';
    if (n.generated && !a && !report.flags.length) {
      explanation = report.rows.some(r => r.uncertain) ? 'Some words are uncertain. Listen before confirming.' :
        'Listen to the passage and confirm the wording or edit this draft.';
    }
    if (a?.done === 'confirmed') explanation = 'You confirmed this note against the source.';
    const rows = sourcesFor(n).filter(r => r.text);
    const original = report.parts?.find(part => part.lead)?.rows[0] || report.rows[0];
    const context = moment !== null && playable(original) && original.i < row.i;
    const quote = row ? `<div class="passage">
      <div class="passage-head">
        ${moment !== null ? `<button data-act="hear" data-key="hear" aria-label="Hear what was said">${icon('play')}${icon('pause')}</button>` : icon('quote')}
        ${result.voices ? `<button class="jump change-voice" data-act="line" data-n="${row.i}" aria-label="Change speaker, ${esc(P.speaker(row))}">${esc(P.speaker(row))} ${icon('pencil')}</button>` : row.speaker || moment === null ? `<strong>${esc(row.speaker || 'Transcript')}</strong>` : ''}
        ${moment !== null ? `<span class="moment" id="moment">Said at ${clock(moment)}</span>` : `<time>${esc(stamp(row))}</time>`}
        <button class="jump" data-act="source" data-n="${row.i}" title="Show in transcript">Transcript ${icon('down')}</button>
      </div>
      ${rows.map((r,i) => `<blockquote>${i ? `<b>${esc([r.speaker,r.time].filter(Boolean).join(' · '))}</b> ` : ''}“${esc(r.text)}”</blockquote>`).join('')}
      ${context ? `<button class="context-cue" data-act="context">Earlier context · ${stamp(original)}</button>` : ''}
    </div>` : '<button class="jump find-source" data-act="search">Find a passage to link</button>';
    return `<div class="why">
      <p class="finding">${esc(explanation)}</p>${quote}
      ${P && n.kind==='Action' && !editing ? P.responsibility(n,report) : ''}
      ${library && !editing ? window.PolishLibrary.controls(n) : ''}
      ${a?.linked && !editing && a.done !== 'linked' ? '<button class="jump" data-act="unlink">Unlink passage</button>' : ''}
      ${editing ? `<div class="editor">
        <div class="row"><label for="edit">Edit note</label>${hint ? '<button class="jump" data-act="suggest">Use sample correction</button>' : ''}</div>
        <textarea id="edit" rows="3" data-key="edit" autocomplete="off" spellcheck="false">${esc(drafts.get(n.n) ?? textOf(n))}</textarea>
        <p role="status" class="sub" id="feedback">Save to recheck this wording and update its sources.</p>
        <div class="acts"><button class="btn" data-act="save" data-key="save">${icon('check')} Save edit</button><button data-act="cancel">Discard edit</button></div>
      </div>` : `<div class="acts">
        ${n.generated && !a && n.status === 'found' ? `<button class="btn" data-act="confirm" data-key="confirm">${icon('check')} Confirm</button>` : ''}
        <button class="${n.generated && !a && n.status === 'found' ? 'secondary' : 'btn'}" data-act="edit" data-key="editBtn">${icon('pencil')} Edit note</button>
        ${a ? `<button data-act="undo" data-key="undo">${icon('undo')} Undo</button>` : n.status === 'found' ? '' : '<button data-act="keep" data-key="keep" title="Keep the note with a [check] marker">Keep as written</button>'}
        <button class="danger" data-act="remove" data-key="remove" title="Remove note" aria-label="Remove note">${icon('remove')}</button>
      </div>`}
    </div>`;
  };
  const claim = n => {
    const a = act[n.n], chosen = n.n === on;
    const state = drafts.has(n.n) ? 'Draft' : a ? { edited:'Edited', kept:'Kept', linked:'Linked', confirmed:'Confirmed', removed:'Removed' }[a.done] : n.generated ? 'Review' : names[n.status];
    const tone = a ? unresolved(n) ? 'review' : 'done' : n.generated ? 'review' : n.status;
    return `<div class="claim${a?.done === 'removed' ? ' removed' : ''}${chosen ? ' current-note' : ''}" data-on="${chosen}">
      <button data-act="pick" data-n="${n.n}" data-key="n${n.n}" aria-expanded="${chosen}"${chosen && firstCue(n) !== null && a?.done !== 'removed' ? ' aria-describedby="moment"' : ''}>
        <span>${(n.generated || (P && n.kind==='Action')) && !a?.text ? `<small class="auto-kind">${esc(n.kind)}${taskLabel(n) ? ' · ' + esc(taskLabel(n)) : n.highlight ? ' · Highlight' : ''}</small>` : ''}${a?.done === 'edited' ? `<del>${esc(n.note)}</del><ins>${esc(a.text)}</ins>` : esc(textOf(n))}</span>
        <span class="pill ${tone}">${icon(tone === 'found' ? 'check' : tone === 'done' ? 'pencil' : 'alert')}${state}</span>
      </button>${chosen ? why(n) : ''}</div>`;
  };
  const summaryItems = () => result.notes.filter(n => act[n.n]?.done !== 'removed').map(n => ({
    text: textOf(n), responsibility: taskLabel(n), n: n.n, check: unresolved(n), sources: sourcesFor(n),
    status: ({ edited: 'revised', kept: 'kept' })[act[n.n]?.done] || (unresolved(n) ? 'pending' : 'matched')
  })).concat(extra.map(i => {
    const r = result.missed[i];
    return { text: L.asNote(r), addition: i, status: 'added', sources: [{ speaker:r.speaker, time:stamp(r), text:r.text }] };
  }));
  const summary = left => {
    const items = summaryItems(), disabled = !items.length || drafts.size || editing;
    return `<section class="final" aria-label="Meeting summary" tabindex="-1" data-key="summary">
      <header><h2>Notes to send</h2><button class="jump" data-act="resume">Back to review ${icon('up')}</button></header>
      <p class="sub">${drafts.size || editing ? 'Save or discard open drafts before exporting.' : left ? plural(left,'note') + ' marked [check]. These warnings stay in the exported text.' : 'No outstanding flags. Read through the notes before sharing.'}</p>
      <ul>${items.map(item => {
        const source = item.sources[0], label = source?.text ? [source.speaker,source.time].filter(Boolean).join(' · ') || 'Transcript' : 'No source';
        return `<li class="${item.status}">${item.responsibility ? `<small class="auto-kind">${esc(item.responsibility)}</small>` : ''}${esc(item.text)}${item.check ? ' <b>[check]</b>' : ''}
          <div>${item.status === 'added' ? `<button class="jump" data-act="source" data-n="${result.missed[item.addition].i}">${esc(label)}</button><button class="link" data-act="unadd" data-n="${item.addition}">Undo addition</button>`
            : `<button type="button" class="jump ${item.check ? 'check-again' : ''}" data-act="revisit" data-n="${item.n}" aria-label="Review note ${item.n + 1}, ${esc(label)}">${icon('quote')}${esc(label)}${item.sources.length > 1 ? ' +' + (item.sources.length - 1) : ''}</button>`}</div></li>`;
      }).join('')}</ul>${items.length ? '' : '<p>No notes selected. Undo a removal to restore it.</p>'}
      <div class="exports">${window.PolishTeam&&!Kit.flags.touring?`<button class="secondary" data-team-review ${disabled?'disabled':''}>Share &amp; follow up</button>`:''}${result.generated ? '<button class="secondary" data-act="vtt">Save transcript</button>' : ''}<label><input type="checkbox" id="sources" ${withSources ? 'checked' : ''}> Include source quotes</label>
        <button class="btn" data-act="copy" data-key="copy" ${disabled ? 'disabled' : ''}>${icon('copy')} Copy notes</button>
        <button class="secondary" data-act="download" ${disabled ? 'disabled' : ''}>${icon('download')} Save .txt</button>
      </div></section>`;
  };
  const review = () => {
    if (stage) return live();
    const n = result.notes[on], report = assessed(n);
    const hit = new Set(sourceRows(report).map(r => r.i)), near = new Set(report.rows.map(r => r.i));
    const left = result.notes.filter(unresolved).length;
    const missed = result.missed.map((r,i) => ({ r,i })).filter(x => !extra.includes(x.i));
    const filters = [['all','All',result.notes.length],['check','To check',left]];
    if (drafts.size) filters.push(['drafts','Drafts',drafts.size]);
    const actions = result.voices ? tasks() : [];
    const owners = [...new Set(actions.map(x=>x.owner.name))].sort();
    const taskFilters = result.voices && filter === 'Action' && actions.length ? `<div class="task-filters">
      <label for="byOwner">Owner</label><select id="byOwner" data-key="byOwner">
        <option value="all">All actions (${actions.length})</option>
        ${owners.map((name,i)=>`<option value="${i}" ${result.byOwner===name?'selected':''}>${esc(name||'Unassigned')} (${actions.filter(x=>x.owner.name===name).length})</option>`).join('')}
      </select></div>` : '';
    const types = result.generated ? [...new Set(result.notes.map(note => note.kind))].filter(k => k !== 'Action' || !result.voices || actions.length) : [];
    const byType = types.length > 1 ? `<select id="kindFilter" data-key="kind" aria-label="Filter by note type">
      <option value="all">Note type</option>${types.map(kind => `<option value="${esc(kind)}" ${filter === kind ? 'selected' : ''}>${esc(kind)} (${kind==='Action' && result.voices ? actions.length : result.notes.filter(n => n.kind === kind).length})</option>`).join('')}</select>` : '';
    const excerpts = result.notes.some(note => note.kind === 'Excerpt');
    const notice = result.generated ? `<div class="generated-info">${icon('wave')}<span><strong>${excerpts ? 'Transcript excerpts included' : 'AI draft'}</strong> ${excerpts ? 'Some passages could not be summarized. Excerpts use the spoken words.' : result.voices && !result.voiceAvailable ? 'Voice model unavailable. Label passages manually.' : 'Check speaker labels and suggested owners against the audio.'}</span><button class="jump" data-act="vtt">${icon('download')} Transcript</button></div>` : '';
    const people = result.voices ? P.toolbar(result,actions,left,filter,drafts.size || editing) : '';
    return notice + people + `<div class="sheet">
      <div class="notes-panel">
        <div class="section-head"><h2>${icon('note')} Meeting notes</h2>
          ${left ? `<button class="jump" data-act="next">Next flag ${icon('down')}</button>` : `<button class="jump" data-act="summary">See summary ${icon('down')}</button>`}
        </div>
        <div class="note-filters" role="group" aria-label="Filter meeting notes">${filters.map(([key, name, count]) => `<button data-act="filter" data-filter="${key}" aria-pressed="${key === filter}" data-key="filter-${key}" ${count ? '' : 'disabled'}>${name} <span>${count}</span></button>`).join('')}${byType}</div>${taskFilters}
        ${result.notes.filter(matchesFilter).map(claim).join('')}
        ${missed.length && filter === 'all' ? `<div class="group"><h3>Possible missing actions</h3>${missed.map(({ r,i }) => `<div class="missed">
          <span>${esc(L.asNote(r))}<button class="jump" data-act="source" data-n="${r.i}">${icon('quote')} ${esc(stamp(r) || 'Source')}</button></span>
          <button class="secondary" data-act="add" data-n="${i}" data-key="m${i}">${icon('plus')} Add</button></div>`).join('')}</div>` : ''}
      </div>
      <div class="heard">
        <div class="section-head"><h2>${icon('wave')} Transcript</h2><button class="jump" data-act="resume">Back to note ${icon('up')}</button></div>
        ${player()}${bookmarks()}
        ${linking ? `<p class="link-prompt">Link a line to “${esc(textOf(n))}”</p>` : ''}
        ${Kit.flags.touring ? '' : findBar()}
        <div class="script" id="script" tabindex="0" role="region" aria-label="Transcript">${lines(hit, near)}</div>
      </div>
    </div>${summary(left)}`;
  };

  let feedbackTimer;
  const feedback = () => {
    const el = view.querySelector('#feedback');
    if (!el || !drafts.has(on)) return;
    const text = drafts.get(on).trim();
    if (!text) { el.textContent = 'Write a note or discard the edit.'; return; }
    if (text.length > 3000) { el.textContent = 'Shorten this note to 3,000 characters or fewer.'; return; }
    const checked = L.checkEdit(text, result.rows);
    el.dataset.warning = checked.check;
    el.textContent = checked.check ? 'Draft still needs review. ' + checked.flags[0].text
      : 'Wording matches ' + ([checked.lead?.speaker, checked.lead && stamp(checked.lead)].filter(Boolean).join(' · ') || 'the transcript') + '. Save to update the citation.';
  };
  const draw = (key, scroll = true) => {
    clearTimeout(feedbackTimer);
    const top = view.querySelector('.script')?.scrollTop || 0;
    Kit.draw(view, form ? paste() : review(), key);
    library?.sync();
    const list = view.querySelector('.script');
    if (!list) return;
    list.scrollTop = top;
    if (search.query && view.querySelector('#findLine')) {
      view.querySelector('#findLine').value = search.query;
      findLine(0, true);
    }
    if (heard()) follow();
    const hit = scroll && list.querySelector('.hit');
    if (hit) {
      const previous = hit.previousElementSibling;
      const leadIn = previous && previous.offsetHeight + hit.offsetHeight < list.clientHeight ? previous.offsetHeight : 0;
      list.scrollTop = lineTop(hit, list) - leadIn - 6;
    }
    if (editing) feedback();
  };
  const reveal = (element, force = false) => {
    if (!element || Kit.flags.touring) return;
    const box = element.getBoundingClientRect();
    const inset = matchMedia('(max-width:860px)').matches ? 82 : 12;
    if (force || box.top < inset || box.bottom > innerHeight - 12) element.scrollIntoView({ block:'start', behavior:'instant' });
  };
  const goTo = element => {
    if (!element) return;
    element.focus({ preventScroll:true });
    reveal(element, true);
  };
  const choose = (index, force = false) => {
    linking = false;
    if (index !== on) until = null;
    on = index;
    if (!matchesFilter(result.notes[on])) filter = 'all';
    editing = drafts.has(on);
    cueNote(result.notes[on]);
    draw('n' + on);
    reveal(view.querySelector('.current-note'), force);
  };
  const finish = (n, value) => {
    drafts.delete(n.n);
    act[n.n] = value;
    const eligible = x => pending(x) && (filter !== 'Action' || matchesFilter(x));
    const next = result.notes.find(x => x.n > n.n && eligible(x)) || result.notes.find(eligible);
    choose(next?.n ?? n.n);
  };
  const discard = () => {
    drafts.delete(on);
    editing = false;
    if (!matchesFilter(result.notes[on])) filter = 'all';
    draw('editBtn', false);
  };
  const showSource = i => {
    const row = view.querySelector('.line[data-i="' + i + '"]'), box = view.querySelector('.script');
    if (!row || !box) return;
    if (playable(result.rows[i]) && sound.paused) sound.currentTime = cues[i][0];
    view.querySelector('.line.inspected')?.classList.remove('inspected');
    row.classList.add('inspected');
    box.scrollTop = lineTop(row, box) - 42;
    box.focus({preventScroll:true});
    reveal(view.querySelector('.heard .section-head'), true);
    follow();
  };
  const back = () => {
    if (Kit.flags.touring || form) return;
    if (editing || drafts.size) {
      const draft = editing ? on : drafts.keys().next().value;
      choose(draft);
      editing = true;
      draw('edit', false);
      reveal(view.querySelector('#edit'));
      Kit.say('Save or discard this draft before changing meetings.');
      return;
    }
    hush(); linking = false;
    form = { notes: sample() ? '' : notes, script: sample() ? '' : script, file: own?.file };
    label(); draw('notes');
    if (document.getElementById('app').getBoundingClientRect().top < 0) reveal(document.getElementById('app'), true);
  };
  const check = () => {
    const claimField = view.querySelector('#notes'), transcriptField = view.querySelector('#script');
    const issue = (field, message) => { Kit.fieldIssue(field, message); field.focus(); };
    if (form.notes.length > 30000) return issue(claimField, 'Check up to 30,000 characters at a time.');
    if (form.script.length > 300000) return issue(transcriptField, 'Split the transcript into sections of up to 300,000 characters.');
    const parsed = result.generated && form.notes === notes ? result.notes.map(n => n.note) : L.parseNotes(form.notes);
    const rows = L.parseTranscript(form.script);
    if (!parsed.length) return issue(claimField, 'Add at least one note to check.');
    if (!rows.length) return issue(transcriptField, 'Add a transcript with spoken lines.');
    if (parsed.length > 200) return issue(claimField, 'Check up to 200 notes and 30,000 characters at a time.');
    if (rows.length > 3000) return issue(transcriptField, 'Split this transcript into sections of up to 3,000 sentences and 300,000 characters.');
    const sameGenerated = result.generated && form.notes === notes && form.script === script && form.file === own?.file;
    if (sameGenerated) { form = null; label(); choose(on); return; }
    const checked = L.check(parsed, rows);
    if (result.generated) {
      checked.generated = true;
      checked.voices = !!result.voices && rows.every(r=>r.time && r.end) && form.script.trimStart().startsWith('WEBVTT');
      checked.voiceAvailable = result.voiceAvailable;
      for (const note of checked.notes) {
        note.generated = true;
        note.kind = 'Rechecked';
        if (!checked.voices || form.file !== own?.file) continue;
        const original = result.notes[note.n];
        if (!original || original.note !== note.note) continue;
        const same = r => rows.find(x=>x.time.replace(/\.0+$/,'')===r.time.replace(/\.0+$/,'') &&
          x.end.replace(/\.0+$/,'')===r.end.replace(/\.0+$/,'') && x.speaker===r.speaker && x.text===r.text);
        // Keep separate assignment and acceptance quotes when an unrelated
        // caption changes. Never carry an owner onto a changed source.
        const cited = original.rows.map(same);
        if (!cited.length || !cited.every(Boolean) || !original.lead || !same(original.lead)) continue;
        Object.assign(note, {
          rows:cited, lead:same(original.lead), kind:original.kind, basis:original.basis,
          owner:original.owner, assigned:original.assigned,
          acceptance:original.acceptance && same(original.acceptance)
        });
      }
      const cited = new Set(checked.notes.flatMap(n=>n.rows.map(r=>r.i)));
      checked.missed = checked.missed.filter(r=>!cited.has(r.i));
    }
    notes = form.notes; script = form.script;
    setAudio(form.file);
    form = null;
    recheck(checked);
    if (checked.generated) withSources = true;
    choose(on);
  };
  const selectFile = (accept, fn) => {
    const field = document.createElement('input'), current = form;
    field.type = 'file'; field.accept = accept;
    field.onchange = () => {
      if (field.files[0] && !Kit.flags.touring && current === form) fn(field.files[0]);
    };
    field.click();
  };
  const openText = id => selectFile('.txt,.vtt,.srt,.md,text/plain,text/vtt', async file => {
    const field = view.querySelector('#' + id);
    if (file.size > 2e6) return Kit.fieldIssue(field, 'Choose a text file under 2 MB.');
    try {
      const value = await file.text();
      if (!field.isConnected) return;
      if (value.includes('\0')) return Kit.fieldIssue(field, 'Choose a plain text file saved as UTF-8.');
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles:true }));
    } catch { Kit.fieldIssue(field, 'Could not read this file. Try pasting the text.'); }
  });
  const exportText = () => {
    const items = summaryItems();
    if (window.PolishAudio) for (const item of items) {
      const kind = result.notes[item.n]?.kind;
      if (item.responsibility) item.text = item.responsibility + ' — ' + item.text;
      if (kind && item.status !== 'revised') item.text = '[' + kind + '] ' + item.text;
    }
    const header = result.voices ? 'Review speaker labels and suggested owners against the recording.\n\n' : '';
    return header + L.exportNotes(items, withSources);
  };
  const applyFilter = (value, key) => {
    linking = false;
    filter = value;
    if (key !== 'byOwner') result.byOwner = null;
    let first = result.notes.find(matchesFilter);
    if (!first) { filter = 'all'; first = result.notes[0]; }
    on = first.n; editing = drafts.has(on);
    cueNote(first); draw(key);
  };
  view.addEventListener('change', e => {
    if (e.target.id === 'byOwner') {
      const values = [...new Set(tasks().map(x=>x.owner.name))].sort();
      result.byOwner = e.target.value === 'all' ? null : values[+e.target.value];
      applyFilter('Action','byOwner');
    }
    if (e.target.id === 'kindFilter') applyFilter(e.target.value, 'kind');
  });
  const changePerson = (mode, row, n) => {
    hush();
    P.edit(mode, result, row, n, assessed(n), {
      canPlay:playable, stop:hush,
      play(r) { playFrom(cues[r.i][0], cues[r.i][1] + .18); },
      save(change) {
        if (change.mode === 'unclear') {
          const unclear = result.rows.filter(r=>!r.speaker);
          const r = unclear[(result.nextUnclear || 0) % unclear.length];
          result.nextUnclear = (result.nextUnclear || 0)+1;
          showSource(r.i);
          view.querySelector(`[data-key="line${r.i}"]`)?.focus({preventScroll:true});
          return;
        }
        if (mode === 'owner') {
          if (change.mode === 'restore') delete n.assigned;
          else n.assigned = change.values[0];
        } else {
          const rename = new Map(result.people.map((name,i)=>[name,change.values[i]]));
          const changed = new Set();
          for (const line of result.rows) {
            const next = mode==='line' ? (row===line ? change.values[0] : line.speaker) : rename.get(line.speaker) || '';
            if (next !== line.speaker) {
              changed.add(line);
              line.speaker = next;
              delete line.suggestedName;
            }
          }
          result.people = [...new Set(result.rows.map(r=>r.speaker).filter(Boolean))];
          for (const note of result.notes) {
            if (mode === 'people' && rename.has(note.assigned)) note.assigned = rename.get(note.assigned);
            if (!assessed(note).rows.some(r=>changed.has(r))) continue;
            const d = act[note.n];
            if (d?.done === 'confirmed') delete act[note.n];
            if (d?.done === 'removed' && d.previous?.done === 'confirmed') delete d.previous;
            if (d?.done === 'edited') act[note.n] = { ...L.checkEdit(d.text,result.rows), check:true };
          }
          script = window.PolishAudio.toVtt(result.rows);
        }
        result.byOwner = null;
        draw(mode==='line' ? 'line'+row.i : mode,false);
        Kit.say(mode==='owner' ? 'Action owner updated.' : 'Speaker labels and sources updated.');
      }
    });
  };
  const exportActions = () => {
    if (drafts.size || editing) return;
    const items = tasks().map(({n,owner})=>({
      text:taskLabel(n) + ' — ' + textOf(n), check:unresolved(n) || !owner.name,
      sources:assessed(n) === n ? n.rows.map(r=>({speaker:P.speaker(r), time:stamp(r), text:r.text})) : sourcesFor(n)
    }));
    Kit.download('polish-actions.txt', 'Action items\nSpeaker labels and suggested owners need review.\n\n'+L.exportNotes(items,true),'text/plain;charset=utf-8');
  };
  importButton.addEventListener('click', back);
  summaryButton.addEventListener('click', () => goTo(view.querySelector('.final')));
  view.addEventListener('click', e => {
    const row = e.target.closest('.line.tap'), b = e.target.closest('button[data-act]');
    if (!b) {
      if (row && !String(getSelection())) playFrom(cues[+row.dataset.i][0], null);
      return;
    }
    const n = result.notes[on], i = +b.dataset.n;
    ({
      plan() { library.plan(n,assessed(n)); },
      people() { changePerson('people',null,n); },
      line() { changePerson('line',result.rows[i],n); },
      owner() { changePerson('owner',assessed(n).lead,n); },
      showActions() {
        applyFilter(filter==='Action' ? 'all' : 'Action','actions');
        reveal(view.querySelector('.notes-panel'));
      },
      saveActions:exportActions,
      sound() {
        if (!sound.paused) return hush();
        until = null;
        sound.play().catch(() => Kit.say('This recording can’t be played here.'));
      },
      speed() {
        sound.playbackRate = ({ 1:1.25, 1.25:1.5, 1.5:2, 2:0.75 })[sound.playbackRate] || 1;
        b.textContent = sound.playbackRate + '×';
      },
      from() { playFrom(cues[i][0], null); },
      hear() {
        if (!sound.paused && until != null) return hush();
        const report = assessed(n), part = report.parts?.find(x => x.lead) || report;
        const last = part.rows.at(-1);
        playFrom(firstCue(n), (cues[last.i] || cues[part.lead.i])[1] + (n.generated ? .24 : 0));
      },
      context() {
        const report = assessed(n);
        hush(); showSource((report.parts?.find(part => part.lead) || report).rows[0].i);
      },
      source() { showSource(i); },
      search() {
        if (Kit.flags.touring) return;
        linking = true;
        draw('findLine', false);
        reveal(view.querySelector('.heard .section-head'), true);
      },
      attach() {
        if (!linking) return;
        act[on] = { done:'linked', ...act[on], linked:result.rows[i] };
        choose(on, true);
        Kit.say('Passage linked. The [check] marker stays.');
      },
      unlink() { delete act[on].linked; choose(on); },
      record() {
        if (Kit.flags.touring) return;
        selectFile('audio/*,video/mp4', file => {
          if (form) { form.file = file; draw('check', false); }
          else { setAudio(file); draw('sound', false); }
        });
      },
      detach() { form.file = null; draw('record', false); },
      cue() {
        const original = result.notes[i].lead;
        if (assessed(result.notes[i]).lead?.i !== original.i || act[i]?.done === 'removed') {
          hush(); showSource(original.i); return;
        }
        const start = cues[original.i][0];
        until = null;
        if (heard()) sound.currentTime = start;
        choose(i);
      },
      pick() { choose(i); },
      filter() { applyFilter(b.dataset.filter, 'filter-' + b.dataset.filter); },
      next() {
        const next = result.notes.find(x => x.n > on && unresolved(x)) || result.notes.find(unresolved);
        choose(next.n);
      },
      revisit() { choose(i, true); },
      summary() { goTo(view.querySelector('.final')); },
      resume() { choose(on,true); },
      edit() {
        linking = false; editing = true; draw('edit', false);
        const card = view.querySelector('.current-note');
        reveal(card.offsetHeight + 94 <= innerHeight ? card : view.querySelector('.editor'));
      },
      suggest() {
        const field = view.querySelector('#edit');
        field.value = suggestions[on]; field.dispatchEvent(new Event('input', { bubbles:true })); field.focus();
      },
      cancel() {
        if (!drafts.has(on)) return discard();
        ask({ title:'Discard this draft?', text:'Your changes to this note will be lost. Other notes stay in place.', keep:'Keep editing', replace:'Discard edit' }, discard);
      },
      save() {
        const text = view.querySelector('#edit').value.trim();
        if (!text) return Kit.say('Write the note, or remove it.');
        if (text.length > 3000) return feedback();
        const decision = L.checkEdit(text, result.rows);
        finish(n, decision);
        if (!Kit.flags.touring) Kit.say(decision.check ? 'Edit saved with a [check] marker.' : 'Edit saved. Sources updated.');
      },
      confirm() { finish(n, { done:'confirmed' }); },
      vtt() {
        const timed = script.trimStart().startsWith('WEBVTT');
        Kit.download(timed ? 'polish-transcript.vtt' : 'polish-transcript.txt', script, timed ? 'text/vtt;charset=utf-8' : 'text/plain;charset=utf-8');
      },
      keep() { finish(n, { done:'kept' }); Kit.say('Kept with a [check] marker.'); },
      remove() { finish(n, { done:'removed', previous:act[n.n] }); },
      undo() {
        const previous = act[on].previous;
        if (previous) act[on] = previous;
        else delete act[on];
        choose(on);
      },
      add() { extra.push(i); draw('summary', false); reveal(view.querySelector('.final')); Kit.say('Added to your notes.'); },
      unadd() { extra = extra.filter(x => x !== i); filter = 'all'; draw('m' + i, false); Kit.say('Addition undone.'); },
      copy() { Kit.copyAndSay(exportText(), 'Notes copied.'); },
      download() { Kit.download('polish-notes.txt', exportText(), 'text/plain;charset=utf-8'); },
      check, open() { openText(b.dataset.for); },
      return() {
        const cancel = () => { form = null; label(); draw('n' + on); reveal(view.querySelector('.current-note')); };
        if (form.file !== own?.file || form.notes !== (sample() ? '' : notes) || form.script !== (sample() ? '' : script)) {
          ask({ title:'Discard import changes?', text:'This restores your previous meeting and drops the new input.', keep:'Keep editing', replace:'Discard changes' }, cancel);
        } else cancel();
      }
    })[b.dataset.act]();
  });
  view.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.target.id === 'edit' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault(); view.querySelector('[data-act=save]').click();
    }
    if (e.key !== ' ' || !e.target.matches('[data-act=pick][aria-expanded=true][aria-describedby=moment]')) return;
    e.preventDefault();
    if (!e.repeat) view.querySelector('.player .go').click();
  });
  view.addEventListener('input', e => {
    const field = e.target;
    if (form && ['notes','script'].includes(field.id)) {
      form[field.id] = field.value;
      Kit.fieldIssue(field, '');
    }
    if (field.id === 'edit') {
      const actionDownload = view.querySelector('[data-act=saveActions]');
      if (actionDownload) actionDownload.disabled = true;
      drafts.set(on, field.value);
      view.querySelector('.current-note .pill').textContent = 'Draft';
      view.querySelector('.final .sub').textContent = 'Draft open. Save or discard before exporting.';
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(feedback, 240);
    }
    if (field.id === 'sources') withSources = field.checked;
    if (field.id === 'seek') { until = null; sound.currentTime = +field.value; follow(); }
  });
  const startOver = () => {
    form = null; notes = Samples.notes; script = Samples.transcript;
    setAudio(null); run(); draw(); Kit.say('Back to the sample meeting.');
  };
  document.getElementById('reset').addEventListener('click', () => {
    if (!result.library && !result.notes.some(n=>n.plan) && sample() && !form?.notes && !form?.script && !form?.file && !drafts.size && !Object.keys(act).length && !extra.length) return startOver();
    hush();
    ask({ title:'Erase your meeting?', text:library?'This removes the open review and any unsaved changes. Saved meetings stay in your library.':'This removes your notes, transcript, recording and decisions from this tab. Polish hasn’t saved a copy.', keep:'Keep my meeting', replace:'Erase it' }, startOver);
  });
  setAudio(null); run(); draw();

  const studio = window.PolishAudio?.install({
    sample, importText:back,
    replacing:() => !sample() || Object.keys(act).length > 0 || extra.length > 0 || result.notes.some(n=>n.plan),
    canLeave() {
      if (editing || drafts.size) { back(); return false; }
      hush(); return true;
    },
    openReview(file, data) {
      form = null; notes = data.notes; script = data.script;
      setAudio(file); run(data.result); withSources = true;
      cueNote(result.notes[on]); draw('n' + on);
      window.scrollTo({top:0, behavior:'instant'});
    }
  });
  library=window.PolishLibrary?.install({
    stop:hush, returnToReview:()=>studio?.review(),
    newMeeting(){
      studio?.review(); form=null;notes=Samples.notes;script=Samples.transcript;
      setAudio(null);run();draw();if(studio)document.getElementById('newRecording').click();else back();
    },
    state:()=>({
      notes,script,result,act,extra,on,withSources,file:own?.file,sample:sample(),blocked:!!form,
      editing:editing || !!drafts.size,
      get summary(){return summaryItems();},
      get flags(){return result.notes.filter(unresolved).length;},
      get excerpts(){return result.notes.filter(n=>act[n.n]?.done!=='removed').map(n=>({index:n.n,text:textOf(n)}))
        .concat(extra.map(i=>({line:result.missed[i].i,text:L.asNote(result.missed[i])})));},
      get actions(){return tasks().map(({n,owner})=>{
        const r=assessed(n);
        const sources=r===n?n.rows.map(line=>({speaker:line.speaker,time:stamp(line),text:line.text})):sourcesFor(n);
        return {index:n.n,text:textOf(n),owner:owner.name,override:n.assigned!==undefined,check:unresolved(n),
          time:r.lead?stamp(r.lead):'',quote:sources.filter(x=>x.text).map(x=>
            [x.speaker,x.time,'“'+x.text+'”'].filter(Boolean).join(' · ')).join(' / ')};
      });}
    }),
    redraw(){
      if(!matchesFilter(result.notes[on])) {result.byOwner=null;filter='all';}
      label();draw(null,false);
    },
    open(saved,file,target){
      studio?.review();
      form=null;notes=saved.notes;script=saved.script;
      setAudio(file);run(saved.result);
      act=saved.act;extra=saved.extra;withSources=saved.withSources;
      on=target.note??saved.on;
      if(target.line!=null)on=result.notes.find(n=>n.rows.some(r=>r.i===target.line))?.n??on;
      label();draw('n'+on);
      if(target.line!=null)showSource(target.line);
      else {
        cueNote(result.notes[on]);
        if(target.note!=null) reveal(view.querySelector('.current-note'),true);
        else window.scrollTo({top:0,behavior:'instant'});
      }
    }
  });
  if (window.PolishAudio) label();

  let kept = null;
  const at = n => view.querySelectorAll('.claim')[n];
  Kit.tour({
    relabel() { label(); if (!Kit.flags.touring) draw(); },
    outro: { title:'Review the notes before sharing', text:'Compare the edits with the transcript and look for any remaining check marks.' },
    begin() {
      hush();
      if (!kept) kept = { notes, own, drafts, search, position:sound.currentTime, rate:sound.playbackRate, script, result, form, on, act, extra, editing, cues, filter, withSources, audioError, linking };
      own = form = null; audioError = false;
      sound.src = OURS; notes = Samples.notes; script = Samples.transcript;
      run(); stage = { rows:1, notes:false }; draw(null, false);
    },
    end() {
      ({ notes, script, own, form, on, act, extra, editing, search, drafts, result, cues, filter, withSources, audioError, linking } = kept);
      if (own || sample()) sound.src = own?.url || OURS;
      else { sound.removeAttribute('src'); sound.load(); }
      sound.playbackRate = kept.rate; sound.currentTime = kept.position;
      kept = stage = null; now = -1;
    },

    steps: [
      { title: 'The crew talks it over', text: 'Dana, Priya and Luis run through the week. Each line is written down as they talk.',
        async run(t) {
          /* With sound, the transcript keeps pace with the voices for the first part, then catches up. */
          const loud = t.sound && await sound.play().then(() => true, () => false), show = n => { if (n <= stage.rows) return; stage.rows = n; draw(null, false); const box = view.querySelector('.script'); box.scrollTop = box.scrollHeight; };
          if (loud) while (sound.currentTime < 17.2 && !sound.paused) { show(Samples.cues.filter(c => c[0] <= sound.currentTime + 0.1).length); await t.wait(80); }
          hush(); while (stage.rows < result.rows.length) { show(stage.rows + 1); await t.wait(loud ? 110 : 330); }
        } },
      { title: 'The AI writes the notes', text: 'They look finished. Would you send them to the crew?',
        async run(t) { stage = { rows: result.rows.length, notes: true }; draw(null, false); await t.look('.claim:nth-of-type(1)'); } },
      { title: 'Polish checks every line', text: 'Two notes hold up. Four don’t match what was said, and the transcript shows why.',
        async run(t) { stage = null; draw(); await t.look('.line.hit'); if (t.sound) { await t.click('[data-act=hear]'); await t.wait(5200); } await t.click(() => at(2).querySelector('button')); await t.look('.claim[data-on=true]'); await t.click(() => at(5).querySelector('button')); await t.click(() => at(0).querySelector('button')); } },
      { title: 'You make the call', text: 'Correct two notes, remove two, and add the promises the AI left out.',
        async run(t) {
          await t.click('[data-act=edit]'); await t.type('#edit', 'Harbor Point may start Friday if the permit clears.'); await t.click('[data-act=save]');
          await t.click('[data-act=edit]'); await t.type('#edit', 'Priya will order 40 yards of mulch for Ocean Ridge.'); await t.click('[data-act=save]');
          await t.click('[data-act=remove]'); await t.click('[data-act=remove]'); await t.click('[data-act=add]'); await t.click('[data-act=add]');
        } },
      { title: 'Send notes you trust', text: 'The crew gets what was agreed, and nothing else.', prop: '<div class="sms"><small>Ready to paste</small><p>Harbor Point may start Friday if the permit clears…</p></div>',
        async run(t) { await t.look('.final'); await t.click('[data-act=copy]'); } }
    ]
  });
})();
