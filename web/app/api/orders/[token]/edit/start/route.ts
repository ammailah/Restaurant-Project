import { eq } from 'drizzle-orm'
import { db } from '@saltline/api/db/client'
import { orders } from '@saltline/api/db/schema'
import { ApiError } from '@saltline/api/lib/errors'
import { lockIfExpired, remainingMs } from '@saltline/api/lib/orderState'
import { route } from '@saltline/api/http'

export const POST = route({ key: 'order-mutate', rl: [20, 300_000] }, async ({ params }) => {
  const [order] = await db.select().from(orders).where(eq(orders.token, params.token)).limit(1)
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
  if (await lockIfExpired(db, order)) {
    throw new ApiError(410, 'WINDOW_CLOSED', 'This order is locked and can no longer change.')
  }
  // Starting an edit pauses the countdown; remaining time is kept server side.
  if (order.windowState === 'ACTIVE') {
    order.windowRemainingMs = remainingMs(order)
    await db
      .update(orders)
      .set({
        windowState: 'PAUSED',
        windowRemainingMs: order.windowRemainingMs,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
  }
  return { windowState: 'PAUSED', windowRemainingMs: order.windowRemainingMs }
})
