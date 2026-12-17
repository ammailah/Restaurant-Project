import type { ItemCreate } from '@saltline/shared'
import { itemCreateSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { menuItemOptionGroups, menuItems } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { body } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, admin }) => {
    const data = (await body(req, itemCreateSchema)) as ItemCreate
    const [row] = await db
      .insert(menuItems)
      .values({
        categoryId: data.categoryId,
        name: data.name,
        description: data.description,
        priceCents: data.priceCents,
        isSoldOut: data.isSoldOut,
        position: data.position,
      })
      .returning()
    if (data.optionGroupIds.length) {
      await db.insert(menuItemOptionGroups).values(
        data.optionGroupIds.map((gid, i) => ({ menuItemId: row.id, optionGroupId: gid, position: i })),
      )
    }
    await logAudit(db, { adminId: admin!.id, action: 'menu.item_created', detail: { id: row.id }, ip })
    return new Response(JSON.stringify(row), { status: 201, headers: { 'Content-Type': 'application/json' } })
  },
)
