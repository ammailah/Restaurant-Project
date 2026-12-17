import { eq } from 'drizzle-orm'
import { totpSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { admin, sessions } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { body, ApiError } from '@saltline/api/lib/errors'
import { randomToken, sha256hex, unsign } from '@saltline/api/lib/tokens'
import { verifyTotp } from '@saltline/api/lib/totp'
import { route, setCookie } from '@saltline/api/http'

const SESSION_MS = 8 * 3600_000 // short: one shift

export const POST = route({ key: 'login', rl: [10, 900_000] }, async ({ req, ip }) => {
  const { ticket, code } = await body(req, totpSchema)
  const value = unsign(ticket)
  if (!value) throw new ApiError(401, 'BAD_TICKET', 'Sign in again.')
  const [adminId, expStr] = value.split('.')
  if (!adminId || Number(expStr) < Date.now()) {
    throw new ApiError(401, 'BAD_TICKET', 'Sign in again.')
  }
  const [row] = await db.select().from(admin).where(eq(admin.id, adminId)).limit(1)
  if (!row || !verifyTotp(row.totpSecret, code)) {
    await logAudit(db, { adminId: row?.id, action: 'admin.totp_failed', ip })
    throw new ApiError(401, 'BAD_CODE', 'Invalid code.')
  }

  const token = randomToken(32)
  await db.insert(sessions).values({
    tokenHash: sha256hex(token),
    adminId: row.id,
    ip,
    expiresAt: new Date(Date.now() + SESSION_MS),
  })
  await setCookie('sid', token, { maxAgeMs: SESSION_MS })
  await logAudit(db, { adminId: row.id, action: 'admin.login', ip })
  return { username: row.username }
})
