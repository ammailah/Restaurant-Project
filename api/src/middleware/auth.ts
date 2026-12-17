import type { RequestHandler } from 'express'
import { eq } from 'drizzle-orm'
import type { Db } from '../db/client'
import { admin, sessions } from '../db/schema'
import { env } from '../env'
import { cookies, sha256hex } from '../lib/tokens'
import { ApiError } from './errors'

export interface AdminPrincipal {
  id: string
  username: string
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: AdminPrincipal
    }
  }
}

/** Every /api/admin route sits behind this by default. */
export function requireAdmin(db: Db): RequestHandler {
  return async (req, _res, next) => {
    try {
      const token = cookies(req).sid
      if (!token) return next(new ApiError(401, 'UNAUTHORIZED', 'Sign in required.'))
      const [row] = await db
        .select({ id: admin.id, username: admin.username, expiresAt: sessions.expiresAt })
        .from(sessions)
        .innerJoin(admin, eq(sessions.adminId, admin.id))
        .where(eq(sessions.tokenHash, sha256hex(token)))
      if (!row || row.expiresAt.getTime() < Date.now()) {
        return next(new ApiError(401, 'UNAUTHORIZED', 'Sign in required.'))
      }
      req.admin = { id: row.id, username: row.username }
      next()
    } catch (e) {
      next(e)
    }
  }
}

/** Optional IP allowlist in front of /api/admin (e.g. office/VPN, or Cloudflare Access). */
export const adminIpAllowlist: RequestHandler = (req, res, next) => {
  if (env.adminIpAllowlist.length === 0) return next()
  const ip = req.ip ?? ''
  if (!env.adminIpAllowlist.includes(ip)) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed.' } })
    return
  }
  next()
}
