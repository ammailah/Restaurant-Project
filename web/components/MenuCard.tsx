'use client'

import { useMemo, useState } from 'react'
import type { MenuItem } from '@saltline/shared'
import { MAX_QTY_PER_ITEM } from '@saltline/shared'
import { money } from '@/lib/format'

export interface AddPayload {
  menuItemId: string
  name: string
  unitPriceCents: number
  quantity: number
  optionIds: string[]
  optionLabels: { groupName: string; optionName: string; priceDeltaCents: number }[]
}

// The one menu card used everywhere (public menu and order editing).
// Product-card system: left-aligned text, no divider lines, meta row,
// big price, name below, full-width CTA with an icon.
export default function MenuCard({
  item,
  onAdd,
  disabled,
  compact = false,
}: {
  item: MenuItem
  onAdd: (payload: AddPayload) => void
  disabled?: boolean
  compact?: boolean
}) {
  const [selected, setSelected] = useState<Record<string, string[]>>({})
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)

  const unitPriceCents = useMemo(() => {
    let price = item.priceCents
    for (const g of item.optionGroups) {
      for (const id of selected[g.id] ?? []) {
        const opt = g.options.find((o) => o.id === id)
        if (opt) price += opt.priceDeltaCents
      }
    }
    return price
  }, [item, selected])

  const missingRequired = item.optionGroups.some(
    (g) => g.minSelect > 0 && (selected[g.id] ?? []).length < g.minSelect,
  )

  const toggle = (groupId: string, optionId: string, multi: boolean) => {
    setSelected((prev) => {
      const cur = prev[groupId] ?? []
      if (!multi) return { ...prev, [groupId]: cur[0] === optionId ? [] : [optionId] }
      return {
        ...prev,
        [groupId]: cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId],
      }
    })
  }

  const handleAdd = () => {
    const optionIds: string[] = []
    const optionLabels: AddPayload['optionLabels'] = []
    for (const g of item.optionGroups) {
      for (const id of selected[g.id] ?? []) {
        const opt = g.options.find((o) => o.id === id)
        if (opt) {
          optionIds.push(id)
          optionLabels.push({
            groupName: g.name,
            optionName: opt.name,
            priceDeltaCents: opt.priceDeltaCents,
          })
        }
      }
    }
    onAdd({
      menuItemId: item.id,
      name: item.name,
      unitPriceCents,
      quantity: qty,
      optionIds,
      optionLabels,
    })
    setQty(1)
    setAdded(true)
    setTimeout(() => setAdded(false), 1600)
  }

  return (
    <article className={`group flex flex-col ${compact ? '' : 'menu-card'}`}>
      {!compact && (
        <p className="menu-card-meta">
          <span className="dot" data-on={!item.isSoldOut} aria-hidden="true" />
          {item.isSoldOut ? 'Sold out' : 'Made to order'}
        </p>
      )}

      {item.imagePath && !compact && (
        <div className="menu-card-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.imagePath.startsWith('/') ? item.imagePath : `/api/uploads/${item.imagePath}`}
            alt={item.name}
            loading="lazy"
            width={640}
            height={480}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
            style={{ filter: 'var(--hero-filter)' }}
          />
          {item.isSoldOut && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/55">
              <span className="display text-2xl text-foam">Sold out</span>
            </div>
          )}
        </div>
      )}

      <div className={`flex flex-1 flex-col gap-2.5 ${compact ? 'p-2' : 'px-2 pb-2 pt-4'}`}>
        <div className="flex items-center justify-between gap-3">
          <p className="menu-card-price">{money(item.priceCents)}</p>
          <div
            className="flex items-center rounded-full"
            style={{ border: '1px solid var(--c-line)' }}
          >
            <button
              type="button"
              aria-label={`Decrease quantity of ${item.name}`}
              className="px-3 py-1.5 text-base font-semibold"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={item.isSoldOut}
            >
              −
            </button>
            <span className="w-7 text-center text-sm font-semibold" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              aria-label={`Increase quantity of ${item.name}`}
              className="px-3 py-1.5 text-base font-semibold"
              onClick={() => setQty((q) => Math.min(MAX_QTY_PER_ITEM, q + 1))}
              disabled={item.isSoldOut}
            >
              +
            </button>
          </div>
        </div>

        <h3 className="display text-2xl leading-tight">{item.name}</h3>
        {item.description && (
          <p className="text-sm leading-relaxed" style={{ color: 'var(--c-ink-soft)' }}>
            {item.description}
          </p>
        )}

        {item.optionGroups.map((g) => (
          <fieldset key={g.id} className="flex flex-col gap-1.5">
            <legend
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--c-ink-soft)' }}
            >
              {g.name}
              {g.minSelect > 0 && <span style={{ color: 'var(--c-coral)' }}> *</span>}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {g.options.map((o) => {
                const on = (selected[g.id] ?? []).includes(o.id)
                return (
                  <button
                    key={o.id}
                    type="button"
                    className="chip"
                    data-on={on}
                    aria-pressed={on}
                    disabled={o.isSoldOut || item.isSoldOut}
                    onClick={() => toggle(g.id, o.id, g.selectType === 'MULTIPLE')}
                  >
                    {o.name}
                    {o.priceDeltaCents !== 0 && (
                      <span className="ml-1 opacity-70">
                        {o.priceDeltaCents > 0 ? '+' : '−'}
                        {money(Math.abs(o.priceDeltaCents))}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </fieldset>
        ))}

        <button
          type="button"
          className="btn btn-primary mt-auto w-full"
          onClick={handleAdd}
          disabled={disabled || item.isSoldOut || missingRequired}
        >
          <span aria-hidden="true" className="text-lg font-bold leading-none">
            +
          </span>
          {item.isSoldOut ? 'Sold out' : added ? 'Added' : `Add · ${money(unitPriceCents * qty)}`}
        </button>
      </div>
    </article>
  )
}
