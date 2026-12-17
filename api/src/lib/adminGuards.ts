import { and, eq, lte, or, sql, type SQL } from 'drizzle-orm'
import type { Db } from '../db/client'
import { orders } from '../db/schema'
import { ApiError } from './errors'

// Orders in the cancel/edit window are invisible to admin — the kitchen never
// sees something that is about to change. Visible once the window is LOCKED
// (or logically expired; `now()` is evaluated per query by Postgres).
export const visibleToAdmin: SQL = or(
  eq(orders.windowState, 'LOCKED'),
  and(eq(orders.windowState, 'ACTIVE'), lte(orders.windowDeadline, sql`now()`)),
)!

/** In-window orders are not actionable yet and must not be touched. */
export async function requireOrder(db: Db, id: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1)
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
  const inWindow = order.windowState !== 'LOCKED' && order.windowDeadline.getTime() > Date.now()
  if (inWindow) {
    throw new ApiError(409, 'ORDER_IN_WINDOW', 'This order is not ready for the kitchen yet.')
  }
  return order
}
