'use client'

import { useEffect, useState } from 'react'
import type { MenuCategory } from '@saltline/shared'
import { RESTAURANT_NAME } from '@saltline/shared'
import { api } from '@/lib/api'
import { FALLBACK_MENU } from '@/lib/fallback-menu'
import { useCart } from '@/lib/cart'
import MenuCard, { type AddPayload } from '@/components/MenuCard'
import CartDrawer, { openCart } from '@/components/CartDrawer'
import ChefStage from '@/components/ChefStage'
import NightSky from '@/components/NightSky'

interface State {
  isOpen: boolean
  isPaused: boolean
}

const TICKER_TEXT =
  'Salty’s · Johar Town Block B · Pickup only · Cash at the counter · Burgers · Broast · Loaded fries · Cold shakes · '

export default function Home() {
  // SSR renders the bundled sample board instantly; live API data replaces it
  // after hydration when the kitchen server is reachable (and the board falls
  // back to the bundle during outages), so the page never renders empty.
  const [menu, setMenu] = useState<MenuCategory[]>(FALLBACK_MENU)
  const [state, setState] = useState<State | null>(null)
  const cart = useCart()

  useEffect(() => {
    api
      .get<{ categories: MenuCategory[] }>('/menu')
      // Keep the bundled board until the live one has items (fresh database).
      .then((m) => m.categories.length > 0 && setMenu(m.categories))
      .catch(() => {})
    api
      .get<State>('/state')
      .then(setState)
      .catch(() => setState({ isOpen: true, isPaused: false }))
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
      <header className="absolute inset-x-0 top-0 z-40 mx-auto flex max-w-[1400px] items-center justify-between px-5 py-6 md:px-10">
        <a href="/" className="display text-2xl md:text-3xl">
          {RESTAURANT_NAME}
        </a>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 text-sm sm:inline-flex">
            <span className="status-dot" data-live={orderingEnabled} aria-hidden="true" />
            {closed ? 'Resting' : paused ? 'Paused' : 'Open for orders'}
          </span>
          <button type="button" className="btn btn-ghost btn-small" onClick={openCart}>
            Order · {cart.count}
          </button>
        </div>
      </header>

      {/* ── the scroll story: chef builds the burger, it becomes the meal ── */}
      <ChefStage closed={closed} paused={paused} orderingEnabled={orderingEnabled} />

      {/* ── marquee ─────────────────────────────────────────── */}
      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          <span>{TICKER_TEXT}</span>
          <span>{TICKER_TEXT}</span>
        </div>
      </div>

      {/* ── the board (the one inversion) ───────────────────── */}
      <div id="menu" className="board">
        <div className="mx-auto max-w-[1400px] px-5 pb-24 pt-20 md:px-10">
          <div className="reveal flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="display section-title">The board</h2>
            <p className="board-note max-w-xs text-sm">
              Prices are per item. Tell us about allergies in the notes and we&apos;ll call if we
              need to.
            </p>
          </div>

          {menu.map((cat, ci) => (
            <section key={cat.id} className="mt-20">
              <div className="reveal flex items-baseline gap-5">
                <span className="cat-index">{String(ci + 1).padStart(2, '0')}</span>
                <h3 className="display text-4xl md:text-6xl">{cat.name}</h3>
                <div
                  className="h-px flex-1"
                  style={{ background: 'rgba(243, 234, 216, 0.25)' }}
                />
              </div>
              <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {cat.items.map((item) => (
                  <div key={item.id} className="reveal h-full">
                    <MenuCard item={item} onAdd={onAdd} disabled={!orderingEnabled} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* ── footer ─────────────────────────────────────────── */}
      <footer className="mx-auto max-w-[1400px] px-5 pb-16 pt-14 md:px-10">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <p className="display text-3xl">{RESTAURANT_NAME}</p>
            <p className="foot-note mt-2">
              Johar Town Block B, Lahore.
              <br />
              Burgers, broast &amp; fries. Pickup only, cash at the counter.
            </p>
          </div>
          <div>
            <p className="kicker">Hours</p>
            <p className="foot-note mt-2">
              We open when we&apos;re open. The board at the top of this page is always right.
            </p>
          </div>
          <div>
            <p className="kicker">Allergies &amp; questions</p>
            <p className="foot-note mt-2">
              Call the counter:{' '}
              <a href="tel:+923001234567" className="link-underline">
                0300 1234567
              </a>
            </p>
          </div>
        </div>
        <div className="rule mt-10" />
        <p className="foot-note mt-6">
          © {new Date().getFullYear()} {RESTAURANT_NAME}. Prices in Pakistani Rupees (Rs).
        </p>
      </footer>

      <CartDrawer orderingEnabled={orderingEnabled} />
    </div>
  )
}
