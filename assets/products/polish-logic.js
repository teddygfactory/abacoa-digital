/*
 * Polish: compares meeting notes with the transcript they came from.
 * It matches wording. It is not an AI model, and it can miss a point that was
 * said in very different words, so every result shows the lines it used.
 */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PolishLogic = api;
})(this, function () {
  'use strict';
  const STOP = new Set(('a an and are as at be been but by did do does for from had has have he her him his i im in into is it its me my of on or our '
    + 'she so that the their them then there they this to us was we were will with you your ill well would should could can just also about up out if '
    + 'team meeting group agreed said say says going get got go let lets need needs ok okay yes no not one more some any all still over than').split(' '));
  const SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const MONTHS = ['january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const DATEWORDS = new Set(DAYS.concat(MONTHS, ['today', 'tomorrow', 'tonight']));
  const HEDGE = /\b(may(?!\s+\d)|might|maybe|perhaps|possibly|probably|could|hopefully|tentative(?:ly)?|not sure|i think|i guess|if|unless|depends|let['’]?s (?:check|see|wait)|pending|we['’]ll see|aim(?:ing)? for|try to|would like|thinking about|considering)\b/i;
  const NOTE_HEDGE = /\b(may(?!\s+\d)|might|maybe|perhaps|possib\w+|probably|could|tentative\w*|if|unless|depends|pending|unconfirmed|not (?:yet )?(?:confirmed|decided)|to be confirmed|tbd|open|consider\w*|proposed|hop(?:e|es|ing)|aim\w*|discuss\w*|asked)\b/i;
  const NOT = /\b(not|never|no(?! problem\b| worries\b)|cancel\w*|don['’]?t|doesn['’]?t|didn['’]?t|won['’]?t|can['’]?t|cannot|isn['’]?t|aren['’]?t|shouldn['’]?t|hold off)\b/i;
  const CHANGE = /\b(actually|scratch that|change of plan|never ?mind|on second thought|correction|make (?:it|that)|instead|let['’]?s move|hold off)\b/i;
  const PROMISE = /\b(i['’]?ll|i will|i['’]m going to|i can (?:have|get|send|do|call|take|bring|finish)|let me|we['’]ll|we will)\b/i;
  const EVERYONE = /\b(everyone|everybody|unanimous\w*|(?:the )?team (?:agreed|approved|decided|committed)|we all|all agreed)\b/i;

  /* "five hundred" and "$2,400" and "2.4k" all become plain numbers. */
  const numbers = text => {
    const out = [];
    let t = String(text).toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1');
    t = t.replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, m) => { out.push(+h + ':' + m); return ' '; });
    t = t.replace(/(\d+(?:\.\d+)?)\s?(k|thousand|million|hundred)?\b/g, (_, n, u) => { out.push(String(+n * (u === 'million' ? 1e6 : u === 'hundred' ? 100 : u ? 1000 : 1))); return ' '; });
    let total = 0, cur = 0, on = false, big = false;
    const flush = () => { /* a lone "one" is usually not a count */
      const n = total + cur; if (on && (n > 1 || big)) out.push(String(n)); total = cur = 0; on = big = false; };
    for (const w of t.split(/[^a-z]+/)) {
      if (w in SMALL) { if (on && cur && !(cur % 100 >= 20 && cur % 10 === 0 && SMALL[w] < 10) && cur % 100) flush(); cur += SMALL[w]; on = true; }
      else if (w === 'hundred' && on) { cur = (cur || 1) * 100; big = true; }
      else if (w === 'thousand' && on) { total += (cur || 1) * 1000; cur = 0; big = true; }
      else if (w === 'and' && big) continue;
      else flush();
    }
    flush();
    return [...new Set(out)];
  };
  const stem = w => {
    if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3); else if (w.length > 4 && w.endsWith('ied')) w = w.slice(0, -3) + 'y'; else if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
    else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2); else if (w.length > 4 && /(ss|sh|ch|x)es$/.test(w)) w = w.slice(0, -2); else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
    if (w.length > 3 && w[w.length - 1] === w[w.length - 2] && !/[ls]$/.test(w)) w = w.slice(0, -1);
    if (w === 'delivery') return 'deliver';
    return w.length > 4 && w.endsWith('e') ? w.slice(0, -1) : w;
  };
  const words = text => String(text).toLowerCase().replace(/['’]/g, '').match(/[a-z]+/g) || [];
  const keys = text => { const s = new Set(words(text).filter(w => w.length > 1 && !STOP.has(w) && !(w in SMALL) && w !== 'hundred' && w !== 'thousand').map(stem)); numbers(text).forEach(n => s.add('#' + n)); return s; };
  const split = t => t.replace(/\b(Mr|Mrs|Ms|Dr|St|vs|etc)\./g, '$1\u2024').split(/(?<=[.!?])\s+(?=["“A-Z0-9])/).map(s => s.replace(/\u2024/g, '.').trim()).filter(Boolean);

  const TIME = '(?:\\d{1,2}:)?\\d{1,2}:\\d{2}(?:[.,]\\d{1,3})?';
  const seconds = time => time.split(':').reduce((n, part) => n * 60 + Number(part), 0);
  const parseTranscript = text => {
    const rows = [];
    const input = String(text).replace(/\r/g, '').split('\n');
    const vtt = /^WEBVTT/.test(input[0].trim());
    let speaker = '', time = '', end = '', caption = false, header = false, skip = false;
    const clock = t => t.replace(',', '.').replace(/\.0+$/, '').replace(/^00:(?=\d{2}:\d{2})/, '');
    const range = new RegExp('^(' + TIME + ')\\s*-->\\s*(' + TIME + ')');
    const prefix = new RegExp('^[\\[(]?(' + TIME + ')[\\])]?\\s*[-–|]?\\s*');
    const name = new RegExp("^([A-Z][\\w.'’-]*(?: [A-Z][\\w.'’-]*){0,3})\\s*(?:[\\[(]?(" + TIME + ')[\\])]?)?\\s*(:|$)\\s*');
    for (let j = 0; j < input.length; j++) {
      let line = input[j].trim();
      if (!line) { skip = caption = header = false; speaker = time = end = ''; continue; }
      if (vtt && /^(NOTE\b|STYLE$|REGION$)/.test(line)) skip = true;
      if (vtt && !caption && range.test(input[j + 1])) continue;
      if (skip || /^(WEBVTT|Kind:|Language:)/.test(line) || (!caption && /^\d+$/.test(line))) continue;
      let m = range.exec(line);
      if (m) { caption = true; speaker = ''; time = clock(m[1]); end = clock(m[2]); continue; }
      // A new plain-text turn must not inherit the previous speaker's timestamp.
      if (!caption && !header) speaker = time = end = '';
      const voice = /^<v\s+([^>]+)>/.exec(line);
      line = line.replace(/<\/?(?:v|c|b|i|u|lang|ruby|rt)(?=[\s.>])[^>]*>|<[\d:.]+>/gi, '').trim();
      if (voice) speaker = voice[1].trim();
      m = prefix.exec(line);
      if (m) { time = clock(m[1]); speaker = voice ? speaker : ''; line = line.slice(m[0].length); }
      m = name.exec(line);
      if (m && (m[3] === ':' || m[2])) { speaker = m[1]; if (m[2]) time = clock(m[2]); line = line.slice(m[0].length); }
      header = !line;
      if (header) continue;
      for (const s of split(line)) rows.push({ i: rows.length, speaker, time, end, text: s });
    }
    return rows;
  };
  // Caption ends are authoritative. Untimed lines have no seek target.
  const makeCues = rows => {
    let next = null;
    const cues = new Array(rows.length);
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      if (!row.time) { cues[i] = null; continue; }
      const start = seconds(row.time);
      const end = row.end ? seconds(row.end) : next > start ? next : start + 15;
      cues[i] = [start, end > start ? end : start + 15];
      if (!i || rows[i - 1].time !== row.time) next = start;
    }
    return cues;
  };
  const parseNotes = text => String(text).replace(/\r/g, '').split('\n').flatMap(line => {
    const clean = line.replace(/^\s*(?:[-*•–]|\d+[.)]|\[[ x]?\])\s*/i, '').trim();
    if (!clean || /^#/.test(clean) || (/:$/.test(clean) && clean.length < 60)) return [];
    return split(clean);
  });

  const first = name => name.toLowerCase().split(/\s+/)[0];
  const check = (noteText, transcriptText) => {
    const rows = Array.isArray(transcriptText) ? transcriptText : parseTranscript(transcriptText);
    const notes = Array.isArray(noteText) ? noteText : parseNotes(noteText);
    const people = [...new Set(rows.map(r => r.speaker).filter(Boolean))];
    const bags = rows.map(r => { const k = keys(r.text); if (r.speaker) words(r.speaker).forEach(w => k.add(stem(w))); return k; });
    const seen = Object.create(null); bags.forEach(b => b.forEach(k => { seen[k] = (seen[k] || 0) + 1; }));
    const peopleKeys = new Set(people.flatMap(p => words(p).map(stem)));
    const weight = k => (peopleKeys.has(k) ? 0.5 : k[0] === '#' ? 0.8 : DATEWORDS.has(k) ? 0.8 : 1) * Math.log(1 + (rows.length + 1) / ((seen[k] || 0) + 0.5));
    const cap = Math.log(1 + (rows.length + 1) / 1.5);

    const results = notes.map((note, n) => {
      const want = [...keys(note)], full = want.reduce((s, k) => s + Math.min(weight(k), cap), 0) || 1;
      let best = { score: 0, rows: [] };
      rows.forEach((r, i) => {
        // A window with no matching first row always scores below its shorter suffix.
        if (!want.some(k => bags[i].has(k))) return;
        for (const size of [1, 2, 3]) {
          if (i + size > rows.length) break;
          const span = rows.slice(i, i + size), hit = want.filter(k => span.some(x => bags[x.i].has(k)));
          const content = hit.filter(k => !peopleKeys.has(k) && !DATEWORDS.has(k) && k[0] !== '#').length;
          const score = (content ? 1 : 0.3) * hit.reduce((s, k) => s + Math.min(weight(k), cap), 0) / full - (size - 1) * 0.06;
          if (score > best.score + 1e-9) best = { score, rows: span };
        }
      });
      const flags = [], add = (id, text) => flags.push({ id, text });
      if (best.score < 0.34) return { n, note, status: 'missing', score: best.score, rows: [], context: [], flags: [{ id: 'missing', text: 'No line in the transcript clearly matches this note.' }] };

      const span = best.rows, last = span[span.length - 1].i, isQ = r => /\?\s*$/.test(r.text);
      const content = r => want.filter(k => bags[r.i].has(k) && !peopleKeys.has(k)).length;
      let core = span.slice().sort((a, b) => content(b) - content(a))[0];
      /* When the match is a question, the answer decides whether the note holds up. */
      const asked = span.find(r => isQ(r) && content(r) >= 2) || (rows[last + 1] && isQ(rows[last + 1]) && rows[last + 1].speaker === rows[last].speaker ? rows[last + 1] : null);
      const answer = [];
      if (asked) for (let i = asked.i + 1; i < rows.length && answer.length < 4 && !isQ(rows[i]); i++) if (rows[i].speaker !== asked.speaker || answer.length) answer.push(rows[i]);
      const facts = want.filter(k => k[0] === '#' || DATEWORDS.has(k));
      const exact = facts.length && !facts.some(k => bags[core.i].has(k)) && answer.find(r => facts.some(k => bags[r.i].has(k)));
      if (exact) core = exact;
      const shown = [...new Set(span.concat(answer.slice(0, exact ? answer.indexOf(exact) + 1 : 1)))].sort((a, b) => a.i - b.i);
      const around = rows.slice(Math.max(0, span[0].i - 2), last + 3).concat(answer), said = around.map(r => r.text).join(' ');
      const spanText = shown.map(r => r.text).join(' ');

      // A nearby number can belong to a different purchase. Compare the claim
      // with the clause that shares its subject, keeping other lines as context.
      const generic = new Set(['cost','dollar','price','total','budget','amount','paid','pay','set','due','day','scheduled','schedul','plan','start','mov','move','finish']);
      const subjects = want.filter(k => k[0] !== '#' && !peopleKeys.has(k) && !DATEWORDS.has(k) && !generic.has(k));
      const datesIn = text => words(text.replace(/\bmay\b(?!\s+\d)/ig, (word, pos) =>
        /\b(?:in|by|on|during|for)\s+$/i.test(text.slice(0, pos)) ? word : '')).filter(w => DATEWORDS.has(w) || w === 'may');
      // Preserve thousands separators, but separate amounts for different items.
      // A superseded time or date is context, never evidence for the old value.
      const wording = s => s.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' ');
      const current = s => s.split(/\b(?:instead of|rather than)\b/i)[0].trim();
      const fragments = shown.flatMap(row => row.text.split(/;|,(?!\d{3}\b)\s*|\s+(?:while|whereas|and)\s+(?=[a-z])/i).map(part => {
        const text = current(part), bag = keys(text);
        return { text, hits:subjects.filter(k => bag.has(k)).length };
      }));
      const evidenceFor = extract => {
        const exactMatch = shown.filter(row => wording(current(row.text)) === wording(note));
        if (exactMatch.length === 1) return current(exactMatch[0].text);
        const relevant = fragments.filter(p => p.hits > 0 && extract(p.text).length);
        const strongest = Math.max(0, ...relevant.map(p => p.hits));
        const matches = relevant.filter(p => p.hits === strongest);
        if (matches.length === 1) return matches[0].text;
        // A conditional reply can name the proposed day without repeating the project.
        if (!matches.length && extract === datesIn && HEDGE.test(core.text) && !NOTE_HEDGE.test(note)) return current(core.text);
        return '';
      };
      const source = evidenceFor(numbers);
      const have = new Set(numbers(source)), off = numbers(note).filter(x => !have.has(x));
      if (off.length) {
        const near = numbers(source);
        add('number', 'The note says ' + off.join(' and ') + '. ' + (near.length ? 'The matching line says ' + near.join(' and ') + '.' : 'Check the amount against the same subject in the transcript.'));
      }
      const noteDates = datesIn(note), saidDates = datesIn(evidenceFor(datesIn));
      const badDates = noteDates.filter(w => !saidDates.includes(w));
      const title = w => w[0].toUpperCase() + w.slice(1);
      if (badDates.length) add('date', 'The note says ' + badDates.map(title).join(' and ') + '. ' + (saidDates.length ? 'These lines mention ' + [...new Set(saidDates)].map(title).join(' and ') + '.' : 'No one says that day in these lines.'));
      if (!NOTE_HEDGE.test(note)) {
        const reply = answer.length ? answer[0] : null;
        if (asked && !exact && span.includes(asked) && (!reply || NOT.test(reply.text) !== NOT.test(note) || HEDGE.test(reply.text) || !/^(yes|yeah|yep|sure|ok|okay|i can|right|correct|please|definitely|absolutely|do it|go ahead|sounds good|i['’]?ll|i will|we['’]ll|we will)\b/i.test(reply.text))) add('question', 'This was a question, not a decision.' + (reply ? ' The answer was: “' + reply.text + '”' : ' No one answers it here.'));
        else if (isQ(core)) { /* asked and clearly answered yes */ }
        else if (HEDGE.test(core.text)) add('hedge', 'The speaker sounded unsure: “' + HEDGE.exec(core.text)[0] + '”. The note states it as settled.');
        else if (NOT.test(core.text) !== NOT.test(note)) add('negation', NOT.test(core.text) ? 'The speaker said “' + NOT.exec(core.text)[0] + '”, and the note leaves that out.' : 'The note says no, but these lines don’t.');
      } else if (NOT.test(note) && !NOT.test(said)) add('negation', 'The note says no, but these lines don’t.');
      const owner = people.find(p => new RegExp('^' + first(p).replace(/[^\w]/g, '.') + '\\b[^.]*\\b(will|to|is going to|agreed to|volunteered|owns|sends?|calls?|orders?|handles?)\\b', 'i').test(note));
      if (owner && !flags.some(f => f.id === 'question')) {
        const own = span.some(r => r.speaker === owner), named = around.some(r => new RegExp('\\b' + first(owner).replace(/[^\w]/g, '.') + '\\b', 'i').test(r.text));
        const other = span.find(r => r.speaker !== owner && PROMISE.test(r.text) && !/\?\s*$/.test(r.text));
        if (!own && !named) add('owner', 'The note gives this to ' + owner + ', but ' + (core.speaker || 'someone else') + ' is speaking here.');
        else if (other && !span.some(r => r.speaker === owner && PROMISE.test(r.text)) && !named) add('owner', 'The note gives this to ' + owner + ', but ' + other.speaker + ' offers to do it.');
      }
      // If a first-person offer is attributed to a name absent from the
      // passage, the mismatch matters even when that person never spoke.
      const assigned = /^([A-Z][\w'’-]+(?: [A-Z][\w'’-]+)?) (?:will|agreed to|volunteered to|is going to)\b/.exec(note);
      if (assigned && !owner && !/^(?:I|We|You|They|He|She|It|Someone|The|Our|This|Everyone)\b/.test(assigned[1])) {
        const offer = span.find(r => PROMISE.test(r.text) && !isQ(r));
        const named = words(spanText).includes(first(assigned[1]));
        if (offer?.speaker && !named && first(offer.speaker) !== first(assigned[1])) {
          add('owner', 'The note names ' + assigned[1] + ', but ' + offer.speaker + ' made the offer.');
        }
      }
      if (EVERYONE.test(note) && !EVERYONE.test(spanText)) add('everyone', 'The note says the whole group agreed. These lines show ' + (new Set(span.map(r => r.speaker)).size > 1 ? 'a few people talking' : 'one person speaking') + '.');
      const topic = want.filter(k => !DATEWORDS.has(k) && k[0] !== '#' && !peopleKeys.has(k));
      const reply = rows[last + 1];
      const immediateCorrection = reply && /^(?:actually[, ]+|correction[:, ]+|scratch that[,. ]+)?make (?:it|that)\b/i.test(reply.text)
        && ((numbers(note).length && numbers(reply.text).length) || (noteDates.length && datesIn(reply.text).length));
      const later = immediateCorrection ? reply : rows.find(r => r.i > last && CHANGE.test(r.text) && (topic.filter(k => bags[r.i].has(k)).length >= 2 || (topic.some(k => bags[r.i].has(k)) && (numbers(r.text).length || words(r.text).some(w => DATEWORDS.has(w))) && (numbers(note).length || noteDates.length))));
      if (later) add('later', 'This may have changed later' + (later.time ? ', at ' + later.time : '') + '.');
      if (!flags.length && best.score < 0.5) add('weak', 'Only part of this note matches the wording here.');
      const context = later ? [later] : [];
      // Lead with the conditional reply when it decides the claim, even if
      // the job name was spoken several sentences earlier.
      const lead = shown.includes(core) && HEDGE.test(core.text) ? core : shown[0];
      return { n, note, status: flags.length ? 'review' : 'found', score: best.score, rows: shown, context, lead, flags };
    });

    /* Promises in the transcript that no note covers. */
    const noteBags = notes.map(keys);
    const missed = rows.filter(r => {
      if (!PROMISE.test(r.text) || /\?\s*$/.test(r.text) || HEDGE.test(r.text)) return false;
      const k = [...keys(r.text)].filter(x => !DATEWORDS.has(x)); if (k.length < 2) return false;
      const covered = Math.max(0, ...noteBags.map(b => k.filter(x => b.has(x)).length / k.length));
      const owned = results.some(x => x.rows.includes(r) && r.speaker && new RegExp('\\b' + first(r.speaker).replace(/[^\w]/g, '.') + '\\b', 'i').test(x.note));
      return covered < 0.6 && !(owned && covered >= 0.3);
    });
    return { rows, notes: results, missed, people };
  };
  /* First-person promise to a third-person note, for the "add it" button. */
  const asNote = row => {
    const who = row.speaker || 'Someone';
    let t = row.text.replace(/^(?:ok(?:ay)?|yes|yeah|sure|good|great|right|no problem)[,.]?\s+/i, '');
    if (/^i can\s+/i.test(t)) return t.replace(/^i can\s+/i, who + ' can ');
    const s = t.replace(/^(?:(?:and|so|then|well)\s+)?(?:i['’]?ll|i will|i['’]m going to)\s+/i, who + ' will ').replace(/^let me\s+/i, who + ' will ').replace(/^we(?:['’]ll| will)\s+/i, 'The team will ');
    return s === t ? who + ': “' + t + '”' : s;
  };
  // An edit may contain several claims. Preserve each claim's own findings,
  // including a missing match, rather than falling back to the old citation.
  const checkEdit = (text, rows) => {
    const parts = check(text, rows).notes;
    const flags = parts.flatMap(part => part.flags);
    if (!parts.length) flags.push({ id: 'missing', text: 'Check the edit against the transcript.' });
    const unique = items => [...new Map(items.map(row => [row.i, row])).values()];
    return {
      text, done: 'edited', flags, parts, check: flags.length > 0,
      rows: unique(parts.flatMap(part => part.rows)),
      context: unique(parts.flatMap(part => part.context)),
      lead: parts.find(part => part.lead)?.lead
    };
  };
  const exportNotes = (items, withSources) => items.map(item => {
    const lines = ['- ' + item.text + (item.check ? ' [check]' : '')];
    if (withSources) for (const source of item.sources) {
      const label = [source.manual ? 'Linked manually' : '', source.speaker, source.time].filter(Boolean).join(' · ') || 'Transcript';
      lines.push(source.text ? '  ' + label + ' — “' + source.text + '”' : '  No matching passage.');
    }
    return lines.join('\n');
  }).join('\n');
  return { check, checkEdit, exportNotes, numbers, parseTranscript, parseNotes, makeCues, asNote, stem };
});
