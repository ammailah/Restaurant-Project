export const ORDER_STATUSES = [
  'RECEIVED',
  'SEEN',
  'PREPARING',
  'READY',
  'COMPLETED',
  'CANCELLED',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/** Customer cancel/edit window. Server owns the real timer. */
export const ORDER_WINDOW_MS = 30_000

export const OTP_TTL_MS = 10 * 60_000
export const OTP_MAX_ATTEMPTS = 5
export const OTP_MAX_PER_HOUR = 3

export const DEVICE_TTL_DAYS = 30

export const MAX_QTY_PER_ITEM = 20
export const MAX_DISTINCT_ITEMS = 20
export const MAX_OPTIONS_PER_ITEM = 12

export const CUSTOMER_POLL_MS = 10_000

export const CURRENCY = '$'

export const RESTAURANT_NAME = 'The Salt Line'
