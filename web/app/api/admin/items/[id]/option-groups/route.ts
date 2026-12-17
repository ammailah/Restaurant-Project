import { eq } from 'drizzle-orm'
import { itemOptionGroupsSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { menuItemOptionGroups, menuItems } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, body, idParam } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const PUT = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const { optionGroupIds } = await body(req, itemOptionGroupsSchema)
    const [row] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1)
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')
    await db.delete(menuItemOptionGroups).where(eq(menuItemOptionGroups.menuItemId, row.id))
    if (optionGroupIds.length) {
      await db.insert(menuItemOptionGroups).values(
        optionGroupIds.map((gid, i) => ({ menuItemId: row.id, optionGroupId: gid, position: i })),
      )
    }
    await logAudit(db, {
      adminId: admin!.id,
      action: 'menu.item_option_groups_set',
      detail: { id: row.id },
      ip,
    })
    return row
  },
)
