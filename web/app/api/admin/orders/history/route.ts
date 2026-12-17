import { and, desc, eq, gte, ilike, lte, or, sql, type SQL } from 'drizzle-orm'
import type { HistoryQuery } from '@saltline/shared'
import { historyQuerySchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { orders } from '@saltline/api/db/schema'
import { visibleToAdmin } from '@saltline/api/lib/adminGuards'
import { withLines } from '@saltline/api/lib/orderViews'
import { route } from '@saltline/api/http'

const PAGE_SIZE = 25
const escapeLike = (s: string) => s.replace(/[%_\\]/g, '\\$&')

export const GET = route({ key: 'admin', auth: true }, async ({ req }) => {
  const raw = Object.fromEntries(new URL(req.url).searchParams)
  const { q, status, from, to, page } = historyQuerySchema.parse(raw) as HistoryQuery

  const filters: SQL[] = [visibleToAdmin]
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

  return {
    orders: await withLines(db, rows),
    total: Number(countRow.n),
    page,
    pageSize: PAGE_SIZE,
  }
})
