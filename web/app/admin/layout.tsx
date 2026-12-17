'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

// Plain, fast shell for the kitchen tablet. No motion, no clutter.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const links = [
    ['/admin/orders', 'Orders'],
    ['/admin/menu', 'Menu'],
    ['/admin/promos', 'Promos'],
    ['/admin/history', 'History'],
  ] as const

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="flex flex-wrap items-center gap-4 border-b border-slate-300 bg-white px-6 py-4">
        <Link href="/admin/orders" className="text-xl font-extrabold tracking-tight">
          The Salt Line · Kitchen
        </Link>
        <nav className="flex flex-wrap gap-1">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className={`rounded-lg px-4 py-2 text-base font-semibold ${
                path.startsWith(href) ? 'bg-slate-900 text-white' : 'hover:bg-slate-200'
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          className="ml-auto rounded-lg border border-slate-300 px-4 py-2 text-base font-semibold hover:bg-slate-100"
          onClick={async () => {
            await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-csrf-token': await csrf() } })
            window.location.href = '/admin'
          }}
        >
          Sign out
        </button>
      </header>
      <main className="mx-auto max-w-[1300px] px-6 py-8">{children}</main>
    </div>
  )
}

async function csrf() {
  const res = await fetch('/api/csrf')
  return ((await res.json()) as { token: string }).token
}
