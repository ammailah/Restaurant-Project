import { verificationVerifySchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { verifiedDevices } from '@saltline/api/db/schema'
import { DEVICE_COOKIE, DEVICE_MS } from '@saltline/api/lib/devices'
import { body } from '@saltline/api/lib/errors'
import { verifyCode } from '@saltline/api/lib/otp'
import { randomToken, sha256hex, sign } from '@saltline/api/lib/tokens'
import { route, setCookie } from '@saltline/api/http'

export const POST = route({ key: 'otp', rl: [15, 900_000] }, async ({ req }) => {
  const { email, code } = await body(req, verificationVerifySchema)
  await verifyCode(db, email, code)

  const token = randomToken(32)
  await db.insert(verifiedDevices).values({
    tokenHash: sha256hex(token),
    email,
    expiresAt: new Date(Date.now() + DEVICE_MS),
  })
  await setCookie(DEVICE_COOKIE, sign(token), { maxAgeMs: DEVICE_MS })
  return { verified: true }
})
