import { sql, eq } from 'drizzle-orm'
import { cookies } from 'next/headers'
import { db, pool } from './db/client'
import { ensureSchema } from './db/migrations'
import { admin, sessions } from './db/schema'
import { adminIpAllowlist, assertEnv, env, webOrigins } from './env'
import { ApiError, errorResponse, json } from './lib/errors'
import { randomToken, sha256hex, sign, timingSafeEqualStr, unsign } from './lib/tokens'

/**
 * ONE wrapper replaces the old Express middleware stack (auth, CSRF,
 * rate limit, validation, errors) for every route handler in web/app/api.
 */

export interface Ctx {
  req: Request
  ip: string
  params: Record<string, string>
  admin?: { id: string; username: string }
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
}

// ── cookies ──────────────────────────────────────────────────────────────────

export async function setCookie(name: string, value: string, opts: { maxAgeMs?: number } = {}) {
  const jar = await cookies()
  jar.set(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: opts.maxAgeMs ? Math.floor(opts.maxAgeMs / 1000) : undefined,
  })
}

export async function clearCookie(name: string) {
  ;(await cookies()).delete(name)
}

// ── CSRF (double-submit + origin check) ──────────────────────────────────────

export async function issueCsrf(): Promise<string> {
  const raw = randomToken(24)
  await setCookie('csrf_token', sign(raw))
  return raw
}

async function checkCsrf(req: Request) {
  const origin = req.headers.get('origin')
  if (origin) {
    const host = req.headers.get('host')
    const allowed = new Set([
      `https://${host}`,
      `http://${host}`,
      ...webOrigins,
    ])
    if (!allowed.has(origin)) throw new ApiError(403, 'ORIGIN_DENIED', 'Bad origin.')
  }
  const cookie = (await cookies()).get('csrf_token')?.value
  const raw = cookie ? unsign(cookie) : null
  const header = req.headers.get('x-csrf-token')
  if (!raw || !header || !timingSafeEqualStr(raw, header)) {
    throw new ApiError(403, 'CSRF_INVALID', 'Refresh the page and try again.')
  }
}

// ── rate limiting (DB-backed — survives across serverless instances) ─────────

export async function rateLimit(key: string, max: number, windowMs: number) {
  const res = await db.execute(sql`
    INSERT INTO rate_limits (key, count, reset_at)
    VALUES (${key}, 1, now() + make_interval(secs => ${windowMs / 1000}))
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
      reset_at = CASE WHEN rate_limits.reset_at <= now() THEN excluded.reset_at ELSE rate_limits.reset_at END
    RETURNING count`)
  const row = res.rows[0] as { count: unknown } | undefined
  if (Number(row?.count ?? 0) > max) {
    throw new ApiError(429, 'RATE_LIMITED', 'Too many attempts. Try again later.')
  }
}

// ── admin auth (default deny) ────────────────────────────────────────────────

export async function requireAdmin(ip: string) {
  if (adminIpAllowlist.length && !adminIpAllowlist.includes(ip)) {
    throw new ApiError(403, 'IP_DENIED', 'Not allowed from this network.')
  }
  const token = (await cookies()).get('sid')?.value
  if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in required.')
  const [row] = await db
    .select({ id: admin.id, username: admin.username, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(admin, eq(sessions.adminId, admin.id))
    .where(eq(sessions.tokenHash, sha256hex(token)))
    .limit(1)
  if (!row || row.expiresAt.getTime() < Date.now()) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in required.')
  }
  return { id: row.id, username: row.username }
}

// ── the wrapper ──────────────────────────────────────────────────────────────

export function route(
  opts: { key: string; auth?: boolean; rl?: [number, number] },
  fn: (ctx: Ctx) => Promise<unknown>,
) {
  return async (
    req: Request,
    nextCtx: { params: Promise<Record<string, string>> },
  ): Promise<Response> => {
    try {
      assertEnv() // strict env check, once per instance (builds run without secrets)
      await ensureSchema(pool) // self-migrating: fresh database bootstraps itself
      const ip = clientIp(req)
      await rateLimit(`global:${ip}`, 300, 60_000)
      if (opts.rl) await rateLimit(`${opts.key}:${ip}`, opts.rl[0], opts.rl[1])
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) await checkCsrf(req)
      const adminUser = opts.auth ? await requireAdmin(ip) : undefined
      const out = await fn({ req, ip, params: await nextCtx.params, admin: adminUser })
      return out instanceof Response ? out : json(out)
    } catch (e) {
      return errorResponse(e)
    }
  }
}
