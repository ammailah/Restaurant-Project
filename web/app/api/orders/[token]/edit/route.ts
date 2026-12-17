import { eq } from 'drizzle-orm'
import type { OrderEdit, PricedCart } from '@saltline/shared'
import { ORDER_WINDOW_MS, orderEditSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { orderItems, orders } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, body } from '@saltline/api/lib/errors'
import { lockIfExpired } from '@saltline/api/lib/orderState'
import { fullOrderView, insertOrderLines } from '@saltline/api/lib/orderViews'
import { priceCart } from '@saltline/api/lib/pricing'
import { route } from '@saltline/api/http'

export const POST = route({ key: 'order-mutate', rl: [20, 300_000] }, async ({ req, ip, params }) => {
  const data = (await body(req, orderEditSchema)) as OrderEdit
  const [order] = await db.select().from(orders).where(eq(orders.token, params.token)).limit(1)
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
  if (await lockIfExpired(db, order)) {
    throw new ApiError(410, 'WINDOW_CLOSED', 'This order is locked and can no longer change.')
  }

  // Re-price everything. If the promo no longer applies it is dropped.
  let priced: PricedCart
  let promoDropped = false
  try {
    priced = await priceCart(db, data.items, order.promoCodeText ?? undefined)
  } catch (e) {
    if (order.promoCodeText && e instanceof ApiError && e.code.startsWith('PROMO')) {
      priced = await priceCart(db, data.items)
      promoDropped = true
    } else {
      throw e
    }
  }

  await db.delete(orderItems).where(eq(orderItems.orderId, order.id))
  await insertOrderLines(db, order.id, priced)
  await db
    .update(orders)
    .set({
      customerNotes: data.notes,
      subtotalCents: priced.subtotalCents,
      discountCents: priced.discountCents,
      totalCents: priced.totalCents,
      promoCodeId: priced.promoCodeId,
      promoCodeText: priced.promoCodeText,
      // Confirming an edit starts a fresh 30 second countdown.
      windowState: 'ACTIVE',
      windowDeadline: new Date(Date.now() + ORDER_WINDOW_MS),
      windowRemainingMs: ORDER_WINDOW_MS,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id))

  await logAudit(db, { action: 'order.edited', detail: { orderId: order.id }, ip })
  return { ...(await fullOrderView(db, order.token)), promoDropped }
})
