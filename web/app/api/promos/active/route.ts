import { and, eq, gt, isNull, or, sql } from 'drizzle-orm'
import { db } from '@saltline/api/db/client'
import { promoCodes } from '@saltline/api/db/schema'
import { route } from '@saltline/api/http'

export const GET = route({ key: 'promos-active' }, async () => {
  const promos = await db
    .select({
      code: promoCodes.code,
      description: promoCodes.description,
      type: promoCodes.type,
      value: promoCodes.value,
    })
    .from(promoCodes)
    .where(
      and(
        eq(promoCodes.isActive, true),
        eq(promoCodes.showAsPopup, true),
        or(isNull(promoCodes.expiresAt), gt(promoCodes.expiresAt, sql`now()`)),
      ),
    )
  return { promos }
})
