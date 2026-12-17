import { eq } from 'drizzle-orm'
import { reorderSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { menuItems } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { body } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, admin }) => {
    const { ids } = await body(req, reorderSchema)
    for (const [i, id] of ids.entries()) {
      await db
        .update(menuItems)
        .set({ position: i, updatedAt: new Date() })
        .where(eq(menuItems.id, id))
    }
    await logAudit(db, {
      adminId: admin!.id,
      action: 'menu.items_reordered',
      detail: { count: ids.length },
      ip,
    })
    return { ok: true }
  },
)
