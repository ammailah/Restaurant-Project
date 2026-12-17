import { readFile } from 'fs/promises'
import path from 'path'
import { eq } from 'drizzle-orm'
import { Algorithm, hash } from '@node-rs/argon2'
import { SAMPLE_MENU } from '@saltline/shared'
import { db, pool } from './client'
import {
  admin,
  categories,
  menuItemOptionGroups,
  menuItems,
  options,
  optionGroups,
  promoCodes,
  settings,
} from './schema'
import { env } from '../env'
import { newTotpSecret } from '../lib/totp'
import { saveUploadedImage } from '../lib/images'

async function seedAdmin() {
  const [existing] = await db.select().from(admin).where(eq(admin.username, env.ADMIN_USERNAME)).limit(1)
  if (existing) {
    console.log(`Admin "${env.ADMIN_USERNAME}" already exists — skipping.`)
    return
  }
  if (env.ADMIN_PASSWORD.length < 12) {
    console.error('ADMIN_PASSWORD must be at least 12 characters.')
    process.exit(1)
  }
  const totpSecret = newTotpSecret()
  await db.insert(admin).values({
    username: env.ADMIN_USERNAME,
    passwordHash: await hash(env.ADMIN_PASSWORD, { algorithm: Algorithm.Argon2id }),
    totpSecret,
  })
  console.log('\n── Admin created ──────────────────────────────────────────────')
  console.log(`Username: ${env.ADMIN_USERNAME}`)
  console.log('Enroll 2FA in your authenticator app (scan once, then keep it safe):')
  console.log(
    `otpauth://totp/Saltys:${env.ADMIN_USERNAME}?secret=${totpSecret}&issuer=Saltys`,
  )
  console.log('──────────────────────────────────────────────────────────────\n')
}

async function seedMenu() {
  const [existing] = await db.select({ id: categories.id }).from(categories).limit(1)
  if (existing) {
    console.log('Menu already seeded — skipping.')
    return
  }

  const groupDefs = new Map<string, string>() // group name -> id
  const assignGroups: { itemId: string; groups: Record<string, { options: [string, number][] }> }[] = []

  for (const [ci, cat] of SAMPLE_MENU.entries()) {
    const [c] = await db
      .insert(categories)
      .values({ name: cat.category, position: ci })
      .returning()
    for (const [ii, item] of cat.items.entries()) {
      let imagePath: string | null = null
      if (item.image) {
        try {
          const buf = await readFile(path.join(__dirname, '../../seed-images', item.image))
          imagePath = await saveUploadedImage(buf)
        } catch {
          console.warn(`  (no seed image for ${item.name})`)
        }
      }
      const [row] = await db
        .insert(menuItems)
        .values({
          categoryId: c.id,
          name: item.name,
          description: item.description,
          priceCents: item.priceCents,
          position: ii,
          imagePath,
        })
        .returning()
      if (item.groups) assignGroups.push({ itemId: row.id, groups: item.groups })
    }
  }

  // Shared option groups ("Size", "Spice level", "Add-ons").
  for (const { itemId, groups } of assignGroups) {
    let position = 0
    for (const [groupName, def] of Object.entries(groups)) {
      let gid = groupDefs.get(groupName)
      if (!gid) {
        const isMulti = groupName === 'Add-ons'
        const [g] = await db
          .insert(optionGroups)
          .values({
            name: groupName,
            selectType: isMulti ? 'MULTIPLE' : 'SINGLE',
            minSelect: 0,
            maxSelect: isMulti ? 3 : 1,
          })
          .returning()
        gid = g.id
        groupDefs.set(groupName, gid)
        for (const [oi, [optName, delta]] of def.options.entries()) {
          await db
            .insert(options)
            .values({ optionGroupId: gid, name: optName, priceDeltaCents: delta, position: oi })
        }
      }
      await db
        .insert(menuItemOptionGroups)
        .values({ menuItemId: itemId, optionGroupId: gid, position: position++ })
    }
  }
  console.log(`Menu seeded (${SAMPLE_MENU.reduce((n, c) => n + c.items.length, 0)} items).`)
}

async function seedPromos() {
  const [existing] = await db.select({ id: promoCodes.id }).from(promoCodes).limit(1)
  if (existing) return
  await db.insert(promoCodes).values([
    {
      code: 'SALTY10',
      type: 'PERCENT',
      value: 10,
      description: '10% off your pickup order',
      showAsPopup: true,
      isActive: true,
    },
    {
      code: 'COMBO100',
      type: 'FIXED',
      value: 10000,
      description: 'Rs 100 off orders over Rs 1,500',
      minOrderCents: 150000,
      usageLimit: 100,
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
      isActive: true,
    },
  ])
  console.log('Promo codes seeded.')
}

async function main() {
  await db.insert(settings).values({ id: 1, isOpen: true }).onConflictDoNothing()
  await seedAdmin()
  await seedMenu()
  await seedPromos()
  console.log('Seed complete.')
  await pool.end()
}

main().catch((e) => {
  console.error('Seed failed:', e instanceof Error ? e.message : e)
  process.exit(1)
})
