import { and, eq, sql } from 'drizzle-orm'
import type { OrderStatus, WindowState } from '@saltline/shared'
import type { Db } from '../db/client'
import { orders, promoCodes } from '../db/schema'
import { ApiError } from './errors'
import { logAudit } from './audit'

// ONE state machine for order status. Every status change goes through
// changeOrderStatus — a locked/cancelled order can't be edited or resurrected.
const transitions: Record<OrderStatus, OrderStatus[]> = {
  RECEIVED: ['SEEN', 'PREPARING', 'READY', 'CANCELLED'],
  SEEN: ['PREPARING', 'READY', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

export function assertTransition(from: OrderStatus, to: OrderStatus) {
  if (from === to) throw new ApiError(409, 'NO_OP', 'Order is already in that state.')
  if (!transitions[from].includes(to)) {
    throw new ApiError(409, 'ILLEGAL_TRANSITION', `Can't move order from ${from} to ${to}.`)
  }
}

export async function changeOrderStatus(
  db: Db,
  order: typeof orders.$inferSelect,
  to: OrderStatus,
  ctx: { adminId?: string; ip: string; actor: 'admin' | 'customer'; reason?: string },
) {
  assertTransition(order.status, to)
  const patch: Partial<typeof orders.$inferInsert> = { status: to, updatedAt: new Date() }
  if (to === 'CANCELLED') {
    patch.cancelReason =
      ctx.reason ?? (ctx.actor === 'customer' ? 'You cancelled this order.' : 'Cancelled by the restaurant.')
  }
  const [updated] = await db
    .update(orders)
    .set(patch)
    .where(eq(orders.id, order.id))
    .returning()

  // Cancelled orders free up their promo use.
  if (to === 'CANCELLED' && order.promoCodeId) {
    await db
      .update(promoCodes)
      .set({ usedCount: sql`greatest(0, ${promoCodes.usedCount} - 1)` })
      .where(eq(promoCodes.id, order.promoCodeId))
  }

  await logAudit(db, {
    adminId: ctx.adminId,
    action: ctx.actor === 'admin' ? 'order.status_changed' : 'order.cancelled_by_customer',
    detail: { orderId: order.id, from: order.status, to },
    ip: ctx.ip,
  })
  return updated
}

// ── Cancel/edit window ────────────────────────────────────────────────────────
// No timers on serverless: every read/mutate flips an expired ACTIVE window to
// LOCKED lazily (`window_deadline <= now()` is always evaluated per query).
// Admin visibility and order-page countdowns read the deadline directly too.

/** Flip an expired ACTIVE window to LOCKED. Returns true when the order is locked. */
export async function lockIfExpired(db: Db, order: typeof orders.$inferSelect): Promise<boolean> {
  if (order.windowState === 'LOCKED') return true
  if (order.windowState === 'ACTIVE' && order.windowDeadline.getTime() <= Date.now()) {
    await db
      .update(orders)
      .set({ windowState: 'LOCKED', updatedAt: new Date() })
      .where(and(eq(orders.id, order.id), eq(orders.windowState, 'ACTIVE')))
    order.windowState = 'LOCKED'
    return true
  }
  return false
}

export function remainingMs(order: typeof orders.$inferSelect): number {
  if (order.windowState === 'LOCKED') return 0
  if (order.windowState === 'PAUSED') return order.windowRemainingMs
  return Math.max(0, order.windowDeadline.getTime() - Date.now())
}

export type { WindowState }
