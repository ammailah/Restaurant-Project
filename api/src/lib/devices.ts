import { and, eq, gt } from 'drizzle-orm'
import { DEVICE_TTL_DAYS } from '@saltline/shared'
import { cookies } from 'next/headers'
import type { Db } from '../db/client'
import { verifiedDevices } from '../db/schema'
import { sha256hex, unsign } from './tokens'

export const DEVICE_COOKIE = 'device_id'
const DEVICE_MS = DEVICE_TTL_DAYS * 86_400_000

/** Email this device verified (signed cookie <-> sha256(token) in DB), or null. */
export async function verifiedEmailFor(db: Db): Promise<string | null> {
  const raw = (await cookies()).get(DEVICE_COOKIE)?.value
  const token = raw ? unsign(raw) : null
  if (!token) return null
  const [row] = await db
    .select()
    .from(verifiedDevices)
    .where(
      and(
        eq(verifiedDevices.tokenHash, sha256hex(token)),
        gt(verifiedDevices.expiresAt, new Date()),
      ),
    )
    .limit(1)
  return row?.email ?? null
}

export { DEVICE_MS }
