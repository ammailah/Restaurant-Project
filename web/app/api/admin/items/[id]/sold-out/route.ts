import { eq } from 'drizzle-orm'
import { soldOutSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { menuItems } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, body, idParam } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const { isSoldOut } = await body(req, soldOutSchema)
    const [row] = await db
      .update(menuItems)
      .set({ isSoldOut, updatedAt: new Date() })
      .where(eq(menuItems.id, id))
      .returning()
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')
    await logAudit(db, {
      adminId: admin!.id,
      action: 'menu.item_sold_out_toggled',
      detail: { id: row.id, isSoldOut },
      ip,
    })
    return row
  },
)
