import { eq } from 'drizzle-orm'
import type { PromoUpdate } from '@saltline/shared'
import { promoUpdateSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { promoCodes } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, body, idParam } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const PATCH = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const { expiresAt, code, ...rest } = (await body(req, promoUpdateSchema)) as PromoUpdate
    const patch: Partial<typeof promoCodes.$inferInsert> = { ...rest, updatedAt: new Date() }
    if (code) patch.code = code.toUpperCase()
    if (expiresAt !== undefined) patch.expiresAt = expiresAt ? new Date(expiresAt) : null
    const [row] = await db.update(promoCodes).set(patch).where(eq(promoCodes.id, id)).returning()
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Promo code not found.')
    await logAudit(db, { adminId: admin!.id, action: 'promo.updated', detail: { id: row.id }, ip })
    return row
  },
)

export const DELETE = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ ip, params, admin }) => {
    const { id } = idParam.parse(params)
    await db.delete(promoCodes).where(eq(promoCodes.id, id))
    await logAudit(db, { adminId: admin!.id, action: 'promo.deleted', detail: { id }, ip })
    return { ok: true }
  },
)
