'use client'

import { useState } from 'react'
import type { MenuItem } from '@saltline/shared'
import { money } from '@/lib/format'
import ItemModal from './ItemModal'

export interface AddPayload {
  menuItemId: string
  name: string
  unitPriceCents: number
  quantity: number
  optionIds: string[]
  optionLabels: { groupName: string; optionName: string; priceDeltaCents: number }[]
}

// The one menu card used everywhere (public menu and order editing).
// Short and scannable: photo, name, price, one line, add button. Sizes and
// add-ons live in the product detail modal.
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
  const [open, setOpen] = useState(false)

  return (
    <>
      <article
        className={`group menu-card flex h-full flex-col ${compact ? 'menu-card-compact' : ''}`}
        onClick={() => setOpen(true)}
      >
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
              style={{ filter: 'var(--menu-filter)' }}
            />
            {item.isSoldOut && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/55">
                <span className="display text-2xl text-foam">Sold out</span>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-1 flex-col gap-1.5 px-2 pb-2 pt-3">
          <h3 className="display text-xl leading-snug">{item.name}</h3>
          {item.description && (
            <p className="clamp-1 text-sm" style={{ color: 'var(--c-ink-soft)' }}>
              {item.description}
            </p>
          )}
          <div className="mt-auto flex items-center gap-2.5 pt-2">
            <span className="price-pill">{money(item.priceCents)}</span>
            <button
              type="button"
              className="btn btn-primary flex-1"
              disabled={disabled || item.isSoldOut}
              onClick={(e) => {
                e.stopPropagation()
                setOpen(true)
              }}
            >
              <span aria-hidden="true" className="text-lg font-bold leading-none">
                +
              </span>
              {item.isSoldOut ? 'Sold out' : 'Add'}
            </button>
          </div>
        </div>
      </article>

      {open && (
        <ItemModal
          item={item}
          onAdd={onAdd}
          disabled={disabled}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
