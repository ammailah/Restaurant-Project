'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { OrderStatus } from '@saltline/shared'
import { api, ApiError } from '@/lib/api'
import { useOrderEvents } from '@/lib/useOrderEvents'
import { clockTime, money } from '@/lib/format'
import StatusBadge from '@/components/StatusBadge'

interface AdminOrder {
  id: string
  status: OrderStatus
  customerName: string | null
  customerPhone: string | null
  customerNotes: string
  createdAt: string
  subtotalCents: number
  discountCents: number
  totalCents: number
  promoCodeText: string | null
  prepMinutes: number | null
  cancelReason: string | null
  lines: {
    itemName: string
    quantity: number
    lineTotalCents: number
    options: { optionName: string }[]
  }[]
}

interface Settings {
  isOpen: boolean
  isPaused: boolean
}

const NEXT_ACTIONS: Partial<Record<OrderStatus, { to: OrderStatus; label: string; cls: string }[]>> = {
  RECEIVED: [
    { to: 'SEEN', label: 'Seen', cls: 'bg-sky-200 text-sky-950' },
    { to: 'PREPARING', label: 'Start preparing', cls: 'bg-amber-300 text-amber-950' },
    { to: 'READY', label: 'Ready', cls: 'bg-green-600 text-white' },
  ],
  SEEN: [
    { to: 'PREPARING', label: 'Start preparing', cls: 'bg-amber-300 text-amber-950' },
    { to: 'READY', label: 'Ready', cls: 'bg-green-600 text-white' },
  ],
  PREPARING: [{ to: 'READY', label: 'Ready for pickup', cls: 'bg-green-600 text-white' }],
  READY: [{ to: 'COMPLETED', label: 'Picked up', cls: 'bg-slate-900 text-white' }],
}

