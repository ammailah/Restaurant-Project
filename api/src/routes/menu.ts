import { Router } from 'express'
import { and, asc, eq, gt, isNull, or, sql } from 'drizzle-orm'
import type { Db } from '../db/client'
import {
  categories,
  menuItemOptionGroups,
  menuItems,
  options,
  optionGroups,
  promoCodes,
  settings,
} from '../db/schema'
import { ah } from '../middleware/errors'

export default function menuRoutes(db: Db) {
  const r = Router()

  r.get(
    '/menu',
    ah(async (_req, res) => {
      const cats = await db.select().from(categories).orderBy(asc(categories.position), asc(categories.name))
      const items = await db.select().from(menuItems).orderBy(asc(menuItems.position), asc(menuItems.name))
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

      res.json({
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
      })
    }),
  )

  r.get(
    '/state',
    ah(async (_req, res) => {
      await db.insert(settings).values({ id: 1 }).onConflictDoNothing()
      const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
      res.json({ isOpen: s.isOpen, isPaused: s.isPaused })
    }),
  )

  r.get(
    '/promos/active',
    ah(async (_req, res) => {
      const promos = await db
        .select({
          code: promoCodes.code,
          description: promoCodes.description,
          type: promoCodes.type,
          value: promoCodes.value,
        })
        .from(promoCodes)
        .where(
          and(
            eq(promoCodes.isActive, true),
            eq(promoCodes.showAsPopup, true),
            or(isNull(promoCodes.expiresAt), gt(promoCodes.expiresAt, sql`now()`)),
          ),
        )
      res.json({ promos })
    }),
  )

  return r
}
