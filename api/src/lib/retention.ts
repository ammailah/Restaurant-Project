import { and, isNull, lt, sql } from 'drizzle-orm'
import type { Db } from '../db/client'
import { orders, rateLimits } from '../db/schema'
import { env } from '../env'

/** Retention policy: wipe customer contact details from old orders. */
export async function runRetention(db: Db) {
  const cutoff = new Date(Date.now() - env.CONTACT_RETENTION_DAYS * 86_400_000)
  const purged = await db
    .update(orders)
    .set({
      customerName: null,
      customerPhone: null,
      customerEmail: null,
      customerNotes: '',
      contactPurgedAt: new Date(),
    })
    .where(and(isNull(orders.contactPurgedAt), lt(orders.createdAt, cutoff)))
    .returning({ id: orders.id })
  await db.delete(rateLimits).where(lt(rateLimits.resetAt, sql`now() - interval '1 day'`))
  return purged.length
}
