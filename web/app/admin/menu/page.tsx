'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api, ApiError } from '@/lib/api'
import { money } from '@/lib/format'

interface Cat {
  id: string
  name: string
  position: number
}
interface Item {
  id: string
  categoryId: string
  name: string
  description: string
  priceCents: number
  imagePath: string | null
  isSoldOut: boolean
  position: number
}
interface Group {
  id: string
  name: string
  selectType: 'SINGLE' | 'MULTIPLE'
  minSelect: number
  maxSelect: number
  options: { id: string; name: string; priceDeltaCents: number; isSoldOut: boolean }[]
}
interface MenuData {
  categories: Cat[]
  items: Item[]
  links: { menuItemId: string; optionGroupId: string }[]
  optionGroups: Group[]
}

const emptyItem = { name: '', description: '', priceCents: 0, categoryId: '' }

export default function AdminMenu() {
  const router = useRouter()
  const [data, setData] = useState<MenuData | null>(null)
  const [editItemId, setEditItemId] = useState<string | null>(null)
  const [itemForm, setItemForm] = useState({ ...emptyItem })
  const [itemGroups, setItemGroups] = useState<string[]>([])
  const [newCat, setNewCat] = useState('')
  const [newGroup, setNewGroup] = useState({ name: '', selectType: 'SINGLE', minSelect: 0, maxSelect: 1 })
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setData(await api.get<MenuData>('/admin/menu'))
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

  const startEditItem = (item: Item) => {
    setEditItemId(item.id)
    setItemForm({
      name: item.name,
      description: item.description,
      priceCents: item.priceCents,
      categoryId: item.categoryId,
    })
    setItemGroups(
      (data?.links ?? []).filter((l) => l.menuItemId === item.id).map((l) => l.optionGroupId),
    )
  }

  const saveItem = async () => {
    await guard(async () => {
      const body = {
        ...itemForm,
        priceCents: Math.round(Number(itemForm.priceCents)),
        optionGroupIds: itemGroups,
      }
      if (editItemId === 'new') await api.post('/admin/items', body)
      else await api.patch(`/admin/items/${editItemId}`, body)
      setEditItemId(null)
    })
  }

  const uploadImage = async (itemId: string, file: File) => {
    const body = new FormData()
    body.append('image', file)
    await guard(async () => {
      const headers: Record<string, string> = {}
      const res = await fetch('/api/csrf')
      headers['x-csrf-token'] = ((await res.json()) as { token: string }).token
      const up = await fetch(`/api/admin/items/${itemId}/image`, {
        method: 'POST',
        headers,
        body,
        credentials: 'same-origin',
      })
      if (!up.ok) {
        const data = (await up.json().catch(() => ({}))) as { error?: { message: string } }
        throw new ApiError(up.status, 'UPLOAD', data.error?.message ?? 'Upload failed.')
      }
    })
  }

  const move = (list: { id: string }[], id: string, dir: -1 | 1, path: string) => {
    const ids = list.map((x) => x.id)
    const i = ids.indexOf(id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    void guard(() => api.post(path, { ids }))
  }

  if (!data) return <p className="text-slate-500">Loading menu…</p>

  return (
    <div className="flex flex-col gap-10">
      {error && <p className="rounded-xl bg-red-100 px-4 py-3 font-semibold text-red-800">{error}</p>}

      {/* ── categories ─────────────────────────────────── */}
      <section>
        <h1 className="text-2xl font-extrabold tracking-tight">Categories</h1>
        <ul className="mt-4 flex flex-col gap-2">
          {data.categories.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-300 bg-white p-3">
              <input
                className="admin-input max-w-xs"
                defaultValue={c.name}
                onBlur={(e) =>
                  e.target.value !== c.name &&
                  void guard(() => api.patch(`/admin/categories/${c.id}`, { name: e.target.value }))
                }
              />
              <button type="button" className="rounded border border-slate-300 px-3 py-1.5" onClick={() => move(data.categories, c.id, -1, '/admin/categories/reorder')}>
                ↑
              </button>
              <button type="button" className="rounded border border-slate-300 px-3 py-1.5" onClick={() => move(data.categories, c.id, 1, '/admin/categories/reorder')}>
                ↓
              </button>
              <button
                type="button"
                className="ml-auto rounded border border-red-300 px-3 py-1.5 text-red-700"
                onClick={() => {
                  if (window.confirm(`Delete "${c.name}"?`)) void guard(() => api.del(`/admin/categories/${c.id}`))
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void guard(async () => {
              await api.post('/admin/categories', { name: newCat })
              setNewCat('')
            })
          }}
        >
          <input className="admin-input max-w-xs" placeholder="New category" required value={newCat} onChange={(e) => setNewCat(e.target.value)} />
          <button type="submit" className="admin-btn bg-slate-900 text-white">
            Add category
          </button>
        </form>
      </section>

      {/* ── items ──────────────────────────────────────── */}
      <section>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight">Items</h1>
          <button
            type="button"
            className="admin-btn bg-slate-900 text-white"
            onClick={() => {
              setEditItemId('new')
              setItemForm({ ...emptyItem, categoryId: data.categories[0]?.id ?? '' })
              setItemGroups([])
            }}
          >
            + Add item
          </button>
        </div>

        {editItemId && (
          <form
            className="mt-4 rounded-2xl border border-slate-300 bg-white p-5"
            onSubmit={(e) => {
              e.preventDefault()
              void saveItem()
            }}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="flex flex-col gap-1 font-semibold">
                Name
                <input className="admin-input" required maxLength={120} value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Price (cents)
                <input className="admin-input" required type="number" min={0} value={itemForm.priceCents} onChange={(e) => setItemForm({ ...itemForm, priceCents: Number(e.target.value) })} />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Category
                <select className="admin-input" value={itemForm.categoryId} onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}>
                  {data.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Description
                <input className="admin-input" maxLength={2000} value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} />
              </label>
            </div>
            <fieldset className="mt-4">
              <legend className="font-semibold">Option groups</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.optionGroups.map((g) => {
                  const on = itemGroups.includes(g.id)
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`rounded-full border px-4 py-2 font-semibold ${on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'}`}
                      onClick={() =>
                        setItemGroups((prev) => (on ? prev.filter((x) => x !== g.id) : [...prev, g.id]))
                      }
                    >
                      {g.name}
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <div className="mt-5 flex gap-2">
              <button type="submit" className="admin-btn bg-emerald-700 text-white">
                Save item
              </button>
              <button type="button" className="admin-btn border border-slate-300" onClick={() => setEditItemId(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {data.categories.map((c) => {
          const items = data.items.filter((i) => i.categoryId === c.id)
          if (!items.length) return null
          return (
            <div key={c.id} className="mt-6">
              <h2 className="text-lg font-bold text-slate-600">{c.name}</h2>
              <ul className="mt-2 flex flex-col gap-2">
                {items.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-300 bg-white p-3">
                    {item.imagePath ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/uploads/${item.imagePath}`} alt="" className="h-12 w-12 rounded-lg object-cover" />
                    ) : (
                      <div className="h-12 w-12 rounded-lg bg-slate-200" />
                    )}
                    <div>
                      <p className="font-bold">{item.name}</p>
                      <p className="text-sm text-slate-500">{money(item.priceCents)}</p>
                    </div>
                    <button
                      type="button"
                      className={`rounded-full px-3 py-1.5 text-sm font-semibold ${item.isSoldOut ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-900'}`}
                      onClick={() => void guard(() => api.post(`/admin/items/${item.id}/sold-out`, { isSoldOut: !item.isSoldOut }))}
                    >
                      {item.isSoldOut ? 'Sold out' : 'Available'}
                    </button>
                    <label className="rounded-full border border-slate-300 px-3 py-1.5 text-sm font-semibold">
                      Image
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) void uploadImage(item.id, f)
                        }}
                      />
                    </label>
                    <button type="button" className="rounded-full border border-slate-300 px-3 py-1.5 text-sm font-semibold" onClick={() => startEditItem(item)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="ml-auto rounded-full border border-red-300 px-3 py-1.5 text-sm text-red-700"
                      onClick={() => {
                        if (window.confirm(`Delete "${item.name}"?`)) void guard(() => api.del(`/admin/items/${item.id}`))
                      }}
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </section>

      {/* ── option groups ──────────────────────────────── */}
      <section>
        <h1 className="text-2xl font-extrabold tracking-tight">Option groups</h1>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {data.optionGroups.map((g) => (
            <div key={g.id} className="rounded-2xl border border-slate-300 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="admin-input max-w-[180px]"
                  defaultValue={g.name}
                  onBlur={(e) =>
                    e.target.value !== g.name &&
                    void guard(() => api.patch(`/admin/option-groups/${g.id}`, { name: e.target.value }))
                  }
                />
                <select
                  className="admin-input max-w-[130px]"
                  defaultValue={g.selectType}
                  onChange={(e) => void guard(() => api.patch(`/admin/option-groups/${g.id}`, { selectType: e.target.value }))}
                >
                  <option value="SINGLE">Single</option>
                  <option value="MULTIPLE">Multiple</option>
                </select>
                <button
                  type="button"
                  className="ml-auto rounded border border-red-300 px-3 py-1.5 text-red-700"
                  onClick={() => {
                    if (window.confirm(`Delete "${g.name}"?`)) void guard(() => api.del(`/admin/option-groups/${g.id}`))
                  }}
                >
                  Delete
                </button>
              </div>
              <ul className="mt-3 flex flex-col gap-2">
                {g.options.map((o) => (
                  <li key={o.id} className="flex items-center gap-2">
                    <input
                      className="admin-input max-w-[180px]"
                      defaultValue={o.name}
                      onBlur={(e) =>
                        e.target.value !== o.name &&
                        void guard(() => api.patch(`/admin/options/${o.id}`, { name: e.target.value }))
                      }
                    />
                    <input
                      className="admin-input max-w-[110px]"
                      type="number"
                      defaultValue={o.priceDeltaCents}
                      title="Price delta (cents)"
                      onBlur={(e) =>
                        Number(e.target.value) !== o.priceDeltaCents &&
                        void guard(() => api.patch(`/admin/options/${o.id}`, { priceDeltaCents: Number(e.target.value) }))
                      }
                    />
                    <button
                      type="button"
                      className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                      onClick={() => void guard(() => api.patch(`/admin/options/${o.id}`, { isSoldOut: !o.isSoldOut }))}
                    >
                      {o.isSoldOut ? 'Out' : 'In'}
                    </button>
                    <button
                      type="button"
                      className="ml-auto rounded border border-red-300 px-2.5 py-1.5 text-sm text-red-700"
                      onClick={() => void guard(() => api.del(`/admin/options/${o.id}`))}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              <AddOptionForm groupId={g.id} onAdded={reload} />
            </div>
          ))}
        </div>

        <form
          className="mt-6 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void guard(async () => {
              await api.post('/admin/option-groups', {
                name: newGroup.name,
                selectType: newGroup.selectType,
                minSelect: newGroup.minSelect,
                maxSelect: newGroup.maxSelect,
              })
              setNewGroup({ name: '', selectType: 'SINGLE', minSelect: 0, maxSelect: 1 })
            })
          }}
        >
          <label className="flex flex-col gap-1 font-semibold">
            New group
            <input className="admin-input" required placeholder="e.g. Size" value={newGroup.name} onChange={(e) => setNewGroup({ ...newGroup, name: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Type
            <select className="admin-input" value={newGroup.selectType} onChange={(e) => setNewGroup({ ...newGroup, selectType: e.target.value as 'SINGLE' | 'MULTIPLE' })}>
              <option value="SINGLE">Single</option>
              <option value="MULTIPLE">Multiple</option>
            </select>
          </label>
          <button type="submit" className="admin-btn bg-slate-900 text-white">
            Add group
          </button>
        </form>
      </section>
    </div>
  )
}

function AddOptionForm({ groupId, onAdded }: { groupId: string; onAdded: () => Promise<void> }) {
  const [name, setName] = useState('')
  const [delta, setDelta] = useState(0)
  return (
    <form
      className="mt-3 flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        void (async () => {
          await api.post(`/admin/option-groups/${groupId}/options`, {
            name,
            priceDeltaCents: delta,
            position: 0,
            isSoldOut: false,
          })
          setName('')
          setDelta(0)
          await onAdded()
        })()
      }}
    >
      <input className="admin-input max-w-[160px]" placeholder="New option" required value={name} onChange={(e) => setName(e.target.value)} />
      <input className="admin-input max-w-[100px]" type="number" title="Delta (cents)" value={delta} onChange={(e) => setDelta(Number(e.target.value))} />
      <button type="submit" className="rounded border border-slate-300 px-3 py-2 font-semibold">
        + Option
      </button>
    </form>
  )
}
