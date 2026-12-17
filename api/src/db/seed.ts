import { readFile } from 'fs/promises'
import path from 'path'
import { eq } from 'drizzle-orm'
import { Algorithm, hash } from '@node-rs/argon2'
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

// Sample menu for "The Salt Line" — prices in cents.
const MENU: {
  category: string
  items: {
    name: string
    description: string
    priceCents: number
    image?: string
    groups?: Record<string, { options: [string, number][] }>
  }[]
}[] = [
  {
    category: 'To Start',
    items: [
      {
        name: 'Garlic Butter Prawns',
        description: 'Six shell-on prawns, sizzling garlic butter, grilled sourdough.',
        priceCents: 890,
        image: 'prawns.jpg',
      },
      {
        name: 'Chowder & Sourdough',
        description: 'Creamy market-fish chowder, smoked paprika oil, torn sourdough.',
        priceCents: 750,
        image: 'chowder.jpg',
      },
      {
        name: 'Calamari Fritti',
        description: 'Lightly floured squid, lemon aioli, sea salt.',
        priceCents: 820,
        image: 'calamari.jpg',
        groups: { 'Spice level': { options: [['Mild', 0], ['Medium', 0], ['Hot', 0]] } },
      },
    ],
  },
  {
    category: 'From the Sea',
    items: [
      {
        name: 'Grilled Sea Bass',
        description: 'Whole fillet over coals, herb butter, charred lemon.',
        priceCents: 1850,
        image: 'sea-bass.jpg',
        groups: { Size: { options: [['Regular', 0], ['Large', 500]] } },
      },
      {
        name: 'Fish & Chips',
        description: 'Beer-battered catch of the day, triple-cooked chips, mushy peas.',
        priceCents: 1390,
        image: 'fish-chips.jpg',
        groups: { Size: { options: [['Regular', 0], ['Large', 400]] } },
      },
      {
        name: 'Prawn Moqueca',
        description: 'Coconut-tomato stew, peppers, steamed rice.',
        priceCents: 1590,
        groups: { 'Spice level': { options: [['Mild', 0], ['Medium', 0], ['Hot', 0]] } },
      },
    ],
  },
  {
    category: 'From the Grill',
    items: [
      {
        name: 'Herb Chicken',
        description: 'Marinated half chicken, salsa verde, grilled lemon.',
        priceCents: 1490,
        groups: { 'Spice level': { options: [['Mild', 0], ['Medium', 0], ['Hot', 0]] } },
      },
      {
        name: 'Coral Burger',
        description: 'Smashed patty, coastal sauce, pickles, soft bun.',
        priceCents: 1350,
        image: 'burger.jpg',
        groups: {
          Size: { options: [['Regular', 0], ['Double', 450]] },
          'Add-ons': { options: [['Cheddar', 150], ['Crispy onions', 100], ['Extra sauce', 0]] },
        },
      },
    ],
  },
  {
    category: 'Sides',
    items: [
      { name: 'Sea Salt Fries', description: 'Triple-cooked, flaky salt.', priceCents: 450 },
      { name: 'Charred Corn', description: 'Lime butter, smoked chilli flakes.', priceCents: 390 },
      { name: 'Leaf Salad', description: 'Soft herbs, lemon dressing.', priceCents: 420 },
    ],
  },
  {
    category: 'Sweet',
    items: [
      {
        name: 'Key Lime Tart',
        description: 'Sharp lime curd, torched meringue.',
        priceCents: 590,
        image: 'tart.jpg',
      },
      {
        name: 'Coconut Panna Cotta',
        description: 'Toasted coconut, mango.',
        priceCents: 560,
      },
    ],
  },
  {
    category: 'Drinks',
    items: [
      {
        name: 'Ginger Lime Cooler',
        description: 'Fresh ginger, lime, soda.',
        priceCents: 390,
        image: 'drink.jpg',
      },
      { name: 'Iced Hibiscus Tea', description: 'Brewed hibiscus, orange blossom.', priceCents: 350 },
      { name: 'Sparkling Water', description: 'Chilled, 330ml.', priceCents: 250 },
    ],
  },
]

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
    `otpauth://totp/SaltLine:${env.ADMIN_USERNAME}?secret=${totpSecret}&issuer=SaltLine`,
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

  for (const [ci, cat] of MENU.entries()) {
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
  console.log(`Menu seeded (${MENU.reduce((n, c) => n + c.items.length, 0)} items).`)
}

async function seedPromos() {
  const [existing] = await db.select({ id: promoCodes.id }).from(promoCodes).limit(1)
  if (existing) return
  await db.insert(promoCodes).values([
    {
      code: 'SUNSET10',
      type: 'PERCENT',
      value: 10,
      description: '10% off your pickup order',
      showAsPopup: true,
      isActive: true,
    },
    {
      code: 'SHORELINE5',
      type: 'FIXED',
      value: 500,
      description: '$5 off orders over $25',
      minOrderCents: 2500,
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
