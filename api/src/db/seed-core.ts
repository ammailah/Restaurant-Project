import { SAMPLE_MENU } from '@saltline/shared'
import type { Db } from './client'
import {
  categories,
  menuItemOptionGroups,
  menuItems,
  options,
  optionGroups,
  promoCodes,
  settings,
} from './schema'

export async function seedSettings(db: Db) {
  await db.insert(settings).values({ id: 1, isOpen: true }).onConflictDoNothing()
}

/**
 * Sample menu + starter promos (idempotent). Seeded images point at
 * web/public/menu/* — the same photos the fallback board uses — so a fresh
 * database has a complete, illustrated menu with zero uploads.
 */
export async function seedMenuAndPromos(db: Db) {
  const [existingCat] = await db.select({ id: categories.id }).from(categories).limit(1)
  if (!existingCat) {
    const groupDefs = new Map<string, string>()
    const assignGroups: {
      itemId: string
      groups: Record<string, { options: [string, number][] }>
    }[] = []

    for (const [ci, cat] of SAMPLE_MENU.entries()) {
      const [c] = await db
        .insert(categories)
        .values({ name: cat.category, position: ci })
        .returning()
      for (const [ii, item] of cat.items.entries()) {
        const [row] = await db
          .insert(menuItems)
          .values({
            categoryId: c.id,
            name: item.name,
            description: item.description,
            priceCents: item.priceCents,
            position: ii,
            imagePath: item.image ? `/menu/${item.image}` : null,
          })
          .returning()
        if (item.groups) assignGroups.push({ itemId: row.id, groups: item.groups })
      }
    }

    // Shared option groups ("Spice level", "Add-ons", ...).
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

  const [existingPromo] = await db.select({ id: promoCodes.id }).from(promoCodes).limit(1)
  if (!existingPromo) {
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
}
