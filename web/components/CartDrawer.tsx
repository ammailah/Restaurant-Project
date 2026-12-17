'use client'

import { useEffect, useState } from 'react'
import { useCart } from '@/lib/cart'
import { money } from '@/lib/format'

export function openCart() {
  window.dispatchEvent(new CustomEvent('saltline:open-cart'))
}

export default function CartDrawer({ orderingEnabled }: { orderingEnabled: boolean }) {
  const { lines, subtotalCents, setQty, remove, clear, count } = useCart()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener('saltline:open-cart', onOpen)
    return () => window.removeEventListener('saltline:open-cart', onOpen)
  }, [])

  return (
    <>
      {/* Mobile sticky bar */}
      {count > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-[65] p-3 md:hidden" style={{ background: 'linear-gradient(transparent, var(--c-bg) 40%)' }}>
          <button type="button" className="btn btn-primary w-full justify-between px-6" onClick={() => setOpen(true)}>
            <span>{count} item{count === 1 ? '' : 's'}</span>
            <span>{money(subtotalCents)} · View order</span>
          </button>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-label="Your order">
          <div
            className="absolute inset-0 bg-black/45"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="card absolute right-0 top-0 flex h-full w-[min(430px,100vw)] flex-col rounded-l-2xl p-6"
            style={{ background: 'var(--c-card)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="display text-3xl">Your order</h2>
              <button
                type="button"
                aria-label="Close order"
                className="text-2xl leading-none"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="rule my-4" />
            {lines.length === 0 ? (
              <p style={{ color: 'var(--c-ink-soft)' }}>Nothing here yet — the chowder is very good.</p>
            ) : (
              <ul className="flex flex-1 flex-col gap-4 overflow-y-auto">
                {lines.map((l) => (
                  <li key={l.key} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-semibold">{l.name}</p>
                      <p className="font-semibold">{money(l.unitPriceCents * l.quantity)}</p>
                    </div>
                    {l.optionLabels.length > 0 && (
                      <p className="text-xs" style={{ color: 'var(--c-ink-soft)' }}>
                        {l.optionLabels.map((o) => o.optionName).join(' · ')}
                      </p>
                    )}
                    <div className="mt-1 flex items-center gap-3">
                      <div className="flex items-center rounded-full border" style={{ borderColor: 'var(--c-line)' }}>
                        <button type="button" aria-label="Decrease" className="px-2.5 py-1" onClick={() => setQty(l.key, l.quantity - 1)}>
                          −
                        </button>
                        <span className="w-6 text-center text-sm">{l.quantity}</span>
                        <button type="button" aria-label="Increase" className="px-2.5 py-1" onClick={() => setQty(l.key, l.quantity + 1)}>
                          +
                        </button>
                      </div>
                      <button type="button" className="text-xs underline opacity-70 hover:opacity-100" onClick={() => remove(l.key)}>
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex flex-col gap-3">
              <div className="flex items-center justify-between text-lg font-semibold">
                <span>Subtotal</span>
                <span>{money(subtotalCents)}</span>
              </div>
              <a
                href={orderingEnabled ? '/checkout' : undefined}
                aria-disabled={!orderingEnabled}
                className={`btn btn-primary ${!orderingEnabled || lines.length === 0 ? 'pointer-events-none opacity-45' : ''}`}
                onClick={() => setOpen(false)}
              >
                {orderingEnabled ? 'Checkout' : 'Ordering is closed'}
              </a>
              {lines.length > 0 && (
                <button type="button" className="text-sm underline opacity-60 hover:opacity-100" onClick={clear}>
                  Clear order
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
