import { randomUUID } from 'crypto'
import { mkdir, unlink, writeFile } from 'fs/promises'
import path from 'path'
import sharp from 'sharp'
import { env } from '../env'
import { ApiError } from '../middleware/errors'

export const UPLOAD_DIR = path.resolve(env.UPLOAD_DIR)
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
 * Verify magic bytes, re-encode through sharp (strips payloads/EXIF),
 * random filename, stored under UPLOAD_DIR — outside any web root.
 */
export async function saveUploadedImage(buf: Buffer): Promise<string> {
  if (!sniff(buf)) throw new ApiError(400, 'BAD_IMAGE', 'Only JPEG, PNG or WebP images are allowed.')
  try {
    await mkdir(UPLOAD_DIR, { recursive: true })
    const name = `${randomUUID()}.jpg`
    await sharp(buf, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toFile(path.join(UPLOAD_DIR, name))
    return name
  } catch {
    throw new ApiError(400, 'BAD_IMAGE', 'That image could not be processed.')
  }
}

export async function deleteImage(name: string | null) {
  if (!name || !UPLOAD_NAME_RE.test(name)) return
  await unlink(path.join(UPLOAD_DIR, name)).catch(() => {})
}

export async function writeImageBuffer(name: string, buf: Buffer) {
  await mkdir(UPLOAD_DIR, { recursive: true })
  await writeFile(path.join(UPLOAD_DIR, name), buf)
}
