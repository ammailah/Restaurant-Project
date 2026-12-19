'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { RESTAURANT_NAME } from '@saltline/shared'

const FRAMES = 16

// The hero story: one pinned, scroll-scrubbed sequence that plays the burger
// assembly animation frame by frame on a canvas. The frames come from a
// transparent-background GIF, so the art sits straight on the cream canvas
// with no panel or window around it. When the build finishes the page scrolls
// on to the meal section below and the burger travels down into it, landing
// in its slot beside the copy.
export default function ChefStage({
  closed,
  paused,
  orderingEnabled,
}: {
  closed: boolean
  paused: boolean
  orderingEnabled: boolean
}) {
  const hero = useRef<HTMLElement>(null)
  const meal = useRef<HTMLElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!mounted) return
    let ctx: { revert: () => void } | undefined
    void (async () => {
      const gsap = (await import('gsap')).default
      const canvasEl = canvas.current
      const wrapEl = wrap.current
      const layerEl = layer.current
      const slotEl = slot.current
      const heroEl = hero.current
      const mealEl = meal.current
      const g = canvasEl?.getContext('2d')
      const heroPin = heroEl?.querySelector<HTMLElement>('.story-pin')
      const mealStill = slotEl?.querySelector<HTMLImageElement>('.meal-still')
      if (!canvasEl || !g || !wrapEl || !layerEl || !slotEl || !heroEl || !mealEl || !heroPin) return

      const imgs: HTMLImageElement[] = []
      await new Promise<void>((resolve) => {
        let settled = 0
        for (let i = 0; i < FRAMES; i++) {
          const img = new Image()
          img.src = `/assembly/f${String(i).padStart(2, '0')}.png`
          img.onload = img.onerror = () => {
            settled += 1
            if (settled === FRAMES) resolve()
          }
          imgs.push(img)
        }
      })
      const draw = (i: number) => {
        const img = imgs[Math.max(0, Math.min(FRAMES - 1, i))]
        if (!img?.complete) return
        g.clearRect(0, 0, canvasEl.width, canvasEl.height)
        g.drawImage(img, 0, 0, canvasEl.width, canvasEl.height)
      }

      // Parking moves the canvas into place and hands sizing back to CSS.
      const parkIn = (parent: HTMLElement) => {
        if (wrapEl.parentElement !== parent) parent.appendChild(wrapEl)
        gsap.set(wrapEl, { clearProps: 'all' })
      }

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        draw(FRAMES - 1)
        parkIn(heroPin)
        return
      }

      if (mealStill) mealStill.style.display = 'none'

      const { ScrollTrigger } = await import('gsap/ScrollTrigger')
      gsap.registerPlugin(ScrollTrigger)

      const mm = gsap.matchMedia()
      mm.add(
        { isDesktop: '(min-width: 1024px)', isSmall: '(max-width: 1023px)' },
        (mctx) => {
          const isDesktop = mctx.conditions?.isDesktop ?? window.innerWidth >= 1024
          const restPct = isDesktop ? { left: 0.67, top: 0.52 } : { left: 0.5, top: 0.69 }
          const landScale = isDesktop ? 1.12 : 1
          const st = { f: 0 }

          if (wrapEl.parentElement !== layerEl) layerEl.appendChild(wrapEl)
          gsap.set(wrapEl, {
            left: `${restPct.left * 100}%`,
            top: `${restPct.top * 100}%`,
            xPercent: -50,
            yPercent: -50,
            scale: 1,
          })
          draw(0)

          // hero: the assembly plays frame by frame under the scroll, then the
          // copy clears out before the page moves on
          const tl = gsap.timeline({
            defaults: { ease: 'power2.inOut' },
            scrollTrigger: {
              trigger: heroEl,
              start: 'top top',
              end: '+=5800',
              pin: true,
              scrub: 0.8,
              anticipatePin: 1,
            },
          })
          tl.to('#s-hint', { opacity: 0, duration: 3 }, 0)
            .to(
              st,
              { f: FRAMES - 1, duration: 55, ease: 'none', onUpdate: () => draw(Math.round(st.f)) },
              2,
            )
            .to('#s-heroCopy > *', { y: -60, opacity: 0, stagger: 0.4, duration: 5 }, 54)

          // the finished burger travels down into the meal section below,
          // arcing through a dip so the move reads as a real drop
          const ease = gsap.parseEase('power2.inOut')!
          ScrollTrigger.create({
            trigger: mealEl,
            start: 'top bottom',
            end: 'top 12%',
            scrub: 0.8,
            onUpdate: (self) => {
              if (self.progress >= 0.995) {
                parkIn(slotEl)
                return
              }
              if (wrapEl.parentElement !== layerEl) layerEl.appendChild(wrapEl)
              const p = ease(self.progress)
              const r = slotEl.getBoundingClientRect()
              const tx = r.left + r.width / 2
              const ty = r.top + r.height / 2
              const sx = window.innerWidth * restPct.left
              const sy = window.innerHeight * restPct.top
              const cx = (sx + tx) / 2
              const cy = (sy + ty) / 2 + window.innerHeight * (isDesktop ? 0.14 : 0.05)
              const u = 1 - p
              gsap.set(wrapEl, {
                left: u * u * sx + 2 * u * p * cx + p * p * tx,
                top: u * u * sy + 2 * u * p * cy + p * p * ty,
                xPercent: -50,
                yPercent: -50,
                scale: 1 + (landScale - 1) * p,
              })
            },
          })

          // the meal copy arrives with its own section, never as an overlay
          gsap.from('.meal-copy > *', {
            scrollTrigger: { trigger: mealEl, start: 'top 30%' },
            y: 26,
            opacity: 0,
            duration: 1,
            stagger: 0.12,
            ease: 'power3.out',
          })
        },
      )
      ctx = mm
    })()
    return () => {
      ctx?.revert()
    }
  }, [mounted])

  return (
    <>
      <section ref={hero} className="story" id="top">
        <div className="story-pin">
          <div className="story-glow" aria-hidden="true" />

          {/* hero copy */}
          <div id="s-heroCopy" className="story-copy">
            <p className="kicker">Johar Town Block B · Pickup only</p>
            <h1 className="display hero-title">
              <span className="reveal-line">
                <span>Fresh off</span>
              </span>
              <span className="reveal-line">
                <span>the fryer.</span>
              </span>
            </h1>
            <p className="story-sub">
              Big burgers, crispy broast and loaded fries, made to order. Scroll and watch the
              kitchen build one.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              {closed ? (
                <div className="rested-panel">
                  <p className="kicker">Closed for now</p>
                  <p className="display mt-3 text-3xl">We&apos;re rested.</p>
                  <p className="mt-3 text-base leading-relaxed">
                    The kitchen is closed. Browse the menu; ordering opens when we&apos;re back.
                  </p>
                </div>
              ) : (
                <>
                  <a href="#menu" className="btn btn-primary">
                    See the menu
                  </a>
                  {paused && (
                    <p className="text-sm" style={{ color: 'var(--c-coral)' }}>
                      The kitchen is catching up. Ordering is paused for a few minutes.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          <p id="s-hint" className="story-hint" aria-hidden="true">
            Scroll to build
            <span className="story-hint-arrow">↓</span>
          </p>
        </div>
      </section>

      {/* the real second section: the burger lands here on the left, copy right */}
      <section ref={meal} className="meal" id="s-meal">
        <div className="meal-glow" aria-hidden="true" />
        <div className="meal-inner">
          <div ref={slot} className="meal-slot">
            <img
              className="meal-still"
              src="/assembly/f15.png"
              alt=""
              aria-hidden="true"
              width={384}
              height={256}
            />
          </div>
          <div className="meal-copy">
            <p className="kicker">Made to order</p>
            <h2 className="display meal-title">
              Made when <span style={{ color: 'var(--c-coral)' }}>you order</span>.
            </h2>
            <p className="story-sub">
              We prep every morning and cook the moment your order lands. Collect at the counter,
              pay in cash. That&apos;s the whole deal.
            </p>
            <dl className="meal-facts">
              <div>
                <dt>Format</dt>
                <dd>Pickup only</dd>
              </div>
              <div>
                <dt>Payment</dt>
                <dd>Cash at the counter</dd>
              </div>
              <div>
                <dt>Tracking</dt>
                <dd>One live order page</dd>
              </div>
            </dl>
            <a href="#menu" className="btn btn-primary mt-2">
              See the board
            </a>
          </div>
        </div>
      </section>

      {/* the canvas rides in a viewport layer, then parks in the slot */}
      {mounted &&
        createPortal(
          <div ref={layer} className="story-layer" aria-hidden="true">
            <div ref={wrap} className="story-canvas">
              <canvas
                ref={canvas}
                id="s-canvas"
                width={384}
                height={256}
                role="img"
                aria-label={`The ${RESTAURANT_NAME} burger assembling layer by layer, then the finished burger beside the meal details`}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
