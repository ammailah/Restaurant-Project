import type { OrderStatus } from './constants'

export interface MenuOption {
  id: string
  name: string
  priceDeltaCents: number
  isSoldOut: boolean
}

export interface MenuOptionGroup {
  id: string
  name: string
  selectType: 'SINGLE' | 'MULTIPLE'
  minSelect: number
  maxSelect: number
  options: MenuOption[]
}

export interface MenuItem {
  id: string
  name: string
  description: string
  priceCents: number
  imagePath: string | null
  isSoldOut: boolean
  optionGroups: MenuOptionGroup[]
}

export interface MenuCategory {
  id: string
  name: string
  items: MenuItem[]
}

export interface OrderLineOption {
  optionId: string | null
  optionGroupName: string
  optionName: string
  priceDeltaCents: number
}

export interface OrderLine {
  menuItemId: string | null
  itemName: string
  unitPriceCents: number
  quantity: number
  lineTotalCents: number
  options: OrderLineOption[]
}

export type WindowState = 'ACTIVE' | 'PAUSED' | 'LOCKED'

export interface OrderView {
  token: string
  status: OrderStatus
  windowState: WindowState
  windowRemainingMs: number
  prepMinutes: number | null
  cancelReason: string | null
  customerName: string | null
  createdAt: string
  subtotalCents: number
  discountCents: number
  totalCents: number
  promoCodeText: string | null
  lines: OrderLine[]
}

export interface PricedLine {
  menuItemId: string
  itemName: string
  unitPriceCents: number
  quantity: number
  lineTotalCents: number
  options: (OrderLineOption & { optionId: string })[]
}

export interface PricedCart {
  lines: PricedLine[]
  subtotalCents: number
  discountCents: number
  totalCents: number
  promoCodeId: string | null
  promoCodeText: string | null
}
