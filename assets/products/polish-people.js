/* Recording review only. A voice belongs to this meeting, never to a saved profile. */
(function () {
  'use strict';
  const { esc, plural } = Kit;
  const initials = name => name.split(/\s+/).slice(0,2).map(s => s[0]).join('').toUpperCase();
  const avatar = (name,i) => `<span class="avatar speaker-${i%5}" aria-hidden="true">${esc(initials(name))}</span>`;
  const groups = result => result.people.map((name,i) => {
    const lines = result.rows.filter(r => r.speaker === name);
    const intro = lines.find(r => r.suggestedName && /\bmy name is\b|^(hi|hello)[,! ]+i(['’]m| am) /i.test(r.text));
    const sample = intro || lines.find(r => r.text.length >= 30) || lines[0];
    return { name, i, lines, sample, intro };
  });
  const speaker = r => r.speaker || 'Unclear';
  const owner = (note,report) => {
    if (note.kind !== 'Action') return null;
    if (note.assigned !== undefined) return {name:note.assigned, label:note.assigned ? 'Reviewer assignment' : 'Left unassigned'};
    if (report.lead !== note.lead || report.check) return {name:'',label:'Source changed'};
    if (note.basis === 'speaker') return {name:note.lead.speaker, label:note.lead.speaker ? 'First-person commitment' : 'Speaker unclear'};
    if (note.acceptance && note.basis === 'named') {
      const agrees = note.owner.toLowerCase() === note.acceptance.speaker.toLowerCase();
      return agrees ? {name:note.owner, label:'Named and accepted'} : {name:'',label:'Speaker changed · Recheck owner'};
    }
    if (note.basis === 'named') return {name:note.owner, label:'Named in the recording'};
    return {name:'',label:'No individual named'};
  };
  const asText = (note,report) => {
    const entry = owner(note, report);
    if (!entry) return '';
    return !entry.name ? 'Unassigned' : (note.assigned !== undefined ? 'Assigned by reviewer · ' : 'Suggested owner · ') + entry.name;
  };
  const responsibility = (n,report) => {
    const entry = owner(n,report);
    if (!entry) return '';
    return `<div class="owner-line"><div><small>${esc(entry.label)}</small>
      <strong>${esc(asText(n,report))}</strong></div><button class="jump" data-act="owner" data-key="owner">${entry.name ? 'Change' : 'Assign'} owner</button></div>`;
  };
  const toolbar = (result,actions,left,filter,disabled) => {
    const people = result.people;
    const unclear = result.rows.filter(r => !r.speaker).length;
    const done = result.notes.length-left;
    return `<div class="people-bar">
      <button type="button" data-act="people" data-key="people" class="people-open"><span class="face-stack">${people.slice(0,4).map(avatar).join('')}</span>
        <span>${people.length ? plural(people.length,'speaker') : 'Label speakers'}<small>${people.length ? 'Review names' : 'No voice match'}${unclear ? ' · '+unclear+' unclear' : ''}</small></span></button>
      ${actions.length ? `<button data-act="showActions" aria-pressed="${filter==='Action'}" data-key="actions" class="people-open"><span>${plural(actions.length,'action item')}<small>${actions.filter(x=>!x.owner.name).length} unassigned</small></span></button>` : ''}
      <div class="check-meter"><span>${done} of ${result.notes.length} reviewed</span><progress max="${result.notes.length}" value="${done}" aria-label="Reviewed notes"></progress></div>
      ${actions.length ? `<button class="secondary export-actions" data-act="saveActions" ${disabled?'disabled':''}>Export actions</button>` : ''}
    </div>`;
  };
  const options = (result,current) => result.people.map((name,i) =>
    `<option value="${i}" ${current===name?'selected':''}>${esc(name)}</option>`).join('');
  const preview = (r,canPlay) => canPlay(r) ?
    `<button class="voice-preview" type="button" data-preview="${r.i}" aria-label="Play ${esc(speaker(r))} at ${esc(r.time)}">▶ ${esc(r.time)}</button>` : '';
  function edit(mode, result, row, note, report, { play, canPlay, stop, save }) {
    const dialog = document.createElement('dialog');
    dialog.className = 'voice-dialog';
    dialog.setAttribute('aria-labelledby','voiceTitle');
    const people = groups(result);
    let title, content, submit;
    if (mode === 'people') {
      title = 'Review speakers';
      const unclear = result.rows.filter(r=>!r.speaker);
      content = `<p>Listen to a sample before naming a voice. Suggested names come from introductions. Changes apply throughout this meeting.</p>
      ${people.map(g => `<div class="person-edit"><div>${avatar(g.name,g.i)}<label for="person${g.i}">${plural(g.lines.length,'passage')}${g.intro?' · Name suggested':''}</label>${preview(g.sample,canPlay)}</div>
        <input id="person${g.i}" maxlength="42" value="${esc(g.name)}" autocomplete="off" aria-label="Rename ${esc(g.name)}">
        <p>“${esc(g.sample.text)}”</p></div>`).join('')}
      ${unclear.length ? `<div class="unclear-summary">${plural(unclear.length,'passage')} without a clear speaker. <button type="button" data-unclear class="jump">Review unclear lines</button></div>` : ''}`;
      submit = 'Save names';
    } else {
      const isLine = mode==='line';
      title = isLine ? 'Who said this?' : 'Who is responsible?';
      const selected = isLine ? row.speaker : owner(note,report).name;
      const custom = selected && !result.people.includes(selected);
      content = `<p>${isLine?'Correct this passage only. The other lines stay with their current speakers.':'The owner can differ from the person speaking. Changes will be labeled as reviewer assignments.'}</p>
        ${row?`<div class="voice-quote">${preview(row,canPlay)} ${esc(speaker(row))}<p>“${esc(row.text)}”</p></div>`:''}
        <label for="personChoice">${isLine?'Speaker':'Owner'}</label>
        <select id="personChoice"><option value="">${isLine?'Unclear':'Unassigned'}</option>
          ${options(result,selected)}<option value="custom" ${custom?'selected':''}>Enter a name…</option></select>
        <input id="newName" aria-label="New name" maxlength="42" autocomplete="off" placeholder="Name" value="${custom?esc(selected):''}" ${custom?'':'hidden'}>
        ${!isLine && note.assigned!==undefined?'<button type="button" class="jump" data-restore>Use original suggestion</button>':''}`;
      submit = isLine ? 'Save speaker' : 'Save owner';
    }
    dialog.innerHTML = `<form><h2 id="voiceTitle">${title}</h2>${content}<p role="alert"></p>
      <div class="dialog-buttons"><button type="button" class="secondary" data-close>Cancel</button>
      ${mode==='people' && !people.length?'':`<button class="btn" type="submit">${submit}</button>`}</div></form>`;
    document.getElementById('app').append(dialog);
    const q = selector => dialog.querySelector(selector);
    const end = change => { stop(); dialog.close(); dialog.remove(); if (change) save(change); };
    dialog.oncancel = event => { event.preventDefault(); end(); };
    q('[data-close]').onclick = () => end();
    for (const b of dialog.querySelectorAll('[data-preview]')) b.onclick = () => play(result.rows[+b.dataset.preview]);
    const choice = q('#personChoice'), field = q('#newName');
    if (choice) choice.onchange = () => { field.hidden = choice.value!=='custom'; if (!field.hidden) field.focus(); };
    if (q('[data-restore]')) q('[data-restore]').onclick = () => end({mode:'restore'});
    if (q('[data-unclear]')) q('[data-unclear]').onclick = () => end({mode:'unclear'});
    q('form').onsubmit = e => {
      e.preventDefault();
      const values = choice ? [choice.value==='custom'?field.value.trim():choice.value===''?'':result.people[+choice.value]]
                            : people.map(g => q('#person'+g.i).value.trim());
      if (values.some(name=> (!name && choice?.value!=='') || /[<>&\r\n]/.test(name) || /^(unclear|unassigned)$/i.test(name))) {
        q('[role=alert]').textContent = 'Use a name without angle brackets or ampersands. Choose Unclear or Unassigned from the list to clear a label.';
        return;
      }
      if (new Set(values.map(x=>x.toLowerCase())).size !== values.length) {
        q('[role=alert]').textContent = 'Use distinct names. To change a single line, select its speaker in the transcript.';
        return;
      }
      end({mode, values});
    };
    dialog.showModal();
  }
  window.PolishPeople = { speaker, owner, asText, responsibility, toolbar, edit };
})();
