'use client'

import { useEffect, useRef } from 'react'
import { RESTAURANT_NAME } from '@saltline/shared'

// The hero story: one pinned, scroll-scrubbed sequence where the chef builds
// the burger layer by layer, then the finished burger travels into the meal
// lockup while fries and a drink slide out from behind it. One master GSAP
// timeline scrubs with the scrollbar, so hero and story are a single
// continuous scene rather than separate sections.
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
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let ctx: { revert: () => void } | undefined
    void (async () => {
      const gsap = (await import('gsap')).default
      const { ScrollTrigger } = await import('gsap/ScrollTrigger')
      gsap.registerPlugin(ScrollTrigger)
      const el = root.current
      if (!el) return
      const q = (s: string) => el.querySelector<SVGGElement | HTMLElement>(s)
      ctx = gsap.context(() => {
        // ── start states (elements are drawn at their final homes) ──────────
        gsap.set(q('#s-bunBottom'), { x: -500, y: 26, rotate: -8 })
        gsap.set(q('#s-patty'), { x: 380, y: 34, rotate: 8 })
        gsap.set(q('#s-cheese'), { x: 260, y: -120, rotate: 20, autoAlpha: 0 })
        gsap.set(q('#s-sauce'), { opacity: 0, strokeDasharray: 460, strokeDashoffset: 460 })
        gsap.set(q('#s-lettuce'), { x: -420, y: -140, rotate: -18, autoAlpha: 0 })
        gsap.set(q('#s-tomato'), { x: -500, y: -100, rotate: 16, autoAlpha: 0 })
        gsap.set(q('#s-bunTop'), { y: -430, rotate: -8, autoAlpha: 0 })
        gsap.set(q('#s-fries'), { x: 230, y: 60, scale: 0.5, opacity: 0, rotate: 12 })
        gsap.set(q('#s-drink'), { x: -210, y: 60, scale: 0.5, opacity: 0, rotate: -10 })
        gsap.set(q('#s-shadow'), { opacity: 0 })
        gsap.set(q('#s-ring'), { opacity: 0, scale: 0.2 })
        gsap.set(q('#s-sparkles'), { opacity: 0, scale: 0, rotate: -40 })
        gsap.set(q('#s-steam'), { opacity: 0, y: 10 })
        gsap.set(q('#s-mealCopy'), { opacity: 0, y: 44 })
        gsap.set(q('#s-mealCopy')!.children, { opacity: 0, y: 26 })
        // arms swing from the shoulder, not their middles
        gsap.set([q('#s-armL'), q('#s-armR')], { transformOrigin: '50% 8%' })

        const land = (target: string) =>
          gsap
            .timeline()
            .to(target, { scaleY: 0.82, scaleX: 1.1, duration: 0.28, ease: 'power2.out' })
            .to(target, { scaleY: 1, scaleX: 1, duration: 0.6, ease: 'back.out(2.2)' })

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

          // 2. bun bottom, carried in from the left counter
          .to('#s-armR', { rotate: -38, duration: 3 }, 4)
          .to('#s-bunBottom', { x: 0, duration: 6, ease: 'power1.inOut' }, 5)
          .to('#s-bunBottom', { keyframes: [{ y: -120, duration: 3, ease: 'power2.out' }, { y: 0, duration: 3, ease: 'power2.in' }] }, 5)
          .add(land('#s-bunBottom'), 11)
          .to('#s-armR', { rotate: -16, duration: 3 }, 11)

          // 3. patty, off the grill with steam
          .to('#s-armL', { rotate: 50, duration: 3 }, 12)
          .to('#s-patty', { x: 0, rotate: 0, duration: 6 }, 13)
          .to('#s-patty', { keyframes: [{ y: -130, duration: 3, ease: 'power2.out' }, { y: 0, duration: 3, ease: 'power2.in' }] }, 13)
          .to('#s-steam', { opacity: 0.55, y: -40, duration: 3 }, 14)
          .to('#s-steam', { opacity: 0, y: -90, duration: 4 }, 18)
          .add(land('#s-patty'), 19)
          .to('#s-armL', { rotate: 26, duration: 3 }, 19)

          // 4. cheese draped over the patty, with a soft melt
          .to('#s-armR', { rotate: -46, duration: 3 }, 21)
          .to('#s-cheese', { x: 0, y: 0, rotate: 0, autoAlpha: 1, duration: 6, ease: 'power2.out' }, 22)
          .to('#s-cheese', { scaleY: 1.16, transformOrigin: '50% 100%', duration: 1.6, ease: 'power2.out' }, 27)
          .to('#s-cheese', { scaleY: 1, duration: 1.6, ease: 'power2.inOut' }, 28.6)
          .to('#s-armR', { rotate: -16, duration: 3 }, 27)

          // 5. lettuce and tomato, tossed in from the left
          .to('#s-armL', { rotate: 46, duration: 3 }, 28)
          .to('#s-lettuce', { x: 0, y: 0, rotate: 0, autoAlpha: 1, duration: 6, ease: 'power2.out' }, 29)
          .to('#s-armL', { rotate: 54, duration: 3 }, 33)
          .to('#s-tomato', { x: 0, y: 0, rotate: 0, autoAlpha: 1, duration: 6, ease: 'power2.out' }, 34)
          .to('#s-armL', { rotate: 26, duration: 3 }, 39)

          // 6. sauce drizzle, drawn on
          .to('#s-armR', { rotate: -30, duration: 3 }, 38)
          .to('#s-sauce', { opacity: 1, duration: 0.5 }, 39)
          .to('#s-sauce', { strokeDashoffset: 0, duration: 5, ease: 'power1.inOut' }, 39)
          .to('#s-armR', { rotate: -16, duration: 3 }, 44)

          // 7. the crown: bun top drops, lands with weight
          .to('#s-armR', { rotate: -62, duration: 3 }, 44)
          .to('#s-bunTop', { autoAlpha: 1, duration: 0.6 }, 44)
          .to('#s-bunTop', { y: 0, rotate: 0, duration: 5, ease: 'power2.in' }, 45)
          .add(land('#s-bunTop'), 50)
          .fromTo('#s-ring', { opacity: 0.5, scale: 0.2 }, { opacity: 0, scale: 1.7, duration: 2.4, ease: 'power2.out', immediateRender: false }, 50)

          // 8. chef celebrates
          .to('#s-armR', { rotate: -96, duration: 3, ease: 'back.out(1.6)' }, 52)
          .to('#s-armL', { rotate: 102, duration: 3, ease: 'back.out(1.6)' }, 52)
          .to('#s-smile', { scaleY: 1.3, transformOrigin: '50% 0%', duration: 3 }, 52)
          .to('#s-brows', { y: -5, duration: 3 }, 52)
          .to('#s-chef', { keyframes: [{ y: -12, duration: 1.6 }, { y: 0, duration: 1.8, ease: 'bounce.out' }] }, 52)
          .fromTo('#s-sparkles', { opacity: 1, scale: 0.2, rotate: -40 }, { opacity: 0, scale: 1.15, rotate: 30, duration: 4, ease: 'power2.out', immediateRender: false }, 53)

          // 9. handoff: the finished burger scrolls on into section two; the
          // hero copy holds through the whole build and hands over to the
          // meal beat only at the very end
          .to('#s-heroCopy > *', { y: -60, opacity: 0, stagger: 0.4, duration: 5 }, 66)
          .to('#s-burger', { x: 130, y: 70, scale: 1.2, duration: 9, ease: 'power2.inOut', transformOrigin: '620px 470px' }, 58)
          .to('#s-kitchen', { y: 170, opacity: 0, duration: 6 }, 58)
          .to('#s-armR', { keyframes: [{ rotate: -70, duration: 1.4 }, { rotate: -95, duration: 1.4 }, { rotate: -78, duration: 1.4 }] }, 58)
          .to('#s-chef', { x: -380, rotate: -5, opacity: 0, duration: 6 }, 60)

          // 10. fries and drink emerge from behind the burger
          .to('#s-fries', { x: -170, y: 0, scale: 1, rotate: -6, opacity: 1, duration: 7, ease: 'back.out(1.4)' }, 66)
          .to('#s-drink', { x: 0, y: 0, scale: 1, rotate: 5, opacity: 1, duration: 7, ease: 'back.out(1.4)' }, 68)
          .to('#s-shadow', { opacity: 1, duration: 5 }, 68)

          // 11. the meal speaks
          .to('#s-mealCopy', { opacity: 1, y: 0, duration: 2 }, 72)
          .to(q('#s-mealCopy')!.children, { opacity: 1, y: 0, stagger: 1, duration: 4, ease: 'power3.out' }, 72)

          // breathing room before the pin releases
          .to({}, { duration: 12 }, 88)
      }, el)
    })()
    return () => ctx?.revert()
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

        {/* the kitchen scene */}
        <div className="story-stage">
          <svg
            viewBox="0 0 1200 700"
            className="story-svg"
            role="img"
            aria-label={`The ${RESTAURANT_NAME} chef assembling a burger, then the full meal with fries and a drink`}
          >
            <defs>
              <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffc21c" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#ffc21c" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* kitchen furniture */}
            <g id="s-kitchen">
              <path
                d="M 120 70 h 960 a 320 320 0 0 1 -960 0 Z"
                fill="#efe3c8"
                stroke="#14273a"
                strokeWidth="4"
              />
              <circle cx="620" cy="150" r="110" fill="url(#lampGlow)" />
              <line x1="620" y1="0" x2="620" y2="92" stroke="#14273a" strokeWidth="5" />
              <path d="M 576 132 L 664 132 L 648 92 L 592 92 Z" fill="#ffc21c" stroke="#14273a" strokeWidth="4" strokeLinejoin="round" />
              {/* shelf */}
              <rect x="170" y="252" width="270" height="14" rx="7" fill="#d9b98c" stroke="#14273a" strokeWidth="4" />
              <rect x="206" y="196" width="34" height="56" rx="10" fill="#ffc21c" stroke="#14273a" strokeWidth="4" />
              <rect x="262" y="188" width="34" height="64" rx="10" fill="#e4572e" stroke="#14273a" strokeWidth="4" />
              <rect x="318" y="204" width="34" height="48" rx="10" fill="#f7f0e2" stroke="#14273a" strokeWidth="4" />
              {/* grill */}
              <rect x="812" y="500" width="320" height="84" rx="16" fill="#2c3338" stroke="#14273a" strokeWidth="4" />
              {[0, 1, 2, 3].map((i) => (
                <line key={i} x1="844" y1={522 + i * 16} x2="1100" y2={522 + i * 16} stroke="#e4572e" strokeWidth="5" strokeOpacity="0.7" strokeLinecap="round" />
              ))}
              {/* counter */}
              <rect x="-10" y="584" width="1220" height="20" rx="6" fill="#e3c79a" stroke="#14273a" strokeWidth="4" />
              <rect x="-10" y="602" width="1220" height="98" fill="#c9a66b" stroke="#14273a" strokeWidth="4" />
            </g>

            {/* chef */}
            <g id="s-chef">
              <path d="M 270 584 L 280 470 Q 285 430 320 424 L 360 424 Q 395 430 400 470 L 410 584 Z" fill="#f7f0e2" stroke="#14273a" strokeWidth="4" strokeLinejoin="round" />
              <path d="M 305 470 L 375 470 L 385 584 L 295 584 Z" fill="#ffc21c" stroke="#14273a" strokeWidth="4" strokeLinejoin="round" />
              <line x1="318" y1="510" x2="362" y2="510" stroke="#14273a" strokeWidth="4" strokeLinecap="round" />
              <circle cx="288" cy="356" r="11" fill="#efc08b" stroke="#14273a" strokeWidth="4" />
              <circle cx="392" cy="356" r="11" fill="#efc08b" stroke="#14273a" strokeWidth="4" />
              <circle cx="340" cy="352" r="54" fill="#efc08b" stroke="#14273a" strokeWidth="4" />
              {/* hat */}
              <rect x="292" y="298" width="96" height="28" rx="13" fill="#fbf6ea" stroke="#14273a" strokeWidth="4" />
              <circle cx="306" cy="276" r="26" fill="#fbf6ea" stroke="#14273a" strokeWidth="4" />
              <circle cx="340" cy="262" r="30" fill="#fbf6ea" stroke="#14273a" strokeWidth="4" />
              <circle cx="374" cy="276" r="26" fill="#fbf6ea" stroke="#14273a" strokeWidth="4" />
              {/* face */}
              <g id="s-brows">
                <path d="M 304 330 Q 318 322 332 328" fill="none" stroke="#14273a" strokeWidth="5" strokeLinecap="round" />
                <path d="M 348 328 Q 362 322 376 330" fill="none" stroke="#14273a" strokeWidth="5" strokeLinecap="round" />
              </g>
              <g id="s-eyeL">
                <ellipse cx="318" cy="352" rx="9" ry="11" fill="#fbf6ea" stroke="#14273a" strokeWidth="3.5" />
                <circle cx="319" cy="354" r="5" fill="#14273a" />
              </g>
              <g id="s-eyeR">
                <ellipse cx="362" cy="352" rx="9" ry="11" fill="#fbf6ea" stroke="#14273a" strokeWidth="3.5" />
                <circle cx="363" cy="354" r="5" fill="#14273a" />
              </g>
              <g id="s-smile">
                <path d="M 322 378 Q 340 394 358 378" fill="none" stroke="#14273a" strokeWidth="5" strokeLinecap="round" />
              </g>
              <ellipse cx="306" cy="372" rx="10" ry="6" fill="#e4572e" opacity="0.35" />
              <ellipse cx="374" cy="372" rx="10" ry="6" fill="#e4572e" opacity="0.35" />
              {/* arms */}
              <g id="s-armL">
                <rect x="262" y="450" width="27" height="120" rx="13.5" fill="#f7f0e2" stroke="#14273a" strokeWidth="4" />
                <circle cx="275" cy="582" r="21" fill="#efc08b" stroke="#14273a" strokeWidth="4" />
              </g>
              <g id="s-armR">
                <rect x="391" y="450" width="27" height="120" rx="13.5" fill="#f7f0e2" stroke="#14273a" strokeWidth="4" />
                <circle cx="404" cy="582" r="21" fill="#efc08b" stroke="#14273a" strokeWidth="4" />
                <rect x="398" y="556" width="11" height="64" rx="5" fill="#14273a" />
                <rect x="378" y="612" width="52" height="22" rx="9" fill="#8a5433" stroke="#14273a" strokeWidth="4" />
              </g>
            </g>

            {/* grounding shadow */}
            <ellipse id="s-shadow" cx="800" cy="622" rx="330" ry="26" fill="#14273a" opacity="0.15" />

            {/* fries and drink live behind the burger */}
            <g id="s-fries">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <rect
                  key={i}
                  x={520 + i * 16}
                  y={396 + (i % 3) * 12}
                  width="13"
                  height={92 - (i % 3) * 10}
                  rx="6"
                  fill="#ffd34e"
                  stroke="#14273a"
                  strokeWidth="3"
                  transform={`rotate(${-10 + i * 4} ${526 + i * 16} 480)`}
                />
              ))}
              <path d="M 512 462 L 636 462 L 620 574 L 528 574 Z" fill="#e4572e" stroke="#14273a" strokeWidth="4" strokeLinejoin="round" />
              <rect x="528" y="492" width="92" height="14" rx="7" fill="#fbf6ea" opacity="0.85" />
            </g>
            <g id="s-drink">
              <path d="M 952 448 L 1036 448 L 1022 578 L 966 578 Z" fill="#f4ebda" stroke="#14273a" strokeWidth="4" strokeLinejoin="round" />
              <rect x="944" y="430" width="100" height="20" rx="9" fill="#14273a" />
              <rect x="996" y="368" width="10" height="72" rx="5" fill="#e4572e" stroke="#14273a" strokeWidth="3" transform="rotate(12 1001 404)" />
              <circle cx="1032" cy="392" r="8" fill="#ffc21c" stroke="#14273a" strokeWidth="3" />
              <rect x="972" y="486" width="46" height="12" rx="6" fill="#14273a" opacity="0.8" />
            </g>

            {/* the burger stack */}
            <g id="s-burger">
              {/* board */}
              <rect x="470" y="558" width="300" height="24" rx="10" fill="#e5c593" stroke="#14273a" strokeWidth="4" />
              <g id="s-bunBottom">
                <rect x="508" y="516" width="224" height="42" rx="18" fill="#e2a75e" stroke="#14273a" strokeWidth="4" />
                <path d="M 524 524 Q 620 538 716 524" fill="none" stroke="#efc98d" strokeWidth="6" strokeLinecap="round" />
              </g>
              <g id="s-patty">
                <rect x="502" y="480" width="236" height="36" rx="14" fill="#8a5433" stroke="#14273a" strokeWidth="4" />
                <line x1="530" y1="494" x2="710" y2="494" stroke="#6b3f26" strokeWidth="4" strokeLinecap="round" />
                <line x1="530" y1="505" x2="710" y2="505" stroke="#6b3f26" strokeWidth="4" strokeLinecap="round" />
              </g>
              <g id="s-cheese">
                <rect x="496" y="462" width="248" height="16" rx="6" fill="#ffc21c" stroke="#14273a" strokeWidth="4" />
                <path d="M 496 476 L 486 498 L 514 478 Z" fill="#ffc21c" stroke="#14273a" strokeWidth="3.5" strokeLinejoin="round" />
                <path d="M 744 476 L 754 498 L 726 478 Z" fill="#ffc21c" stroke="#14273a" strokeWidth="3.5" strokeLinejoin="round" />
              </g>
              <path
                id="s-sauce"
                d="M 522 456 Q 556 468 592 456 T 664 456 T 736 456"
                fill="none"
                stroke="#c73e1d"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                id="s-lettuce"
                d="M 494 450 Q 510 432 526 450 T 558 450 T 590 450 T 622 450 T 654 450 T 686 450 T 718 450 T 750 450 L 750 464 L 494 464 Z"
                fill="#6fa84c"
                stroke="#14273a"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <g id="s-tomato">
                <circle cx="572" cy="430" r="24" fill="#d9503a" stroke="#14273a" strokeWidth="4" />
                <circle cx="572" cy="430" r="13" fill="#e87b63" opacity="0.7" />
                <circle cx="648" cy="430" r="24" fill="#d9503a" stroke="#14273a" strokeWidth="4" />
                <circle cx="648" cy="430" r="13" fill="#e87b63" opacity="0.7" />
              </g>
              <g id="s-bunTop">
                <path d="M 500 424 Q 512 348 620 344 Q 728 348 740 424 Z" fill="#e2a75e" stroke="#14273a" strokeWidth="4" strokeLinejoin="round" />
                {[
                  [552, 396, -18],
                  [592, 376, -6],
                  [632, 372, 8],
                  [672, 382, 18],
                  [612, 402, 0],
                ].map(([x, y, r], i) => (
                  <ellipse key={i} cx={x} cy={y} rx="9" ry="5" fill="#f7e6c8" transform={`rotate(${r} ${x} ${y})`} />
                ))}
              </g>
            </g>

            {/* impact ring + sparkles + steam */}
            <circle id="s-ring" cx="620" cy="556" r="34" fill="none" stroke="#14273a" strokeWidth="5" />
            <g id="s-sparkles">
              <path d="M 496 330 l 8 18 18 8 -18 8 -8 18 -8 -18 -18 -8 18 -8 Z" fill="#ffc21c" stroke="#14273a" strokeWidth="3" strokeLinejoin="round" />
              <circle cx="760" cy="316" r="9" fill="#e4572e" stroke="#14273a" strokeWidth="3" />
              <path d="M 800 380 l 7 15 15 7 -15 7 -7 15 -7 -15 -15 -7 15 -7 Z" fill="#ffc21c" stroke="#14273a" strokeWidth="3" strokeLinejoin="round" />
              <circle cx="480" cy="418" r="7" fill="#14273a" />
              <rect x="780" y="252" width="13" height="13" rx="3" fill="#e4572e" transform="rotate(24 786 258)" />
            </g>
            <g id="s-steam">
              <circle cx="868" cy="466" r="13" fill="#fbf6ea" />
              <circle cx="902" cy="452" r="17" fill="#fbf6ea" />
              <circle cx="938" cy="468" r="11" fill="#fbf6ea" />
            </g>
          </svg>
        </div>

        {/* meal copy, revealed as the meal settles */}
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
