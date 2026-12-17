import { Router } from 'express'
import { eq, sql } from 'drizzle-orm'
import type { OrderCreate, OrderEdit, OrderView, PricedCart } from '@saltline/shared'
import { ORDER_WINDOW_MS } from '@saltline/shared'
import type { Db } from '../db/client'
import { orderItemOptions, orderItems, orders, promoCodes, settings } from '../db/schema'
import { env } from '../env'
import { priceCart } from '../lib/pricing'
import { armLockTimer, changeOrderStatus, lockIfExpired, remainingMs } from '../lib/orderState'
import { attachSse } from '../lib/sse'
import { logAudit } from '../lib/audit'
import { randomToken } from '../lib/tokens'
import { ah, ApiError } from '../middleware/errors'
import { clientIp, rlOrderCreate, rlOrderMutate } from '../middleware/rateLimit'
import { validateBody, validateParams } from '../middleware/validate'
import { orderCreateSchema, orderEditSchema, orderTokenSchema } from '@saltline/shared'
import { verifiedEmailFor } from './verification'

async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_ENABLED) return true
  try {
    const body = new URLSearchParams({
      secret: env.TURNSTILE_SECRET_KEY,
      response: token,
      remoteip: ip,
    })
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    })
    if (!r.ok) return false
    return ((await r.json()) as { success?: boolean }).success === true
  } catch {
    return false // fail closed
  }
}

async function assertOrderingOpen(db: Db) {
  const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
  if (!s?.isOpen) throw new ApiError(409, 'RESTAURANT_CLOSED', 'We are resting right now.')
  if (s.isPaused) throw new ApiError(409, 'RESTAURANT_PAUSED', 'The kitchen is catching up.')
}

async function insertOrderLines(db: Db, orderId: string, priced: PricedCart) {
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

export async function fullOrderView(db: Db, token: string): Promise<OrderView> {
  const [order] = await db.select().from(orders).where(eq(orders.token, token)).limit(1)
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
  await lockIfExpired(db, order)

  const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id))
  const opts = await db.select().from(orderItemOptions)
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

export default function orderRoutes(db: Db) {
  const r = Router()

  r.post(
    '/orders',
    rlOrderCreate,
    validateBody(orderCreateSchema),
    ah(async (req, res) => {
      const body = req.body as OrderCreate
      const ip = clientIp(req)

      if (!(await verifyTurnstile(body.turnstileToken, ip))) {
        throw new ApiError(400, 'BAD_TURNSTILE', 'Verification failed. Please try again.')
      }
      await assertOrderingOpen(db)

      // Order creation is blocked server-side until this email is verified on this device.
      if ((await verifiedEmailFor(db, req)) !== body.contact.email) {
        throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email first.')
      }

      const priced = await priceCart(db, body.items, body.promoCode)
      const token = randomToken(16) // 128 bits — the order lives at an unguessable URL
      const [order] = await db
        .insert(orders)
        .values({
          token,
          customerName: body.contact.name,
          customerPhone: body.contact.phone,
          customerEmail: body.contact.email,
          customerNotes: body.notes,
          windowState: 'ACTIVE',
          windowDeadline: new Date(Date.now() + ORDER_WINDOW_MS),
          windowRemainingMs: ORDER_WINDOW_MS,
          subtotalCents: priced.subtotalCents,
          discountCents: priced.discountCents,
          totalCents: priced.totalCents,
          promoCodeId: priced.promoCodeId,
          promoCodeText: priced.promoCodeText,
        })
        .returning()
      await insertOrderLines(db, order.id, priced)

      if (priced.promoCodeId) {
        await db
          .update(promoCodes)
          .set({ usedCount: sql`${promoCodes.usedCount} + 1` })
          .where(eq(promoCodes.id, priced.promoCodeId))
      }
      armLockTimer(db, order.id, ORDER_WINDOW_MS)
      await logAudit(db, { action: 'order.created', detail: { orderId: order.id }, ip })

      res.status(201).json({ token: order.token })
    }),
  )

  r.get(
    '/orders/:token',
    validateParams(orderTokenSchema),
    ah(async (req, res) => {
      res.json(await fullOrderView(db, req.params.token))
    }),
  )

  r.get('/orders/:token/events', validateParams(orderTokenSchema), async (req, res) => {
    const view = await fullOrderView(db, req.params.token).catch(() => null)
    if (!view) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Order not found.' } })
      return
    }
    attachSse(req, res, [`order:${req.params.token}`])
    res.write(`event: snapshot\ndata: ${JSON.stringify(view)}\n\n`)
  })

  r.post(
    '/orders/:token/edit/start',
    rlOrderMutate,
    validateParams(orderTokenSchema),
    ah(async (req, res) => {
      const [order] = await db.select().from(orders).where(eq(orders.token, req.params.token)).limit(1)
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
      res.json({ windowState: 'PAUSED', windowRemainingMs: order.windowRemainingMs })
    }),
  )

  r.post(
    '/orders/:token/edit',
    rlOrderMutate,
    validateParams(orderTokenSchema),
    validateBody(orderEditSchema),
    ah(async (req, res) => {
      const body = req.body as OrderEdit
      const [order] = await db.select().from(orders).where(eq(orders.token, req.params.token)).limit(1)
      if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
      if (await lockIfExpired(db, order)) {
        throw new ApiError(410, 'WINDOW_CLOSED', 'This order is locked and can no longer change.')
      }

      // Re-price everything. If the promo no longer applies it is dropped.
      let priced: PricedCart
      let promoDropped = false
      try {
        priced = await priceCart(db, body.items, order.promoCodeText ?? undefined)
      } catch (e) {
        if (order.promoCodeText && e instanceof ApiError && e.code.startsWith('PROMO')) {
          priced = await priceCart(db, body.items)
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
          customerNotes: body.notes,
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

      armLockTimer(db, order.id, ORDER_WINDOW_MS)
      await logAudit(db, { action: 'order.edited', detail: { orderId: order.id }, ip: clientIp(req) })
      res.json({ ...(await fullOrderView(db, order.token)), promoDropped })
    }),
  )

  r.post(
    '/orders/:token/cancel',
    rlOrderMutate,
    validateParams(orderTokenSchema),
    ah(async (req, res) => {
      const [order] = await db.select().from(orders).where(eq(orders.token, req.params.token)).limit(1)
      if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
      if (await lockIfExpired(db, order)) {
        throw new ApiError(410, 'WINDOW_CLOSED', 'This order is locked and can no longer be cancelled.')
      }
      await changeOrderStatus(db, order, 'CANCELLED', { actor: 'customer', ip: clientIp(req) })
      res.json({ ok: true })
    }),
  )

  return r
}
