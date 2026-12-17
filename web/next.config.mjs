/** @type {import('next').NextConfig} */

// One root .env serves every workspace.
try {
  process.loadEnvFile(new URL('../.env', import.meta.url).pathname)
} catch {
  /* CI / container env only */
}

const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY ?? '',
  },
  // /api/* is served by route handlers in app/api — same origin, no proxy.
}

export default nextConfig
