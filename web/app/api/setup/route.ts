import { count } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@saltline/api/db/client'
import { admin } from '@saltline/api/db/schema'
import { env } from '@saltline/api/env'
import { body, json } from '@saltline/api/lib/errors'
import { hashPassword } from '@saltline/api/lib/passwords'
import { seedMenuAndPromos, seedSettings } from '@saltline/api/db/seed-core'
import { route } from '@saltline/api/http'

const setupSchema = z.object({ password: z.string().min(12, 'Use at least 12 characters.') })

// First-run only: creates the single admin account, the sample menu
// and the starter promos. Disappears (404) the moment an admin exists.
async function needsSetup() {
  const [n] = await db.select({ n: count() }).from(admin)
  return Number(n.n) === 0
}

export const GET = route({ key: 'setup' }, async () => ({ needsSetup: await needsSetup() }))

// First-run only, so the limit only buys time before the admin exists.
export const POST = route({ key: 'setup', rl: [30, 3_600_000] }, async ({ req }) => {
  if (!(await needsSetup())) return json({ error: { code: 'NOT_FOUND', message: 'Not found.' } }, 404)
  const { password } = await body(req, setupSchema)
  const username = env.ADMIN_USERNAME
  await db.insert(admin).values({ username, passwordHash: await hashPassword(password) })
  await seedSettings(db)
  await seedMenuAndPromos(db)
  return { username }
})
