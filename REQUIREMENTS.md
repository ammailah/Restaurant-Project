# Project requirements

SALTY'S restaurant ordering system. Pickup-only fast-food ordering for one restaurant:
burgers, broast, fries and shakes (never seafood), prices in Pakistani Rupees (Rs), one
language (English), located at Johar Town Block B, Lahore.

## Roles

- **Customer**: anyone visiting the public site. No account, no login.
- **Admin**: the restaurant operator (one admin identity) using the dashboard.

## Scope

In scope: public customer site, one admin dashboard, email verification, live order
tracking, promotions, menu management, order history.

Out of scope: delivery, online payment, multi-language, multi-currency, multi-restaurant,
customer accounts, two-factor authentication (deliberately removed; login is username and
password only).

## Functional requirements

### Menu and browsing

- The public site shows the menu grouped by category (burgers, chicken, fries and sides,
  shakes and drinks) with photo, name, short description and price per item.
- Menu cards stay short. Sizes, spice levels and other add-ons appear only inside the
  product detail popup, never on the card.
- Each product has option groups (single or multiple choice, required or optional) with
  price deltas, and per-option and per-product sold-out states.

### Cart

- The customer builds a cart with quantities (capped per item), chosen options and a live
  subtotal. The cart persists across pages and can be edited before checkout.

### Checkout and email verification

- Checkout collects name, phone, email and optional notes, protected by a honeypot field
  and a Cloudflare Turnstile challenge.
- First order from a device requires a 6-digit email code: hashed storage, 10-minute
  expiry, maximum 5 verification attempts, maximum 3 codes per hour per email and per IP.
  The verified device is remembered 30 days with a signed httpOnly cookie. The code email
  is the only email the system sends.

### Orders

- Every confirmed order lives at an unguessable URL built from a 128-bit random token.
  Never a sequential id.
- The order page shows live status (polled every 10 seconds), the kitchen's prep time
  estimate and the remaining cancel/edit window.
- Order status flows one way: Received, Seen, Preparing, Ready, Completed, with a separate
  Cancelled outcome carrying a reason. The server owns the state machine.

### Cancel and change window

- The customer may cancel or edit the order for 30 seconds after confirmation. Starting
  an edit pauses the timer; confirming an edit starts a fresh 30 seconds. The server owns
  the deadline and re-checks it on every mutation. After the window the order locks.

### Promotions and discounts

- Admin can create, edit and disable promo codes with either percentage or fixed-amount
  discounts, optional expiry and usage limits. Codes can also be flagged to show as a
  homepage popup.
- The popup promo appears on the homepage only, appears after 2 seconds, once per
  session, and never animates for reduced-motion users.
- All discounts and final prices are computed server-side. Client prices are display only.

### Restaurant status

- Admin can toggle the shop Open or Closed (closed shows a rested sign and blocks
  ordering) and pause ordering temporarily when the kitchen is behind.

### Admin access

- First visit to /setup creates the admin password (argon2id, minimum 12 characters).
  Login is username plus password with generic error messages.
- Sessions are httpOnly, Secure, SameSite=Strict cookies, valid 8 hours, with server-side
  logout. Login is rate limited with a lockout after repeated failures.
- Every admin mutation is written to an audit log.

### Admin dashboard

- Live order board with visual and sound alerts for new orders (10-second polling),
  status actions, prep time editing, and cancellation with a reason.
- Menu management: items, categories, option groups, prices, sold-out flags and product
  photos (uploaded images are re-encoded server-side and stored in the database).
- Promo management: full CRUD.
- Order history with search by name, phone or token.

### Contact data handling

- Customer contact details (phone, email) are deleted automatically after a configurable
  retention period (default 90 days) by a daily scheduled job.

## Non-functional requirements

- **Security**: parameterized queries only, zod validation on every body, query and route
  param, strict CSP and HSTS, CSRF double-submit protection on mutations, per-IP rate
  limits on all public endpoints, default-deny auth for admin routes, no secrets in logs.
- **Performance**: static-first pages where possible, lazy image loading, 10-second
  polling as the live channel (serverless holds no persistent streams).
- **Reliability**: all timers and business rules enforced on the server. Any client can
  refresh or go offline without corrupting order state.
- **Usability**: fully responsive (mobile, tablet, desktop), keyboard-accessible dialogs,
  reduced-motion support, no custom cursor.
- **Maintainability**: TypeScript across the codebase, one shared zod schema source
  (`shared/`), database migrations checked in, lockfile committed.

## Constraints

- Runs entirely on Vercel (one Next.js app: pages, `/api/*` handlers, cron) with Neon
  PostgreSQL. No separate backend service.
- Node.js 20.12 or newer for local development, PostgreSQL 14 or newer.
- Money is stored as integer paisa. Display currency is Rs.
