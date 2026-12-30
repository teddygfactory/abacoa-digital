# Abacoa Digital — Landing Page

Static HTML pages plus one Vercel Edge function. No build step. Deploys to Vercel.

## Files

- `index.html` — homepage
- `services.html`, `see-it-work.html`, `work.html`, `about.html` — what we do, demos, prototypes, company
- `start.html` — sign-up page; `?offer=` picks the service (see `OFFERS` in its script). Styles in `assets/start.css`
- `contact.html` — one-page inquiry form; `?topic=fresh-eyes` shows the short free-look version
- `pay.html` — invoice payments for customers with a signed agreement
- `robots.txt`, `sitemap.xml` — for search engines; add new public pages to the sitemap
- `briar.html`, `bramble.html`, `polish.html` — working prototypes; code in `assets/products/`, no server, nothing typed is sent. Tests: `node --test tests/*.test.js` (the browser ones need Playwright, and are skipped without it). Assets: map from OpenStreetMap and Overture Maps (ODbL, keep the credit on the map), room and card photos from Poly Haven (CC0), voices made with Kokoro-82M (Apache-2.0).
- `api/lead.js` — Vercel Edge function that proxies form submissions to the abacoa-agent webhook on Railway
- `vercel.json` — sensible security headers for Vercel deploys

## Run locally

```bash
# Python (built into every Mac/Linux box)
python3 -m http.server 8000

# Or Node
npx serve .
```

Then open `http://localhost:8000`. Note: `/api/lead` only runs on Vercel, so the form falls back to mailto when run via the local static server.

## Deploy to Vercel

```bash
npm i -g vercel       # one-time install
vercel                # deploy preview
vercel --prod         # promote to production
```

Or push to GitHub and import at vercel.com. Vercel auto-detects the static site plus the `api/` Edge function.

---

## Features

### Light and dark

The header button switches themes and saves the choice in localStorage. Every page starts dark.

### Forms (`contact.html`, `start.html`)

Both are single-page forms that check the required fields and send to `/api/lead`. Each request carries `_hp` (a hidden box people leave blank) and `_elapsed_ms`, and `/api/lead` refuses requests without them (set `REQUIRE_FORM_SIGNALS=0` in Vercel to turn that off). It also refuses combinations that real customers don't send, such as every box ticked with a scrambled name. Refused visitors see a notice with our email address.

### Form submission — agent webhook with mailto fallback

Submissions POST to `/api/lead`, a Vercel Edge function that forwards the payload to the `abacoa-agent` `/leads` webhook on Railway with the secret header added server-side. The browser never sees the secret. The agent triages each lead and posts it to Telegram in seconds.

Required Vercel env vars (Settings → Environment Variables):

| Name | Value |
| --- | --- |
| `LEADS_URL` | Railway URL of the agent, e.g. `https://abacoa-agent-production.up.railway.app/leads` |
| `LEADS_SECRET` | The same value as `WEBHOOK_SECRET` on the Railway service |

If the proxy is unreachable, the form falls back to a `mailto:` to `hello@abacoadigital.com` so nothing is silently lost.

### Optional integrations

**PostHog analytics** — set `POSTHOG_KEY` in the pages you want to measure. Empty means off.

**Booking link** — Paste the same approved booking URL between the quotes in `BOOKING_URL = ''` in `contact.html` and `start.html`. Leave both empty to hide the button after submission.

---

## Brand tokens

CSS variables in `assets/page-base.css` and `obsidian.css`. Themes defined under `html[data-theme="dark"]` and `html[data-theme="light"]`.

```
--gold: #d4af37          /* matches the logo */
--serif: "Fraunces"      /* display headlines */
--sans: "DM Sans"        /* body text */
```
