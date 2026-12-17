import { Router } from 'express'
import { eq } from 'drizzle-orm'
import { hash, verify as argonVerify, Algorithm } from '@node-rs/argon2'
import type { Login, Totp } from '@saltline/shared'
import type { Db } from '../db/client'
import { admin, sessions } from '../db/schema'
import { sign, unsign, randomToken, sha256hex, setCookie, clearCookie, cookies } from '../lib/tokens'
import { verifyTotp } from '../lib/totp'
import { logAudit } from '../lib/audit'
import { ah, ApiError } from '../middleware/errors'
import { requireAdmin } from '../middleware/auth'
import { clientIp, rlLogin } from '../middleware/rateLimit'
import { validateBody } from '../middleware/validate'
import { loginSchema, totpSchema } from '@saltline/shared'

const SESSION_MS = 8 * 3600_000 // short: one shift
const TICKET_MS = 5 * 60_000
const LOCK_MS = 15 * 60_000
const MAX_FAILURES = 5

// Fixed-cost dummy verify so "unknown user" and "wrong password" look identical.
const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$6U8pK1n1QZxj4H6dPn7Xk5M3eO9tG1Z0vLx7Qj8Yb3E'

const argonOpts = { algorithm: Algorithm.Argon2id }

export function hashPassword(password: string) {
  return hash(password, argonOpts)
}

export default function authRoutes(db: Db) {
  const r = Router()

  r.post(
    '/login',
    rlLogin,
    validateBody(loginSchema),
    ah(async (req, res) => {
      const { username, password } = req.body as Login
      const ip = clientIp(req)
      const [row] = await db.select().from(admin).where(eq(admin.username, username)).limit(1)

      if (!row) {
        await argonVerify(DUMMY_HASH, password, argonOpts)
        throw new ApiError(401, 'BAD_CREDENTIALS', 'Invalid username or password.')
      }
      if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
        throw new ApiError(429, 'LOCKED_OUT', 'Too many attempts. Try again later.')
      }

      const ok = await argonVerify(row.passwordHash, password, argonOpts)
      if (!ok) {
        const failures = row.failedLoginCount + 1
        await db
          .update(admin)
          .set({
            failedLoginCount: failures,
            lockedUntil: failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MS) : null,
          })
          .where(eq(admin.id, row.id))
        await logAudit(db, { adminId: row.id, action: 'admin.login_failed', ip })
        throw new ApiError(401, 'BAD_CREDENTIALS', 'Invalid username or password.')
      }

      await db.update(admin).set({ failedLoginCount: 0, lockedUntil: null }).where(eq(admin.id, row.id))

      // Short-lived ticket proving the password step; TOTP turns it into a session.
      const exp = Date.now() + TICKET_MS
      res.json({ ticket: sign(`${row.id}.${exp}`) })
    }),
  )

  r.post(
    '/login/totp',
    rlLogin,
    validateBody(totpSchema),
    ah(async (req, res) => {
      const { ticket, code } = req.body as Totp
      const value = unsign(ticket)
      if (!value) throw new ApiError(401, 'BAD_TICKET', 'Sign in again.')
      const [adminId, expStr] = value.split('.')
      if (!adminId || Number(expStr) < Date.now()) {
        throw new ApiError(401, 'BAD_TICKET', 'Sign in again.')
      }
      const [row] = await db.select().from(admin).where(eq(admin.id, adminId)).limit(1)
      if (!row || !verifyTotp(row.totpSecret, code)) {
        await logAudit(db, { adminId: row?.id, action: 'admin.totp_failed', ip: clientIp(req) })
        throw new ApiError(401, 'BAD_CODE', 'Invalid code.')
      }

      const token = randomToken(32)
      await db.insert(sessions).values({
        tokenHash: sha256hex(token),
        adminId: row.id,
        ip: clientIp(req),
        expiresAt: new Date(Date.now() + SESSION_MS),
      })
      setCookie(res, 'sid', token, { maxAgeMs: SESSION_MS })
      await logAudit(db, { adminId: row.id, action: 'admin.login', ip: clientIp(req) })
      res.json({ username: row.username })
    }),
  )

  r.post(
    '/logout',
    requireAdmin(db),
    ah(async (req, res) => {
      const token = cookies(req).sid
      if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256hex(token)))
      clearCookie(res, 'sid')
      await logAudit(db, { adminId: req.admin!.id, action: 'admin.logout', ip: clientIp(req) })
      res.json({ ok: true })
    }),
  )

  r.get('/me', requireAdmin(db), (req, res) => {
    res.json({ username: req.admin!.username })
  })

  return r
}
