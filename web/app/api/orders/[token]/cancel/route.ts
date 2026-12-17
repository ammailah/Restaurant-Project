import { eq } from 'drizzle-orm'
import { db } from '@saltline/api/db/client'
import { orders } from '@saltline/api/db/schema'
import { ApiError } from '@saltline/api/lib/errors'
import { changeOrderStatus, lockIfExpired } from '@saltline/api/lib/orderState'
import { route } from '@saltline/api/http'

export const POST = route({ key: 'order-mutate', rl: [20, 300_000] }, async ({ ip, params }) => {
  const [order] = await db.select().from(orders).where(eq(orders.token, params.token)).limit(1)
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
  if (await lockIfExpired(db, order)) {
    throw new ApiError(410, 'WINDOW_CLOSED', 'This order is locked and can no longer be cancelled.')
  }
  await changeOrderStatus(db, order, 'CANCELLED', { actor: 'customer', ip })
  return { ok: true }
})
