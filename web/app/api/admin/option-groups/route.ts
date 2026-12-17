import { optionGroupSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { optionGroups } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { body } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, admin }) => {
    const data = await body(req, optionGroupSchema)
    const [row] = await db.insert(optionGroups).values(data).returning()
    await logAudit(db, {
      adminId: admin!.id,
      action: 'menu.option_group_created',
      detail: { id: row.id },
      ip,
    })
    return new Response(JSON.stringify(row), { status: 201, headers: { 'Content-Type': 'application/json' } })
  },
)
