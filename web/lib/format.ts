import { CURRENCY } from '@saltline/shared'

export const money = (cents: number) =>
  `${CURRENCY}${(cents / 100).toFixed(2).replace(/\.00$/, '')}`

export const clockTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export const dayTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
