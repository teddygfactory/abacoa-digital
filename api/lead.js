// Vercel Edge Function: screens contact-form submissions for bots, then
// proxies real ones to the abacoa-agent webhook on Railway with the secret
// header added server-side. Keeps the webhook secret out of the browser.
//
// Required env vars (Vercel project settings):
//   LEADS_URL       e.g. https://abacoa-agent-production.up.railway.app/leads
//   LEADS_SECRET    the value of WEBHOOK_SECRET on the Railway service
//
// Optional env vars (spam protection, see README):
//   ALLOWED_ORIGINS       comma-separated extra origins allowed to post
//                         (abacoadigital.com and www are always allowed)
//   REQUIRE_FORM_SIGNALS  the hidden blank field and the fill timer are required
//                         on every request; set "0" to stop requiring them
//   TURNSTILE_SECRET      Cloudflare Turnstile secret key; when set, every
//                         request must carry a valid Turnstile token
//
// Rejected submissions never become leads. They go to the agent's quiet holding
// list, and the visitor sees a visible non-success response so a real person can
// retry or use the form's email fallback.
// Origin and client-side signals are filters, not proof of a human visitor.

export const config = { runtime: 'edge' };

const DEFAULT_ORIGINS = ['https://abacoadigital.com', 'https://www.abacoadigital.com'];
const MIN_FILL_MS = 3000;
const MAX_BODY_BYTES = 50000;
const UPSTREAM_TIMEOUT_MS = 12000;
const HOLD_TIMEOUT_MS = 3000;
const TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_TIMEOUT_MS = 4000;
const FORM_FIELDS = { name: 200, email: 200, company: 200, message: 10000 };
const EXTRA_FIELDS = { role: 200, phone: 80, budget: 200, timeline: 200, website: 2048, referral: 500, plan: 100, term: 100, businessType: 200, notes: 10000 };

export default function handler(req) {
  return handle(req, { env: process.env, fetchImpl: fetch });
}

export async function handle(req, { env, fetchImpl }) {
  const allowed = allowedOrigins(env);
  const origin = req.headers.get('origin') || '';
  const originOk = allowed.includes(origin);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: originOk ? 204 : 403, headers: corsHeaders(originOk ? origin : '') });
  }
  if (req.method !== 'POST') {
    return json({ ok: false, error: 'method not allowed' }, 405, origin, originOk);
  }

  if (!originOk) return json({ ok: false, error: 'submission refused' }, 403, origin, false);
  if ((req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json({ ok: false, error: 'JSON required' }, 415, origin, true);
  }
  const { LEADS_URL, LEADS_SECRET } = env;
  if (!LEADS_URL || !LEADS_SECRET) {
    return json({ ok: false, error: 'lead webhook not configured' }, 500, origin, true);
  }
  let payload;
  try {
    payload = await readBoundedJson(req);
  } catch (error) {
    return json({ ok: false, error: error.status === 413 ? 'request too large' : 'invalid json' }, error.status || 400, origin, true);
  }
  if (!validPayload(payload)) return json({ ok: false, error: 'invalid payload' }, 400, origin, true);

  // Public form input cannot assert internal state, verification or consent.
  const forward = {};
  for (const key of Object.keys(FORM_FIELDS)) if (key in payload) forward[key] = payload[key];
  if (payload.extra) {
    forward.extra = {};
    for (const key of [...Object.keys(EXTRA_FIELDS), 'services']) {
      if (key in payload.extra) forward.extra[key] = payload.extra[key];
    }
  }

  const verdict = await screen(payload, { env, fetchImpl, originOk, ip: clientIp(req) });
  if (verdict.block) {
    // Reasons only; no names, emails or phone numbers in the logs.
    console.log(JSON.stringify({ event: 'lead_blocked', reasons: verdict.reasons }));
    await holdRefused(forward, verdict.reasons, { url: LEADS_URL, secret: LEADS_SECRET, fetchImpl });
    return json({ ok: false, error: verdict.status === 503 ? 'verification unavailable; retry or email us' : 'submission not verified; retry or email us' }, verdict.status || 403, origin, originOk);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const upstream = await fetchImpl(LEADS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Webhook-Secret': LEADS_SECRET },
      body: JSON.stringify(forward),
      signal: controller.signal,
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', ...(upstream.headers.get('retry-after') ? { 'Retry-After': upstream.headers.get('retry-after') } : {}), ...corsHeaders(originOk ? origin : '') },
    });
  } catch {
    return json({ ok: false, error: 'upstream unreachable' }, 502, origin, originOk);
  } finally {
    clearTimeout(timeout);
  }
}

