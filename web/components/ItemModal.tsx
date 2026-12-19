'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { MenuItem } from '@saltline/shared'
import { MAX_QTY_PER_ITEM } from '@saltline/shared'
import { money } from '@/lib/format'
import type { AddPayload } from './MenuCard'

// Product detail view: full description, option groups and quantity live here,
// never on the menu card itself.
export default function ItemModal({
  item,
  onAdd,
  disabled,
  onClose,
}: {
  item: MenuItem
  onAdd: (payload: AddPayload) => void
  disabled?: boolean
  onClose: () => void
}) {
  const [selected, setSelected] = useState<Record<string, string[]>>({})
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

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
    setAdded(true)
    setTimeout(onClose, 700)
  }

  return createPortal(
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          ×
        </button>

        {item.imagePath && (
          <div className="menu-card-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imagePath.startsWith('/') ? item.imagePath : `/api/uploads/${item.imagePath}`}
              alt={item.name}
              width={640}
              height={480}
              className="h-full w-full object-cover"
              style={{ filter: 'var(--menu-filter)' }}
            />
            {item.isSoldOut && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/55">
                <span className="display text-2xl text-foam">Sold out</span>
              </div>
            )}
          </div>
        )}

        <div className="modal-body">
          <div className="flex items-baseline justify-between gap-3 px-1 pt-3">
            <h2 className="display text-3xl leading-tight">{item.name}</h2>
            <p className="menu-card-price whitespace-nowrap">{money(item.priceCents)}</p>
          </div>
          {item.description && (
            <p
              className="px-1 pt-2 text-base leading-relaxed"
              style={{ color: 'var(--c-ink-soft)' }}
            >
              {item.description}
            </p>
          )}

          <div className="flex flex-col gap-4 px-1 pb-1 pt-4">
          {item.optionGroups.map((g) => (
            <fieldset key={g.id} className="flex flex-col gap-2">
              <legend
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--c-ink-soft)' }}
              >
                {g.name}
                {g.minSelect > 0 && <span style={{ color: 'var(--c-coral)' }}> *</span>}
              </legend>
              <div className="flex flex-wrap gap-2">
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

          <div className="flex items-center gap-3">
            <div
              className="flex items-center rounded-full"
              style={{ border: '1px solid var(--c-line)' }}
            >
              <button
                type="button"
                aria-label={`Decrease quantity of ${item.name}`}
                className="px-4 py-2 text-lg font-semibold"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={item.isSoldOut}
              >
                −
              </button>
              <span className="w-9 text-center font-semibold" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                aria-label={`Increase quantity of ${item.name}`}
                className="px-4 py-2 text-lg font-semibold"
                onClick={() => setQty((q) => Math.min(MAX_QTY_PER_ITEM, q + 1))}
                disabled={item.isSoldOut}
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={handleAdd}
              disabled={disabled || item.isSoldOut || missingRequired}
            >
              <span aria-hidden="true" className="text-lg font-bold leading-none">
                +
              </span>
              <span className="whitespace-nowrap">
                {item.isSoldOut ? 'Sold out' : added ? 'Added' : `Add · ${money(unitPriceCents * qty)}`}
              </span>
            </button>
          </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
