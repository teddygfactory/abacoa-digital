(() => {
  const byId = id => document.getElementById(id);
  const dialog = byId('studioChat');
  if (!dialog) return;
  const topics = {
    calls: { prompt: 'We miss customer calls while we’re busy.', reply: 'An AI receptionist could answer common questions and capture the caller’s need. We would work with your team on the business knowledge, escalation rules and next steps it should use.', route: ['Customer call', 'Lead brief', 'Team follow-up'] },
    followup: { prompt: 'Our leads don’t always get followed up.', reply: 'A useful first step could be a shared customer record and a clear follow-up task. Approved reminders or draft replies can help the team keep the conversation moving.', route: ['New inquiry', 'CRM record', 'Next action'] },
    operations: { prompt: 'Our tools feel disconnected.', reply: 'We could start with one handoff your team repeats: moving an inquiry from email to a tracker, a customer record or a project task. The first conversation is about which tools you use and what gets lost between them.', route: ['Email or form', 'Shared information', 'Owner visibility'] },
    website: { prompt: 'We need a better website.', reply: 'Your website could explain the value, guide a visitor and connect their inquiry to the way you work. We would start with your customers, the action they need to take and what should happen after they reach out.', route: ['Website visit', 'Helpful conversation', 'Project inquiry'] },
    pricing: { prompt: 'What would a project cost?', reply: 'The right starting point depends on the scope, your existing tools and the work you want handled. The pricing section shows starting options; our team can help define a specific project before you commit.', route: ['Business need', 'Defined scope', 'Agreed proposal'] },
    client: { prompt: 'I need help with an existing project.', reply: 'For an existing project, tell the team your business name, which system is involved and what changed. This demo cannot access your account or resolve a support request, but you can prepare those details to share with Abacoa Digital.', route: ['Your project', 'Issue & impact', 'Team review'] },
    general: { prompt: 'I would like to explore an idea.', reply: 'This guided example covers websites, customer calls, lead follow-up and connected business tools. Try one of those situations, or prepare a short brief for the Abacoa Digital team to discuss with you.', route: ['Your situation', 'A useful first step', 'Team conversation'] }
  };
  let opener = null, topic = 'general', latest = '', requests = [], handoff = null;
  const messages = byId('chatMessages');
  function classify(value) {
    const text = value.toLowerCase();
    if (/existing|already.*client|support|not working|bug|broken system/.test(text)) return 'client';
    if (/price|pricing|cost|budget|plan|how much/.test(text)) return 'pricing';
    if (/phone|call|reception|voicemail/.test(text)) return 'calls';
    if (/follow.?up|lead|inquir/.test(text)) return 'followup';
    if (/website|web site|landing|brand|online/.test(text)) return 'website';
    if (/tool|spreadsheet|crm|email|calendar|automat|workflow|data|system|connect|excel|airtable|notion/.test(text)) return 'operations';
    return 'general';
  }
  function bubble(value, role, route = []) {
    const el = document.createElement('div'); el.className = 'chat-bubble ' + role; el.textContent = value;
    if (route.length) {
      const tags = document.createElement('div'); tags.className = 'chat-message-route';
      for (const label of route) { const tag = document.createElement('span'); tag.textContent = label; tags.append(tag); }
      el.append(tags);
    }
    messages.append(el);
    while (messages.children.length > 10) messages.firstElementChild.remove();
    messages.scrollTop = messages.scrollHeight;
  }
  function reset() {
    messages.replaceChildren(); topic = 'general'; latest = ''; requests = []; handoff = null;
    bubble('What would you like to make easier in your business?', 'assistant');
    byId('chatNext').hidden = true; byId('chatInput').value = '';
  }
  function respond(value, preset) {
    const text = value.trim().slice(0, 600); if (!text) return;
    topic = Object.hasOwn(topics, preset) ? preset : classify(text);
    latest = text; requests.push({ text, preset:!!preset }); requests = requests.slice(-5);
    bubble(text, 'visitor'); bubble(topics[topic].reply, 'assistant', topics[topic].route);
    byId('chatInput').value = ''; byId('chatNext').hidden = false; byId('chatInput').focus();
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest?.('[data-chat-open]');
    if (!trigger || event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || typeof dialog.showModal !== 'function') return;
    event.preventDefault(); opener = trigger; dialog.showModal(); document.documentElement.classList.add('agent-dialog-open');
    byId('elliotFilm')?.pause(); document.dispatchEvent(new Event('abacoa-conversation-open')); byId('chatClose').focus();
  });
  byId('chatClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!byId('elliotDialog')?.open) document.documentElement.classList.remove('agent-dialog-open');
    if (handoff) {
      const detail = handoff; handoff = null;
      document.dispatchEvent(new CustomEvent('abacoa-prepare-brief', { detail }));
    } else opener?.focus();
  });
  byId('chatForm').addEventListener('submit', event => { event.preventDefault(); respond(byId('chatInput').value); });
  document.querySelectorAll('[data-chat-prompt]').forEach(button => button.addEventListener('click', () => { const key = button.dataset.chatPrompt; if (topics[key]) respond(topics[key].prompt, key); }));
  byId('chatReset').addEventListener('click', () => { reset(); byId('chatInput').focus(); });
  byId('chatPrepare').addEventListener('click', () => {
    if (!latest) return;
    // Preserve only the visible part of each message if the brief reaches its length limit.
    let brief = 'I would like to discuss the following with Abacoa Digital:';
    const personal = [];
    for (const request of requests) {
      const visible = request.text.slice(0, Math.max(0, 2500 - brief.length - 2));
      if (!visible) break;
      brief += '\n\n' + visible;
      if (!request.preset) personal.push(visible);
    }
    handoff = { topic, brief, personal:personal.join('\n\n') };
    dialog.close();
  });
  reset();
})();
