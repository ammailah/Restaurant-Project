import { createHmac, createHash, randomBytes, randomUUID, timingSafeEqual } from 'crypto'
import { parse, serialize } from 'cookie'
import type { Request, Response } from 'express'
import { env } from '../env'

export const sha256hex = (s: string) => createHash('sha256').update(s).digest('hex')

/** 128-bit URL-safe token (order links). */
export const randomToken = (bytes = 16) => randomBytes(bytes).toString('base64url')

const hmac = (v: string) => createHmac('sha256', env.SESSION_SECRET).update(v).digest('base64url')

/** Tamper-proof value: `token.signature` (used for cookies and login tickets). */
export const sign = (v: string) => `${v}.${hmac(v)}`

export function unsign(sv: string): string | null {
  const i = sv.lastIndexOf('.')
  if (i < 1) return null
  const [v, sig] = [sv.slice(0, i), sv.slice(i + 1)]
  const expected = hmac(v)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b) ? v : null
}

/** Keyed hash for OTP codes: a DB leak alone can't brute-force 6 digits. */
export const hashOtp = (code: string) =>
  createHmac('sha256', env.OTP_PEPPER).update(code).digest('hex')

export function cookies(req: Request): Record<string, string | undefined> {
  return parse(req.headers.cookie ?? '')
}

export function setCookie(
  res: Response,
  name: string,
  value: string,
  opts: { httpOnly?: boolean; maxAgeMs?: number } = {},
) {
  res.append(
    'Set-Cookie',
    serialize(name, value, {
      httpOnly: opts.httpOnly ?? true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: opts.maxAgeMs ? Math.floor(opts.maxAgeMs / 1000) : undefined,
    }),
  )
}

export const clearCookie = (res: Response, name: string) =>
  setCookie(res, name, '', { maxAgeMs: 0 })

export { randomUUID }
