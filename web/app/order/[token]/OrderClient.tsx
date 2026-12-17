'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { MenuCategory, OrderView } from '@saltline/shared'
import { RESTAURANT_NAME } from '@saltline/shared'
import { api, ApiError } from '@/lib/api'
import { useOrderEvents } from '@/lib/useOrderEvents'
import { clockTime, money } from '@/lib/format'
import StatusBadge from '@/components/StatusBadge'
import MenuCard, { type AddPayload } from '@/components/MenuCard'

interface EditLine {
  key: string
  menuItemId: string
  name: string
  unitPriceCents: number
  quantity: number
  optionIds: string[]
  unavailable?: boolean
}

export default function OrderClient({ token }: { token: string }) {
  const [order, setOrder] = useState<OrderView | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editLines, setEditLines] = useState<EditLine[]>([])
  const [editNotes, setEditNotes] = useState('')
  const [menu, setMenu] = useState<MenuCategory[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [promoDropped, setPromoDropped] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setOrder(await api.get<OrderView>(`/orders/${token}`))
    } catch {
      setNotFound(true)
    }
  }, [token])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Live updates: SSE with a 10s polling fallback (inside the hook).
  useOrderEvents(notFound ? null : `/api/orders/${token}`, (event, data) => {
    const d = data as Partial<OrderView> & { prepMinutes?: number | null }
    if (event === 'snapshot') {
      setOrder(d as OrderView)
      setNotFound(false)
    } else if (event === 'status') {
      setOrder((o) => (o ? { ...o, status: d.status!, cancelReason: d.cancelReason ?? o.cancelReason } : o))
    } else if (event === 'prep') {
      setOrder((o) => (o ? { ...o, prepMinutes: d.prepMinutes ?? null } : o))
    } else if (event === 'lock' || event === 'edit') {
      void refresh()
    }
  })

  // Display-only countdown; the server owns the real timer.
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])

  // Track when the view arrived and decrement from there (display only).
  const [base, setBase] = useState<{ at: number; ms: number; state: string } | null>(null)
  useEffect(() => {
    if (order) setBase({ at: Date.now(), ms: order.windowRemainingMs, state: order.windowState })
  }, [order?.windowRemainingMs, order?.windowState, order?.token])
  const displayRemaining = useMemo(() => {
    void tick
    if (!base) return 0
    if (base.state === 'LOCKED') return 0
    if (base.state === 'PAUSED') return base.ms
    return Math.max(0, base.ms - (Date.now() - base.at))
  }, [base, tick])

  const canChange = order !== null && order.windowState !== 'LOCKED' &&
    order.status !== 'CANCELLED' && order.status !== 'COMPLETED'

  const startEdit = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await api.post<{ windowState: string; windowRemainingMs: number }>(
        `/orders/${token}/edit/start`,
      )
      setOrder((o) => (o ? { ...o, windowState: 'PAUSED', windowRemainingMs: res.windowRemainingMs } : o))
      const lines: EditLine[] = (order?.lines ?? [])
        .filter((l) => l.menuItemId)
        .map((l, i) => ({
          key: `${l.menuItemId}-${i}`,
          menuItemId: l.menuItemId!,
          name: l.itemName,
          unitPriceCents: l.unitPriceCents,
          quantity: l.quantity,
          optionIds: l.options.map((o) => o.optionId!).filter(Boolean),
        }))
      setEditLines(lines)
      setEditNotes('')
      setEditing(true)
      if (!menu.length) {
        setMenu((await api.get<{ categories: MenuCategory[] }>('/menu')).categories)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
      if (err instanceof ApiError && err.code === 'WINDOW_CLOSED') void refresh()
    } finally {
      setBusy(false)
    }
  }

  const confirmEdit = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await api.post<OrderView & { promoDropped: boolean }>(`/orders/${token}/edit`, {
        items: editLines.map((l) => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          optionIds: l.optionIds,
        })),
        notes: editNotes,
      })
      const { promoDropped: dropped, ...view } = res
      setOrder(view)
      setPromoDropped(dropped)
      setEditing(false)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
      if (err instanceof ApiError && err.code === 'WINDOW_CLOSED') {
        setEditing(false)
        void refresh()
      }
    } finally {
      setBusy(false)
    }
  }

  const cancelOrder = async () => {
    if (!window.confirm('Cancel this order? The kitchen will not start cooking it.')) return
    setBusy(true)
    setError(null)
    try {
      await api.post(`/orders/${token}/cancel`)
      await refresh()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
      if (err instanceof ApiError && err.code === 'WINDOW_CLOSED') void refresh()
    } finally {
      setBusy(false)
    }
  }

  const onAddFromMenu = (payload: AddPayload) => {
    setEditLines((prev) => {
      const key = `${payload.menuItemId}:${[...payload.optionIds].sort().join(',')}`
      const existing = prev.find((l) => l.key === key)
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(20, l.quantity + payload.quantity) } : l))
      }
      return [
        ...prev,
        {
          key,
          menuItemId: payload.menuItemId,
          name: payload.name,
          unitPriceCents: payload.unitPriceCents,
          quantity: payload.quantity,
          optionIds: payload.optionIds,
        },
      ]
    })
  }

  if (notFound) {
    return (
      <main className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="display text-5xl">We can&apos;t find that order.</h1>
        <p className="mt-4" style={{ color: 'var(--c-ink-soft)' }}>
          The link may be incomplete. Check your email for the full link, or call the counter.
        </p>
        <a href="/" className="btn btn-primary mt-8">
          Back to {RESTAURANT_NAME}
        </a>
      </main>
    )
  }

  if (!order) {
    return (
      <main className="mx-auto max-w-xl px-5 py-24 text-center">
        <p style={{ color: 'var(--c-ink-soft)' }}>Loading your order…</p>
      </main>
    )
  }

  const total = order.totalCents

  return (
    <main className="mx-auto max-w-[900px] px-5 py-12 md:py-16">
      <p className="kicker">{RESTAURANT_NAME} · pickup</p>
      <h1 className="display mt-3 text-5xl md:text-7xl">
        {order.status === 'CANCELLED'
          ? 'Order cancelled.'
          : order.status === 'COMPLETED'
            ? 'Enjoy!'
            : 'Your order is in.'}
      </h1>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <StatusBadge status={order.status} />
        <span className="text-sm" style={{ color: 'var(--c-ink-soft)' }}>
          Placed at {clockTime(order.createdAt)}
        </span>
        {order.prepMinutes !== null && order.status !== 'CANCELLED' && (
          <span className="text-sm font-semibold">
            Ready in about {order.prepMinutes} min
          </span>
        )}
      </div>

      {order.status === 'CANCELLED' && order.cancelReason && (
        <div className="card mt-6 p-5" style={{ borderColor: 'var(--c-coral)' }}>
          <p className="font-semibold">Why: {order.cancelReason}</p>
        </div>
      )}

      {/* cancel / edit window */}
      {canChange && (
        <div className="card mt-6 flex flex-wrap items-center gap-4 p-5">
          {order.windowState === 'PAUSED' || editing ? (
            <p className="text-sm">
              <strong>Timer paused</strong> while you edit — confirm to restart the 30 second
              window.
            </p>
          ) : (
            <p className="text-sm">
              You can still change this order —{' '}
              <strong className="tabular-nums">{Math.ceil(displayRemaining / 1000)}s</strong> left.
            </p>
          )}
          {!editing ? (
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-sea" onClick={startEdit} disabled={busy}>
                Edit order
              </button>
              <button type="button" className="btn btn-ghost" onClick={cancelOrder} disabled={busy}>
                Cancel order
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-primary" onClick={confirmEdit} disabled={busy || editLines.length === 0}>
                {busy ? 'Saving…' : 'Confirm changes (30s window restarts)'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => setEditing(false)}
              >
                Keep as is
              </button>
            </div>
          )}
        </div>
      )}
      {!canChange && order.windowState === 'LOCKED' && order.status !== 'CANCELLED' && order.status !== 'COMPLETED' && (
        <p className="mt-4 text-sm" style={{ color: 'var(--c-ink-soft)' }}>
          This order is locked in with the kitchen now.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 font-semibold" style={{ color: 'var(--c-coral)' }}>
          {error}
        </p>
      )}
      {promoDropped && (
        <p className="mt-4 text-sm" style={{ color: 'var(--c-coral)' }}>
          Your promo code no longer applies and was removed from this order.
        </p>
      )}

      {/* order lines */}
      <section className="mt-10">
        <h2 className="display text-3xl">What you ordered</h2>
        <ul className="mt-5 flex flex-col gap-4">
          {(editing
            ? editLines.map((l) => ({
                key: l.key,
                name: l.name,
                quantity: l.quantity,
                lineTotalCents: l.unitPriceCents * l.quantity,
                optionNames: [] as string[],
              }))
            : order.lines.map((l, i) => ({
                key: `o${i}`,
                name: l.itemName,
                quantity: l.quantity,
                lineTotalCents: l.lineTotalCents,
                optionNames: l.options.map((o) => o.optionName),
              }))
          ).map((line) => (
            <li key={line.key} className="flex items-baseline justify-between gap-4 border-b pb-3" style={{ borderColor: 'var(--c-line)' }}>
              <div>
                <p className="font-semibold">
                  {line.quantity}× {line.name}
                </p>
                {line.optionNames.length > 0 && (
                  <p className="text-xs opacity-60">{line.optionNames.join(' · ')}</p>
                )}
                {editing && (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex items-center rounded-full border" style={{ borderColor: 'var(--c-line)' }}>
                      <button
                        type="button"
                        aria-label="Decrease"
                        className="px-2.5 py-1"
                        onClick={() =>
                          setEditLines((prev) =>
                            prev.flatMap((el) =>
                              el.key === line.key
                                ? el.quantity <= 1
                                  ? []
                                  : [{ ...el, quantity: el.quantity - 1 }]
                                : [el],
                            ),
                          )
                        }
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-sm">{line.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase"
                        className="px-2.5 py-1"
                        onClick={() =>
                          setEditLines((prev) =>
                            prev.map((el) =>
                              el.key === line.key ? { ...el, quantity: Math.min(20, el.quantity + 1) } : el,
                            ),
                          )
                        }
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="text-xs underline opacity-70"
                      onClick={() => setEditLines((prev) => prev.filter((el) => el.key !== line.key))}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
              <span className="font-semibold">{money(line.lineTotalCents)}</span>
            </li>
          ))}
        </ul>

        {editing && (
          <div className="mt-8">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Notes for the kitchen
              <textarea
                className="field"
                rows={2}
                maxLength={1000}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </label>
            <h3 className="display mt-8 text-2xl">Add something else</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {menu.flatMap((c) => c.items).slice(0, 6).map((item) => (
                <MenuCard key={item.id} item={item} onAdd={onAddFromMenu} compact />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* totals */}
      {!editing && (
        <section className="card mt-10 p-6">
          <div className="flex justify-between text-sm">
            <span>Subtotal</span>
            <span>{money(order.subtotalCents)}</span>
          </div>
          {order.discountCents > 0 && (
            <div className="mt-2 flex justify-between text-sm" style={{ color: 'var(--c-coral)' }}>
              <span>Discount{order.promoCodeText ? ` (${order.promoCodeText})` : ''}</span>
              <span>−{money(order.discountCents)}</span>
            </div>
          )}
          <div className="mt-3 flex justify-between text-lg font-semibold">
            <span>Total (cash at pickup)</span>
            <span>{money(total)}</span>
          </div>
        </section>
      )}

      <p className="mt-10 text-xs" style={{ color: 'var(--c-ink-soft)' }}>
        This link is saved in this browser — keep it if you want to come back. One page per
        order, we don&apos;t keep order history.
      </p>
    </main>
  )
}