// Keep a refused form where it can be looked up later without alerting anyone.
// Best effort: the visitor gets the same answer if this fails.
async function holdRefused(form, reasons, { url, secret, fetchImpl }) {
  const target = url.replace(/\/leads\/?$/, '/held-leads');
  if (target === url) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HOLD_TIMEOUT_MS);
  try {
    const res = await fetchImpl(target, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Webhook-Secret': secret },
      body: JSON.stringify({ ...form, reasons }),
      signal: controller.signal,
    });
    if (!res.ok) console.log(JSON.stringify({ event: 'hold_failed', status: res.status }));
  } catch {
    console.log(JSON.stringify({ event: 'hold_failed' }));
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- screening

export async function screen(payload, { env, fetchImpl, originOk, ip }) {
  const hard = [];

  // 1. Browser-origin filter. A direct client can forge this header.
  if (!originOk) hard.push('origin');

  // 2. Form signals (honeypot + fill time). Both live forms send them.
  const requireSignals = env.REQUIRE_FORM_SIGNALS !== '0';
  const hp = payload._hp;
  if (typeof hp === 'string' && hp.trim() !== '') hard.push('honeypot');
  const elapsed = payload._elapsed_ms;
  const validTimer = typeof elapsed === 'number' && Number.isFinite(elapsed) && elapsed >= 0;
  if (requireSignals) {
    if (typeof hp !== 'string') hard.push('honeypot_missing');
    if (!validTimer) hard.push('timer_invalid');
  }
  // Autofill and accessibility tools can be fast. Timing alone never blocks.
  const tooFast = validTimer && elapsed < MIN_FILL_MS;

  if (hard.length) return { block: true, reasons: hard };

  // 3. Narrow pattern screening, not a general bot classifier. Dotted Gmail,
  // broad interests and camel-case names are not sufficient grounds to reject.
  const soft = contentSignals(payload);
  if (tooFast) soft.push('too_fast');
  if (looksAutomated(soft)) return { block: true, reasons: soft };

  // 4. Cloudflare Turnstile, when configured.
  if (env.TURNSTILE_SECRET) {
    const result = await verifyTurnstile(payload.turnstileToken, env.TURNSTILE_SECRET, ip, fetchImpl, allowedHostnames(env));
    if (result === 'fail') return { block: true, reasons: ['turnstile', ...soft] };
    if (result === 'unavailable') return { block: true, status: 503, reasons: ['turnstile_unavailable'] };
  }

  return { block: false, reasons: soft };
}

// Each signal can happen to a real customer, so it takes a combination to block:
// every box ticked plus something else odd, or gibberish in more than one field.
export function looksAutomated(signals) {
  const has = (...names) => names.some(name => signals.includes(name));
  if (has('every_service_checked')) return has('random_name', 'random_notes', 'random_company', 'garbled_name', 'garbled_company', 'dotted_gmail', 'too_fast');
  if (has('random_notes')) return has('random_name', 'random_company', 'garbled_name', 'garbled_company', 'too_fast');
  return has('dotted_gmail') && has('random_name', 'garbled_name') && has('random_company', 'garbled_company');
}

export function contentSignals(payload) {
  const extra = payload.extra && typeof payload.extra === 'object' ? payload.extra : {};
  const signals = [];

  if (looksRandom(payload.name)) signals.push('random_name');
  else if (looksGarbled(payload.name)) signals.push('garbled_name');

  const notes = [extra.notes, notesFromMessage(payload.message)].filter(Boolean);
  // Check line by line: the free-look form adds its own lines above the note.
  if (notes.some(note => String(note).split('\n').some(looksRandom))) signals.push('random_notes');

  const company = [payload.company, extra.businessType].filter(Boolean);
  if (company.some((c) => looksRandom(stripSuffix(c)))) signals.push('random_company');
  else if (company.some((c) => looksGarbled(stripSuffix(c)))) signals.push('garbled_company');

  const services = Array.isArray(extra.services) ? extra.services : [];
  if (services.length >= 7) signals.push('every_service_checked');

  if (dottedGmail(payload.email)) signals.push('dotted_gmail');

  return signals;
}

// A run of letters with no spaces that flips from lower to upper case
// three or more times: "FGkbRjBMqHNVZjze", "tPeFRanRoZnKebApBGXocwBL".
// Real names typed without a space ("DeShawnMcKinney") can hit this too,
// which is why one content signal alone never blocks.
export function looksRandom(value) {
  if (typeof value !== 'string') return false;
  const s = value.trim();
  if (s.length < 10 || !/^[A-Za-z]+$/.test(s)) return false;
  let flips = 0;
  for (let i = 1; i < s.length; i++) {
    if (/[a-z]/.test(s[i - 1]) && /[A-Z]/.test(s[i])) flips++;
  }
  return flips >= 3;
}

// Five or more consonants in a row inside a word: "Vpxlcxcn", "Dnhtlen".
// Some real names do this ("Goldschmidt"), so it never blocks by itself.
// Short all-capital words are skipped, so "BCDFG LLC" reads as initials.
export function looksGarbled(value) {
  if (typeof value !== 'string') return false;
  return value.split(/[^A-Za-z]+/).some(word => !(word.length <= 6 && word === word.toUpperCase()) && /[bcdfghjklmnpqrstvwxz]{5}/i.test(word));
}

// Dotted Gmail addresses are common and never justify a rejection alone.
export function dottedGmail(email) {
  if (typeof email !== 'string') return false;
  const m = email.trim().toLowerCase().match(/^([^@]+)@(gmail|googlemail)\.com$/);
  return Boolean(m) && (m[1].match(/\./g) || []).length >= 3;
}

function notesFromMessage(message) {
  if (typeof message !== 'string') return '';
  const idx = message.indexOf('— Notes —');
  return idx === -1 ? '' : message.slice(idx + '— Notes —'.length).trim();
}

function stripSuffix(name) {
  return String(name).replace(/\s+(LLC|L\.L\.C\.|Inc\.?|Co\.?|Corp\.?)$/i, '').trim();
}

async function verifyTurnstile(token, secret, ip, fetchImpl, hostnames) {
  if (typeof token !== 'string' || token.trim() === '' || token.length > 2048) return 'fail';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TURNSTILE_TIMEOUT_MS);
  try {
    const body = { secret, response: token };
    if (ip) body.remoteip = ip;
    const res = await fetchImpl(TURNSTILE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return 'unavailable';
    const data = await res.json();
    if (data && data.success === true) {
      if (!hostnames.includes(data.hostname) || data.action !== 'lead') return 'fail';
      return 'pass';
    }
    const codes = (data && data['error-codes']) || [];
    // Keep verification failures out of the agent; the form offers a retry/email path.
    return codes.includes('internal-error') ? 'unavailable' : 'fail';
  } catch {
    // Fail closed: an outage must not turn arbitrary token strings into approval.
    return 'unavailable';
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- helpers

function validPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false;
  if (typeof payload.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email.trim())) return false;
  for (const [key, max] of Object.entries(FORM_FIELDS)) {
    if (key in payload && (typeof payload[key] !== 'string' || payload[key].length > max)) return false;
  }
  if ('extra' in payload) {
    if (!payload.extra || typeof payload.extra !== 'object' || Array.isArray(payload.extra)) return false;
    for (const [key, max] of Object.entries(EXTRA_FIELDS)) {
      if (key in payload.extra && (typeof payload.extra[key] !== 'string' || payload.extra[key].length > max)) return false;
    }
    const services = payload.extra.services;
    if (services !== undefined && (!Array.isArray(services) || services.length > 20 || services.some(value => typeof value !== 'string' || value.length > 200))) return false;
  }
  return true;
}

async function readBoundedJson(req) {
  const declared = Number(req.headers.get('content-length'));
  if (declared > MAX_BODY_BYTES) throw Object.assign(new Error('size'), { status: 413 });
  if (!req.body) throw new Error('empty');
  const reader = req.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw Object.assign(new Error('size'), { status: 413 });
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

function allowedOrigins(env) {
  const extra = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return [...DEFAULT_ORIGINS, ...extra];
}

function allowedHostnames(env) {
  return allowedOrigins(env).flatMap(origin => { try { return [new URL(origin).hostname]; } catch { return []; } });
}

function clientIp(req) {
  const fwd = req.headers.get('x-forwarded-for') || '';
  return fwd.split(',')[0].trim();
}

function json(body, status, origin, originOk) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(originOk ? origin : '') },
  });
}

function corsHeaders(origin) {
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
    'Cache-Control': 'no-store',
  };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}
