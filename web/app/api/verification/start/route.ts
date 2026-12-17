import { verificationStartSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { verifiedEmailFor } from '@saltline/api/lib/devices'
import { body } from '@saltline/api/lib/errors'
import { startVerification } from '@saltline/api/lib/otp'
import { route } from '@saltline/api/http'

export const POST = route({ key: 'otp', rl: [15, 900_000] }, async ({ req, ip }) => {
  const { email } = await body(req, verificationStartSchema)
  if ((await verifiedEmailFor(db)) === email) return { verified: true }
  await startVerification(db, email, ip)
  return { verified: false }
})
