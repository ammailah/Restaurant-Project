import { hash } from '@node-rs/argon2'
import { eq } from 'drizzle-orm'
import { db, pool } from './client'
import { ensureSchema } from './migrations'
import { admin } from './schema'
import { env } from '../env'
import { seedMenuAndPromos, seedSettings } from './seed-core'

async function seedAdmin() {
  const [existing] = await db.select().from(admin).where(eq(admin.username, env.ADMIN_USERNAME)).limit(1)
  if (existing) {
    console.log(`Admin "${env.ADMIN_USERNAME}" already exists. skipping.`)
    return
  }
  if (env.ADMIN_PASSWORD.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters.')
    process.exit(1)
  }
  await db.insert(admin).values({
    username: env.ADMIN_USERNAME,
    passwordHash: await hash(env.ADMIN_PASSWORD),
  })
  console.log(`Admin "${env.ADMIN_USERNAME}" created.`)
}

async function main() {
  await ensureSchema(pool)
  await seedSettings(db)
  await seedAdmin()
  await seedMenuAndPromos(db)
  console.log('Seed complete.')
  await pool.end()
}

main().catch((e) => {
  console.error('Seed failed:', e instanceof Error ? e.message : e)
  process.exit(1)
})
