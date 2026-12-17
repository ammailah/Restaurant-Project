'use client'

import { useEffect, useRef } from 'react'

type Handler = (event: string, data: unknown) => void

/**
 * Live updates via SSE, falling back to polling every 10s (or `pollMs`).
 * Retries SSE after a few polls so a dropped stream recovers on its own.
 */
export function useOrderEvents(
  path: string | null,
  onEvent: Handler,
  pollMs = 10_000,
  pollPath = path ?? '',
) {
  const handlerRef = useRef(onEvent)
  handlerRef.current = onEvent

  useEffect(() => {
    if (!path) return
    let es: EventSource | null = null
    let pollTimer: ReturnType<typeof setTimeout> | null = null
    let sseRetry: ReturnType<typeof setTimeout> | null = null
    let stopped = false

    const events = ['snapshot', 'status', 'prep', 'cancel', 'lock', 'edit', 'new-order', 'order-updated']

    const poll = async () => {
      if (stopped) return
      try {
        const res = await fetch(pollPath, { credentials: 'same-origin' })
        if (res.ok) handlerRef.current('snapshot', await res.json())
      } catch {
        /* keep polling */
      }
      if (!stopped && !es) pollTimer = setTimeout(poll, pollMs)
    }

    const startSse = () => {
      if (stopped) return
      es = new EventSource(path)
      es.onopen = () => {
        if (pollTimer) clearTimeout(pollTimer)
        pollTimer = null
      }
      for (const ev of events) {
        es.addEventListener(ev, (e) => {
          const msg = e as MessageEvent
          handlerRef.current(ev, msg.data ? JSON.parse(msg.data) : {})
        })
      }
      es.onerror = () => {
        es?.close()
        es = null
        if (stopped) return
        // SSE unavailable (proxy buffering, network) — poll, then retry SSE.
        if (!pollTimer) void poll()
        sseRetry = setTimeout(startSse, 30_000)
      }
    }

    startSse()

    return () => {
      stopped = true
      es?.close()
      if (pollTimer) clearTimeout(pollTimer)
      if (sseRetry) clearTimeout(sseRetry)
    }
  }, [path, pollMs, pollPath])
}
