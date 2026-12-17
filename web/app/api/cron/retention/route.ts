import { db } from '@saltline/api/db/client'
import { env } from '@saltline/api/env'
import { json } from '@saltline/api/lib/errors'
import { runRetention } from '@saltline/api/lib/retention'
import { route } from '@saltline/api/http'

// Daily Vercel Cron: wipes contact details from old orders. Vercel sends
// `Authorization: Bearer ${CRON_SECRET}`; without a matching secret this is a 404.
export const GET = route({ key: 'cron' }, async ({ req }) => {
  if (!env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) {
    return json({ error: { code: 'NOT_FOUND', message: 'Not found.' } }, 404)
  }
  return { purged: await runRetention(db) }
})
