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
  // Browser talks to the API same-origin; the dev/prod server proxies to it.
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.API_ORIGIN || 'http://localhost:4000'}/api/:path*`,
      },
    ]
  },
}

export default nextConfig
