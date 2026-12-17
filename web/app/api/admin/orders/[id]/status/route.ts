import { orderParamsSchema, statusChangeSchema } from '@saltline/shared'
import type { StatusChange } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { requireOrder } from '@saltline/api/lib/adminGuards'
import { body } from '@saltline/api/lib/errors'
import { changeOrderStatus } from '@saltline/api/lib/orderState'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = orderParamsSchema.parse(params)
    const { status } = (await body(req, statusChangeSchema)) as StatusChange
    const order = await requireOrder(db, id)
    const updated = await changeOrderStatus(db, order, status, {
      adminId: admin!.id,
      ip,
      actor: 'admin',
    })
    return { id: updated.id, status: updated.status }
  },
)
