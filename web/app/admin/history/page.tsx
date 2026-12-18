'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { OrderStatus } from '@saltline/shared'
import { api, ApiError } from '@/lib/api'
import { dayTime, money } from '@/lib/format'
import StatusBadge from '@/components/StatusBadge'

interface HistoryOrder {
  id: string
  status: OrderStatus
  customerName: string | null
  customerPhone: string | null
  customerEmail: string | null
  createdAt: string
  totalCents: number
  promoCodeText: string | null
  cancelReason: string | null
}

export default function AdminHistory() {
  const router = useRouter()
  const [orders, setOrders] = useState<HistoryOrder[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const pageSize = 25

  const reload = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (status) params.set('status', status)
      if (from) params.set('from', new Date(from).toISOString())
      if (to) params.set('to', new Date(to).toISOString())
      params.set('page', String(page))
      const res = await api.get<{ orders: HistoryOrder[]; total: number }>(`/admin/orders/history?${params}`)
      setOrders(res.orders)
      setTotal(res.total)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.replace('/admin')
    }
  }, [router, q, status, from, to, page])

  useEffect(() => {
    void reload()
  }, [reload])

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Order history</h1>

      <form
        className="mt-6 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          setPage(1)
          void reload()
        }}
      >
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Search (name, phone, email, ref)
          <input className="admin-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Sara" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Status
          <select className="admin-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {(['RECEIVED', 'SEEN', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'] as const).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          From
          <input className="admin-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          To
          <input className="admin-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button type="submit" className="admin-btn admin-btn-primary">
          Filter
        </button>
      </form>

      <p className="mt-4 text-sm muted">{total} order{total === 1 ? '' : 's'}</p>

      <div className="mt-4 overflow-x-auto admin-panel">
        <table className="w-full min-w-[640px] text-left text-base">
          <thead>
            <tr className="border-b admin-line muted">
              <th className="p-3">Placed</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Contact</th>
              <th className="p-3">Status</th>
              <th className="p-3">Total</th>
              <th className="p-3">Notes</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b admin-line">
                <td className="p-3 whitespace-nowrap">{dayTime(o.createdAt)}</td>
                <td className="p-3">{o.customerName ?? <span className="muted">purged</span>}</td>
                <td className="p-3 link-sea">
                  {o.customerPhone ?? '-'}
                  {o.customerEmail ? <span className="block text-xs muted">{o.customerEmail}</span> : null}
                </td>
                <td className="p-3">
                  <StatusBadge status={o.status} />
                </td>
                <td className="p-3 font-semibold">
                  {money(o.totalCents)}
                  {o.promoCodeText && <span className="ml-1 text-xs text-green-t">({o.promoCodeText})</span>}
                </td>
                <td className="max-w-[260px] p-3 text-sm muted">{o.cancelReason ?? '-'}</td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center muted">
                  No orders match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <button type="button" className="admin-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          ← Prev
        </button>
        <span className="font-semibold">Page {page}</span>
        <button
          type="button"
          className="admin-btn"
          disabled={page * pageSize >= total}
          onClick={() => setPage((p) => p + 1)}
        >
          Next →
        </button>
      </div>
    </div>
  )
}