export default function AdminOrders() {
  const router = useRouter()
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [settings, setSettings] = useState<Settings | null>(null)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set())
  const seenIds = useRef<Set<string>>(new Set())
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const reload = useCallback(async () => {
    try {
      const [list, s] = await Promise.all([
        api.get<{ orders: AdminOrder[] }>('/admin/orders'),
        api.get<Settings>('/admin/settings'),
      ])
      setOrders(list.orders)
      setSettings(s)

      // New orders: sound + visual alert.
      const fresh = list.orders.filter((o) => !seenIds.current.has(o.id))
      if (seenIds.current.size > 0 && fresh.length > 0) {
        void audioRef.current?.play().catch(() => {})
        setFlashIds(new Set(fresh.map((o) => o.id)))
        setTimeout(() => setFlashIds(new Set()), 4000)
      }
      list.orders.forEach((o) => seenIds.current.add(o.id))
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.replace('/admin')
    }
  }, [router])

  useEffect(() => {
    audioRef.current = new Audio('/alert.wav')
    void reload()
  }, [reload])

  useOrderEvents('/admin/orders/events', () => void reload(), 5000, '/admin/orders')

  const setStatus = async (id: string, status: OrderStatus) => {
    await api.post(`/admin/orders/${id}/status`, { status }).catch(() => {})
    await reload()
  }

  const setPrep = async (id: string, prepMinutes: number) => {
    await api.post(`/admin/orders/${id}/prep`, { prepMinutes }).catch(() => {})
    await reload()
  }

  const submitCancel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cancelId) return
    await api
      .post(`/admin/orders/${cancelId}/cancel`, { reason: cancelReason })
      .catch(() => {})
    setCancelId(null)
    setCancelReason('')
    await reload()
  }

  const toggleSetting = async (patch: Partial<Settings>) => {
    if (!settings) return
    const next = { ...settings, ...patch }
    setSettings(next)
    await api.post('/admin/settings', next).catch(() => void reload())
  }

  return (
    <div>
      {/* open / closed / paused */}
      <div className="mb-8 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-300 bg-white p-5">
        <div className="mr-4">
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Restaurant</p>
          <p className="text-2xl font-extrabold">
            {!settings ? '…' : settings.isOpen ? 'Open for orders' : 'Closed'}
            {settings?.isPaused ? ' · Paused' : ''}
          </p>
        </div>
        <button
          type="button"
          className={`admin-btn ${settings?.isOpen ? 'bg-emerald-700 text-white' : 'bg-slate-900 text-white'}`}
          onClick={() => toggleSetting({ isOpen: !settings?.isOpen })}
        >
          {settings?.isOpen ? 'Close for the night' : 'Open for orders'}
        </button>
        <button
          type="button"
          className={`admin-btn ${settings?.isPaused ? 'bg-orange-600 text-white' : 'bg-amber-300 text-amber-950'}`}
          onClick={() => toggleSetting({ isPaused: !settings?.isPaused })}
          disabled={!settings?.isOpen}
        >
          {settings?.isPaused ? 'Resume ordering' : 'Pause (kitchen busy)'}
        </button>
        <a href="/" target="_blank" rel="noreferrer" className="ml-auto text-sm underline">
          View public site
        </a>
      </div>

      <h1 className="text-2xl font-extrabold tracking-tight">
        Live orders <span className="text-slate-500">({orders.length})</span>
      </h1>

      {orders.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          Nothing on the board. New orders appear here the moment their 30-second change window
          closes.
        </p>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {orders.map((o) => (
            <article
              key={o.id}
              className={`rounded-2xl border bg-white p-5 transition-colors ${
                flashIds.has(o.id) ? 'border-amber-500 bg-amber-50' : 'border-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={o.status} />
                <p className="text-lg font-extrabold">{o.customerName ?? 'Customer'}</p>
                <a href={`tel:${o.customerPhone ?? ''}`} className="text-base text-sky-800 underline">
                  {o.customerPhone ?? '—'}
                </a>
                <p className="ml-auto text-sm text-slate-500">at {clockTime(o.createdAt)}</p>
              </div>

              <ul className="mt-4 flex flex-col gap-1.5">
                {o.lines.map((l, i) => (
                  <li key={i} className="flex justify-between gap-3 text-base">
                    <span>
                      <strong>{l.quantity}×</strong> {l.itemName}
                      {l.options.length > 0 && (
                        <span className="text-slate-500"> ({l.options.map((op) => op.optionName).join(', ')})</span>
                      )}
                    </span>
                    <span className="tabular-nums">{money(l.lineTotalCents)}</span>
                  </li>
                ))}
              </ul>

              {o.customerNotes && (
                <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-base">
                  <strong>Note:</strong> {o.customerNotes}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2 text-base">
                {o.discountCents > 0 && (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-900">
                    {o.promoCodeText} · −{money(o.discountCents)}
                  </span>
                )}
                <span className="ml-auto text-xl font-extrabold">{money(o.totalCents)}</span>
              </div>

              {/* prep time */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-500">Prep time</span>
                {[15, 20, 30, 45].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`rounded-full border px-3 py-1.5 text-base font-semibold ${
                      o.prepMinutes === m ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'
                    }`}
                    onClick={() => void setPrep(o.id, m)}
                  >
                    {m} min
                  </button>
                ))}
                {o.prepMinutes !== null && ![15, 20, 30, 45].includes(o.prepMinutes) && (
                  <span className="rounded-full border border-slate-900 px-3 py-1.5 font-semibold">
                    {o.prepMinutes} min
                  </span>
                )}
              </div>

              {/* status actions */}
              <div className="mt-4 flex flex-wrap gap-2">
                {(NEXT_ACTIONS[o.status] ?? []).map((a) => (
                  <button
                    key={a.to}
                    type="button"
                    className={`admin-btn text-lg ${a.cls}`}
                    onClick={() => void setStatus(o.id, a.to)}
                  >
                    {a.label}
                  </button>
                ))}
                {o.status !== 'COMPLETED' && o.status !== 'CANCELLED' && (
                  <button
                    type="button"
                    className="admin-btn border-2 border-red-700 text-lg text-red-800"
                    onClick={() => {
                      setCancelId(o.id)
                      setCancelReason('')
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>

              {cancelId === o.id && (
                <form onSubmit={submitCancel} className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4">
                  <label className="flex flex-col gap-2 font-semibold">
                    Reason (the customer will see this)
                    <input
                      className="admin-input"
                      required
                      maxLength={500}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="e.g. fryer is down, sorry"
                    />
                  </label>
                  <div className="mt-3 flex gap-2">
                    <button type="submit" className="admin-btn bg-red-700 text-white">
                      Confirm cancel
                    </button>
                    <button type="button" className="admin-btn border border-slate-300" onClick={() => setCancelId(null)}>
                      Keep order
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
