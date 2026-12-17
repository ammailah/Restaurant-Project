import { and, eq, lte, or, sql } from 'drizzle-orm'
import type { OrderStatus, WindowState } from '@saltline/shared'
import { ORDER_WINDOW_MS } from '@saltline/shared'
import type { Db } from '../db/client'
import { orders, promoCodes } from '../db/schema'
import { ApiError } from '../middleware/errors'
import { publish } from './sse'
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

  publish(`order:${order.token}`, 'status', {
    status: to,
    cancelReason: updated.cancelReason,
  })
  publish('admin', 'order-updated', { orderId: order.id, status: to })
  return updated
}

// ── Cancel/edit window ────────────────────────────────────────────────────────

/** Flip an expired ACTIVE window to LOCKED. Returns true when the order is locked. */
export async function lockIfExpired(db: Db, order: typeof orders.$inferSelect): Promise<boolean> {
  if (order.windowState === 'LOCKED') return true
  if (order.windowState === 'ACTIVE' && order.windowDeadline.getTime() <= Date.now()) {
    await db
      .update(orders)
      .set({ windowState: 'LOCKED', updatedAt: new Date() })
      .where(and(eq(orders.id, order.id), eq(orders.windowState, 'ACTIVE')))
    order.windowState = 'LOCKED'
    publish(`order:${order.token}`, 'lock', {})
    publish('admin', 'new-order', { orderId: order.id })
    return true
  }
  return false
}

/** Server-owned countdown. Client timers are display only. */
export function armLockTimer(db: Db, orderId: string, ms: number) {
  const t = setTimeout(() => {
    void lockNow(db, orderId)
  }, ms + 50)
  t.unref()
}

export async function lockNow(db: Db, orderId: string) {
  const [order] = await db
    .update(orders)
    .set({ windowState: 'LOCKED', updatedAt: new Date() })
    .where(
      and(
        eq(orders.id, orderId),
        eq(orders.windowState, 'ACTIVE'),
        lte(orders.windowDeadline, new Date()),
      ),
    )
    .returning()
  if (order) {
    publish(`order:${order.token}`, 'lock', {})
    publish('admin', 'new-order', { orderId: order.id })
  }
}

/** On boot: lock stragglers, re-arm live timers (server restart safety net). */
export async function sweepWindows(db: Db) {
  const expired = await db
    .update(orders)
    .set({ windowState: 'LOCKED', updatedAt: new Date() })
    .where(
      and(
        eq(orders.windowState, 'ACTIVE'),
        lte(orders.windowDeadline, new Date()),
      ),
    )
    .returning()
  for (const o of expired) {
    publish(`order:${o.token}`, 'lock', {})
    publish('admin', 'new-order', { orderId: o.id })
  }

  const live = await db
    .select()
    .from(orders)
    .where(
      or(
        eq(orders.windowState, 'PAUSED'),
        and(eq(orders.windowState, 'ACTIVE'), sql`${orders.windowDeadline} > now()`),
      ),
    )
  for (const o of live) {
    if (o.windowState === 'ACTIVE') {
      armLockTimer(db, o.id, Math.max(0, o.windowDeadline.getTime() - Date.now()))
    }
  }
}

export function remainingMs(order: typeof orders.$inferSelect): number {
  if (order.windowState === 'LOCKED') return 0
  if (order.windowState === 'PAUSED') return order.windowRemainingMs
  return Math.max(0, order.windowDeadline.getTime() - Date.now())
}

export type { WindowState }
