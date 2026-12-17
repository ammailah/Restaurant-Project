import { Router } from 'express'
import { eq } from 'drizzle-orm'
import type { Promo, PromoUpdate } from '@saltline/shared'
import type { Db } from '../db/client'
import { promoCodes } from '../db/schema'
import { logAudit } from '../lib/audit'
import { ah, ApiError } from '../middleware/errors'
import { clientIp, rlAdminMutate } from '../middleware/rateLimit'
import { validateBody, validateParams } from '../middleware/validate'
import { promoSchema, promoUpdateSchema } from '@saltline/shared'
import { z } from 'zod'

const idParam = z.object({ id: z.string().uuid() })

export default function adminPromoRoutes(db: Db) {
  const r = Router()

  r.get(
    '/admin/promos',
    ah(async (_req, res) => {
      res.json({ promos: await db.select().from(promoCodes) })
    }),
  )

  r.post(
    '/admin/promos',
    rlAdminMutate,
    validateBody(promoSchema),
    ah(async (req, res) => {
      const body = req.body as Promo
      const [row] = await db
        .insert(promoCodes)
        .values({ ...body, code: body.code.toUpperCase(), expiresAt: body.expiresAt ? new Date(body.expiresAt) : null })
        .returning()
        .catch((e: unknown) => {
          if (e instanceof Error && e.message.includes('unique')) {
            throw new ApiError(409, 'CODE_TAKEN', 'That code already exists.')
          }
          throw e
        })
      await logAudit(db, {
        adminId: req.admin!.id,
        action: 'promo.created',
        detail: { id: row.id },
        ip: clientIp(req),
      })
      res.status(201).json(row)
    }),
  )

  r.patch(
    '/admin/promos/:id',
    rlAdminMutate,
    validateParams(idParam),
    validateBody(promoUpdateSchema),
    ah(async (req, res) => {
      const { expiresAt, code, ...rest } = req.body as PromoUpdate
      const patch: Partial<typeof promoCodes.$inferInsert> = { ...rest, updatedAt: new Date() }
      if (code) patch.code = code.toUpperCase()
      if (expiresAt !== undefined) {
        patch.expiresAt = expiresAt ? new Date(expiresAt) : null
      }
      const [row] = await db.update(promoCodes).set(patch).where(eq(promoCodes.id, req.params.id)).returning()
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Promo code not found.')
      await logAudit(db, {
        adminId: req.admin!.id,
        action: 'promo.updated',
        detail: { id: row.id },
        ip: clientIp(req),
      })
      res.json(row)
    }),
  )

  r.delete(
    '/admin/promos/:id',
    rlAdminMutate,
    validateParams(idParam),
    ah(async (req, res) => {
      await db.delete(promoCodes).where(eq(promoCodes.id, req.params.id))
      await logAudit(db, {
        adminId: req.admin!.id,
        action: 'promo.deleted',
        detail: { id: req.params.id },
        ip: clientIp(req),
      })
      res.json({ ok: true })
    }),
  )

  return r
}
