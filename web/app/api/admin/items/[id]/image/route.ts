import { eq } from 'drizzle-orm'
import { db } from '@saltline/api/db/client'
import { menuItems } from '@saltline/api/db/schema'
import { logAudit } from '@saltline/api/lib/audit'
import { ApiError, idParam } from '@saltline/api/lib/errors'
import { deleteImage, saveImage } from '@saltline/api/lib/images'
import { route } from '@saltline/api/http'

export const POST = route(
  { key: 'admin-mutate', auth: true, rl: [120, 60_000] },
  async ({ req, ip, params, admin }) => {
    const { id } = idParam.parse(params)
    const form = await req.formData().catch(() => null)
    const file = form?.get('image')
    if (!(file instanceof File)) throw new ApiError(400, 'BAD_IMAGE', 'No image provided.')
    if (file.size > 5 * 1024 * 1024) throw new ApiError(400, 'BAD_IMAGE', 'Image is too large (max 5 MB).')

    const [row] = await db.select().from(menuItems).where(eq(menuItems.id, id)).limit(1)
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Item not found.')

    const name = await saveImage(db, Buffer.from(await file.arrayBuffer()))
    await deleteImage(db, row.imagePath)
    const [updated] = await db
      .update(menuItems)
      .set({ imagePath: name, updatedAt: new Date() })
      .where(eq(menuItems.id, row.id))
      .returning()
    await logAudit(db, {
      adminId: admin!.id,
      action: 'menu.item_image_updated',
      detail: { id: row.id },
      ip,
    })
    return updated
  },
)
