// Local dev: one root .env serves every workspace. Absent on Vercel, where the
// same variables come from the project dashboard. Static paths on purpose:
// dynamic resolution makes the bundler trace the whole repo.
try {
  process.loadEnvFile('../.env')
} catch {
  try {
    process.loadEnvFile('../../.env')
  } catch {
    /* not present. fine */
  }
}

import { z } from 'zod'

const fields = {
  DATABASE_URL: z.string().default(''),
  SESSION_SECRET: z.string().default(''),
  OTP_PEPPER: z.string().default(''),
  CONTACT_RETENTION_DAYS: z.coerce.number().int().positive().default(90),
  ADMIN_IP_ALLOWLIST: z.string().default(''),
  WEB_ORIGINS: z.string().default(''), // extra CSRF origins beyond same-origin
  CRON_SECRET: z.string().default(''),
  TURNSTILE_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v !== 'false' && v !== '0'),
  TURNSTILE_SITE_KEY: z.string().default(''),
  TURNSTILE_SECRET_KEY: z.string().default(''),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  MAIL_FROM: z.string().default(''),
  ADMIN_USERNAME: z.string().min(1).default('admin'),
  ADMIN_PASSWORD: z.string().default('change-this-password-123'),
  RECOVERY_KEY: z.string().default(''), // TEMP: first-run password recovery, remove with the route
}

// Permissive at import: `next build` evaluates route modules without runtime
// secrets present, and a missing value must fail the request. not the build.
export const env = z.object(fields).parse(process.env)

const strictSchema = z.object({
  ...fields,
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  OTP_PEPPER: z.string().min(32),
  SMTP_HOST: z.string().min(1),
  SMTP_USER: z.string().min(1),
  SMTP_PASS: z.string().min(1),
  MAIL_FROM: z.string().min(1),
})

let checked = false

/** Strict check, once per instance, on the first request. */
export function assertEnv() {
  if (checked) return
  const parsed = strictSchema.safeParse(process.env)
  if (!parsed.success) {
    throw new Error(
      'Invalid environment configuration: ' +
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    )
  }
  checked = true
}

export const adminIpAllowlist = env.ADMIN_IP_ALLOWLIST.split(',')
  .map((s) => s.trim())
  .filter(Boolean)

export const webOrigins = env.WEB_ORIGINS.split(',')
  .map((s) => s.trim())
  .filter(Boolean)
