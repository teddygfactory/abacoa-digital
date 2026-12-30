(function () {
  'use strict';
  const { esc, plural } = Kit, L = PolishLogic, view = document.getElementById('view');
  let notes = Samples.notes, script = Samples.transcript, result = L.check(notes, script), step = 'review', on = 0, act = {}, extra = [], editing = false, stage = null, cues = Samples.cues, now = -1, until = null;
  /* The recording: ours for the sample, or a file the visitor picks. It plays here and is never uploaded. */
  const OURS = '/assets/products/audio/meeting.mp3', sound = new Audio(); let own = null; sound.preload = 'metadata'; sound.src = OURS;
  const names = { found: 'Found', review: 'Check', missing: 'Not found' };
  const sample = () => notes === Samples.notes && script === Samples.transcript;
  const label = () => { document.getElementById('dataLabel').textContent = Kit.flags.touring ? 'Demo' : sample() ? 'Sample meeting' : 'Your meeting, not saved'; };
  // Only in this open page. The tour receives a separate set of draft edits.
  let drafts = new Map();
  const textOf = n => act[n.n] && act[n.n].text || n.note;
  const settled = n => act[n.n] && act[n.n].done;
  const open = () => result.notes.filter(n => n.status !== 'found' && !settled(n));
  const unresolved = n => {
    const decision = act[n.n];
    if (decision?.done === 'removed') return false;
    return decision?.done === 'edited' ? decision.check : n.status !== 'found';
  };
  const evaluateEdit = decision => {
    const checked = L.check(decision.text, script).notes;
    decision.flags = checked.flatMap(note => note.flags);
    if (!checked.length) decision.flags.push({ text:'Check the edit against the transcript.' });
    decision.check = decision.flags.length > 0;
  };
  const seconds = t => String(t || '').split(':').reduce((n, x) => n * 60 + (parseFloat(x) || 0), 0);
  const run = () => { search = { query: '', index: 0 }; result = L.check(notes, script); hush(); now = -1; cues = sample() ? Samples.cues : result.rows.some(r => r.time) ? result.rows.map((r, i) => { const a = seconds(r.time), later = result.rows.slice(i).find(x => seconds(x.time) > a); return [a, later ? seconds(later.time) : a + 15]; }) : null; act = {}; extra = []; drafts = new Map(); editing = false; on = Math.max(0, result.notes.findIndex(n => n.status !== 'found')); label(); };
  /*
   * Checking the same meeting again keeps what the visitor decided about each note whose wording did not change.
   * "Kept" is an answer to what Polish found, so it also needs the same findings. A different transcript starts clean.
   */
  const recheck = () => {
    const was = result, did = act, added = extra.map(i => was.missed[i]); run();
    const lines = new Set(result.rows.map(r => r.text)); if (was.rows.filter(r => lines.has(r.text)).length * 2 < was.rows.length) return;
    const same = (a, b) => JSON.stringify([a.status, a.flags, a.rows.map(r => r.text)]) === JSON.stringify([b.status, b.flags, b.rows.map(r => r.text)]), left = was.notes.slice();
    for (const n of result.notes) { const i = left.findIndex(o => o.note === n.note); if (i < 0) continue; const [o] = left.splice(i, 1), d = did[o.n]; if (d && (d.done !== 'kept' || same(o, n))) act[n.n] = d; }
    for (const decision of Object.values(act)) if (decision.done === 'edited') evaluateEdit(decision);
    for (const r of added) { const i = result.missed.findIndex((m, k) => m.text === r.text && m.speaker === r.speaker && !extra.includes(k)); if (i >= 0) extra.push(i); }
    const next = open()[0]; if (next) on = next.n;
  };

  const heard = () => sample() || !!own;
  const hush = () => { until = null; sound.pause(); };
  const clock = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
  const playFrom = (a, b) => { sound.currentTime = Math.max(0, a - 0.05); until = b; return sound.play().then(() => true, () => { if (!Kit.flags.touring) Kit.say('Press play again to hear it.'); return false; }); };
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
    if (!sample() || own || Kit.flags.touring) return '';
    return `<div class="wave-cues" role="group" aria-label="Jump to a topic">${['Friday', 'Permit', 'Mulch'].map((label, i) => {
      const time = firstCue(result.notes[i]);
      return time === null ? '' : `<button type="button" data-act="cue" data-n="${i}" data-key="cue${i}" aria-pressed="${on === i}">${label} <small>${clock(time)}</small></button>`;
    }).join('')}</div>`;
  };
  const player = () => heard() ? `<div class="player"><button class="go" data-act="sound" data-key="sound" aria-label="${sound.paused ? 'Play the meeting' : 'Pause the meeting'}"></button>${rail(`<input type="range" id="seek" min="0" max="${sound.duration || 45}" step="0.1" value="${sound.currentTime}" aria-label="Place in the recording" data-key="seek">`)}<span class="num" id="clock">${clock(sound.currentTime)}</span><button class="link" data-act="speed" data-key="speed">${sound.playbackRate}× speed</button></div>` : '<p class="nosound">No recording added. <button class="link" data-act="record" data-key="record">Add one</button></p>';
  /* Keeps the player and the spoken line in step with the sound, without redrawing the page. */
  const lineTop = (line, box) => line.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
  const follow = () => {
    const t = sound.currentTime; if (until != null && t >= until) { until = null; sound.pause(); }
    const seek = document.getElementById('seek'), go = view.querySelector('.go'); if (!seek) return; if (sound.duration) seek.max = sound.duration; seek.value = t; document.getElementById('clock').textContent = clock(t);
    const percent = Math.min(1, t / (+seek.max || 1));
    view.querySelectorAll('#heard-time stop').forEach(stop => {
      const offset = percent.toFixed(3);
      if (stop.getAttribute('offset') !== offset) stop.setAttribute('offset', offset);
    });
    seek.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(+seek.max));
    view.querySelector('.player').classList.toggle('on', !sound.paused); go.setAttribute('aria-label', sound.paused ? 'Play the meeting' : 'Pause the meeting');
    let i = -1; if (cues) for (let k = 0; k < cues.length; k++) if (cues[k][0] <= t + 0.05) i = k; if (i >= 0 && cues[i][1] < t - 1.5) i = -1; if (sound.paused && t === 0) i = -1;
    if (i === now) return; now = i; view.querySelectorAll('.line').forEach(e => e.classList.toggle('now', +e.dataset.i === i));
    const line = view.querySelector('.line.now'), box = view.querySelector('.script'); if (line && !sound.paused) { const y = lineTop(line, box); if (y < box.scrollTop + 70 || y > box.scrollTop + box.clientHeight - 70) box.scrollTop = y - 90; }
  };
  for (const k of ['timeupdate', 'play', 'pause', 'ended', 'loadedmetadata', 'seeked']) sound.addEventListener(k, () => follow());
  let ticking = 0; sound.addEventListener('play', () => { cancelAnimationFrame(ticking); const tick = () => { follow(); if (!sound.paused) ticking = requestAnimationFrame(tick); }; tick(); });
  document.addEventListener('demohold', hush);
  const useOwn = file => { if (own) URL.revokeObjectURL(own.url); own = file ? { url: URL.createObjectURL(file), name: file.name } : null; };

  const paste = () => `<div class="paste"><div><label for="notes">Meeting notes to check</label><textarea id="notes" data-key="notes" style="margin-top:6px">${esc(notes)}</textarea><button class="link" data-act="open" data-for="notes" data-key="f1">Open a text file</button></div>
    <div><label for="script">Transcript</label><textarea id="script" class="t" data-key="script" style="margin-top:6px">${esc(script)}</textarea><button class="link" data-act="open" data-for="script" data-key="f2">Open a .txt, .vtt or .srt file</button></div></div>
    <div class="row" style="margin-top:14px;justify-content:flex-start"><button class="btn" data-act="check" data-key="check">Check the notes</button><button class="btn quiet" data-act="record" data-key="record">${own ? 'Recording: ' + esc(own.name.slice(0, 28)) : 'Add the recording (optional)'}</button><span class="sub">Put each note on its own line. Everything stays in this tab and is gone when you close it.</span></div>`;

  // The sample introduction names the job before Luis gives the condition.
  // Keep the earlier lines available without labeling them as the quote.
  const evidence = n => (sample() && !own && n.n === 0
    ? n.rows.find(row => row.text.includes("if the permit clears")) : null) || n.rows[0];
  const firstCue = n => {
    if (!heard() || !cues || !n.rows.length) return null;
    const row = evidence(n);
    if (!sample() && !row.time) return null;
    return cues[row.i]?.[0] ?? null;
  };
  const noteAtPlayer = n => {
    const row = evidence(n);
    if (Kit.flags.touring || !row || act[n.n]?.done === "removed") return "";
    const time = firstCue(n);
    return `<div class="current-note" aria-live="polite">
      <p><b>Note</b> ${esc(textOf(n))}</p>
      <p><b>${esc(row.speaker || "Transcript")}${time === null ? "" : " · " + clock(time)}</b> “${esc(row.text)}”</p>
    </div>`;
  };
  const claim = n => {
    const moment = firstCue(n);
    const a = act[n.n] || {}, chosen = n.n === on, state = drafts.has(n.n) ? 'Draft' : a.done === 'removed' ? 'Removed' : a.done === 'edited' ? 'Edited' : a.done === 'kept' ? 'Kept' : names[n.status];
    const flags = a.flags || n.flags;
    return `<div class="claim${a.done === 'removed' ? ' removed' : ''}" data-on="${chosen}"><button data-act="pick" data-n="${n.n}" data-key="n${n.n}" aria-expanded="${chosen}"${chosen && moment !== null ? ' aria-describedby="moment"' : ''}><span>${a.done === 'edited' ? `<del>${esc(n.note)}</del> <ins>${esc(a.text)}</ins>` : esc(textOf(n))}</span><span class="pill ${a.done ? 'done' : n.status}">${state}</span></button>
      ${chosen ? `<div class="why">${flags.length ? flags.map(f => `<p>${esc(f.text)}</p>`).join('') : a.done === 'edited' ? '<p>The wording check found a match for the edit. Compare it with the original passage.</p>' : '<p>The highlighted wording matches this note.</p>'}
        ${moment !== null ? `<p class="moment" id="moment">Said at ${clock(moment)}</p><button class="hear" data-act="hear" data-key="hear"><span aria-hidden="true">▶</span> Hear what was said</button>` : ''}
          ${moment !== null && evidence(n) !== n.rows[0] ? `<button class="link context-cue" data-act="context">Earlier context · ${clock(cues[n.rows[0].i][0])}</button>` : ''}
        ${editing ? `<textarea id="edit" rows="3" aria-label="Edit this note" data-key="edit">${esc(drafts.get(n.n) ?? textOf(n))}</textarea><p class="sub">Draft in this tab only. Save the edit to update the summary.</p><div class="acts"><button class="btn" data-act="save" data-key="save">Save the edit</button><button class="link" data-act="cancel">Discard edit</button></div>`
        : a.done ? '<div class="acts"><button class="link" data-act="undo" data-key="undo">Undo</button></div>'
        : `<div class="acts"><button class="link" data-act="edit" data-key="editBtn">Edit</button>${n.status === 'found' ? '' : '<button class="link" data-act="keep" data-key="keep">Keep as written</button>'}<button class="link" data-act="remove" data-key="remove">Remove</button></div>`}</div>` : ''}</div>`;
  };
  const lines = (hit, near, upto) => { let who = ''; return result.rows.slice(0, upto).map(r => { const turn = r.speaker + '|' + r.time, show = turn !== who; who = turn; const tap = heard() && cues; return `<div class="line${hit.has(r.i) ? ' hit' : near.has(r.i) ? ' near' : ''}${r.i === now ? ' now' : ''}${tap ? ' tap' : ''}" data-i="${r.i}">${tap && show ? `<button class="time" data-act="from" data-n="${r.i}" data-key="from-${r.i}" aria-label="Play from ${esc(r.time)}">${esc(r.time)}</button>` : `<time>${show ? esc(r.time) : ''}</time>`}<span>${show && r.speaker ? `<span class="who">${esc(r.speaker)}</span>` : ''}${esc(r.text)}</span></div>`; }).join(''); };
  /* The demo shows the meeting before any notes are checked. */
  const live = () => `<div class="sheet"><div><h2>${stage.notes ? 'Notes from the AI notetaker' : 'Meeting in progress'}</h2>${stage.notes ? result.notes.map(n => `<div class="claim"><p class="raw">${esc(n.note)}</p></div>`).join('') : '<p class="sub" style="margin-top:8px">The notes show up when the meeting ends.</p>'}</div><div class="heard">${player()}<div class="script" id="script" role="region" aria-label="Transcript" tabindex="0">${lines(new Set(), new Set(), stage.rows)}</div></div></div>`;
  const findBar = () => `<div class="find-line" role="search" aria-label="Transcript">
    <input id="findLine" type="search" placeholder="Search transcript" aria-label="Search transcript" autocomplete="off" maxlength="200">
    <output id="matches" for="findLine" aria-live="polite"></output>
    <button type="button" data-shift="-1" aria-label="Previous match" disabled>↑</button>
    <button type="button" data-shift="1" aria-label="Next match" disabled>↓</button>
  </div>`;
  let search = { query: '', index: 0 };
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
  const review = () => {
    if (stage) return live();
    if (!result.notes.length || !result.rows.length) return '<h2>Nothing to check yet</h2><p style="margin:8px 0 14px">Polish needs both the notes and the transcript.</p><button class="btn" data-act="back" data-key="back">Add the text</button>';
    const n = result.notes[on] || result.notes[0], hit = new Set(n.rows.filter(r => r.i >= evidence(n).i).map(r => r.i)), near = new Set(n.context.concat(n.rows).map(r => r.i)), left = result.notes.filter(unresolved).length;
    const missed = result.missed.map((r, i) => ({ r, i })).filter(x => !extra.includes(x.i));
    const included = result.notes.filter(x => !(act[x.n] && act[x.n].done === 'removed'));
    const final = included.map(x => textOf(x) + (unresolved(x) ? ' [check]' : '')).concat(extra.map(i => L.asNote(result.missed[i])));
    return `<div class="sheet"><div><div class="row"><h2>${left ? plural(left, 'note') + ' to check' : 'Every note reviewed'}</h2><button class="link" data-act="back" data-key="back">Use your own meeting</button></div>${result.notes.map(claim).join('')}
      ${missed.length ? `<div class="group"><h3>Promised in the meeting, missing from the notes</h3>${missed.map(({ r, i }) => `<div class="missed"><span>${esc(L.asNote(r))}${r.time ? ` <span class="sub">${esc(r.time)}</span>` : ''}</span><button class="link" data-act="add" data-n="${i}" data-key="m${i}">Add to notes</button></div>`).join('')}</div>` : ''}</div>
      <div class="heard">${player()}${noteAtPlayer(n)}${bookmarks()}${Kit.flags.touring ? '' : findBar()}<div class="script" id="script" tabindex="0" role="region" aria-label="Transcript">${lines(hit, near)}</div></div></div>
      <section class="final" aria-label="Meeting summary"><header>
        <div><span class="summary-label">${sample() ? 'Weekly crew meeting · Sample' : 'Meeting summary'}</span>
        <h2>Notes to send</h2>
        <p class="sub">${drafts.size ? plural(drafts.size, 'draft') + ' still open. Save or discard before copying.' : 'Kept or edited claims without clear support stay marked [check].'}</p></div>
        <span class="status-count">${left ? plural(left,'item') + ' to check' : 'Review complete'}</span>
      </header>
      <ul>${final.map((t,i) => {
        const item = included[i];
        const status = !item ? 'added' : !settled(item) && item.status !== 'found' ? 'pending' :
          act[item.n]?.done === 'edited' ? 'revised' : act[item.n]?.done === 'kept' ? 'kept' : 'matched';
        return `<li class="${status}">${esc(t)}${item && unresolved(item) ? ` <button type="button" class="link check-again" data-act="revisit" data-n="${item.n}">Review note ${item.n + 1}</button>` : !item ? ` <button type="button" class="link" data-act="unadd" data-n="${extra[i - included.length]}">Undo addition</button>` : ''}</li>`;
      }).join('')}</ul>${final.length ? '' : '<p>No notes selected. Undo a removal to restore it.</p>'}<div class="row" style="justify-content:flex-start"><button class="btn" data-act="copy" data-key="copy" ${final.length && !drafts.size && !editing ? '' : 'disabled'}>Copy notes</button>${left ? `<span class="sub">${left === 1 ? 'One note is' : left + ' notes are'} still marked [check].</span>` : ''}</div></section>`;
  };
  const friday = document.getElementById('tryFriday');
  friday.addEventListener('click', () => {
    if (!sample() || step === 'paste') {
      view.querySelector('#notes, [data-on=true] button, [data-act=back]')?.focus();
      return;
    }
    const first = view.querySelector('[data-key=n0]');
    if (!first) return;
    first.click();
    view.querySelector('[data-key=n0]').focus({ preventScroll:true });
    view.querySelector('.claim').scrollIntoView({ block:'start', behavior:'instant' });
  });
  const draw = (key, scroll) => {
    friday.textContent = sample() && step !== 'paste' ? 'Check Friday’s date' : 'Return to meeting';
    const box = document.querySelector('.script'), top = box ? box.scrollTop : 0;
    Kit.draw(view, step === 'paste' ? paste() : review(), key);
    const list = document.querySelector('.script'); if (!list) return; list.scrollTop = top; if (heard()) view.querySelector('.player').classList.toggle('on', !sound.paused);
    if (search.query && view.querySelector('#findLine')) {
      view.querySelector('#findLine').value = search.query;
      findLine(0, true);
    }
    if (heard()) follow();
    const hit = scroll !== false && list.querySelector('.hit'); if (hit) list.scrollTop = lineTop(hit, list) - 60;
  };
  const finish = (n, value) => {
    drafts.delete(n.n);
    if (value.done === 'edited') evaluateEdit(value);
    act[n.n] = value; editing = false; const next = result.notes.find(x => x.n > n.n && x.status !== 'found' && !settled(x)) || open()[0];
    if (next) on = next.n;
    editing = drafts.has(on); draw('n' + on);
  };
  view.addEventListener('click', e => {
    const row = e.target.closest('.line.tap'), b = e.target.closest('button[data-act]');
    if (!b) { if (row && !String(getSelection())) playFrom(cues[+row.dataset.i][0], null); return; }
    const n = result.notes[on];
    if (b.dataset.act === 'back' && (editing || drafts.size)) {
      if (!editing) { on = drafts.keys().next().value; editing = true; draw('edit'); }
      Kit.say('Save or discard this draft before changing meetings.');
      view.querySelector('#edit')?.focus();
      return;
    }
    ({
      sound() { if (sound.paused) { until = null; sound.play().catch(() => Kit.say('This recording can’t be played here.')); } else hush(); },
      speed() { sound.playbackRate = { 1: 1.25, 1.25: 1.5, 1.5: 1 }[sound.playbackRate] || 1; b.textContent = sound.playbackRate + '× speed'; }, from() { playFrom(cues[+b.dataset.n][0], null); },
      hear() { const a = n.rows.map(r => r.i); playFrom(firstCue(n), cues[a[a.length - 1]][1] + 0.12); },
      context() {
        hush(); sound.currentTime = cues[n.rows[0].i][0]; follow();
        const box = view.querySelector(".script"), row = box.querySelector(".line.now");
        if (row) box.scrollTop = lineTop(row, box) - 32;
      },
      record() { const f = document.createElement('input'); f.type = 'file'; f.accept = 'audio/*,video/mp4'; f.onchange = () => { if (!f.files[0]) return; if (step === 'paste') { notes = document.getElementById('notes').value; script = document.getElementById('script').value; } useOwn(f.files[0]); hush(); sound.src = own.url; draw(step === 'paste' ? 'check' : 'sound', false); }; f.click(); },
      cue() {
        on = +b.dataset.n;
        editing = drafts.has(on);
        until = null;
        sound.currentTime = firstCue(result.notes[on]);
        draw('cue' + on);
        follow();
      },
      pick() {
        on = +b.dataset.n; editing = drafts.has(on);
        const start = firstCue(result.notes[on]);
        if (start !== null && sound.paused && !Kit.flags.touring) {
          until = null;
          sound.currentTime = start;
        }
        draw('n' + on);
        follow();
      },
      revisit() {
        on = +b.dataset.n; editing = drafts.has(on);
        const cue = firstCue(result.notes[on]);
        if (sound.paused && cue !== null) sound.currentTime = cue;
        draw('n' + on);
        view.querySelector('.claim[data-on=true]').scrollIntoView({ block:'center', behavior:'instant' });
      },
      edit() { editing = true; draw('edit', false); },
      cancel() {
        const discard = () => { drafts.delete(on); editing = false; draw('editBtn', false); };
        if (!drafts.has(on)) return discard();
        ask({ title:'Discard this draft?', text:'Your changes to this note will be lost. Other notes stay in place.', keep:'Keep editing', replace:'Discard edit' }, discard);
      },
      save() { const t = document.getElementById('edit').value.trim(); if (!t) return Kit.say('Write the note, or remove it.'); finish(n, { done: 'edited', text: t }); },
      keep() { finish(n, { done: 'kept' }); }, remove() { finish(n, { done: 'removed' }); }, undo() { delete act[n.n]; draw('n' + on, false); },
      add() { extra.push(+b.dataset.n); draw('copy', false); Kit.say('Added to your notes.'); },
      unadd() { extra = extra.filter(i => i !== +b.dataset.n); draw('m' + b.dataset.n, false); Kit.say('Addition undone.'); },
      copy() { Kit.copyAndSay([...view.querySelectorAll('.final li')].map(x => '- ' + x.firstChild.textContent).join('\n'), 'Notes copied.'); },
      back() { step = 'paste'; hush(); if (sample()) { notes = ''; script = ''; } draw('notes'); label(); },
      check() { notes = document.getElementById('notes').value; script = document.getElementById('script').value; if (!notes.trim() || !script.trim()) return Kit.say('Add both the notes and the transcript.'); step = 'review'; if (!own || sample()) sound.src = OURS; else if (sound.src !== own.url) sound.src = own.url; recheck(); draw('n' + on); },
      open() {
        const f = document.createElement('input'); f.type = 'file'; f.accept = '.txt,.vtt,.srt,.md,text/plain,text/vtt';
        f.onchange = async () => { if (!f.files[0]) return; if (f.files[0].size > 2e6) return Kit.say('That file is too big for this prototype.'); document.getElementById(b.dataset.for).value = await f.files[0].text(); };
        f.click();
      }
    })[b.dataset.act]();
  });
  // Once Enter has selected a matched note, Space controls the recording.
  view.addEventListener('keydown', e => {
    if (e.key !== ' ' || !e.target.matches('[data-act=pick][aria-expanded=true][aria-describedby=moment]')) return;
    e.preventDefault();
    if (!e.repeat) view.querySelector('.player .go').click();
  });
  view.addEventListener('input', e => {
    if (e.target.id === 'edit') {
      drafts.set(on, e.target.value);
      view.querySelector('.claim[data-on=true] .pill').textContent = 'Draft';
      view.querySelector('.final .sub').textContent = 'Draft open. Save or discard before copying.';
    }
    if (e.target.id === 'seek') { until = null; sound.currentTime = +e.target.value; follow(); } });
  const ask = Kit.asker('erase');
  const mine = () => { const typed = step === 'paste' ? [...view.querySelectorAll('textarea')].map(t => t.value).join('') : sample() ? '' : notes + script; return !!own || !!typed.trim() || drafts.size || Object.keys(act).length || extra.length; };
  const startOver = () => { useOwn(null); sound.src = OURS; notes = Samples.notes; script = Samples.transcript; step = 'review'; run(); draw(); Kit.say('Back to the sample meeting.'); };
  document.getElementById('reset').addEventListener('click', () => {
    if (!mine()) return startOver();
    hush(); ask({ title: 'Erase your meeting?', text: 'This removes your notes, transcript, recording and decisions from this tab. Polish hasn’t saved a copy.', keep: 'Keep my meeting', replace: 'Erase it' }, startOver);
  });
  run(); draw();

  let kept = null;
  const at = n => view.querySelectorAll('.claim')[n];
  Kit.tour({
    relabel: label,
    outro: { title: 'Review the notes before sharing', text: 'Compare the edits with the transcript and look for any remaining check marks.' },
    begin() { hush(); if (!kept) {
      if (step === 'paste') {
        notes = view.querySelector('#notes').value;
        script = view.querySelector('#script').value;
      }
      kept = { notes, own, drafts, search, src: sound.src, position: sound.currentTime, script, result, step, on, act, extra, editing }; sound.src = OURS; } own = null; notes = Samples.notes; script = Samples.transcript; step = 'review'; run(); stage = { rows: 1, notes: false }; draw(null, false); },
    end() { const was = kept, still = was.notes === Samples.notes && was.script === Samples.transcript; ({ notes, script, own } = was); run(); ({ step, on, act, extra, editing, search, drafts, result } = was); if (!still || own) sound.src = was.src; sound.currentTime = was.position; kept = stage = null; now = -1; label(); draw(); },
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
