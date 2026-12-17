import { Router, type Request } from 'express'
import multer from 'multer'
import { asc, eq, inArray } from 'drizzle-orm'
import type { ItemCreate, ItemUpdate, Option } from '@saltline/shared'
import type { Db } from '../db/client'
import {
  categories,
  menuItemOptionGroups,
  menuItems,
  options,
  optionGroups,
} from '../db/schema'
import { deleteImage, saveUploadedImage } from '../lib/images'
import { logAudit } from '../lib/audit'
import { ah, ApiError } from '../middleware/errors'
import { clientIp, rlAdminMutate } from '../middleware/rateLimit'
import { validateBody, validateParams } from '../middleware/validate'
import {
  categorySchema,
  itemCreateSchema,
  itemOptionGroupsSchema,
  itemUpdateSchema,
  optionGroupSchema,
  optionGroupUpdateSchema,
  optionSchema,
  reorderSchema,
  soldOutSchema,
} from '@saltline/shared'
import { z } from 'zod'

const idParam = z.object({ id: z.string().uuid() })
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
})

export default function adminMenuRoutes(db: Db) {
  const r = Router()
  const audit = (req: Request, action: string, detail: Record<string, unknown>) =>
    logAudit(db, { adminId: req.admin!.id, action, detail, ip: clientIp(req) })

  // ── categories ────────────────────────────────────────────────────────────

  r.post(
    '/admin/categories',
    rlAdminMutate,
    validateBody(categorySchema),
    ah(async (req, res) => {
      const [row] = await db.insert(categories).values(req.body).returning()
      await audit(req, 'menu.category_created', { id: row.id })
      res.status(201).json(row)
    }),
  )

  r.patch(
    '/admin/categories/:id',
    rlAdminMutate,
    validateParams(idParam),
    validateBody(categorySchema.partial()),
    ah(async (req, res) => {
      const [row] = await db
        .update(categories)
        .set(req.body)
        .where(eq(categories.id, req.params.id))
        .returning()
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Category not found.')
      await audit(req, 'menu.category_updated', { id: row.id })
      res.json(row)
    }),
  )

  r.delete(
    '/admin/categories/:id',
    rlAdminMutate,
    validateParams(idParam),
    ah(async (req, res) => {
      const items = await db
        .select({ id: menuItems.id })
        .from(menuItems)
        .where(eq(menuItems.categoryId, req.params.id))
      if (items.length) {
        throw new ApiError(409, 'CATEGORY_IN_USE', 'Move or delete this category’s items first.')
      }
      await db.delete(categories).where(eq(categories.id, req.params.id))
      await audit(req, 'menu.category_deleted', { id: req.params.id })
      res.json({ ok: true })
    }),
  )

  r.post(
    '/admin/categories/reorder',
    rlAdminMutate,
    validateBody(reorderSchema),
    ah(async (req, res) => {
      const { ids } = req.body as { ids: string[] }
      for (const [i, id] of ids.entries()) {
        await db.update(categories).set({ position: i }).where(eq(categories.id, id))
      }
      await audit(req, 'menu.categories_reordered', { count: ids.length })
      res.json({ ok: true })
    }),
  )

  // ── items ─────────────────────────────────────────────────────────────────

  r.post(
    '/admin/items',
    rlAdminMutate,
    validateBody(itemCreateSchema),
    ah(async (req, res) => {
      const body = req.body as ItemCreate
      const [row] = await db
        .insert(menuItems)
        .values({
          categoryId: body.categoryId,
          name: body.name,
          description: body.description,
          priceCents: body.priceCents,
          isSoldOut: body.isSoldOut,
          position: body.position,
        })
        .returning()
      if (body.optionGroupIds.length) {
        await db.insert(menuItemOptionGroups).values(
          body.optionGroupIds.map((gid, i) => ({ menuItemId: row.id, optionGroupId: gid, position: i })),
        )
      }
      await audit(req, 'menu.item_created', { id: row.id })
      res.status(201).json(row)
    }),
  )

  r.patch(
    '/admin/items/:id',
    rlAdminMutate,
    validateParams(idParam),
    validateBody(itemUpdateSchema),
    ah(async (req, res) => {
      const body = req.body as ItemUpdate
      const { optionGroupIds, ...fields } = body
      const [row] = await db
        .update(menuItems)
        .set({ ...fields, updatedAt: new Date() })
        .where(eq(menuItems.id, req.params.id))
        .returning()
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')
      if (optionGroupIds) {
        await db.delete(menuItemOptionGroups).where(eq(menuItemOptionGroups.menuItemId, row.id))
        if (optionGroupIds.length) {
          await db.insert(menuItemOptionGroups).values(
            optionGroupIds.map((gid, i) => ({ menuItemId: row.id, optionGroupId: gid, position: i })),
          )
        }
      }
      await audit(req, 'menu.item_updated', { id: row.id })
      res.json(row)
    }),
  )

  r.delete(
    '/admin/items/:id',
    rlAdminMutate,
    validateParams(idParam),
    ah(async (req, res) => {
      const [row] = await db.delete(menuItems).where(eq(menuItems.id, req.params.id)).returning()
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')
      await deleteImage(row.imagePath)
      await audit(req, 'menu.item_deleted', { id: row.id })
      res.json({ ok: true })
    }),
  )

  r.post(
    '/admin/items/reorder',
    rlAdminMutate,
    validateBody(reorderSchema),
    ah(async (req, res) => {
      const { ids } = req.body as { ids: string[] }
      for (const [i, id] of ids.entries()) {
        await db.update(menuItems).set({ position: i, updatedAt: new Date() }).where(eq(menuItems.id, id))
      }
      await audit(req, 'menu.items_reordered', { count: ids.length })
      res.json({ ok: true })
    }),
  )

  r.post(
    '/admin/items/:id/sold-out',
    rlAdminMutate,
    validateParams(idParam),
    validateBody(soldOutSchema),
    ah(async (req, res) => {
      const { isSoldOut } = req.body as { isSoldOut: boolean }
      const [row] = await db
        .update(menuItems)
        .set({ isSoldOut, updatedAt: new Date() })
        .where(eq(menuItems.id, req.params.id))
        .returning()
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')
      await audit(req, 'menu.item_sold_out_toggled', { id: row.id, isSoldOut })
      res.json(row)
    }),
  )

  r.post(
    '/admin/items/:id/image',
    rlAdminMutate,
    validateParams(idParam),
    upload.single('image'),
    ah(async (req, res) => {
      if (!req.file) throw new ApiError(400, 'BAD_IMAGE', 'No image provided.')
      const [row] = await db.select().from(menuItems).where(eq(menuItems.id, req.params.id)).limit(1)
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')
      const name = await saveUploadedImage(req.file.buffer)
      await deleteImage(row.imagePath)
      const [updated] = await db
        .update(menuItems)
        .set({ imagePath: name, updatedAt: new Date() })
        .where(eq(menuItems.id, row.id))
        .returning()
      await audit(req, 'menu.item_image_updated', { id: row.id })
      res.json(updated)
    }),
  )

  // ── option groups & options ───────────────────────────────────────────────

  r.post(
    '/admin/option-groups',
    rlAdminMutate,
    validateBody(optionGroupSchema),
    ah(async (req, res) => {
      const [row] = await db.insert(optionGroups).values(req.body).returning()
      await audit(req, 'menu.option_group_created', { id: row.id })
      res.status(201).json(row)
    }),
  )

  r.patch(
    '/admin/option-groups/:id',
    rlAdminMutate,
    validateParams(idParam),
    validateBody(optionGroupUpdateSchema),
    ah(async (req, res) => {
      const [row] = await db
        .update(optionGroups)
        .set(req.body)
        .where(eq(optionGroups.id, req.params.id))
        .returning()
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Option group not found.')
      await audit(req, 'menu.option_group_updated', { id: row.id })
      res.json(row)
    }),
  )

  r.delete(
    '/admin/option-groups/:id',
    rlAdminMutate,
    validateParams(idParam),
    ah(async (req, res) => {
      await db.delete(optionGroups).where(eq(optionGroups.id, req.params.id))
      await audit(req, 'menu.option_group_deleted', { id: req.params.id })
      res.json({ ok: true })
    }),
  )

  r.post(
    '/admin/option-groups/:id/options',
    rlAdminMutate,
    validateParams(idParam),
    validateBody(optionSchema),
    ah(async (req, res) => {
      const [row] = await db
        .insert(options)
        .values({ ...(req.body as Option), optionGroupId: req.params.id })
        .returning()
      await audit(req, 'menu.option_created', { id: row.id })
      res.status(201).json(row)
    }),
  )

  r.patch(
    '/admin/options/:id',
    rlAdminMutate,
    validateParams(idParam),
    validateBody(optionSchema.partial()),
    ah(async (req, res) => {
      const [row] = await db
        .update(options)
        .set(req.body)
        .where(eq(options.id, req.params.id))
        .returning()
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Option not found.')
      await audit(req, 'menu.option_updated', { id: row.id })
      res.json(row)
    }),
  )

  r.delete(
    '/admin/options/:id',
    rlAdminMutate,
    validateParams(idParam),
    ah(async (req, res) => {
      await db.delete(options).where(eq(options.id, req.params.id))
      await audit(req, 'menu.option_deleted', { id: req.params.id })
      res.json({ ok: true })
    }),
  )

  // Attach option groups to an item (ordered).
  r.put(
    '/admin/items/:id/option-groups',
    rlAdminMutate,
    validateParams(idParam),
    validateBody(itemOptionGroupsSchema),
    ah(async (req, res) => {
      const { optionGroupIds } = req.body as { optionGroupIds: string[] }
      const [row] = await db.select().from(menuItems).where(eq(menuItems.id, req.params.id)).limit(1)
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')
      const existing = await db
        .select()
        .from(optionGroups)
        .where(inArray(optionGroups.id, optionGroupIds))
      if (existing.length !== optionGroupIds.length) {
        throw new ApiError(400, 'INVALID_OPTION', 'Unknown option group.')
      }
      await db.delete(menuItemOptionGroups).where(eq(menuItemOptionGroups.menuItemId, row.id))
      if (optionGroupIds.length) {
        await db.insert(menuItemOptionGroups).values(
          optionGroupIds.map((gid, i) => ({ menuItemId: row.id, optionGroupId: gid, position: i })),
        )
      }
      await audit(req, 'menu.item_option_groups_set', { id: row.id, count: optionGroupIds.length })
      res.json({ ok: true })
    }),
  )

  // Full admin view of the menu (includes ids for editing).
  r.get(
    '/admin/menu',
    ah(async (_req, res) => {
      const cats = await db.select().from(categories).orderBy(asc(categories.position))
      const items = await db.select().from(menuItems).orderBy(asc(menuItems.position))
      const links = await db.select().from(menuItemOptionGroups)
      const groups = await db.select().from(optionGroups).orderBy(asc(optionGroups.name))
      const opts = await db.select().from(options).orderBy(asc(options.position))
      res.json({
        categories: cats,
        items,
        links,
        optionGroups: groups.map((g) => ({
          ...g,
          options: opts.filter((o) => o.optionGroupId === g.id),
        })),
      })
    }),
  )

  return r
}
