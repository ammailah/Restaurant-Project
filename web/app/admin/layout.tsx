'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

// Same theme as the public site. Nav hides on the sign-in screen.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const onLogin = path === '/admin'
  const links = [
    ['/admin/orders', 'Orders'],
    ['/admin/menu', 'Menu'],
    ['/admin/promos', 'Promos'],
    ['/admin/history', 'History'],
  ] as const

  return (
    <div className="min-h-screen">
      {!onLogin && (
        <header
          className="sticky top-0 z-40 border-b"
          style={{ borderColor: 'var(--c-line)', background: 'var(--c-bg)' }}
        >
          <div className="mx-auto flex max-w-[1300px] flex-wrap items-center gap-x-5 gap-y-3 px-6 py-4">
            <Link href="/admin/orders" className="flex items-baseline gap-2.5">
              <span className="display text-2xl">Salty&apos;s</span>
              <span className="kicker">Kitchen</span>
            </Link>
            <nav className="flex flex-wrap gap-1 sm:gap-1.5">
              {links.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold transition-colors sm:px-4 sm:py-2 sm:text-base ${
                    path.startsWith(href) ? 'admin-chip-on' : 'muted'
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <button
              type="button"
              className="admin-btn ml-auto"
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-csrf-token': await csrf() } })
                window.location.href = '/admin'
              }}
            >
              Sign out
            </button>
          </div>
        </header>
      )}
      <main className="mx-auto max-w-[1300px] px-6 py-8">{children}</main>
    </div>
  )
}

async function csrf() {
  const res = await fetch('/api/csrf')
  return ((await res.json()) as { token: string }).token
}
