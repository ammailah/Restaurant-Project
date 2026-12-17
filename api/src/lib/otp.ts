import { randomInt } from 'crypto'
import { and, count, eq, gt, isNull, sql } from 'drizzle-orm'
import {
  OTP_MAX_ATTEMPTS,
  OTP_MAX_PER_HOUR,
  OTP_TTL_MS,
} from '@saltline/shared'
import type { Db } from '../db/client'
import { otpCodes } from '../db/schema'
import { hashOtp } from './tokens'
import { sendOtpEmail } from './email'
import { ApiError } from '../middleware/errors'

const hourAgo = () => new Date(Date.now() - 3600_000)

/** Max 3 codes per hour per email AND per IP — enforced in DB, not just in memory. */
async function assertSendAllowed(db: Db, email: string, ip: string) {
  const [byEmail] = await db
    .select({ n: count() })
    .from(otpCodes)
    .where(and(eq(otpCodes.email, email), gt(otpCodes.createdAt, hourAgo())))
  const [byIp] = await db
    .select({ n: count() })
    .from(otpCodes)
    .where(and(eq(otpCodes.requestIp, ip), gt(otpCodes.createdAt, hourAgo())))
  if (byEmail.n >= OTP_MAX_PER_HOUR || byIp.n >= OTP_MAX_PER_HOUR) {
    throw new ApiError(429, 'TOO_MANY_CODES', 'Too many codes requested. Try again later.')
  }
}

export async function startVerification(db: Db, email: string, ip: string) {
  await assertSendAllowed(db, email, ip)
  const code = randomInt(0, 1_000_000)
    .toString()
    .padStart(6, '0')
  await db.insert(otpCodes).values({
    email,
    codeHash: hashOtp(code),
    requestIp: ip,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  })
  await sendOtpEmail(email, code) // the only email this system sends
}

export async function verifyCode(db: Db, email: string, code: string) {
  const [row] = await db
    .select()
    .from(otpCodes)
    .where(
      and(
        eq(otpCodes.email, email),
        isNull(otpCodes.consumedAt),
        gt(otpCodes.expiresAt, new Date()),
      ),
    )
    .orderBy(sql`${otpCodes.createdAt} desc`)
    .limit(1)

  if (!row) throw new ApiError(400, 'CODE_INVALID', 'That code is not valid.')

  if (row.attempts + 1 >= OTP_MAX_ATTEMPTS) {
    await db
      .update(otpCodes)
      .set({ attempts: row.attempts + 1, consumedAt: new Date() })
      .where(eq(otpCodes.id, row.id))
    throw new ApiError(400, 'CODE_INVALID', 'That code is not valid.')
  }

  const ok = timingSafeEqualStr(row.codeHash, hashOtp(code))
  if (!ok) {
    await db
      .update(otpCodes)
      .set({ attempts: row.attempts + 1 })
      .where(eq(otpCodes.id, row.id))
    throw new ApiError(400, 'CODE_INVALID', 'That code is not valid.')
  }

  await db.update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, row.id))
}

function timingSafeEqualStr(a: string, b: string) {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ba.length !== bb.length) return false
  let diff = 0
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i]
  return diff === 0
}
