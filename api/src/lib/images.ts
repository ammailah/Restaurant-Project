import { randomUUID } from 'crypto'
import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import type { Db } from '../db/client'
import { images } from '../db/schema'
import { ApiError } from './errors'

export const UPLOAD_NAME_RE = /^[0-9a-f-]+\.jpg$/

// Magic bytes before we let sharp anywhere near the buffer.
function sniff(buf: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg'
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'png'
  if (
    buf.length > 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  )
    return 'webp'
  return null
}

/**
 * Verify magic bytes, re-encode through sharp (strips payloads/EXIF), random
 * filename, bytes live in Postgres — a serverless box has no durable disk and
 * the image must never sit under a web root.
 */
export async function saveImage(db: Db, buf: Buffer): Promise<string> {
  if (!sniff(buf)) throw new ApiError(400, 'BAD_IMAGE', 'Only JPEG, PNG or WebP images are allowed.')
  try {
    const data = await sharp(buf, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer()
    const name = `${randomUUID()}.jpg`
    await db.insert(images).values({ file: name, data })
    return name
  } catch {
    throw new ApiError(400, 'BAD_IMAGE', 'That image could not be processed.')
  }
}

export async function readImage(db: Db, name: string) {
  if (!UPLOAD_NAME_RE.test(name)) return null
  const [row] = await db
    .select({ data: images.data })
    .from(images)
    .where(eq(images.file, name))
    .limit(1)
  return row?.data ?? null
}

export async function deleteImage(db: Db, name: string | null) {
  if (!name || !UPLOAD_NAME_RE.test(name)) return
  await db.delete(images).where(eq(images.file, name))
}
