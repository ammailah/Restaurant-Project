import { eq } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { db } from '@saltline/api/db/client'
import { sessions } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { sha256hex } from '@saltline/api/lib/tokens'
import { clearCookie, route } from '@saltline/api/http'

export const POST = route({ key: 'logout', auth: true }, async ({ ip, admin }) => {
  const token = (await cookies()).get('sid')?.value
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256hex(token)))
  await clearCookie('sid') // server-side invalidation + cookie gone
  await logAudit(db, { adminId: admin!.id, action: 'admin.logout', ip })
  return { ok: true }
})
