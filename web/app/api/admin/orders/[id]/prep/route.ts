import { eq } from 'drizzle-orm'
import { orderParamsSchema, prepTimeSchema } from '@saltline/shared'
import type { PrepTime } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { orders } from '@saltline/api/db/schema'
import { requireOrder } from '@saltline/api/lib/adminGuards'
import { logAudit } from '@saltline/api/lib/audit'
import { body } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = orderParamsSchema.parse(params)
    const { prepMinutes } = (await body(req, prepTimeSchema)) as PrepTime
    const order = await requireOrder(db, id)
    await db.update(orders).set({ prepMinutes, updatedAt: new Date() }).where(eq(orders.id, order.id))
    await logAudit(db, {
      adminId: admin!.id,
      action: 'order.prep_set',
      detail: { orderId: order.id, prepMinutes },
      ip,
    })
    return { ok: true }
  },
)
