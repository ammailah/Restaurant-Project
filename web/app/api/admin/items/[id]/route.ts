import { eq } from 'drizzle-orm'
import type { ItemUpdate } from '@saltline/shared'
import { itemUpdateSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { menuItemOptionGroups, menuItems } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, body, idParam } from '@saltline/api/lib/errors'
import { deleteImage } from '@saltline/api/lib/images'
import { route } from '@saltline/api/http'

export const PATCH = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const data = (await body(req, itemUpdateSchema)) as ItemUpdate
    const { optionGroupIds, ...fields } = data
    const [row] = await db
      .update(menuItems)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(menuItems.id, id))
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
    await logAudit(db, { adminId: admin!.id, action: 'menu.item_updated', detail: { id: row.id }, ip })
    return row
  },
)

export const DELETE = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const [row] = await db.delete(menuItems).where(eq(menuItems.id, id)).returning()
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')
    await deleteImage(db, row.imagePath)
    await logAudit(db, { adminId: admin!.id, action: 'menu.item_deleted', detail: { id: row.id }, ip })
    return { ok: true }
  },
)
