'use client'

import { useEffect, useRef, useState } from 'react'
import type { MenuCategory } from '@saltline/shared'
import { RESTAURANT_NAME } from '@saltline/shared'
import { api } from '@/lib/api'
import { useCart } from '@/lib/cart'
import { money } from '@/lib/format'
import MenuCard, { type AddPayload } from '@/components/MenuCard'
import CartDrawer, { openCart } from '@/components/CartDrawer'
import NightSky from '@/components/NightSky'

interface State {
  isOpen: boolean
  isPaused: boolean
}

export default function Home() {
  const [menu, setMenu] = useState<MenuCategory[]>([])
  const [state, setState] = useState<State | null>(null)
  const [loadError, setLoadError] = useState(false)
  const cart = useCart()
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    Promise.all([api.get<{ categories: MenuCategory[] }>('/menu'), api.get<State>('/state')])
      .then(([m, s]) => {
        setMenu(m.categories)
        setState(s)
      })
      .catch(() => setLoadError(true))
  }, [])

  const closed = state ? !state.isOpen : false
  const paused = state?.isPaused ?? false
  const orderingEnabled = state ? state.isOpen && !state.isPaused : false

  useEffect(() => {
    const root = document.documentElement
    if (closed) root.classList.add('night')
    else root.classList.remove('night')
    return () => root.classList.remove('night')
  }, [closed])

  useEffect(() => {
    if (!menu.length) return
    let ctx: { revert: () => void } | undefined
    void (async () => {
      const gsap = (await import('gsap')).default
      const { ScrollTrigger } = await import('gsap/ScrollTrigger')
      gsap.registerPlugin(ScrollTrigger)
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>('.reveal').forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 44 },
            { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } },
          )
        })
        gsap.utils.toArray<HTMLElement>('.parallax-img').forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: -8 },
            { yPercent: 8, ease: 'none', scrollTrigger: { trigger: el.parentElement!, start: 'top bottom', end: 'bottom top', scrub: 0.6 } },
          )
        })
      })
    })()
    return () => ctx?.revert()
  }, [menu])

  const onAdd = (payload: AddPayload) => {
    if (!orderingEnabled) return
    cart.add(payload)
    openCart()
  }

  return (
    <div className="relative">
      {closed && <NightSky />}

      {/* ── nav ─────────────────────────────────────────────── */}
      <header className="relative z-40 mx-auto flex max-w-[1400px] items-center justify-between px-5 py-6 md:px-10">
        <a href="/" className="display text-2xl md:text-3xl">
          {RESTAURANT_NAME}
        </a>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 text-sm sm:inline-flex">
            <span className="status-dot" data-live={orderingEnabled} aria-hidden="true" />
            {closed ? 'Resting' : paused ? 'Paused' : 'Open for orders'}
          </span>
          <button type="button" className="btn btn-ghost" onClick={openCart}>
            Order · {cart.count}
          </button>
        </div>
      </header>

      {/* ── hero ────────────────────────────────────────────── */}
      <section className="relative mx-auto grid max-w-[1400px] grid-cols-1 items-end gap-8 px-5 pb-20 pt-10 md:grid-cols-12 md:px-10 md:pb-28 md:pt-16">
        <div className="md:col-span-7">
          <p className="kicker">Harbour Road · Pickup only</p>
          <h1 className="display hero-title mt-4">
            Seafood
            <br />
            worth the
            <br />
            <span style={{ color: 'var(--c-coral)' }}>walk.</span>
          </h1>
          <p className="mt-8 max-w-md text-lg leading-relaxed" style={{ color: 'var(--c-ink-soft)' }}>
            We cook what the boats bring in each morning. Order ahead, collect at the counter,
            pay in cash when you pick up.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {closed ? (
              <div className="card p-5" style={{ maxWidth: 420 }}>
                <p className="display text-2xl">We&apos;re resting.</p>
                <p className="mt-2 text-sm" style={{ color: 'var(--c-ink-soft)' }}>
                  The kitchen is closed for now. You can browse the menu — ordering opens when
                  we&apos;re back at the grill.
                </p>
              </div>
            ) : (
              <>
                <a
                  href="#menu"
                  className="btn btn-primary"
                >
                  See the menu
                </a>
                {paused && (
                  <p className="text-sm" style={{ color: 'var(--c-coral)' }}>
                    The kitchen is catching up — ordering is paused for a few minutes.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
        <div className="relative md:col-span-5">
          <div className="overflow-hidden rounded-[22px] md:translate-y-6" style={{ aspectRatio: '4 / 5' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/hero.jpg"
              alt="Grilled sea bass on a sun-washed table at The Salt Line"
              width={800}
              height={1000}
              className="hero-img parallax-img h-full w-full object-cover"
            />
          </div>
          <p
            className="mt-3 text-right text-xs uppercase tracking-[0.22em]"
            style={{ color: 'var(--c-ink-soft)' }}
          >
            Grilled sea bass · today&apos;s catch
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] px-5 md:px-10">
        <div className="rule" />
      </div>

      {/* ── how pickup works ───────────────────────────────── */}
      <section className="mx-auto grid max-w-[1400px] gap-10 px-5 py-20 md:grid-cols-3 md:px-10">
        {[
          ['01', 'Pick your plate', 'Browse the board, choose your size and spice.'],
          ['02', 'We cook it', 'You get a live order page — prep time and all.'],
          ['03', 'Collect & pay', 'Pick up at the counter. Cash only, always.'],
        ].map(([n, title, body], i) => (
          <div key={n} className={`reveal ${i === 1 ? 'md:translate-y-8' : i === 2 ? 'md:translate-y-16' : ''}`}>
            <p className="display text-6xl" style={{ color: 'var(--c-coral)', opacity: 0.85 }}>
              {n}
            </p>
            <h2 className="display mt-3 text-2xl">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--c-ink-soft)' }}>
              {body}
            </p>
          </div>
        ))}
      </section>

      {/* ── menu ───────────────────────────────────────────── */}
      <div id="menu" ref={menuRef} className="mx-auto max-w-[1400px] px-5 pb-24 md:px-10">
        <div className="reveal flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="display section-title">The board</h2>
          <p className="max-w-xs text-sm" style={{ color: 'var(--c-ink-soft)' }}>
            Prices are per plate. Tell us about allergies in the notes — we&apos;ll call if we
            need to.
          </p>
        </div>

        {loadError && (
          <p className="mt-10" style={{ color: 'var(--c-coral)' }}>
            The menu didn&apos;t load. Please refresh — if it keeps failing the kitchen may be offline.
          </p>
        )}

        {menu.map((cat, ci) => (
          <section key={cat.id} className="mt-20">
            <div className={`reveal flex items-baseline gap-5 ${ci % 2 === 1 ? 'md:justify-end' : ''}`}>
              <h3 className="display text-4xl md:text-5xl">{cat.name}</h3>
              <div className="h-px flex-1" style={{ background: 'var(--c-line)' }} />
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {cat.items.map((item, ii) => (
                <div
                  key={item.id}
                  className={`reveal ${ci % 2 === 1 && ii === 0 ? 'lg:translate-y-10' : ''}`}
                >
                  <MenuCard item={item} onAdd={onAdd} disabled={!orderingEnabled} />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* ── footer ─────────────────────────────────────────── */}
      <footer className="mx-auto max-w-[1400px] px-5 pb-28 md:px-10">
        <div className="rule" />
        <div className="grid gap-8 py-12 md:grid-cols-3">
          <div>
            <p className="display text-3xl">{RESTAURANT_NAME}</p>
            <p className="mt-2 text-sm" style={{ color: 'var(--c-ink-soft)' }}>
              Harbour Road, by the old lighthouse.
              <br />
              Pickup only · cash at the counter.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: 'var(--c-ink-soft)' }}>
              Hours
            </p>
            <p className="mt-2 text-sm">
              We open when we&apos;re open — the board at the top of this page is always right.
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em]" style={{ color: 'var(--c-ink-soft)' }}>
              Allergies & questions
            </p>
            <p className="mt-2 text-sm">
              Call the counter:{' '}
              <a href="tel:+15550123" className="link-underline">
                +1 (555) 0123
              </a>
            </p>
          </div>
        </div>
        <p className="text-xs" style={{ color: 'var(--c-ink-soft)' }}>
          © {new Date().getFullYear()} {RESTAURANT_NAME}. Prices shown in {money(0).slice(0, 1)}.
        </p>
      </footer>

      <CartDrawer orderingEnabled={orderingEnabled} />
    </div>
  )
}
