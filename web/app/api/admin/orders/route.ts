import { and, desc, eq, notInArray } from 'drizzle-orm'
import { db } from '@saltline/api/db/client'
import { orders } from '@saltline/api/db/schema'
import { visibleToAdmin } from '@saltline/api/lib/adminGuards'
import { withLines } from '@saltline/api/lib/orderViews'
import { route } from '@saltline/api/http'

// Live board: only actionable orders (terminal ones live in history).
export const GET = route({ key: 'admin', auth: true }, async () => {
  const rows = await db
    .select()
    .from(orders)
    .where(and(visibleToAdmin, notInArray(orders.status, ['COMPLETED', 'CANCELLED'])))
    .orderBy(desc(orders.createdAt))
  return { orders: await withLines(db, rows) }
})
