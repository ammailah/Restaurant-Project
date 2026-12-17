import { asc } from 'drizzle-orm'
import { db } from '@saltline/api/db/client'
import {
  categories,
  menuItemOptionGroups,
  menuItems,
  options,
  optionGroups,
} from '@saltline/api/db/schema'
import { route } from '@saltline/api/http'

// Full admin view of the menu (raw tables + ids for editing).
export const GET = route({ key: 'admin', auth: true }, async () => {
  const cats = await db.select().from(categories).orderBy(asc(categories.position))
  const items = await db.select().from(menuItems).orderBy(asc(menuItems.position))
  const links = await db.select().from(menuItemOptionGroups)
  const groups = await db.select().from(optionGroups).orderBy(asc(optionGroups.name))
  const opts = await db.select().from(options).orderBy(asc(options.position))
  return {
    categories: cats,
    items,
    links,
    optionGroups: groups.map((g) => ({
      ...g,
      options: opts.filter((o) => o.optionGroupId === g.id),
    })),
  }
})
