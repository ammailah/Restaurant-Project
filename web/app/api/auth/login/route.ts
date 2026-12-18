import { eq } from 'drizzle-orm'
import { loginSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { admin, sessions } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { body, ApiError } from '@saltline/api/lib/errors'
import { burnDummyVerify, verifyPassword } from '@saltline/api/lib/passwords'
import { randomToken, sha256hex } from '@saltline/api/lib/tokens'
import { route, setCookie } from '@saltline/api/http'

const SESSION_MS = 8 * 3600_000 // short: one shift
const LOCK_MS = 15 * 60_000
const MAX_FAILURES = 5

export const POST = route({ key: 'login', rl: [10, 900_000] }, async ({ req, ip }) => {
  const { username, password } = await body(req, loginSchema)
  const [row] = await db.select().from(admin).where(eq(admin.username, username)).limit(1)

  if (!row) {
    await burnDummyVerify(password) // same cost as a real verify → no user enumeration
    throw new ApiError(401, 'BAD_CREDENTIALS', 'Invalid username or password.')
  }
  if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
    throw new ApiError(429, 'LOCKED_OUT', 'Too many attempts. Try again later.')
  }

  const ok = await verifyPassword(row.passwordHash, password)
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
