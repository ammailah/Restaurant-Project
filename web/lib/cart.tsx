'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export interface CartLine {
  key: string
  menuItemId: string
  name: string
  unitPriceCents: number
  quantity: number
  optionIds: string[]
  optionLabels: { groupName: string; optionName: string; priceDeltaCents: number }[]
}

interface CartApi {
  lines: CartLine[]
  count: number
  subtotalCents: number
  add: (line: Omit<CartLine, 'key'>) => void
  setQty: (key: string, quantity: number) => void
  remove: (key: string) => void
  clear: () => void
}

const CartContext = createContext<CartApi | null>(null)
const STORAGE_KEY = 'saltline-cart'

const lineKey = (l: Omit<CartLine, 'key'>) =>
  `${l.menuItemId}:${[...l.optionIds].sort().join(',')}`

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) setLines(JSON.parse(raw) as CartLine[])
    } catch {
      /* corrupt cart — start fresh */
    }
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  }, [lines, loaded])

  const add = useCallback((line: Omit<CartLine, 'key'>) => {
    const key = lineKey(line)
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key)
      if (existing) {
        return prev.map((l) =>
          l.key === key ? { ...l, quantity: Math.min(20, l.quantity + line.quantity) } : l,
        )
      }
      return [...prev, { ...line, key }]
    })
  }, [])

  const setQty = useCallback((key: string, quantity: number) => {
    setLines((prev) =>
      quantity <= 0
        ? prev.filter((l) => l.key !== key)
        : prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(20, quantity) } : l)),
    )
  }, [])

  const remove = useCallback((key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key))
  }, [])

  const clear = useCallback(() => setLines([]), [])

  const value = useMemo<CartApi>(() => {
    const count = lines.reduce((n, l) => n + l.quantity, 0)
    const subtotalCents = lines.reduce((n, l) => n + l.unitPriceCents * l.quantity, 0)
    return { lines, count, subtotalCents, add, setQty, remove, clear }
  }, [lines, add, setQty, remove, clear])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
