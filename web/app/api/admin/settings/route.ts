import { eq } from 'drizzle-orm'
import type { Settings } from '@saltline/shared'
import { settingsSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { settings } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { body } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const GET = route({ key: 'admin', auth: true }, async () => {
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing()
  const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
  return { isOpen: s.isOpen, isPaused: s.isPaused }
})

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, admin }) => {
    const data = (await body(req, settingsSchema)) as Settings
    await db.insert(settings).values({ id: 1 }).onConflictDoNothing()
    const [s] = await db
      .update(settings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(settings.id, 1))
      .returning()
    await logAudit(db, {
      adminId: admin!.id,
      action: 'settings.updated',
      detail: data as Record<string, unknown>,
      ip,
    })
    return { isOpen: s.isOpen, isPaused: s.isPaused }
  },
)
