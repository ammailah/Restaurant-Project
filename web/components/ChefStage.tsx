'use client'

import { useEffect, useRef } from 'react'
import { RESTAURANT_NAME } from '@saltline/shared'

const FRAMES = 16

// The hero story: one pinned, scroll-scrubbed sequence that plays the burger
// assembly animation frame by frame, then drags the finished burger across
// into the meal lockup on the left while the copy takes the right. The frames
// come from a transparent-background GIF, so the art sits straight on the
// cream canvas with no panel or window around it.
export default function ChefStage({
  closed,
  paused,
  orderingEnabled,
}: {
  closed: boolean
  paused: boolean
  orderingEnabled: boolean
}) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let ctx: { revert: () => void } | undefined
    void (async () => {
      const gsap = (await import('gsap')).default
      const el = root.current
      if (!el) return
      const canvas = el.querySelector('canvas')
      const g = canvas?.getContext('2d')
      if (!canvas || !g) return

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
        g.clearRect(0, 0, canvas.width, canvas.height)
        g.drawImage(img, 0, 0, canvas.width, canvas.height)
      }
      draw(0)

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        draw(FRAMES - 1)
        gsap.set(el.querySelector('#s-mealCopy'), { autoAlpha: 0 })
        return
      }

      const { ScrollTrigger } = await import('gsap/ScrollTrigger')
      gsap.registerPlugin(ScrollTrigger)

      const q = (s: string) => el.querySelector<SVGGElement | HTMLElement>(s)
      const mm = gsap.matchMedia()
      mm.add(
        { isDesktop: '(min-width: 1024px)', isMobile: '(max-width: 1023px)' },
        (mctx) => {
          const isDesktop = mctx.conditions?.isDesktop ?? window.innerWidth >= 1024
          const pos = isDesktop
            ? { hero: { left: '67%', top: '54%' }, meal: { left: '30%', top: '56%', scale: 1.12 } }
            : { hero: { left: '50%', top: '72%' }, meal: { left: '50%', top: '70%', scale: 1.06 } }
          const st = { f: 0 }
          gsap.set(canvas, { ...pos.hero, xPercent: -50, yPercent: -50 })
          gsap.set(q('#s-mealCopy'), { opacity: 0, y: 44 })
          gsap.set(q('#s-mealCopy')!.children, { opacity: 0, y: 26 })

          ctx = gsap.context(() => {
            const tl = gsap.timeline({
              defaults: { ease: 'power2.inOut' },
              scrollTrigger: {
                trigger: el,
                start: 'top top',
                end: '+=6200',
                pin: true,
                scrub: 0.8,
                anticipatePin: 1,
              },
            })

            // 1. the scroll hint steps aside once the ride starts
            tl.to('#s-hint', { opacity: 0, duration: 3 }, 0)

              // 2. the assembly plays frame by frame under the scroll
              .to(st, { f: FRAMES - 1, duration: 56, ease: 'none', onUpdate: () => draw(Math.round(st.f)) }, 2)

              // 3. the finished burger drags across into the meal lockup
              .to(canvas, { ...pos.meal, duration: 14, ease: 'power2.inOut' }, 58)

              // 4. the hero copy holds through the build and hands over
              .to('#s-heroCopy > *', { y: -60, opacity: 0, stagger: 0.4, duration: 5 }, 66)

              // 5. the meal speaks from the right
              .to('#s-mealCopy', { opacity: 1, y: 0, duration: 2 }, 72)
              .to(q('#s-mealCopy')!.children, { opacity: 1, y: 0, stagger: 1, duration: 4, ease: 'power3.out' }, 72)

              // 6. hold the lockup
              .to({}, { duration: 12 }, 88)
          }, el)
        },
      )
    })()
    return () => {
      ctx?.revert()
    }
  }, [])

  return (
    <section ref={root} className="story" id="top">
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

        {/* the assembly animation, frame by frame */}
        <div className="story-stage">
          <canvas
            id="s-canvas"
            className="story-canvas"
            width={384}
            height={256}
            role="img"
            aria-label={`The ${RESTAURANT_NAME} burger assembling layer by layer, then the finished burger beside the meal details`}
          />
        </div>

        <div id="s-mealCopy" className="story-meal">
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

        <p id="s-hint" className="story-hint" aria-hidden="true">
          Scroll to build
          <span className="story-hint-arrow">↓</span>
        </p>
      </div>
    </section>
  )
}
