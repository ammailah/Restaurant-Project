import { eq } from 'drizzle-orm'
import { db } from '@saltline/api/db/client'
import { settings } from '@saltline/api/db/schema'
import { route } from '@saltline/api/http'

export const GET = route({ key: 'state' }, async () => {
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing()
  const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
  return { isOpen: s.isOpen, isPaused: s.isPaused }
})
