import { eq } from 'drizzle-orm'
import { optionSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { options } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, body, idParam } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const PATCH = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const data = await body(req, optionSchema.partial())
    const [row] = await db.update(options).set(data).where(eq(options.id, id)).returning()
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Option not found.')
    await logAudit(db, { adminId: admin!.id, action: 'menu.option_updated', detail: { id: row.id }, ip })
    return row
  },
)

export const DELETE = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ ip, params, admin }) => {
    const { id } = idParam.parse(params)
    await db.delete(options).where(eq(options.id, id))
    await logAudit(db, { adminId: admin!.id, action: 'menu.option_deleted', detail: { id }, ip })
    return { ok: true }
  },
)
