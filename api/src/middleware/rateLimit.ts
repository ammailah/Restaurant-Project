import { rateLimit } from 'express-rate-limit'
import type { RequestHandler } from 'express'

// Per IP. Strictest tiers on order creation, OTP, login and promo attempts.
// In-memory store: single-instance only (see SECURITY.md for the multi-node swap).

const make = (limit: number, windowMs: number): RequestHandler =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { trustProxy: false, xForwardedForHeader: false },
    handler: (_req, res) =>
      res
        .status(429)
        .json({ error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please slow down.' } }),
  })

export const rlGlobal = make(300, 60_000)
export const rlLogin = make(10, 15 * 60_000) // + account lockout in the route
export const rlOtp = make(15, 15 * 60_000) // + 3/hour/email+IP in DB
export const rlOrderCreate = make(5, 10 * 60_000) // strictest
export const rlOrderMutate = make(20, 5 * 60_000)
export const rlPromo = make(15, 10 * 60_000)
export const rlAdminMutate = make(120, 60_000)

export const clientIp = (req: { ip?: string }) => req.ip ?? 'unknown'
