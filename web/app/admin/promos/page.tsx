'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api, ApiError } from '@/lib/api'
import { money } from '@/lib/format'

interface Promo {
  id: string
  code: string
  type: 'PERCENT' | 'FIXED'
  value: number
  description: string
  minOrderCents: number | null
  usageLimit: number | null
  usedCount: number
  expiresAt: string | null
  isActive: boolean
  showAsPopup: boolean
}

const blank = {
  code: '',
  type: 'PERCENT' as 'PERCENT' | 'FIXED',
  value: 10,
  description: '',
  minOrderCents: '' as string | number,
  usageLimit: '' as string | number,
  expiresAt: '',
  isActive: true,
  showAsPopup: false,
}

export default function AdminPromos() {
  const router = useRouter()
  const [promos, setPromos] = useState<Promo[]>([])
  const [form, setForm] = useState({ ...blank })
  const [editId, setEditId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setPromos((await api.get<{ promos: Promo[] }>('/admin/promos')).promos)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) router.replace('/admin')
    }
  }, [router])

  useEffect(() => {
    void reload()
  }, [reload])

  const guard = async (fn: () => Promise<unknown>) => {
    setError(null)
    try {
      await fn()
      await reload()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    }
  }

  const body = () => ({
    code: form.code,
    type: form.type,
    value: Number(form.value),
    description: form.description,
    minOrderCents: form.minOrderCents === '' ? null : Number(form.minOrderCents),
    usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit),
    expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
    isActive: form.isActive,
    showAsPopup: form.showAsPopup,
  })

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight">Promo codes</h1>
      {error && <p className="mt-4 rounded-xl bg-red-100 px-4 py-3 font-semibold text-red-800">{error}</p>}

      <form
        className="mt-6 rounded-2xl border border-slate-300 bg-white p-5"
        onSubmit={(e) => {
          e.preventDefault()
          void guard(async () => {
            if (editId) await api.patch(`/admin/promos/${editId}`, body())
            else await api.post('/admin/promos', body())
            setForm({ ...blank })
            setEditId(null)
          })
        }}
      >
        <h2 className="text-lg font-bold">{editId ? 'Edit promo' : 'New promo'}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1 font-semibold">
            Code
            <input className="admin-input" required maxLength={40} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Type
            <select className="admin-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'PERCENT' | 'FIXED' })}>
              <option value="PERCENT">Percent</option>
              <option value="FIXED">Fixed (cents)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Value
            <input className="admin-input" required type="number" min={1} value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Description
            <input className="admin-input" maxLength={140} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Min order (cents, blank = none)
            <input className="admin-input" type="number" min={0} value={form.minOrderCents} onChange={(e) => setForm({ ...form, minOrderCents: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Usage limit (blank = unlimited)
            <input className="admin-input" type="number" min={1} value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Expires (blank = never)
            <input className="admin-input" type="datetime-local" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Active
          </label>
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={form.showAsPopup} onChange={(e) => setForm({ ...form, showAsPopup: e.target.checked })} />
            Show as popup on the site
          </label>
        </div>
        <div className="mt-5 flex gap-2">
          <button type="submit" className="admin-btn bg-slate-900 text-white">
            {editId ? 'Save promo' : 'Create promo'}
          </button>
          {editId && (
            <button
              type="button"
              className="admin-btn border border-slate-300"
              onClick={() => {
                setEditId(null)
                setForm({ ...blank })
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <ul className="mt-8 flex flex-col gap-3">
        {promos.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-300 bg-white p-4">
            <div>
              <p className="text-lg font-extrabold">{p.code}</p>
              <p className="text-sm text-slate-500">
                {p.type === 'PERCENT' ? `${p.value}% off` : `${money(p.value)} off`}
                {p.minOrderCents ? ` · min ${money(p.minOrderCents)}` : ''} · used {p.usedCount}
                {p.usageLimit ? `/${p.usageLimit}` : ''}
                {p.expiresAt ? ` · expires ${new Date(p.expiresAt).toLocaleDateString('en-GB')}` : ''}
              </p>
            </div>
            {p.showAsPopup && (
              <span className="rounded-full bg-amber-200 px-3 py-1 text-sm font-semibold text-amber-950">Popup</span>
            )}
            <span className={`rounded-full px-3 py-1 text-sm font-semibold ${p.isActive ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-600'}`}>
              {p.isActive ? 'Active' : 'Deactivated'}
            </span>
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                className="rounded-full border border-slate-300 px-4 py-1.5 font-semibold"
                onClick={() => void guard(() => api.patch(`/admin/promos/${p.id}`, { isActive: !p.isActive }))}
              >
                {p.isActive ? 'Deactivate' : 'Activate'}
              </button>
              <button
                type="button"
                className="rounded-full border border-slate-300 px-4 py-1.5 font-semibold"
                onClick={() => {
                  setEditId(p.id)
                  setForm({
                    code: p.code,
                    type: p.type,
                    value: p.value,
                    description: p.description,
                    minOrderCents: p.minOrderCents ?? '',
                    usageLimit: p.usageLimit ?? '',
                    expiresAt: p.expiresAt ? new Date(p.expiresAt).toISOString().slice(0, 16) : '',
                    isActive: p.isActive,
                    showAsPopup: p.showAsPopup,
                  })
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="rounded-full border border-red-300 px-4 py-1.5 text-red-700"
                onClick={() => {
                  if (window.confirm(`Delete ${p.code}?`)) void guard(() => api.del(`/admin/promos/${p.id}`))
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
