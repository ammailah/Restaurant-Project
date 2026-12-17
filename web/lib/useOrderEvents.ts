'use client'

import { useEffect, useRef } from 'react'

type Handler = (event: string, data: unknown) => void

/**
 * Live updates via polling (default 10s — the spec's fallback channel, now the
 * only one: Vercel functions hold no SSE streams). `path` gates the effect and
 * keeps older call sites working; `pollPath` is what gets fetched.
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
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null

    const poll = async () => {
      if (stopped) return
      try {
        const res = await fetch(pollPath, { credentials: 'same-origin' })
        if (res.ok) handlerRef.current('snapshot', await res.json().catch(() => ({})))
      } catch {
        /* keep polling */
      }
      if (!stopped) timer = setTimeout(poll, pollMs)
    }
    void poll()

    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
    }
  }, [path, pollMs, pollPath])
}
