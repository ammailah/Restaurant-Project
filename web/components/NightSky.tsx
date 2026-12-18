'use client'

import { useEffect, useRef } from 'react'

// Slow drifting stars over moonlit water. only rendered when we are closed.
export default function NightSky() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      canvas.width = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
    }
    resize()

    const stars = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.62,
      r: Math.random() * 1.4 + 0.3,
      speed: Math.random() * 0.00002 + 0.000008,
      tw: Math.random() * Math.PI * 2,
    }))

    let raf = 0
    let t = 0

    const draw = () => {
      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      // moonlit water band at the bottom
      const water = ctx.createLinearGradient(0, h * 0.62, 0, h)
      water.addColorStop(0, 'rgba(23, 58, 92, 0.25)')
      water.addColorStop(1, 'rgba(8, 24, 44, 0.9)')
      ctx.fillStyle = water
      ctx.fillRect(0, h * 0.62, w, h * 0.38)

      // moon
      const mx = w * 0.76
      const my = h * 0.2
      const glow = ctx.createRadialGradient(mx, my, 0, mx, my, 130 * dpr)
      glow.addColorStop(0, 'rgba(255, 236, 205, 0.85)')
      glow.addColorStop(0.25, 'rgba(214, 224, 238, 0.25)')
      glow.addColorStop(1, 'rgba(214, 224, 238, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(mx - 140 * dpr, my - 140 * dpr, 280 * dpr, 280 * dpr)
      ctx.fillStyle = 'rgba(255, 244, 224, 0.95)'
      ctx.beginPath()
      ctx.arc(mx, my, 26 * dpr, 0, Math.PI * 2)
      ctx.fill()

      // warm horizon glow, like a town beyond the water
      const hg = ctx.createRadialGradient(w * 0.5, h * 0.62, 0, w * 0.5, h * 0.62, w * 0.55)
      hg.addColorStop(0, 'rgba(247, 181, 0, 0.1)')
      hg.addColorStop(1, 'rgba(247, 181, 0, 0)')
      ctx.fillStyle = hg
      ctx.fillRect(0, h * 0.3, w, h * 0.55)

      // stars
      for (const s of stars) {
        const x = ((s.x + t * s.speed) % 1) * w
        const y = s.y * h
        const twinkle = 0.55 + 0.45 * Math.sin(t * 0.02 + s.tw)
        ctx.fillStyle = `rgba(220, 233, 246, ${reduced ? 0.7 : twinkle})`
        ctx.beginPath()
        ctx.arc(x, y, s.r * dpr, 0, Math.PI * 2)
        ctx.fill()
      }

      // shimmering reflection of the moon on the water
      for (let i = 0; i < 14; i++) {
        const yy = h * (0.66 + i * 0.022)
        const wob = Math.sin(t * 0.015 + i) * 18 * dpr
        ctx.fillStyle = `rgba(190, 214, 236, ${0.1 - i * 0.006})`
        ctx.fillRect(mx - 60 * dpr + wob, yy, 120 * dpr, 2 * dpr)
      }
    }

    if (reduced) {
      draw()
    } else {
      const loop = () => {
        t += 1
        draw()
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
    }

    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={canvasRef} className="night-sky" aria-hidden="true" />
}
