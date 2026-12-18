import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@saltline/api/db/client'
import { admin } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { body, ApiError } from '@saltline/api/lib/errors'
import { env } from '@saltline/api/env'
import { hashPassword } from '@saltline/api/lib/passwords'
import { timingSafeEqualStr } from '@saltline/api/lib/tokens'
import { route } from '@saltline/api/http'

const recoverSchema = z.object({
  key: z.string().min(10),
  password: z.string().min(12, 'Use at least 12 characters.'),
})

// TEMPORARY first-run recovery: resets the admin password while RECOVERY_KEY is
// set. DELETE THIS ROUTE (and /admin/recover, and the env var) once used.
export const POST = route({ key: 'recover', rl: [5, 3_600_000] }, async ({ req, ip }) => {
  const expected = env.RECOVERY_KEY
  if (!expected) throw new ApiError(404, 'NOT_FOUND', 'Not found.')
  const { key, password } = await body(req, recoverSchema)
  if (!timingSafeEqualStr(key, expected)) throw new ApiError(404, 'NOT_FOUND', 'Not found.')
  const [row] = await db.select({ id: admin.id }).from(admin).limit(1)
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Not found.')
  await db
    .update(admin)
    .set({ passwordHash: await hashPassword(password), failedLoginCount: 0, lockedUntil: null })
    .where(eq(admin.id, row.id))
  await logAudit(db, { adminId: row.id, action: 'admin.password_recovered', ip })
  return { ok: true }
})
