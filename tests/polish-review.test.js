const { test } = require('node:test');
const assert = require('node:assert/strict');
const L = require('../assets/products/polish-logic');
const sample = require('../assets/products/samples');

test('Polish leads with the conditional reply and reassigns evidence when the note changes topic', () => {
  const meeting = L.check(sample.notes, sample.transcript);
  const first = meeting.notes[0];
  assert.equal(sample.cues[first.lead.i][0], 6.34);
  assert.equal(first.lead.speaker, 'Luis');
  const corrected = L.checkEdit('Harbor Point may start Friday if the permit clears.', meeting.rows);
  assert.equal(corrected.check, false);
  assert.equal(corrected.lead, first.lead);
  const moved = L.checkEdit(meeting.notes[1].note, meeting.rows);
  assert.equal(moved.lead.speaker, 'Priya');
  assert.equal(sample.cues[moved.lead.i][0], 13.57);
  assert.ok(!moved.rows.includes(first.lead));
  assert.ok(L.checkEdit('The team approved hiring a second crew.', meeting.rows).check);
});
test('Edits retain every matched passage and missing short claims keep a warning', () => {
  const result = L.checkEdit("Priya will call the county about the permit this afternoon.\nBudget $10,000\nNext week's meeting moves to 7:30.", L.parseTranscript(sample.transcript));
  assert.deepEqual(result.parts.map(p => p.status), ['found', 'missing', 'found']);
  assert.deepEqual(result.rows.map(r => r.i), [7,18]);
  assert.equal(result.check, true);
  assert.deepEqual(L.parseNotes('Budget approved\nNo hiring'), ['Budget approved', 'No hiring']);
});
test('Caption timing retains milliseconds, speaker changes, shared starts and cue ends', () => {
  const rows = L.parseTranscript('WEBVTT\n\nintro\n00:00:01.620 --> 00:00:03.700 align:start\n<v Mira>Open the east gate. Wait here.</v>\n\n00:00:05.800 --> 00:00:07.000\nKeep it clear.');
  assert.deepEqual(rows.map(r => r.speaker), ['Mira', 'Mira', '']);
  assert.deepEqual(L.makeCues(rows), [[1.62,3.7],[1.62,3.7],[5.8,7]]);
  assert.deepEqual(L.makeCues(L.parseTranscript('1\n01:02:03,456 --> 01:02:04,789\nSam: Check the report.')), [[3723.456,3724.789]]);
});
test('Mixed timed and untimed turns never invent a seek target', () => {
  const rows = L.parseTranscript('[00:05] Ana: Hello. Please sit down.\nBen: We will start today.\n[00:09] Ana: Ready?');
  assert.deepEqual(L.makeCues(rows), [[5,9], [5,9], null, [9,24]]);
});
test('A tentative may does not confirm delivery', () => {
  const result = L.check('The parts arrive Tuesday.', 'Mira: The parts may arrive Tuesday.').notes[0];
  assert.ok(result.flags.some(flag => flag.id === 'hedge'));
});
test('Plain exports omit quotes and cited exports keep flags, manual attribution and missing sources', () => {
  const items = [
    { text:'Ship Friday.', check:true, sources:[{ speaker:'Ana', time:'0:11', text:'We could ship Friday.', manual:true }] },
    { text:'Budget approved.', check:true, sources:[{}] }
  ];
  assert.equal(L.exportNotes(items,false), '- Ship Friday. [check]\n- Budget approved. [check]');
  assert.equal(L.exportNotes(items,true), '- Ship Friday. [check]\n  Linked manually · Ana · 0:11 — “We could ship Friday.”\n- Budget approved. [check]\n  No matching passage.');
});

test('The wrong assignee, an omitted no and a changed amount stay flagged', () => {
  for (const [note, transcript, flag] of [
    ['Jill will order the tiles.', 'Ben: I will order the tiles.', 'owner'],
    ['The budget was approved.', 'Ben: No budget was approved.', 'negation'],
    ['The budget is $100.', 'Sam: The budget is $100.\nSam: Actually, make that $120.', 'later']
  ]) assert.ok(L.check(note,transcript).notes[0].flags.some(f => f.id === flag),note);
  const note = L.check('Delivery is Tuesday.', 'Ana: We could deliver Tuesday if the parts arrive.').notes[0];
  assert.equal(note.status,'review');
  assert.equal(note.lead.speaker,'Ana');
  assert.equal(L.asNote({ speaker:'Ana', text:'I can send the quote.' }), 'Ana can send the quote.');
});
