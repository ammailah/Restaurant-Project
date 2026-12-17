import { randomBytes, timingSafeEqual } from 'crypto'
import type { RequestHandler } from 'express'
import { env } from '../env'
import { clearCookie, cookies, setCookie, sign, unsign } from '../lib/tokens'

const COOKIE = 'csrf_token'
const HEADER = 'x-csrf-token'

/** Issue a double-submit token: httpOnly cookie + body value the client echoes back. */
export function issueCsrfToken() {
  const token = randomBytes(24).toString('base64url')
  return { token, signed: sign(token) }
}

export const setCsrfCookie: RequestHandler = (_req, res) => {
  const { token, signed } = issueCsrfToken()
  setCookie(res, COOKIE, signed)
  res.json({ token })
}

/**
 * All state-changing requests must echo the token in x-csrf-token and come
 * from an allowed origin. Double-submit + origin check (see SECURITY.md).
 */
export const requireCsrf: RequestHandler = (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next()

  const origin = req.headers.origin
  if (origin && !env.webOrigins.includes(origin.replace(/\/$/, ''))) {
    res.status(403).json({ error: { code: 'BAD_ORIGIN', message: 'Not allowed.' } })
    return
  }

  const signed = cookies(req)[COOKIE]
  const header = req.headers[HEADER]
  const cookieToken = signed ? unsign(signed) : null
  const headerToken = typeof header === 'string' ? header : ''
  const a = Buffer.from(cookieToken ?? '')
  const b = Buffer.from(headerToken)
  if (!cookieToken || a.length !== b.length || !timingSafeEqual(a, b)) {
    clearCookie(res, COOKIE)
    res.status(403).json({ error: { code: 'CSRF_INVALID', message: 'Session expired. Please refresh.' } })
    return
  }
  next()
}
