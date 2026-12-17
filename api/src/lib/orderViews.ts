import { eq, inArray } from 'drizzle-orm'
import type { OrderView, PricedCart } from '@saltline/shared'
import type { Db } from '../db/client'
import { orderItemOptions, orderItems, orders } from '../db/schema'
import { ApiError } from './errors'
import { lockIfExpired, remainingMs } from './orderState'

export async function insertOrderLines(db: Db, orderId: string, priced: PricedCart) {
  for (const line of priced.lines) {
    const [oi] = await db
      .insert(orderItems)
      .values({
        orderId,
        menuItemId: line.menuItemId,
        itemName: line.itemName,
        unitPriceCents: line.unitPriceCents,
        quantity: line.quantity,
        lineTotalCents: line.lineTotalCents,
      })
      .returning()
    if (line.options.length) {
      await db.insert(orderItemOptions).values(
        line.options.map((o) => ({
          orderItemId: oi.id,
          optionId: o.optionId,
          optionGroupName: o.optionGroupName,
          optionName: o.optionName,
          priceDeltaCents: o.priceDeltaCents,
        })),
      )
    }
  }
}

/** The customer-facing order view (token-scoped; never leaks other orders). */
export async function fullOrderView(db: Db, token: string): Promise<OrderView> {
  const [order] = await db.select().from(orders).where(eq(orders.token, token)).limit(1)
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
  await lockIfExpired(db, order)

  const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))
  const opts = lines.length
    ? await db
        .select()
        .from(orderItemOptions)
        .where(inArray(orderItemOptions.orderItemId, lines.map((l) => l.id)))
    : []
  const optsByLine = new Map<string, (typeof opts)[number][]>()
  for (const o of opts) {
    const list = optsByLine.get(o.orderItemId) ?? []
    list.push(o)
    optsByLine.set(o.orderItemId, list)
  }

  return {
    token: order.token,
    status: order.status,
    windowState: order.windowState,
    windowRemainingMs: remainingMs(order),
    prepMinutes: order.prepMinutes,
    cancelReason: order.cancelReason,
    customerName: order.customerName,
    createdAt: order.createdAt.toISOString(),
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    totalCents: order.totalCents,
    promoCodeText: order.promoCodeText,
    lines: lines.map((l) => ({
      menuItemId: l.menuItemId,
      itemName: l.itemName,
      unitPriceCents: l.unitPriceCents,
      quantity: l.quantity,
      lineTotalCents: l.lineTotalCents,
      options: (optsByLine.get(l.id) ?? []).map((o) => ({
        optionId: o.optionId,
        optionGroupName: o.optionGroupName,
        optionName: o.optionName,
        priceDeltaCents: o.priceDeltaCents,
      })),
    })),
  }
}

/** Admin rows with their lines + option snapshots attached. */
export async function withLines(db: Db, rows: (typeof orders.$inferSelect)[]) {
  if (!rows.length) return []
  const allLines = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, rows.map((r) => r.id)))
  const allOpts = allLines.length
    ? await db
        .select()
        .from(orderItemOptions)
        .where(inArray(orderItemOptions.orderItemId, allLines.map((l) => l.id)))
    : []
  const optsByLine = new Map<string, (typeof allOpts)[number][]>()
  for (const o of allOpts) {
    const list = optsByLine.get(o.orderItemId) ?? []
    list.push(o)
    optsByLine.set(o.orderItemId, list)
  }
  return rows.map((o) => ({
    ...o,
    lines: allLines
      .filter((l) => l.orderId === o.id)
      .map((l) => ({ ...l, options: optsByLine.get(l.id) ?? [] })),
  }))
}
