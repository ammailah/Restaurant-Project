'use client'

import { FormEvent, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { RESTAURANT_NAME } from '@saltline/shared'
import { api, ApiError } from '@/lib/api'
import { useCart } from '@/lib/cart'
import { money } from '@/lib/format'

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string
      reset: (id: string) => void
    }
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''

export default function CheckoutPage() {
  const cart = useCart()
  const router = useRouter()
  const [step, setStep] = useState<'details' | 'code'>('details')
  const [form, setForm] = useState({ name: '', phone: '', email: '', notes: '', promoCode: '', website: '' })
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const tokenRef = useRef<string | null>(null)
  const waiterRef = useRef<((t: string) => void) | null>(null)
  const widgetBoxRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)

  // Cloudflare Turnstile — loaded once, token consumed at order creation.
  useEffect(() => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onload = () => {
      if (!widgetBoxRef.current || !window.turnstile) return
      widgetIdRef.current = window.turnstile.render(widgetBoxRef.current, {
        sitekey: SITE_KEY,
        callback: (t: string) => {
          if (waiterRef.current) {
            waiterRef.current(t)
            waiterRef.current = null
          } else {
            tokenRef.current = t
          }
        },
      })
    }
    document.head.appendChild(script)
    return () => {
      script.remove()
    }
  }, [])

  const freshToken = () =>
    new Promise<string>((resolve, reject) => {
      if (tokenRef.current) {
        const t = tokenRef.current
        tokenRef.current = null
        return resolve(t)
      }
      waiterRef.current = resolve
      if (widgetIdRef.current && window.turnstile) window.turnstile.reset(widgetIdRef.current)
      setTimeout(() => reject(new Error('Verification timed out. Please try again.')), 12_000)
    })

  const placeOrder = async () => {
    const turnstileToken = await freshToken()
    const created = await api.post<{ token: string }>('/orders', {
      items: cart.lines.map((l) => ({
        menuItemId: l.menuItemId,
        quantity: l.quantity,
        optionIds: l.optionIds,
      })),
      contact: { name: form.name, phone: form.phone, email: form.email },
      notes: form.notes,
      promoCode: form.promoCode ? form.promoCode.toUpperCase() : undefined,
      turnstileToken,
      website: form.website || undefined,
    })
    // Keep the link in this browser so they can come back to their order page.
    const saved = JSON.parse(localStorage.getItem('saltline-orders') ?? '[]') as string[]
    localStorage.setItem('saltline-orders', JSON.stringify([created.token, ...saved].slice(0, 20)))
    cart.clear()
    router.push(`/order/${created.token}`)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (form.website) return // honeypot: bots only
    if (cart.lines.length === 0) {
      setError('Your order is empty.')
      return
    }
    setBusy(true)
    try {
      const start = await api.post<{ verified: boolean }>('/verification/start', { email: form.email })
      if (start.verified) {
        await placeOrder()
      } else {
        setStep('code')
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const onVerify = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await api.post('/verification/verify', { email: form.email, code })
      await placeOrder()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  if (cart.lines.length === 0 && step === 'details') {
    return (
      <main className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="display text-4xl">Nothing to check out</h1>
        <a href="/" className="btn btn-primary mt-8">
          Back to the menu
        </a>
      </main>
    )
  }

  return (
    <main className="mx-auto grid max-w-[1200px] gap-12 px-5 py-12 md:grid-cols-2 md:px-10 md:py-20">
      <section>
        <a href="/" className="link-underline text-sm" style={{ color: 'var(--c-ink-soft)' }}>
          ← {RESTAURANT_NAME}
        </a>
        <h1 className="display mt-4 text-5xl md:text-6xl">
          {step === 'details' ? 'Almost dinner.' : 'Check your inbox.'}
        </h1>

        {step === 'details' ? (
          <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Name
              <input
                className="field"
                required
                maxLength={120}
                autoComplete="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Phone
              <input
                className="field"
                required
                type="tel"
                maxLength={20}
                autoComplete="tel"
                placeholder="+1 555 0123"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Email
              <input
                className="field"
                required
                type="email"
                maxLength={254}
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Notes for the kitchen <span className="font-normal opacity-60">(optional)</span>
              <textarea
                className="field"
                rows={3}
                maxLength={1000}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Promo code <span className="font-normal opacity-60">(optional)</span>
              <input
                className="field"
                maxLength={40}
                value={form.promoCode}
                onChange={(e) => setForm({ ...form, promoCode: e.target.value })}
              />
            </label>

            {/* honeypot — hidden from humans */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="absolute -left-[9999px]"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />

            <div ref={widgetBoxRef} className="mt-2" />

            {error && (
              <p role="alert" className="text-sm font-semibold" style={{ color: 'var(--c-coral)' }}>
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary mt-2 self-start" disabled={busy}>
              {busy ? 'One moment…' : 'Verify email & place order'}
            </button>
            <p className="text-xs" style={{ color: 'var(--c-ink-soft)' }}>
              We email a 6-digit code to confirm it&apos;s you. Cash payment at pickup.
            </p>
          </form>
        ) : (
          <form onSubmit={onVerify} className="mt-8 flex max-w-sm flex-col gap-4">
            <p style={{ color: 'var(--c-ink-soft)' }}>
              We sent a 6-digit code to <strong>{form.email}</strong>. Enter it below to confirm
              your order.
            </p>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Verification code
              <input
                className="field text-center text-2xl tracking-[0.5em]"
                required
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm font-semibold" style={{ color: 'var(--c-coral)' }}>
                {error}
              </p>
            )}
            <div className="flex items-center gap-4">
              <button type="submit" className="btn btn-primary" disabled={busy || code.length !== 6}>
                {busy ? 'Checking…' : 'Confirm & place order'}
              </button>
              <button type="button" className="text-sm underline opacity-70" onClick={() => setStep('details')}>
                Back
              </button>
            </div>
          </form>
        )}
      </section>

      {/* ── order summary ─────────────────────────────────── */}
      <aside className="card h-fit p-6 md:sticky md:top-10">
        <h2 className="display text-2xl">Your order</h2>
        <ul className="mt-4 flex flex-col gap-3">
          {cart.lines.map((l) => (
            <li key={l.key} className="flex justify-between gap-4 text-sm">
              <span>
                <strong>
                  {l.quantity}×
                </strong>{' '}
                {l.name}
                {l.optionLabels.length > 0 && (
                  <span className="block text-xs opacity-60">
                    {l.optionLabels.map((o) => o.optionName).join(' · ')}
                  </span>
                )}
              </span>
              <span className="font-semibold">{money(l.unitPriceCents * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="rule my-4" />
        <div className="flex justify-between font-semibold">
          <span>Subtotal</span>
          <span>{money(cart.subtotalCents)}</span>
        </div>
        <p className="mt-4 text-xs" style={{ color: 'var(--c-ink-soft)' }}>
          Any promo discount is applied on the server when you confirm. Pay in cash at the
          counter.
        </p>
      </aside>
    </main>
  )
}
