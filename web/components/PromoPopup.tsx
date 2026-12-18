'use client'

import { useEffect, useRef, useState } from 'react'
import { money } from '@/lib/format'

interface ActivePromo {
  code: string
  description: string
  type: 'PERCENT' | 'FIXED'
  value: number
}

const SEEN_KEY = 'saltline-promo-seen'

// Shows once per browser session, exactly 2s after the page opens.
export default function PromoPopup() {
  const [promos, setPromos] = useState<ActivePromo[]>([])
  const [open, setOpen] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (window.location.pathname !== '/') return // public homepage only
    if (sessionStorage.getItem(SEEN_KEY)) return
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        const res = await fetch('/api/promos/active')
        if (!res.ok || cancelled) return
        const data = (await res.json()) as { promos: ActivePromo[] }
        if (data.promos.length) {
          setPromos(data.promos)
          setOpen(true)
          sessionStorage.setItem(SEEN_KEY, '1')
        }
      } catch {
        /* promo popup is never critical */
      }
    }, 2000)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-label="Promotions"
      className="card fixed bottom-4 right-4 z-[70] w-[min(360px,calc(100vw-2rem))] p-5 shadow-2xl"
      style={{ background: 'var(--c-sea)', color: '#FAF6EE', borderColor: 'transparent' }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="kicker" style={{ color: '#E97B5B' }}>
          Just in
        </p>
        <button
          ref={closeRef}
          type="button"
          aria-label="Close promotion"
          className="rounded-full px-2 text-xl leading-none opacity-80 hover:opacity-100"
          onClick={() => setOpen(false)}
        >
          ×
        </button>
      </div>
      <ul className="mt-2 flex flex-col gap-3">
        {promos.map((p) => (
          <li key={p.code}>
            <p className="display text-2xl">{p.code}</p>
            <p className="mt-1 text-sm opacity-85">
              {p.description ||
                (p.type === 'PERCENT' ? `${p.value}% off your order` : `${money(p.value)} off your order`)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
