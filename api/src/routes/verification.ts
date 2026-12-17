import { Router } from 'express'
import { and, eq, gt } from 'drizzle-orm'
import type { Db } from '../db/client'
import { verifiedDevices } from '../db/schema'
import { DEVICE_TTL_DAYS } from '@saltline/shared'
import { startVerification, verifyCode } from '../lib/otp'
import { cookies, randomToken, setCookie, sha256hex, sign, unsign } from '../lib/tokens'
import { clientIp, rlOtp } from '../middleware/rateLimit'
import { validateBody } from '../middleware/validate'
import { ah, ApiError } from '../middleware/errors'
import { verificationStartSchema, verificationVerifySchema } from '@saltline/shared'

const DEVICE_COOKIE = 'device_id'
const DEVICE_MS = DEVICE_TTL_DAYS * 86_400_000

async function verifiedEmailFor(db: Db, req: { headers: Record<string, unknown>; cookies?: unknown }) {
  const raw = cookies(req as never)[DEVICE_COOKIE]
  const token = raw ? unsign(raw) : null
  if (!token) return null
  const [row] = await db
    .select()
    .from(verifiedDevices)
    .where(
      and(
        eq(verifiedDevices.tokenHash, sha256hex(token)),
        gt(verifiedDevices.expiresAt, new Date()),
      ),
    )
    .limit(1)
  return row?.email ?? null
}

export default function verificationRoutes(db: Db) {
  const r = Router()

  r.post(
    '/verification/start',
    rlOtp,
    validateBody(verificationStartSchema),
    ah(async (req, res) => {
      const { email } = req.body as { email: string }
      const verified = (await verifiedEmailFor(db, req)) === email
      if (verified) {
        res.json({ verified: true })
        return
      }
      await startVerification(db, email, clientIp(req))
      res.json({ verified: false })
    }),
  )

  r.post(
    '/verification/verify',
    rlOtp,
    validateBody(verificationVerifySchema),
    ah(async (req, res) => {
      const { email, code } = req.body as { email: string; code: string }
      await verifyCode(db, email, code)

      const token = randomToken(32)
      await db.insert(verifiedDevices).values({
        tokenHash: sha256hex(token),
        email,
        expiresAt: new Date(Date.now() + DEVICE_MS),
      })
      setCookie(res, DEVICE_COOKIE, sign(token), { maxAgeMs: DEVICE_MS })
      res.json({ verified: true })
    }),
  )

  return r
}

export { DEVICE_COOKIE, verifiedEmailFor, ApiError }
