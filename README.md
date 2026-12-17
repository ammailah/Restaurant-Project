# Salty's — restaurant ordering system

Pickup ordering for a real restaurant: a public site where customers browse the menu and
place pickup orders (cash at the counter), and one admin dashboard for the kitchen.

- **Everything runs on Vercel** as one Next.js app: pages, `/api/*` route handlers, and a
  PostgreSQL database (Neon). No separate API server to run or deploy.
- **Public site** (`web/app/`): menu browsing, cart, checkout with email verification
  (6-digit code), live order page at an unguessable URL with a 30-second cancel/edit window.
- **Admin dashboard** (`web/app/admin/`): live order board with sound alerts, status flow,
  prep times, menu management, promo codes, open/closed/pause controls, order history.
- **Server core** (`api/src/`): database schema (Drizzle), pricing, order state machine,
  OTP/email, auth, image processing — imported by the route handlers and by the CLI
  scripts (`migrate`, `seed`). Every body/query/param is zod-validated; every price is
  calculated server-side.

See [SECURITY.md](SECURITY.md) for the threat model and deploy-time requirements.

## Stack

| Layer     | Tech |
|-----------|------|
| Frontend  | Next.js 16 (App Router), React 19, TypeScript, Tailwind + custom CSS, GSAP + ScrollTrigger |
| Backend   | Next.js route handlers (`web/app/api/**`), PostgreSQL via Drizzle ORM (parameterized queries only) |
| Live      | 10-second polling (the spec's fallback channel — serverless holds no SSE streams) |
| Auth      | argon2id passwords, mandatory TOTP 2FA, httpOnly/Secure/SameSite=Strict session cookies |
| Hosting   | Vercel (serverless functions + Cron) with Neon Postgres |

## Repository layout

```
shared/   zod schemas + types + constants — the single validation source
api/      server core: db schema/migrations/seed + lib (pricing, orderState, otp, …)
web/      Next.js app: public site + /admin dashboard + all /api route handlers
scripts/  dev utilities (local SMTP sink, end-to-end smoke script)
```

## Local setup

Requirements: Node.js ≥ 20.12, PostgreSQL ≥ 14.

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
#    then edit .env — at minimum set DATABASE_URL, SESSION_SECRET, OTP_PEPPER,
#    TURNSTILE_* keys and SMTP_* credentials (see comments in the file).
#    Generate secrets with: openssl rand -hex 32

# 3. Create the database
createdb saltline   # or: psql -c 'CREATE DATABASE saltline'

# 4. Run
npm run dev         # site + API on :3000 (same origin)
```

Open http://localhost:3000 — first visit **creates nothing**: go to
http://localhost:3000/setup to create the admin account (choose a password, scan the
2FA secret once). That page also seeds the sample menu and starter promos. It returns
404 forever once an admin exists.

`npm run migrate` / `npm run seed` remain available for CLI seeding (they print the TOTP
enrollment URL). The running app also migrates a fresh database by itself on the first
request — there is nothing to run against a newly created Neon database.

### Testing the email flow locally

The only email the system sends is the 6-digit verification code. To test it without a
real mail server:

```bash
node scripts/smtp-sink.mjs     # accepts mail on :2525, appends to .mail-log
```

with `SMTP_HOST=127.0.0.1` and `SMTP_PORT=2525` in `.env`.

### End-to-end smoke

With a fresh local database and the site running:

```bash
npm run smoke       # setup → login+TOTP → OTP email → order lifecycle → admin board
```

## Deploying to Vercel

1. **Project**: connect this repo in Vercel; set **Root Directory** to `web`, framework
   Next.js (the included `web/vercel.json` schedules the daily retention cron).
2. **Database**: Vercel → Storage → **Neon** (one click — it injects `DATABASE_URL`).
   The app creates its own schema on the first request.
3. **Environment variables** (Project → Settings → Environment Variables) — see
   `.env.example` for the full annotated list. Generate `SESSION_SECRET`, `OTP_PEPPER`
   and `CRON_SECRET` as 32+ byte random strings. `CRON_SECRET` must match for the
   retention cron to run (Vercel sends it as a bearer token).
4. **SMTP_PASS**: create an app password for your Gmail account and paste it into the
   dashboard yourself. Never put it in chat or in a commit.
5. Deploy. First visit **`/setup`** on the live domain to create the admin account.

## How the order flow works

1. Customer browses the menu, adds items (sizes/spice levels are option groups), checks
   out with name, phone, email, optional notes. Honeypot + Cloudflare Turnstile on submit.
2. First order from a device: a 6-digit code is emailed (hashed in the DB, 10-minute
   expiry, max 5 attempts, max 3 codes per hour per email *and* per IP). The verified
   device is remembered 30 days via a signed httpOnly cookie.
3. The order is confirmed and lives at `/order/<token>` — a 128-bit random token, never a
   sequential id. The page shows live status (10 s polling), the kitchen's prep estimate,
   and the cancel/edit timer.
4. **30-second window**: the customer can cancel or edit. Starting an edit pauses the
   timer; confirming an edit starts a fresh 30 seconds. The server owns the timer and
   re-checks it on every cancel/edit (the window flips to locked lazily against the
   deadline — there is no in-process timer to lose). When it ends the order is locked.
5. Locked orders — and only locked orders — appear in the admin dashboard, so the kitchen
   never starts something that is about to change.

## Pre-launch checklist

**Configuration**
- [ ] `SESSION_SECRET`, `OTP_PEPPER`, `CRON_SECRET` set to unique 32+ byte random values
- [ ] Neon database connected (`DATABASE_URL` present; open `/` once and check the menu loads from the DB)
- [ ] `TURNSTILE_ENABLED=true` and real Cloudflare Turnstile keys (site + secret) — the
      shipped keys are Cloudflare's *test* keys
- [ ] `TURNSTILE_ENABLED=false` is refused when `NODE_ENV=production` — don't try it
- [ ] SMTP credentials tested (send yourself a code from the checkout)
- [ ] `/setup` completed on the production domain; TOTP enrolled and verified with a
      second device/backup; the printed secret stored somewhere safe
- [ ] `CONTACT_RETENTION_DAYS` set to your privacy policy (default 90)
- [ ] `ADMIN_IP_ALLOWLIST` set if admin access should be office/VPN-only (or put
      Cloudflare Access in front of `/admin`)

**Infrastructure**
- [ ] HTTPS everywhere (HSTS is sent by the app); custom domain attached in Vercel
- [ ] Retention cron enabled and firing (Vercel → Cron; check `/api/cron/retention`
      responds `{"purged":…}` with the bearer secret)
- [ ] `npm audit --omit=dev` clean (see SECURITY.md); lockfile committed
- [ ] Run one full order end-to-end on a real phone (menu → code → order page → kitchen → complete)
- [ ] Test the night mode by toggling **Closed** in the admin
- [ ] Test the popup promo (create a promo with "show as popup", clear session storage)

**After launch**
- [ ] Audit log reviewed weekly (`audit_log` table)
- [ ] Retention job verified (old orders lose contact details after X days)
- [ ] Neon point-in-time restore / backups confirmed in the Neon console
