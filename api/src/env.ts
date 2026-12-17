import { z } from 'zod'

// One root .env serves every workspace (api runs from api/, so try the parent too).
for (const p of ['.env', '../.env', '../../.env']) {
  try {
    process.loadEnvFile(p)
    break
  } catch {
    /* try next candidate */
  }
}

const envSchema = z.object({
  DATABASE_URL: z.string().url().refine((u) => u.startsWith('postgres'), 'must be a postgres URL'),
  SESSION_SECRET: z.string().min(32),
  OTP_PEPPER: z.string().min(32),
  TURNSTILE_SITE_KEY: z.string().min(1),
  TURNSTILE_SECRET_KEY: z.string().min(1),
  TURNSTILE_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().min(1),
  SMTP_PASS: z.string().min(1),
  MAIL_FROM: z.string().min(3),
  WEB_ORIGINS: z.string().min(1),
  API_ORIGIN: z.string().url().default('http://localhost:4000'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  TRUST_PROXY: z.string().default('false'),
  ADMIN_IP_ALLOWLIST: z.string().default(''),
  CONTACT_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(30),
  UPLOAD_DIR: z.string().min(1).default('uploads'),
  ADMIN_USERNAME: z.string().min(1).max(64).default('admin'),
  ADMIN_PASSWORD: z.string().min(12).max(256).default('change-this-password-123'),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  // Zod's own messages only name the missing/invalid env key — no values echoed.
  console.error('Invalid environment configuration:')
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`)
  }
  process.exit(1)
}

const e = parsed.data

if (!e.TURNSTILE_ENABLED && process.env.NODE_ENV === 'production') {
  console.error('TURNSTILE_ENABLED=false is refused when NODE_ENV=production')
  process.exit(1)
}

function parseTrustProxy(raw: string): boolean | number {
  if (raw === 'true') return true
  if (raw === 'false') return false
  const n = Number(raw)
  return Number.isInteger(n) ? n : false
}

export const env = {
  ...e,
  webOrigins: e.WEB_ORIGINS.split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  adminIpAllowlist: e.ADMIN_IP_ALLOWLIST.split(',')
    .map((ip) => ip.trim())
    .filter(Boolean),
  trustProxy: parseTrustProxy(e.TRUST_PROXY),
}
