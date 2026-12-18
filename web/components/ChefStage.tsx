'use client'

import { useEffect, useRef } from 'react'
import { RESTAURANT_NAME } from '@saltline/shared'

// The hero story: one pinned, scroll-scrubbed sequence where the kitchen
// builds the burger layer by layer in a refined illustration style, then the
// finished burger settles into the meal lockup while fries and a drink slide
// out from behind it. The timeline beats are the product: natural arcs,
// weighty landings with a soft settle, motion blur on every fall.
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
      const q = (s: string) => el.querySelector<SVGGElement | HTMLElement>(s)

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        gsap.set([q('#s-mealCopy'), q('#s-fries'), q('#s-drink')], { autoAlpha: 0 })
        return
      }

      const { ScrollTrigger } = await import('gsap/ScrollTrigger')
      gsap.registerPlugin(ScrollTrigger)
      ctx = gsap.context(() => {
        // ── start states (layers are placed at their final homes) ──────────
        gsap.set(q('#s-bunBottom'), { x: -520, y: -36, rotate: -7 })
        gsap.set(q('#s-patty'), { x: 760, y: -120, rotate: 7 })
        gsap.set(q('#s-cheese'), { x: 320, y: -150, rotate: 12, autoAlpha: 0 })
        gsap.set(q('#s-sauce'), { scaleX: 0.001, autoAlpha: 0, transformOrigin: '0% 50%' })
        gsap.set(q('#s-lettuce'), { x: -430, y: -130, rotate: -10, autoAlpha: 0 })
        gsap.set(q('#s-tomato'), { x: -470, y: -100, rotate: 9, autoAlpha: 0 })
        gsap.set(q('#s-bunTop'), { y: -430, rotate: -5, autoAlpha: 0 })
        gsap.set(q('#s-fries'), { x: 170, y: 40, scale: 0.62, opacity: 0, rotate: 7 })
        gsap.set(q('#s-drink'), { x: -242, y: 40, scale: 0.62, opacity: 0, rotate: -6 })
        gsap.set(q('#s-shadow'), { opacity: 0, x: 0 })
        gsap.set(q('#s-glow'), { opacity: 0, scale: 0.72 })
        gsap.set(q('#s-steam'), { opacity: 0, y: 10 })
        gsap.set(q('#s-mealCopy'), { opacity: 0, y: 44 })
        gsap.set(q('#s-mealCopy')!.children, { opacity: 0, y: 26 })
        gsap.set(el.querySelectorAll('.s-blur'), { filter: 'blur(0px)' })

        // soft weight: a small compress on impact, then a gentle settle
        const land = (target: string) =>
          gsap
            .timeline()
            .to(target, { scaleY: 0.97, scaleX: 1.03, duration: 0.22, ease: 'power2.out' })
            .to(target, { scaleY: 1, scaleX: 1, duration: 0.5, ease: 'back.out(1.2)' })

        // the chef acknowledges the work with a small, human motion
        const nod = () =>
          gsap
            .timeline()
            .to('#s-head', { rotate: 1.2, duration: 0.4, ease: 'power1.inOut' })
            .to('#s-head', { rotate: 0, duration: 0.5, ease: 'power1.inOut' })
        const reach = () =>
          gsap
            .timeline()
            .to('#s-armL', { rotate: 3.5, duration: 0.45, ease: 'power1.inOut' })
            .to('#s-armL', { rotate: 0, duration: 0.6, ease: 'power1.inOut' })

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

          // 2. the heel slides in from the left and settles on the board
          .to('#s-bunBottom', { x: 0, rotate: 0, duration: 6, ease: 'power1.inOut' }, 5)
          .to('#s-bunBottom', { keyframes: [{ y: -120, duration: 3, ease: 'power2.out' }, { y: 0, duration: 3, ease: 'power2.in' }] }, 5)
          .fromTo('#s-bunBottom .s-blur', { filter: 'blur(5px)' }, { filter: 'blur(0px)', duration: 6, immediateRender: false }, 5)
          .add(land('#s-bunBottom'), 11)
          .add(nod(), 11.4)

          // 3. the patty flies in from the grill side, steaming
          .to('#s-patty', { x: 0, rotate: 0, duration: 6 }, 13)
          .to('#s-patty', { keyframes: [{ y: -130, duration: 3, ease: 'power2.out' }, { y: 0, duration: 3, ease: 'power2.in' }] }, 13)
          .fromTo('#s-patty .s-blur', { filter: 'blur(5px)' }, { filter: 'blur(0px)', duration: 6, immediateRender: false }, 13)
          .to('#s-steam', { opacity: 0.5, y: -50, duration: 3 }, 14)
          .to('#s-steam', { opacity: 0, y: -110, duration: 4 }, 18)
          .add(land('#s-patty'), 19)

          // 4. cheese drops and melts over the patty
          .to('#s-cheese', { x: 0, y: 0, rotate: 0, autoAlpha: 1, duration: 6, ease: 'power2.out' }, 22)
          .fromTo('#s-cheese .s-blur', { filter: 'blur(5px)' }, { filter: 'blur(0px)', duration: 6, immediateRender: false }, 22)
          .to('#s-cheese', { scaleY: 1.08, transformOrigin: '50% 100%', duration: 1.6, ease: 'power2.out' }, 27)
          .to('#s-cheese', { scaleY: 1, duration: 1.6, ease: 'power2.inOut' }, 28.6)

          // 5. lettuce and tomato, tossed in with a soft arc
          .to('#s-lettuce', { x: 0, y: 0, rotate: 0, autoAlpha: 1, duration: 6, ease: 'power2.out' }, 29)
          .fromTo('#s-lettuce .s-blur', { filter: 'blur(5px)' }, { filter: 'blur(0px)', duration: 6, immediateRender: false }, 29)
          .to('#s-tomato', { x: 0, y: 0, rotate: 0, autoAlpha: 1, duration: 6, ease: 'power2.out' }, 34)
          .fromTo('#s-tomato .s-blur', { filter: 'blur(5px)' }, { filter: 'blur(0px)', duration: 6, immediateRender: false }, 34)

          // 6. sauce wipes on across the stack
          .to('#s-sauce', { scaleX: 1, autoAlpha: 1, duration: 5, ease: 'power1.inOut' }, 39)

          // 7. the crown drops in and lands with weight
          .to('#s-bunTop', { autoAlpha: 1, duration: 0.6 }, 44)
          .to('#s-bunTop', { y: 0, rotate: 0, duration: 5, ease: 'power2.in' }, 45)
          .fromTo('#s-bunTop .s-blur', { filter: 'blur(5px)' }, { filter: 'blur(0px)', duration: 5, immediateRender: false }, 45)
          .add(land('#s-bunTop'), 50)
          .add(nod(), 50.4)
          .add(reach(), 50.8)

          // 8. the finished burger catches the light
          .to('#s-glow', { opacity: 0.8, scale: 0.8, duration: 2, ease: 'power2.out' }, 51)
          .to('#s-glow', { opacity: 0, scale: 1.3, duration: 5, ease: 'power2.out' }, 53)

          // 9. handoff: the finished burger settles on into section two; the
          // hero copy holds through the whole build and hands over to the
          // meal beat only at the very end
          .to('#s-heroCopy > *', { y: -60, opacity: 0, stagger: 0.4, duration: 5 }, 66)
          .to('#s-burger', { x: 30, y: 60, scale: 1.12, duration: 9, ease: 'power2.inOut', transformOrigin: '710px 400px' }, 58)
          .to('#s-kitchen', { y: 90, opacity: 0, duration: 6 }, 58)

          // 10. fries and drink slide out from behind the burger
          .to('#s-fries', { x: 0, y: 0, scale: 1, rotate: -5, opacity: 1, duration: 7, ease: 'back.out(1.2)' }, 66)
          .to('#s-drink', { x: 0, y: 0, scale: 1, rotate: 3, opacity: 1, duration: 7, ease: 'back.out(1.2)' }, 68)
          .to('#s-shadow', { opacity: 0.3, x: 30, duration: 5 }, 68)

          // 11. the meal speaks
          .to('#s-mealCopy', { opacity: 1, y: 0, duration: 2 }, 72)
          .to(q('#s-mealCopy')!.children, { opacity: 1, y: 0, stagger: 1, duration: 4, ease: 'power3.out' }, 72)

          // 12. hold the lockup
          .to({}, { duration: 12 }, 88)

        // quiet ambient life, independent of the scrub
        gsap.to('#s-lamp', { rotate: 1.1, svgOrigin: '620 0', duration: 3.4, yoyo: true, repeat: -1, ease: 'sine.inOut' })
        gsap.to('#s-torso', { scaleY: 1.012, transformOrigin: '50% 100%', duration: 2.8, yoyo: true, repeat: -1, ease: 'sine.inOut' })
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

        {/* the kitchen scene: one illustration canvas, animated layer by layer */}
        <div className="story-stage">
          <svg
            viewBox="0 0 1200 720"
            className="story-svg"
            role="img"
            aria-label={`The ${RESTAURANT_NAME} kitchen assembling a burger, then the full meal with fries and a drink`}
          >
            <defs>
              <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f8ead2" />
                <stop offset="100%" stopColor="#ecd6ac" />
              </linearGradient>
              <linearGradient id="winGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fdf7e6" />
                <stop offset="100%" stopColor="#f7e8c2" />
              </linearGradient>
              <linearGradient id="counterGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#c98d54" />
                <stop offset="100%" stopColor="#a06b3c" />
              </linearGradient>
              <linearGradient id="boardGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ecc794" />
                <stop offset="100%" stopColor="#d2a267" />
              </linearGradient>
              <linearGradient id="lampGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#d98e4a" />
                <stop offset="100%" stopColor="#9c5c2a" />
              </linearGradient>
              <linearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f2c19b" />
                <stop offset="100%" stopColor="#dfa67c" />
              </linearGradient>
              <linearGradient id="jacketGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fbf6ea" />
                <stop offset="100%" stopColor="#e7dcc2" />
              </linearGradient>
              <linearGradient id="apronGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2e4560" />
                <stop offset="100%" stopColor="#1c2c40" />
              </linearGradient>
              <linearGradient id="metalGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d7dade" />
                <stop offset="100%" stopColor="#a8aeb5" />
              </linearGradient>
              <radialGradient id="bunTopGrad" cx="38%" cy="28%" r="80%">
                <stop offset="0%" stopColor="#f0c67c" />
                <stop offset="60%" stopColor="#dda75c" />
                <stop offset="100%" stopColor="#b97e42" />
              </radialGradient>
              <linearGradient id="bunBtmGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e5b26a" />
                <stop offset="100%" stopColor="#bd8047" />
              </linearGradient>
              <linearGradient id="crumbGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f4dcb0" />
                <stop offset="100%" stopColor="#e2bb87" />
              </linearGradient>
              <linearGradient id="pattyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7c4a2a" />
                <stop offset="100%" stopColor="#4e2b18" />
              </linearGradient>
              <linearGradient id="cheeseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f8bc52" />
                <stop offset="100%" stopColor="#e58a26" />
              </linearGradient>
              <linearGradient id="sauceGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#e04a1f" />
                <stop offset="100%" stopColor="#c23714" />
              </linearGradient>
              <linearGradient id="lettuceGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#95c553" />
                <stop offset="100%" stopColor="#5d9132" />
              </linearGradient>
              <linearGradient id="tomatoGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e3512f" />
                <stop offset="100%" stopColor="#bd3720" />
              </linearGradient>
              <linearGradient id="cartonGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d64535" />
                <stop offset="100%" stopColor="#ae2c1f" />
              </linearGradient>
              <linearGradient id="fryGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f2c66e" />
                <stop offset="100%" stopColor="#d9a13f" />
              </linearGradient>
              <linearGradient id="colaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5a3520" />
                <stop offset="100%" stopColor="#2c1509" />
              </linearGradient>
              <linearGradient id="lidGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f2ede1" />
                <stop offset="100%" stopColor="#d8d0be" />
              </linearGradient>
              <radialGradient id="bulbGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffe9b0" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#ffe9b0" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="warmBloom" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffc21c" stopOpacity="0.5" />
                <stop offset="60%" stopColor="#ffc21c" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffc21c" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="softGround" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#3a2a18" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#3a2a18" stopOpacity="0" />
              </radialGradient>
              <filter id="steamBlur" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="6" />
              </filter>
            </defs>

            <rect width="1200" height="720" fill="var(--cream)" />

            {/* the kitchen itself, chef included */}
            <g id="s-kitchen">
              <rect width="1200" height="470" fill="url(#wallGrad)" />

              {/* window and its soft light */}
              <rect x="856" y="48" width="296" height="268" rx="22" fill="url(#winGrad)" />
              <rect x="856" y="48" width="296" height="268" rx="22" fill="none" stroke="#d9b98a" strokeWidth="5" />
              <line x1="1004" y1="52" x2="1004" y2="312" stroke="#d9b98a" strokeWidth="4" />
              <line x1="860" y1="182" x2="1148" y2="182" stroke="#d9b98a" strokeWidth="4" />
              <polygon points="856,120 1152,84 950,462 560,462" fill="#ffffff" opacity="0.1" />

              {/* shelves with quiet props */}
              <rect x="88" y="130" width="320" height="14" rx="7" fill="#c99b66" />
              <rect x="118" y="70" width="44" height="60" rx="10" fill="#d3a876" />
              <rect x="126" y="62" width="28" height="10" rx="4" fill="#b98a5c" />
              <rect x="180" y="86" width="36" height="44" rx="9" fill="#b98a5c" />
              <rect x="187" y="79" width="22" height="9" rx="4" fill="#9c7048" />
              <rect x="234" y="66" width="50" height="64" rx="11" fill="#c79b6d" />
              <rect x="243" y="57" width="32" height="11" rx="4" fill="#a57c50" />
              <ellipse cx="340" cy="116" rx="34" ry="16" fill="#c79b6d" />
              <rect x="88" y="252" width="252" height="12" rx="6" fill="#c99b66" />
              <rect x="120" y="208" width="38" height="44" rx="9" fill="#d3a876" />
              <rect x="128" y="200" width="22" height="9" rx="4" fill="#b98a5c" />
              <rect x="178" y="218" width="30" height="34" rx="8" fill="#b98a5c" />
              <rect x="228" y="202" width="44" height="50" rx="10" fill="#c79b6d" />

              {/* pendant lamp */}
              <g id="s-lamp">
                <line x1="620" y1="0" x2="620" y2="118" stroke="#6b4a2c" strokeWidth="4" />
                <path d="M 560 178 Q 620 106 680 178 L 686 188 L 554 188 Z" fill="url(#lampGrad)" />
                <circle cx="620" cy="196" r="13" fill="#ffe9b0" />
                <circle cx="620" cy="200" r="92" fill="url(#bulbGlow)" />
              </g>

              {/* counter */}
              <rect x="0" y="462" width="1200" height="258" fill="url(#counterGrad)" />
              <rect x="0" y="462" width="1200" height="7" fill="#e6b57b" opacity="0.8" />
              <path d="M 0 540 Q 300 534 600 540 T 1200 538" stroke="#b57c47" strokeWidth="3" fill="none" opacity="0.35" />
              <path d="M 0 610 Q 340 602 700 610 T 1200 606" stroke="#b57c47" strokeWidth="3" fill="none" opacity="0.3" />
              <path d="M 0 672 Q 320 666 640 672 T 1200 668" stroke="#b57c47" strokeWidth="3" fill="none" opacity="0.25" />

              {/* the cutting board */}
              <g transform="rotate(-1.5 700 545)">
                <ellipse cx="700" cy="592" rx="196" ry="11" fill="url(#softGround)" />
                <rect x="524" y="508" width="376" height="78" rx="14" fill="url(#boardGrad)" />
                <rect x="524" y="508" width="376" height="78" rx="14" fill="none" stroke="#c89b62" strokeWidth="2.5" opacity="0.5" />
                <path d="M 548 538 Q 700 532 872 538" stroke="#c89b62" strokeWidth="2.5" fill="none" opacity="0.45" />
                <path d="M 548 564 Q 690 558 856 564" stroke="#c89b62" strokeWidth="2.5" fill="none" opacity="0.35" />
              </g>

              {/* the chef: calm, upright, watching the work */}
              <g id="s-chef">
                <g id="s-torso">
                  <path d="M 268 470 L 278 322 Q 284 292 318 286 L 402 286 Q 436 292 442 322 L 452 470 Z" fill="url(#jacketGrad)" />
                  <path d="M 300 302 L 300 470 L 420 470 L 420 302 Q 390 290 360 290 Q 330 290 300 302 Z" fill="url(#apronGrad)" />
                  <path d="M 318 294 L 338 258 M 402 294 L 382 258" stroke="#22344d" strokeWidth="8" strokeLinecap="round" />
                  <path d="M 336 250 L 336 276 Q 360 290 384 276 L 384 250 Z" fill="#dfa67c" />
                  <g id="s-armR">
                    <path d="M 302 300 Q 262 330 252 392 Q 247 424 258 452 L 290 452 Q 280 416 292 380 Q 302 350 324 330 Z" fill="url(#jacketGrad)" />
                    <ellipse cx="276" cy="464" rx="24" ry="14" fill="#e8b48c" />
                    <path d="M 262 458 L 260 468 M 274 456 L 273 468 M 286 457 L 286 468" stroke="#cf9268" strokeWidth="2.2" strokeLinecap="round" />
                  </g>
                  <g id="s-armL">
                    <path d="M 418 300 Q 458 330 468 392 Q 473 424 462 452 L 430 452 Q 440 416 428 380 Q 418 350 396 330 Z" fill="url(#jacketGrad)" />
                    <ellipse cx="444" cy="464" rx="24" ry="14" fill="#e8b48c" />
                    <path d="M 430 458 L 429 468 M 442 456 L 441 468 M 454 457 L 454 468" stroke="#cf9268" strokeWidth="2.2" strokeLinecap="round" />
                    <g transform="rotate(-14 470 452)">
                      <rect x="450" y="446" width="80" height="11" rx="5" fill="#8a5a35" />
                      <path d="M 528 428 L 592 428 Q 600 428 600 436 L 600 452 Q 600 460 592 460 L 528 460 Z" fill="url(#metalGrad)" />
                      <path d="M 544 438 L 584 438 M 544 448 L 584 448" stroke="#8f959c" strokeWidth="2.5" strokeLinecap="round" />
                    </g>
                  </g>
                </g>
                <g id="s-head">
                  <ellipse cx="360" cy="212" rx="33" ry="41" fill="url(#skinGrad)" />
                  <ellipse cx="328" cy="220" rx="7" ry="11" fill="#dfa67c" />
                  <path d="M 330 196 Q 331 178 360 176 Q 389 178 390 196 Q 386 186 360 184 Q 334 186 330 196 Z" fill="#4a3426" />
                  <rect x="329" y="168" width="62" height="15" rx="5" fill="#f2ecdc" />
                  <rect x="329" y="168" width="62" height="15" rx="5" fill="none" stroke="#dcd2b8" strokeWidth="2" />
                  <path d="M 334 170 Q 330 140 348 136 Q 352 122 368 124 Q 386 122 390 138 Q 404 142 398 168 Z" fill="#fbf8ee" />
                  <path d="M 334 170 Q 330 140 348 136 Q 352 122 368 124 Q 386 122 390 138 Q 404 142 398 168 Z" fill="none" stroke="#e6ddc4" strokeWidth="2" />
                  <path d="M 346 202 Q 352 198 358 201 M 364 201 Q 370 198 376 202" stroke="#4a3426" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                  <ellipse cx="350" cy="213" rx="3" ry="3.8" fill="#3a2b22" />
                  <ellipse cx="372" cy="213" rx="3" ry="3.8" fill="#3a2b22" />
                  <path d="M 361 218 Q 358 228 353 230" stroke="#cf9268" strokeWidth="2.4" fill="none" strokeLinecap="round" />
                  <path d="M 353 241 L 368 241" stroke="#b96f52" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                </g>
              </g>
            </g>

            {/* grounding shadow for the meal lockup */}
            <ellipse id="s-shadow" cx="700" cy="572" rx="300" ry="24" fill="url(#softGround)" />

            {/* warm celebration bloom, behind the food */}
            <circle id="s-glow" cx="710" cy="380" r="320" fill="url(#warmBloom)" />

            {/* fries and drink live behind the burger */}
            <g id="s-fries">
             <g transform="translate(-36 4) translate(540 420) scale(1.12) translate(-540 -420)">
              <ellipse cx="540" cy="498" rx="58" ry="9" fill="url(#softGround)" />
              <rect x="508" y="346" width="11" height="48" rx="5" fill="url(#fryGrad)" transform="rotate(-10 513 370)" />
              <rect x="522" y="338" width="11" height="52" rx="5" fill="url(#fryGrad)" transform="rotate(6 527 364)" />
              <rect x="536" y="342" width="11" height="50" rx="5" fill="url(#fryGrad)" transform="rotate(-4 541 367)" />
              <rect x="550" y="336" width="11" height="52" rx="5" fill="url(#fryGrad)" transform="rotate(10 555 362)" />
              <rect x="564" y="344" width="11" height="48" rx="5" fill="url(#fryGrad)" transform="rotate(-8 569 368)" />
              <rect x="516" y="356" width="11" height="44" rx="5" fill="url(#fryGrad)" transform="rotate(4 521 378)" />
              <rect x="544" y="354" width="11" height="44" rx="5" fill="url(#fryGrad)" transform="rotate(-2 549 376)" />
              <path d="M 500 382 L 580 382 L 568 480 Q 566 490 556 490 L 524 490 Q 514 490 512 480 Z" fill="url(#cartonGrad)" />
              <rect x="506" y="400" width="68" height="15" rx="3" fill="#f2e9d8" opacity="0.9" />
             </g>
            </g>
            <g id="s-drink">
             <g transform="translate(952 440) scale(1.18) translate(-952 -440)">
              <ellipse cx="952" cy="516" rx="44" ry="8" fill="url(#softGround)" />
              <path d="M 952 372 L 972 318" stroke="#d64535" strokeWidth="9" strokeLinecap="round" />
              <path d="M 972 318 L 988 312" stroke="#d64535" strokeWidth="9" strokeLinecap="round" />
              <path d="M 918 368 L 986 368 L 978 502 Q 976 512 966 512 L 938 512 Q 928 512 926 502 Z" fill="url(#colaGrad)" />
              <circle cx="944" cy="420" r="3" fill="#d9b98a" opacity="0.5" />
              <circle cx="962" cy="452" r="2.5" fill="#d9b98a" opacity="0.45" />
              <circle cx="948" cy="478" r="2.5" fill="#d9b98a" opacity="0.4" />
              <ellipse cx="952" cy="368" rx="35" ry="10" fill="url(#lidGrad)" />
              <rect x="917" y="360" width="70" height="10" rx="5" fill="#e4ddc9" />
             </g>
            </g>

            {/* the burger stack, built layer by layer */}
            <g id="s-burger">
              <g id="s-bunBottom">
                <g className="s-blur">
                  <ellipse cx="710" cy="522" rx="124" ry="12" fill="url(#softGround)" />
                  <path d="M 596 478 L 596 502 Q 596 522 618 524 L 802 524 Q 824 522 824 502 L 824 478 Q 824 468 812 468 L 608 468 Q 596 468 596 478 Z" fill="url(#bunBtmGrad)" />
                  <ellipse cx="710" cy="471" rx="112" ry="13" fill="url(#crumbGrad)" />
                  <ellipse cx="662" cy="471" rx="5" ry="2.5" fill="#d8ab74" opacity="0.6" />
                  <ellipse cx="708" cy="473" rx="6" ry="3" fill="#d8ab74" opacity="0.6" />
                  <ellipse cx="756" cy="470" rx="5" ry="2.5" fill="#d8ab74" opacity="0.6" />
                  <path d="M 596 506 Q 710 522 824 506 L 824 502 Q 710 516 596 502 Z" fill="#a5713c" opacity="0.35" />
                </g>
              </g>

              <g id="s-patty">
                <g className="s-blur">
                  <rect x="592" y="424" width="236" height="52" rx="24" fill="url(#pattyGrad)" />
                  <ellipse cx="710" cy="430" rx="108" ry="9" fill="#8c5832" opacity="0.5" />
                  <path d="M 612 438 Q 710 429 802 439" stroke="#b0764a" strokeWidth="5" fill="none" opacity="0.5" strokeLinecap="round" />
                  <ellipse cx="612" cy="444" rx="6" ry="3" fill="#3e2213" opacity="0.55" />
                  <ellipse cx="648" cy="455" rx="5" ry="2.5" fill="#3e2213" opacity="0.55" />
                  <ellipse cx="688" cy="440" rx="7" ry="3" fill="#3e2213" opacity="0.55" />
                  <ellipse cx="726" cy="453" rx="5" ry="2.5" fill="#3e2213" opacity="0.55" />
                  <ellipse cx="764" cy="442" rx="6" ry="3" fill="#3e2213" opacity="0.55" />
                  <ellipse cx="800" cy="455" rx="5" ry="2.5" fill="#3e2213" opacity="0.55" />
                  <ellipse cx="632" cy="464" rx="5" ry="2.5" fill="#3e2213" opacity="0.5" />
                  <ellipse cx="712" cy="464" rx="6" ry="3" fill="#3e2213" opacity="0.5" />
                </g>
              </g>

              <g id="s-cheese">
                <g className="s-blur">
                  <path d="M 594 398 Q 594 388 606 388 L 814 388 Q 826 388 826 398 L 826 412 C 818 426 806 426 798 414 C 790 402 778 402 770 414 C 762 426 750 426 742 414 C 734 402 722 402 714 414 C 706 426 694 426 686 414 C 678 402 666 402 658 414 C 650 426 638 426 630 414 C 622 402 610 402 602 414 L 594 412 Z" fill="url(#cheeseGrad)" />
                  <path d="M 622 398 Q 643 404 664 397" stroke="#d97e1f" strokeWidth="4" fill="none" opacity="0.55" strokeLinecap="round" />
                  <path d="M 750 399 Q 773 405 796 397" stroke="#d97e1f" strokeWidth="4" fill="none" opacity="0.55" strokeLinecap="round" />
                  <path d="M 598 394 Q 710 386 822 394" stroke="#ffd98c" strokeWidth="4" fill="none" opacity="0.5" strokeLinecap="round" />
                </g>
              </g>

              <g id="s-sauce">
                <path d="M 606 392 Q 644 383 682 391 Q 720 399 758 391 Q 796 383 822 391" stroke="url(#sauceGrad)" strokeWidth="10" fill="none" strokeLinecap="round" />
                <path d="M 612 388 Q 646 381 680 388" stroke="#ffd3b8" strokeWidth="3" fill="none" opacity="0.5" strokeLinecap="round" />
              </g>

              <g id="s-lettuce">
                <g className="s-blur">
                  <path d="M 566 356 C 588 342 610 352 632 344 C 654 336 672 350 694 342 C 716 334 734 348 756 342 C 778 336 796 350 818 344 C 838 339 850 348 858 356 L 856 378 C 834 388 812 376 790 382 C 768 388 748 376 726 382 C 704 388 684 376 662 382 C 640 388 620 376 598 382 C 582 386 572 382 564 378 Z" fill="url(#lettuceGrad)" />
                  <path d="M 596 364 Q 640 356 686 364 M 712 364 Q 758 356 818 364" stroke="#b5d97e" strokeWidth="3" fill="none" opacity="0.5" strokeLinecap="round" />
                </g>
              </g>

              <g id="s-tomato">
                <g className="s-blur">
                  <g>
                    <ellipse cx="658" cy="336" rx="84" ry="19" fill="url(#tomatoGrad)" />
                    <ellipse cx="658" cy="333" rx="70" ry="12" fill="#f2825f" opacity="0.7" />
                    <path d="M 658 333 L 612 329 M 658 333 L 622 341 M 658 333 L 664 344 M 658 333 L 700 339 M 658 333 L 700 326" stroke="#f7a98c" strokeWidth="2.5" opacity="0.8" />
                    <ellipse cx="658" cy="332" rx="13" ry="4.5" fill="#f7b69b" />
                  </g>
                  <g>
                    <ellipse cx="756" cy="328" rx="84" ry="19" fill="url(#tomatoGrad)" />
                    <ellipse cx="756" cy="325" rx="70" ry="12" fill="#f2825f" opacity="0.7" />
                    <path d="M 756 325 L 710 321 M 756 325 L 720 333 M 756 325 L 762 336 M 756 325 L 798 331 M 756 325 L 798 318" stroke="#f7a98c" strokeWidth="2.5" opacity="0.8" />
                    <ellipse cx="756" cy="324" rx="13" ry="4.5" fill="#f7b69b" />
                  </g>
                </g>
              </g>

              <g id="s-bunTop">
                <g className="s-blur" transform="translate(0 30)">
                  <path d="M 584 262 Q 584 172 710 166 Q 836 172 836 262 Q 836 278 818 280 L 602 280 Q 584 278 584 262 Z" fill="url(#bunTopGrad)" />
                  <path d="M 632 210 Q 672 172 728 180" stroke="#fff3d8" strokeWidth="13" fill="none" opacity="0.3" strokeLinecap="round" />
                  <ellipse cx="652" cy="212" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(-20 652 212)" />
                  <ellipse cx="682" cy="192" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(10 682 192)" />
                  <ellipse cx="714" cy="182" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(-8 714 182)" />
                  <ellipse cx="746" cy="194" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(18 746 194)" />
                  <ellipse cx="774" cy="214" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(-12 774 214)" />
                  <ellipse cx="630" cy="238" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(25 630 238)" />
                  <ellipse cx="796" cy="238" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(-22 796 238)" />
                  <ellipse cx="700" cy="206" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(40 700 206)" />
                  <ellipse cx="738" cy="216" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(-28 738 216)" />
                  <ellipse cx="668" cy="232" rx="5.5" ry="3.5" fill="#f7e3b8" transform="rotate(12 668 232)" />
                  <path d="M 584 264 Q 710 284 836 264 L 836 262 Q 710 280 584 262 Z" fill="#9c6432" opacity="0.35" />
                </g>
              </g>
            </g>

            {/* steam off the hot patty */}
            <g id="s-steam" filter="url(#steamBlur)">
              <path d="M 668 408 Q 660 388 670 370 Q 680 352 672 332" stroke="#ffffff" strokeWidth="8" fill="none" opacity="0.55" strokeLinecap="round" />
              <path d="M 712 402 Q 704 382 714 364 Q 724 346 716 326" stroke="#ffffff" strokeWidth="8" fill="none" opacity="0.5" strokeLinecap="round" />
              <path d="M 754 408 Q 746 388 756 370 Q 766 352 758 332" stroke="#ffffff" strokeWidth="8" fill="none" opacity="0.45" strokeLinecap="round" />
            </g>
          </svg>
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
