import { Router, type RequestHandler } from 'express'
import { and, desc, eq, gte, ilike, lte, notInArray, or, sql, type SQL } from 'drizzle-orm'
import type { AdminCancel, HistoryQuery, PrepTime, StatusChange } from '@saltline/shared'
import type { Db } from '../db/client'
import { orderItemOptions, orderItems, orders } from '../db/schema'
import { changeOrderStatus } from '../lib/orderState'
import { attachSse, publish } from '../lib/sse'
import { logAudit } from '../lib/audit'
import { ah, ApiError } from '../middleware/errors'
import { clientIp, rlAdminMutate } from '../middleware/rateLimit'
import { validateBody, validateParams, validateQuery } from '../middleware/validate'
import {
  adminCancelSchema,
  historyQuerySchema,
  orderParamsSchema,
  prepTimeSchema,
  statusChangeSchema,
} from '@saltline/shared'

const PAGE_SIZE = 25

// Orders in the cancel/edit window are invisible to admin — the kitchen never
// sees something that is about to change. Visible once the window is LOCKED
// (or logically expired; `now()` is evaluated per query by Postgres).
const visible: SQL = or(
  eq(orders.windowState, 'LOCKED'),
  and(eq(orders.windowState, 'ACTIVE'), lte(orders.windowDeadline, sql`now()`)),
)!

const escapeLike = (s: string) => s.replace(/[%_\\]/g, '\\$&')

export default function adminOrderRoutes(db: Db) {
  const r = Router()

  r.get(
    '/admin/orders',
    ah(async (_req, res) => {
      // Live board: only actionable orders (terminal ones live in history).
      const rows = await db
        .select()
        .from(orders)
        .where(and(visible, notInArray(orders.status, ['COMPLETED', 'CANCELLED'])))
        .orderBy(desc(orders.createdAt))
      res.json({ orders: await withLines(db, rows) })
    }),
  )

  r.get(
    '/admin/orders/history',
    validateQuery(historyQuerySchema),
    ah(async (req, res) => {
      const q = (req.query as unknown as HistoryQuery).q
      const { status, from, to, page } = req.query as unknown as HistoryQuery
      const filters: SQL[] = [visible]
      if (status) filters.push(eq(orders.status, status))
      if (q) {
        const pat = `%${escapeLike(q)}%`
        filters.push(
          or(
            ilike(orders.customerName, pat),
            ilike(orders.customerPhone, pat),
            ilike(orders.customerEmail, pat),
            ilike(orders.token, pat),
          )!,
        )
      }
      if (from) filters.push(gte(orders.createdAt, new Date(from)))
      if (to) filters.push(lte(orders.createdAt, new Date(to)))

      const where = and(...filters)
      const [countRow] = await db.select({ n: sql<number>`count(*)` }).from(orders).where(where)
      const rows = await db
        .select()
        .from(orders)
        .where(where)
        .orderBy(desc(orders.createdAt))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE)

      res.json({
        orders: await withLines(db, rows),
        total: Number(countRow.n),
        page,
        pageSize: PAGE_SIZE,
      })
    }),
  )

  r.get('/admin/orders/events', (req, res) => {
    attachSse(req, res, ['admin'])
  })

  r.post(
    '/admin/orders/:id/status',
    rlAdminMutate,
    validateParams(orderParamsSchema),
    validateBody(statusChangeSchema),
    ah(async (req, res) => {
      const { status } = req.body as StatusChange
      const order = await requireOrder(db, req.params.id)
      const updated = await changeOrderStatus(db, order, status, {
        adminId: req.admin!.id,
        ip: clientIp(req),
        actor: 'admin',
      })
      res.json({ id: updated.id, status: updated.status })
    }),
  )

  r.post(
    '/admin/orders/:id/prep',
    rlAdminMutate,
    validateParams(orderParamsSchema),
    validateBody(prepTimeSchema),
    ah(async (req, res) => {
      const { prepMinutes } = req.body as PrepTime
      const order = await requireOrder(db, req.params.id)
      await db.update(orders).set({ prepMinutes, updatedAt: new Date() }).where(eq(orders.id, order.id))
      await logAudit(db, {
        adminId: req.admin!.id,
        action: 'order.prep_set',
        detail: { orderId: order.id, prepMinutes },
        ip: clientIp(req),
      })
      // Live on the customer's order page.
      publish(`order:${order.token}`, 'prep', { prepMinutes })
      publish('admin', 'order-updated', { orderId: order.id })
      res.json({ ok: true })
    }),
  )

  r.post(
    '/admin/orders/:id/cancel',
    rlAdminMutate,
    validateParams(orderParamsSchema),
    validateBody(adminCancelSchema),
    ah(async (req, res) => {
      const { reason } = req.body as AdminCancel
      const order = await requireOrder(db, req.params.id)
      await changeOrderStatus(db, order, 'CANCELLED', {
        adminId: req.admin!.id,
        ip: clientIp(req),
        actor: 'admin',
        reason,
      })
      res.json({ ok: true })
    }),
  )

  return r
}

async function requireOrder(db: Db, id: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1)
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found.')
  // In-window orders are not actionable yet and must not be touched.
  const inWindow = order.windowState !== 'LOCKED' && order.windowDeadline.getTime() > Date.now()
  if (inWindow) throw new ApiError(409, 'ORDER_IN_WINDOW', 'This order is not ready for the kitchen yet.')
  return order
}

async function withLines(db: Db, rows: (typeof orders.$inferSelect)[]) {
  if (!rows.length) return []
  const allLines = await db.select().from(orderItems)
  const allOpts = await db.select().from(orderItemOptions)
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
