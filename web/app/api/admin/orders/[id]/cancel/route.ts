import { adminCancelSchema, orderParamsSchema } from '@saltline/shared'
import type { AdminCancel } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { requireOrder } from '@saltline/api/lib/adminGuards'
import { body } from '@saltline/api/lib/errors'
import { changeOrderStatus } from '@saltline/api/lib/orderState'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = orderParamsSchema.parse(params)
    const { reason } = (await body(req, adminCancelSchema)) as AdminCancel
    const order = await requireOrder(db, id)
    await changeOrderStatus(db, order, 'CANCELLED', {
      adminId: admin!.id,
      ip,
      actor: 'admin',
      reason,
    })
    return { ok: true }
  },
)
