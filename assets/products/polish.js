(function () {
  'use strict';
  const { esc, plural } = Kit, L = PolishLogic, view = document.getElementById('view');
  let notes = Samples.notes, script = Samples.transcript, result = L.check(notes, script), step = 'review', on = 0, act = {}, extra = [], editing = false;
  const names = { found: 'Found', review: 'Check', missing: 'Not found' };
  const sample = () => notes === Samples.notes && script === Samples.transcript;
  const label = () => { document.getElementById('dataLabel').textContent = sample() ? 'Sample meeting' : 'Your meeting, not saved'; };
  const textOf = n => act[n.n] && act[n.n].text || n.note;
  const settled = n => act[n.n] && act[n.n].done;
  const open = () => result.notes.filter(n => n.status !== 'found' && !settled(n));
  const run = () => { result = L.check(notes, script); act = {}; extra = []; editing = false; on = Math.max(0, result.notes.findIndex(n => n.status !== 'found')); label(); };

  const paste = () => `<div class="paste"><div><label for="notes">Meeting notes to check</label><textarea id="notes" data-key="notes" style="margin-top:6px">${esc(notes)}</textarea><button class="link" data-act="open" data-for="notes" data-key="f1">Open a text file</button></div>
    <div><label for="script">Transcript</label><textarea id="script" class="t" data-key="script" style="margin-top:6px">${esc(script)}</textarea><button class="link" data-act="open" data-for="script" data-key="f2">Open a .txt, .vtt or .srt file</button></div></div>
    <div class="row" style="margin-top:14px;justify-content:flex-start"><button class="btn" data-act="check" data-key="check">Check the notes</button><span class="sub">Put each note on its own line. Your text stays in this tab and is gone when you close it.</span></div>`;

  const claim = n => {
    const a = act[n.n] || {}, chosen = n.n === on, state = a.done === 'removed' ? 'Removed' : a.done === 'edited' ? 'Edited' : a.done === 'kept' ? 'Kept' : names[n.status];
    return `<div class="claim${a.done === 'removed' ? ' removed' : ''}" data-on="${chosen}"><button data-act="pick" data-n="${n.n}" data-key="n${n.n}" aria-expanded="${chosen}"><span>${esc(textOf(n))}</span><span class="pill ${a.done ? 'done' : n.status}">${state}</span></button>
      ${chosen ? `<div class="why">${n.flags.length ? n.flags.map(f => `<p>${esc(f.text)}</p>`).join('') : '<p>The highlighted wording matches this note.</p>'}
        ${editing ? `<textarea id="edit" rows="3" aria-label="Edit this note" data-key="edit">${esc(textOf(n))}</textarea><div class="acts"><button class="btn" data-act="save" data-key="save">Save the edit</button><button class="link" data-act="cancel">Cancel</button></div>`
        : a.done ? '<div class="acts"><button class="link" data-act="undo" data-key="undo">Undo</button></div>'
        : `<div class="acts"><button class="link" data-act="edit" data-key="editBtn">Edit</button>${n.status === 'found' ? '' : '<button class="link" data-act="keep" data-key="keep">Keep as written</button>'}<button class="link" data-act="remove" data-key="remove">Remove</button></div>`}</div>` : ''}</div>`;
  };
  const review = () => {
    if (!result.notes.length || !result.rows.length) return '<h2>Nothing to check yet</h2><p style="margin:8px 0 14px">Polish needs both the notes and the transcript.</p><button class="btn" data-act="back" data-key="back">Add the text</button>';
    const n = result.notes[on] || result.notes[0], hit = new Set(n.rows.map(r => r.i)), near = new Set(n.context.map(r => r.i)), left = open().length;
    const missed = result.missed.map((r, i) => ({ r, i })).filter(x => !extra.includes(x.i));
    const final = result.notes.filter(x => !(act[x.n] && act[x.n].done === 'removed')).map(x => textOf(x) + (x.status !== 'found' && !settled(x) ? ' [check]' : '')).concat(extra.map(i => L.asNote(result.missed[i])));
    let who = '';
    return `<div class="sheet"><div><div class="row"><h2>${left ? plural(left, 'note') + ' to check' : 'Every note reviewed'}</h2><button class="link" data-act="back" data-key="back">Use your own meeting</button></div>${result.notes.map(claim).join('')}
      ${missed.length ? `<div class="group"><h3>Promised in the meeting, missing from the notes</h3>${missed.map(({ r, i }) => `<div class="task"><span class="tickbox" style="cursor:default">${esc(L.asNote(r))}${r.time ? ` <span class="sub">${esc(r.time)}</span>` : ''}</span><button class="link" data-act="add" data-n="${i}" data-key="m${i}">Add to notes</button></div>`).join('')}</div>` : ''}</div>
      <div class="script" id="script" tabindex="0" role="region" aria-label="Transcript">${result.rows.map(r => { const turn = r.speaker + '|' + r.time, show = turn !== who; who = turn; return `<div class="line${hit.has(r.i) ? ' hit' : near.has(r.i) ? ' near' : ''}" data-row="${r.i}"><time>${show ? esc(r.time) : ''}</time><span>${show && r.speaker ? `<span class="who">${esc(r.speaker)}</span>` : ''}${esc(r.text)}</span></div>`; }).join('')}</div></div>
      <div class="final"><h2>Notes to send</h2><ul>${final.map(t => `<li>${esc(t)}</li>`).join('')}</ul><div class="row" style="justify-content:flex-start"><button class="btn" data-act="copy" data-key="copy">Copy notes</button>${left ? `<span class="sub">${left === 1 ? 'One note is' : left + ' notes are'} still marked [check].</span>` : ''}</div></div>`;
  };
  const draw = (key, scroll) => {
    const box = document.querySelector('.script'), top = box ? box.scrollTop : 0;
    Kit.draw(view, step === 'paste' ? paste() : review(), key);
    const now = document.querySelector('.script'); if (!now) return; now.scrollTop = top;
    const hit = scroll !== false && now.querySelector('.hit'); if (hit) now.scrollTop = hit.offsetTop - now.offsetTop - 60;
  };
  const finish = (n, value) => {
    act[n.n] = value; editing = false; const next = result.notes.find(x => x.n > n.n && x.status !== 'found' && !settled(x)) || open()[0];
    if (next) on = next.n; draw('n' + on);
  };
  view.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return; const n = result.notes[on];
    ({
      pick() { on = +b.dataset.n; editing = false; draw('n' + on); },
      edit() { editing = true; draw('edit', false); }, cancel() { editing = false; draw('editBtn', false); },
      save() { const t = document.getElementById('edit').value.trim(); if (!t) return Kit.say('Write the note, or remove it.'); finish(n, { done: 'edited', text: t }); },
      keep() { finish(n, { done: 'kept' }); }, remove() { finish(n, { done: 'removed' }); }, undo() { delete act[n.n]; draw('n' + on, false); },
      add() { extra.push(+b.dataset.n); draw('copy', false); Kit.say('Added to your notes.'); },
      copy() { Kit.copyAndSay([...view.querySelectorAll('.final li')].map(x => '- ' + x.textContent).join('\n'), 'Notes copied.'); },
      back() { step = 'paste'; if (sample()) { notes = ''; script = ''; } draw('notes'); label(); },
      check() { notes = document.getElementById('notes').value; script = document.getElementById('script').value; if (!notes.trim() || !script.trim()) return Kit.say('Add both the notes and the transcript.'); step = 'review'; run(); draw('n' + on); },
      open() {
        const f = document.createElement('input'); f.type = 'file'; f.accept = '.txt,.vtt,.srt,.md,text/plain,text/vtt';
        f.onchange = async () => { if (!f.files[0]) return; if (f.files[0].size > 2e6) return Kit.say('That file is too big for this prototype.'); document.getElementById(b.dataset.for).value = await f.files[0].text(); };
        f.click();
      }
    })[b.dataset.act]();
  });
  document.getElementById('reset').addEventListener('click', () => { notes = Samples.notes; script = Samples.transcript; step = 'review'; run(); draw(); Kit.say('Back to the sample meeting.'); });
  run(); draw();
})();
