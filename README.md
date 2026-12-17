# The Salt Line — restaurant ordering system

Pickup ordering for a real restaurant: a public site where customers browse the menu and
place pickup orders (cash at the counter), and one admin dashboard for the kitchen.

- **Public site** (`web/`): menu browsing, cart, checkout with email verification (6-digit
  code), live order page at an unguessable URL with a 30-second cancel/edit window.
- **Admin dashboard** (`web/app/admin/`): live order board with sound alerts, status flow,
  prep times, menu management, promo codes, open/closed/pause controls, order history.
- **API** (`api/`): Express + TypeScript + PostgreSQL (Drizzle). Every body/query/param is
  zod-validated, every price is calculated server-side.

See [SECURITY.md](SECURITY.md) for the threat model and deploy-time requirements.

## Stack

| Layer     | Tech |
|-----------|------|
| Frontend  | Next.js 14 (App Router), React 18, TypeScript, Tailwind + custom CSS, GSAP + ScrollTrigger |
| Backend   | Node.js, Express 4, TypeScript, PostgreSQL via Drizzle ORM (parameterized queries only) |
| Live      | Server-Sent Events with automatic polling fallback (10 s) |
| Auth      | argon2id passwords, mandatory TOTP 2FA, httpOnly/Secure/SameSite=Strict session cookies |

## Repository layout

```
shared/   zod schemas + types + constants — the single validation source
api/      Express API (src/routes, src/lib, src/middleware, src/db)
web/      Next.js app (public site + /admin dashboard)
scripts/  dev utilities (local SMTP sink for testing the code email)
```

## Setup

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

# 4. Migrations
npm run generate    # regenerates SQL from api/src/db/schema.ts (already committed)
npm run migrate     # applies api/drizzle/*.sql

# 5. Seed (admin account + sample menu + promo codes)
npm run seed
#    The seed prints the TOTP enrollment URL ONCE — scan it with your
#    authenticator app before closing the terminal.

# 6. Run (two terminals)
npm run dev:api     # API on :4000
npm run dev:web     # site on :3000 (proxies /api/* to :4000)
```

Open http://localhost:3000 (public site) and http://localhost:3000/admin (kitchen).

### Testing the email flow locally

The only email the system sends is the 6-digit verification code. To test it without a
real mail server:

```bash
node scripts/smtp-sink.mjs     # accepts mail on :2525, appends to .mail-log
```

with `SMTP_HOST=127.0.0.1` and `SMTP_PORT=2525` in `.env`.

### Production build

```bash
npm run build       # builds api (tsc → api/dist) and web (.next)
npm run start:api   # node api/dist/api/src/index.js
npm run start:web   # next start -p 3000
```

Put the web server behind HTTPS and proxy `/api/*` to the API (or serve both under the
same registrable domain — see SECURITY.md). Set `WEB_ORIGINS` to the real public origin(s).

## How the order flow works

1. Customer browses the menu, adds items (sizes/spice levels are option groups), checks
   out with name, phone, email, optional notes. Honeypot + Cloudflare Turnstile on submit.
2. First order from a device: a 6-digit code is emailed (hashed in the DB, 10-minute
   expiry, max 5 attempts, max 3 codes per hour per email *and* per IP). The verified
   device is remembered 30 days via a signed httpOnly cookie.
3. The order is confirmed and lives at `/order/<token>` — a 128-bit random token, never a
   sequential id. The page shows live status (SSE, 10 s polling fallback), the kitchen's
   prep estimate, and the cancel/edit timer.
4. **30-second window**: the customer can cancel or edit. Starting an edit pauses the
   timer; confirming an edit starts a fresh 30 seconds. The server owns the timer and
   re-checks it on every cancel/edit. When it ends the order is locked.
5. Locked orders — and only locked orders — appear in the admin dashboard, so the kitchen
   never starts something that is about to change.

## Pre-launch checklist

**Configuration**
- [ ] `SESSION_SECRET` and `OTP_PEPPER` set to unique 32+ byte random values (never shipped defaults)
- [ ] `TURNSTILE_ENABLED=true` and real Cloudflare Turnstile keys (site + secret)
- [ ] `TURNSTILE_ENABLED=false` is refused when `NODE_ENV=production` — don't try it
- [ ] SMTP credentials tested (send yourself a code)
- [ ] `WEB_ORIGINS` lists exactly the production origin(s), no wildcards
- [ ] `ADMIN_PASSWORD` changed to a strong passphrase before seeding; re-seed if needed
- [ ] TOTP enrolled and verified with a second device/backup
- [ ] `CONTACT_RETENTION_DAYS` set to your privacy policy (default 30)
- [ ] `ADMIN_IP_ALLOWLIST` set if admin access should be office/VPN-only
- [ ] `TRUST_PROXY` set correctly for your reverse proxy (needed for accurate rate limits + audit IPs)

**Infrastructure**
- [ ] HTTPS everywhere (HSTS is sent by both servers); TLS terminated at the proxy
- [ ] PostgreSQL not exposed to the internet; backups scheduled + restore tested
- [ ] `uploads/` on persistent storage with regular backups
- [ ] Rate limits reviewed for expected traffic (in-memory store → swap for Redis before running replicas)
- [ ] `npm audit` clean (see SECURITY.md); lockfile committed
- [ ] Log aggregation in place — logs never contain passwords, codes or full emails
- [ ] Run one full order end-to-end on a real phone (menu → code → order page → kitchen → complete)
- [ ] Test the night mode by toggling **Closed** in the admin
- [ ] Test the popup promo (create a promo with "show as popup", clear session storage)
- [ ] Clock sync (NTP) on all servers — TOTP and window timers depend on it

**After launch**
- [ ] Audit log reviewed weekly (`audit_log` table)
- [ ] Retention job verified (old orders lose contact details after X days)
- [ ] Backup restore drill on a staging copy
