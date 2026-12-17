# Security

## Threat model

This system handles customer contact details (name, phone, email), a single privileged
admin account controlling a live kitchen, and money-adjacent data (prices, discounts).
It is internet-facing, so the main threats are:

| Threat | Example |
|--------|---------|
| Account takeover | Brute-force / credential stuffing against the admin login |
| Order fraud | Bots placing fake orders, price/option tampering, replaying promo codes |
| IDOR / data leak | Reading someone else's order via an id; guessing order URLs |
| XSS / injection | Menu text, notes or names carrying scripts; SQL injection |
| CSRF | Forging admin or customer state changes from another site |
| Spam / abuse | OTP email bombing, order spam, login hammering |
| Supply chain | Malicious or vulnerable dependencies |
| Server compromise | DB dump exposing passwords, codes, sessions |

## What is mitigated in code

**Auth & admin**
- argon2id password hashing (`@node-rs/argon2`), minimum 12 characters at seed.
- Mandatory TOTP 2FA (RFC 6238, ±1 step drift) — login is a two-step password → code flow;
  the password step only issues a 5-minute signed ticket.
- Sessions: random 256-bit token, only its SHA-256 is stored; `httpOnly`, `Secure`,
  `SameSite=Strict` cookie; 8-hour expiry; new session per login (rotation); deleted
  server-side on logout (revocation).
- Login rate limit (10/15 min per IP) + account lockout after 5 failures (15 min).
  Identical generic errors and identical response cost for unknown user vs wrong password
  (dummy argon2 verify) — no user enumeration.
- Everything under `/api/admin` is behind `requireAdmin` **by default**; public endpoints
  are explicitly mounted outside it. Optional `ADMIN_IP_ALLOWLIST`.
- Audit log (`audit_log`) for login, failures, status changes, cancellations, menu/promo
  edits, settings changes — timestamp + IP + ids/transitions only.

**API & app**
- Strict CSP with nonces + `strict-dynamic` on the web (Next.js middleware), security
  headers + HSTS (2 years, includeSubDomains) via `headers()`, `nosniff`, frame denial.
- Same-origin API (route handlers ship in the same deployment); state-changing requests
  additionally require a matching `Origin` (or a `WEB_ORIGINS` entry).
- CSRF: signed double-submit token (`/api/csrf` + `x-csrf-token` header) on every
  state-changing request, plus Origin validation.
- Rate limits per IP and route, counted in the database (they survive across serverless
  instances); strictest tiers on order creation (5/10 min), OTP (15/15 min), login,
  and promo quotes.
- Checkout: honeypot field + Cloudflare Turnstile (verified server-side, fails closed).
- All prices, option costs, discounts and totals are computed server-side from the DB —
  the client never sends a price. Unavailable items, sold-out options and invalid option
  combos (wrong group, min/max selection) are rejected. Quantity capped at 20/item and
  20 distinct items per order.
- Parameterized queries only (Drizzle ORM — no string-built SQL). React escapes all user
  text on output; `dangerouslySetInnerHTML` is not used anywhere.
- Orders are only addressable by a 128-bit random token (unguessable URL, no sequential
  ids, no cross-order endpoints). Admin order endpoints require session auth and only
  operate on locked orders. Customer endpoints only accept the order token — there is no
  way to enumerate or reference another order.
- One state machine (`api/src/lib/orderState.ts`) enforces legal status transitions;
  cancel/edit additionally re-check the server-owned 30-second window on every request.
  Locked or cancelled orders can't be edited or resurrected.
- Email verification codes: 6 digits, stored as keyed HMAC-SHA256 (OTP_PEPPER) so a DB
  dump alone can't brute-force them; 10-minute expiry, 5 attempts, max 3 codes/hour per
  email and per IP (enforced in DB), one code at a time.
- Verified-device cookie is signed (HMAC), bound to the verified email, 30 days, and
  required before order creation — server-side, not just hidden in the UI.
- Order creation is blocked server-side when the restaurant is closed or paused.
- Image uploads: magic-byte sniffing (JPEG/PNG/WebP), 5 MB limit, full re-encode through
  sharp (strips EXIF/payloads), random UUID filenames, stored as bytes in PostgreSQL
  (serverless has no durable disk) and served with `nosniff` under a strict filename
  allowlist.
- Secrets only in env vars, validated at startup with zod (fail fast, values never echoed).
- Errors are generic (`{error:{code,message}}`); internals and stacks only reach server logs.
- Logs and audit entries never contain passwords, codes, or full emails.
- Retention: customer name/phone/email/notes are wiped from orders after
  `CONTACT_RETENTION_DAYS` (default 90) by a daily Vercel Cron (bearer-secret guarded).
- Dependency versions are pinned exactly and `package-lock.json` is committed.

## What must be configured at deploy time

1. **HTTPS** — Vercel terminates TLS and the app sends HSTS. Cookies are `Secure`
   and will not work over plain HTTP (except on localhost).
2. **Same origin** — web and API ship from one deployment and cookies are
   `SameSite=Strict`, so serve the site from a single origin (Vercel does this by
   default). Pointing a different site at the API will silently drop cookies.
3. **Secrets** — unique `SESSION_SECRET` / `OTP_PEPPER` per environment; rotate on any
   suspicion of leak (this invalidates sessions, device cookies and codes).
4. **Access** — PostgreSQL reachable only through the Neon ↔ Vercel integration. Admin
   can be further restricted with `ADMIN_IP_ALLOWLIST` or Cloudflare Access in front of
   `/admin`.
5. **Backups** — Neon point-in-time restore / scheduled snapshots; test restores.
   Without backups, a compromised account means total data loss.
6. **Cron** — `CRON_SECRET` set and the Vercel cron enabled (daily contact retention +
   stale rate-limit row cleanup).
7. **SMTP** — use a reputable provider with SPF/DKIM so the verification code actually
   arrives; the system sends no other email, so a domain with clean reputation matters.
8. **Clock sync (NTP)** — TOTP windows and the 30-second order timer assume sane clocks.
9. **`npm audit`** — run before each release. `npm run audit:deps` (production
   dependencies) reports **0 vulnerabilities**. There are 4 moderate *dev-only*
   advisories inside drizzle-kit's deprecated esbuild wrapper (migration generator
   tooling, never deployed or exposed to a network); npm's suggested "fix" is a
   downgrade to an ancient drizzle-kit and is not applicable.

## Known limitations (accepted, documented)

- Live updates poll every 10 s (serverless holds no SSE streams): status changes reach
  the customer page and the kitchen board within about 10 s.
- `style-src 'unsafe-inline'` on the web CSP: required by the Turnstile widget and
  CSS-in-JS style mutations. All script execution is nonce-gated; no inline scripts.
- A verified device can skip re-verification for 30 days — if a shared device is used,
  customers should use their own phone (the cookie is per-browser and can be cleared).
- Cash-only payments mean no payment fraud surface — but also no payment guarantees;
  the cancel window + kitchen visibility rules are the abuse controls.
