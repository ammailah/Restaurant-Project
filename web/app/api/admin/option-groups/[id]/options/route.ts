import type { Option } from '@saltline/shared'
import { optionSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { options } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { body, idParam } from '@saltline/api/lib/errors'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const data = (await body(req, optionSchema)) as Option
    const [row] = await db
      .insert(options)
      .values({ ...data, optionGroupId: id })
      .returning()
    await logAudit(db, { adminId: admin!.id, action: 'menu.option_created', detail: { id: row.id }, ip })
    return new Response(JSON.stringify(row), { status: 201, headers: { 'Content-Type': 'application/json' } })
  },
)
