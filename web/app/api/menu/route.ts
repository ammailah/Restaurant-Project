import { asc, eq } from 'drizzle-orm'
import { db } from '@saltline/api/db/client'
import {
  categories,
  menuItemOptionGroups,
  menuItems,
  options,
  optionGroups,
} from '@saltline/api/db/schema'
import { route } from '@saltline/api/http'

export const GET = route({ key: 'menu' }, async () => {
  const cats = await db
    .select()
    .from(categories)
    .orderBy(asc(categories.position), asc(categories.name))
  const items = await db
    .select()
    .from(menuItems)
    .orderBy(asc(menuItems.position), asc(menuItems.name))
  const links = await db.select().from(menuItemOptionGroups)
  const groups = await db.select().from(optionGroups).orderBy(asc(optionGroups.name))
  const opts = await db.select().from(options).orderBy(asc(options.position), asc(options.name))

  const optsByGroup = new Map<string, typeof opts>()
  for (const o of opts) {
    const list = optsByGroup.get(o.optionGroupId) ?? []
    list.push(o)
    optsByGroup.set(o.optionGroupId, list)
  }
  const groupsByItem = new Map<string, (typeof groups)[number][]>()
  for (const l of links.sort((a, b) => a.position - b.position)) {
    const list = groupsByItem.get(l.menuItemId) ?? []
    const g = groups.find((x) => x.id === l.optionGroupId)
    if (g) list.push(g)
    groupsByItem.set(l.menuItemId, list)
  }

  return {
    categories: cats.map((c) => ({
      id: c.id,
      name: c.name,
      items: items
        .filter((i) => i.categoryId === c.id)
        .map((i) => ({
          id: i.id,
          name: i.name,
          description: i.description,
          priceCents: i.priceCents,
          imagePath: i.imagePath,
          isSoldOut: i.isSoldOut,
          optionGroups: (groupsByItem.get(i.id) ?? []).map((g) => ({
            id: g.id,
            name: g.name,
            selectType: g.selectType,
            minSelect: g.minSelect,
            maxSelect: g.maxSelect,
            options: (optsByGroup.get(g.id) ?? []).map((o) => ({
              id: o.id,
              name: o.name,
              priceDeltaCents: o.priceDeltaCents,
              isSoldOut: o.isSoldOut,
            })),
          })),
        })),
    })),
  }
})
