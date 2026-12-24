(function () {
  'use strict';
  const { esc, plural } = Kit, L = PolishLogic, view = document.getElementById('view');
  let notes = Samples.notes, script = Samples.transcript, result = L.check(notes, script), step = 'review', on = 0, act = {}, extra = [], editing = false, stage = null;
  const names = { found: 'Found', review: 'Check', missing: 'Not found' };
  const sample = () => notes === Samples.notes && script === Samples.transcript;
  const label = () => { document.getElementById('dataLabel').textContent = Kit.flags.touring ? 'Demo' : sample() ? 'Sample meeting' : 'Your meeting, not saved'; };
  const textOf = n => act[n.n] && act[n.n].text || n.note;
  const settled = n => act[n.n] && act[n.n].done;
  const open = () => result.notes.filter(n => n.status !== 'found' && !settled(n));
  const run = () => { result = L.check(notes, script); act = {}; extra = []; editing = false; on = Math.max(0, result.notes.findIndex(n => n.status !== 'found')); label(); };

  const paste = () => `<div class="paste"><div><label for="notes">Meeting notes to check</label><textarea id="notes" data-key="notes" style="margin-top:6px">${esc(notes)}</textarea><button class="link" data-act="open" data-for="notes" data-key="f1">Open a text file</button></div>
    <div><label for="script">Transcript</label><textarea id="script" class="t" data-key="script" style="margin-top:6px">${esc(script)}</textarea><button class="link" data-act="open" data-for="script" data-key="f2">Open a .txt, .vtt or .srt file</button></div></div>
    <div class="row" style="margin-top:14px;justify-content:flex-start"><button class="btn" data-act="check" data-key="check">Check the notes</button><span class="sub">Put each note on its own line. Your text stays in this tab and is gone when you close it.</span></div>`;

  const claim = n => {
    const a = act[n.n] || {}, chosen = n.n === on, state = a.done === 'removed' ? 'Removed' : a.done === 'edited' ? 'Edited' : a.done === 'kept' ? 'Kept' : names[n.status];
    return `<div class="claim${a.done === 'removed' ? ' removed' : ''}" data-on="${chosen}"><button data-act="pick" data-n="${n.n}" data-key="n${n.n}" aria-expanded="${chosen}"><span>${a.done === 'edited' ? `<del>${esc(n.note)}</del> <ins>${esc(a.text)}</ins>` : esc(textOf(n))}</span><span class="pill ${a.done ? 'done' : n.status}">${state}</span></button>
      ${chosen ? `<div class="why">${n.flags.length ? n.flags.map(f => `<p>${esc(f.text)}</p>`).join('') : '<p>The highlighted wording matches this note.</p>'}
        ${editing ? `<textarea id="edit" rows="3" aria-label="Edit this note" data-key="edit">${esc(textOf(n))}</textarea><div class="acts"><button class="btn" data-act="save" data-key="save">Save the edit</button><button class="link" data-act="cancel">Cancel</button></div>`
        : a.done ? '<div class="acts"><button class="link" data-act="undo" data-key="undo">Undo</button></div>'
        : `<div class="acts"><button class="link" data-act="edit" data-key="editBtn">Edit</button>${n.status === 'found' ? '' : '<button class="link" data-act="keep" data-key="keep">Keep as written</button>'}<button class="link" data-act="remove" data-key="remove">Remove</button></div>`}</div>` : ''}</div>`;
  };
  const lines = (hit, near, upto) => { let who = ''; return result.rows.slice(0, upto).map(r => { const turn = r.speaker + '|' + r.time, show = turn !== who; who = turn; return `<div class="line${hit.has(r.i) ? ' hit' : near.has(r.i) ? ' near' : ''}"><time>${show ? esc(r.time) : ''}</time><span>${show && r.speaker ? `<span class="who">${esc(r.speaker)}</span>` : ''}${esc(r.text)}</span></div>`; }).join(''); };
  /* The demo shows the meeting before any notes are checked. */
  const live = () => `<div class="sheet"><div><h2>${stage.notes ? 'Notes from the AI notetaker' : 'Meeting in progress'}</h2>${stage.notes ? result.notes.map(n => `<div class="claim"><p class="raw">${esc(n.note)}</p></div>`).join('') : '<p class="sub" style="margin-top:8px">The notes show up when the meeting ends.</p>'}</div><div class="script" id="script" role="region" aria-label="Transcript" tabindex="0">${lines(new Set(), new Set(), stage.rows)}</div></div>`;
  const review = () => {
    if (stage) return live();
    if (!result.notes.length || !result.rows.length) return '<h2>Nothing to check yet</h2><p style="margin:8px 0 14px">Polish needs both the notes and the transcript.</p><button class="btn" data-act="back" data-key="back">Add the text</button>';
    const n = result.notes[on] || result.notes[0], hit = new Set(n.rows.map(r => r.i)), near = new Set(n.context.map(r => r.i)), left = open().length;
    const missed = result.missed.map((r, i) => ({ r, i })).filter(x => !extra.includes(x.i));
    const final = result.notes.filter(x => !(act[x.n] && act[x.n].done === 'removed')).map(x => textOf(x) + (x.status !== 'found' && !settled(x) ? ' [check]' : '')).concat(extra.map(i => L.asNote(result.missed[i])));
    return `<div class="sheet"><div><div class="row"><h2>${left ? plural(left, 'note') + ' to check' : 'Every note reviewed'}</h2><button class="link" data-act="back" data-key="back">Use your own meeting</button></div>${result.notes.map(claim).join('')}
      ${missed.length ? `<div class="group"><h3>Promised in the meeting, missing from the notes</h3>${missed.map(({ r, i }) => `<div class="missed"><span>${esc(L.asNote(r))}${r.time ? ` <span class="sub">${esc(r.time)}</span>` : ''}</span><button class="link" data-act="add" data-n="${i}" data-key="m${i}">Add to notes</button></div>`).join('')}</div>` : ''}</div>
      <div class="script" id="script" tabindex="0" role="region" aria-label="Transcript">${lines(hit, near)}</div></div>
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

  let kept = null;
  const at = n => view.querySelectorAll('.claim')[n];
  Kit.tour({
    relabel: label,
    outro: { title: 'Clean notes, with nothing made up', text: 'Every line the crew gets can be traced back to something said in the meeting.' },
    begin() { if (!kept) kept = { notes, script, result, step, on, act, extra, editing }; notes = Samples.notes; script = Samples.transcript; step = 'review'; run(); stage = { rows: 1, notes: false }; draw(null, false); },
    end() { ({ notes, script, result, step, on, act, extra, editing } = kept); kept = stage = null; label(); draw(); },
    steps: [
      { title: 'The crew talks it over', text: 'Dana, Priya and Luis run through the week. A transcript is recorded as they talk.',
        async run(t) { while (stage.rows < result.rows.length) { stage.rows++; draw(null, false); const box = view.querySelector('.script'); box.scrollTop = box.scrollHeight; await t.wait(330); } } },
      { title: 'The AI writes the notes', text: 'They look finished. Would you send them to the crew?',
        async run(t) { stage = { rows: result.rows.length, notes: true }; draw(null, false); await t.look('.claim:nth-of-type(1)'); } },
      { title: 'Polish checks every line', text: 'Two notes hold up. Four don’t match what was said, and the transcript shows why.',
        async run(t) { stage = null; draw(); await t.look('.line.hit'); await t.click(() => at(2).querySelector('button')); await t.look('.claim[data-on=true]'); await t.click(() => at(5).querySelector('button')); await t.click(() => at(0).querySelector('button')); } },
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
