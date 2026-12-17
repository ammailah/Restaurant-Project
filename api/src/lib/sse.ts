import { EventEmitter } from 'events'
import type { Request, Response } from 'express'

// In-process bus. Single-instance deploy (see SECURITY.md).
const bus = new EventEmitter()
bus.setMaxListeners(0)

export function publish(channel: string, event: string, data: unknown) {
  bus.emit(channel, { event, data })
}

/** Attach a request as an SSE subscriber; cleans up on disconnect. */
export function attachSse(req: Request, res: Response, channels: string[]) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.write(': connected\n\n')

  const send = ({ event, data }: { event: string; data: unknown }) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  }
  for (const c of channels) bus.on(c, send)

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25_000)
  const cleanup = () => {
    clearInterval(heartbeat)
    for (const c of channels) bus.off(c, send)
    res.end()
  }
  req.on('close', cleanup)
  req.on('error', cleanup)
}
