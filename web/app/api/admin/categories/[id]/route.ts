import { eq } from 'drizzle-orm'
import { categorySchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { categories, menuItems } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, body, idParam } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const PATCH = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const data = await body(req, categorySchema.partial())
    const [row] = await db
      .update(categories)
      .set(data)
      .where(eq(categories.id, id))
      .returning()
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Category not found.')
    await logAudit(db, { adminId: admin!.id, action: 'menu.category_updated', detail: { id: row.id }, ip })
    return row
  },
)

export const DELETE = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const items = await db
      .select({ id: menuItems.id })
      .from(menuItems)
      .where(eq(menuItems.categoryId, id))
    if (items.length) {
      throw new ApiError(409, 'CATEGORY_IN_USE', 'Move or delete this category’s items first.')
    }
    await db.delete(categories).where(eq(categories.id, id))
    await logAudit(db, { adminId: admin!.id, action: 'menu.category_deleted', detail: { id }, ip })
    return { ok: true }
  },
)
