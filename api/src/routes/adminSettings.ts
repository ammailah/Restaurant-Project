import { Router } from 'express'
import { eq } from 'drizzle-orm'
import type { Settings } from '@saltline/shared'
import type { Db } from '../db/client'
import { settings } from '../db/schema'
import { logAudit } from '../lib/audit'
import { ah } from '../middleware/errors'
import { clientIp, rlAdminMutate } from '../middleware/rateLimit'
import { validateBody } from '../middleware/validate'
import { settingsSchema } from '@saltline/shared'

export default function adminSettingsRoutes(db: Db) {
  const r = Router()

  r.get(
    '/admin/settings',
    ah(async (_req, res) => {
      await db.insert(settings).values({ id: 1 }).onConflictDoNothing()
      const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
      res.json({ isOpen: s.isOpen, isPaused: s.isPaused })
    }),
  )

  r.post(
    '/admin/settings',
    rlAdminMutate,
    validateBody(settingsSchema),
    ah(async (req, res) => {
      const body = req.body as Settings
      await db.insert(settings).values({ id: 1 }).onConflictDoNothing()
      const [s] = await db
        .update(settings)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(settings.id, 1))
        .returning()
      await logAudit(db, {
        adminId: req.admin!.id,
        action: 'settings.updated',
        detail: body as Record<string, unknown>,
        ip: clientIp(req),
      })
      res.json({ isOpen: s.isOpen, isPaused: s.isPaused })
    }),
  )

  return r
}
