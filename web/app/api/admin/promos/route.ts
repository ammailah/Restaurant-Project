import type { Promo } from '@saltline/shared'
import { promoSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { promoCodes } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, body } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const GET = route({ key: 'admin', auth: true }, async () => ({
  promos: await db.select().from(promoCodes),
}))

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, admin }) => {
    const data = (await body(req, promoSchema)) as Promo
    const [row] = await db
      .insert(promoCodes)
      .values({
        ...data,
        code: data.code.toUpperCase(),
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      })
      .returning()
      .catch((e: unknown) => {
        if (e instanceof Error && e.message.includes('unique')) {
          throw new ApiError(409, 'CODE_TAKEN', 'That code already exists.')
        }
        throw e
      })
    await logAudit(db, { adminId: admin!.id, action: 'promo.created', detail: { id: row.id }, ip })
    return new Response(JSON.stringify(row), { status: 201, headers: { 'Content-Type': 'application/json' } })
  },
)
