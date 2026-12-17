import type { PromoQuote } from '@saltline/shared'
import { promoQuoteSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { body } from '@saltline/api/lib/errors'
import { priceCart } from '@saltline/api/lib/pricing'
import { route } from '@saltline/api/http'

// Cart preview only — the order endpoint re-prices and is authoritative.
export const POST = route({ key: 'promo', rl: [15, 600_000] }, async ({ req }) => {
  const { code, items } = await body(req, promoQuoteSchema)
  const priced = await priceCart(db, items, (code as PromoQuote['code']) || undefined)
  return {
    subtotalCents: priced.subtotalCents,
    discountCents: priced.discountCents,
    totalCents: priced.totalCents,
    promoCodeText: priced.promoCodeText,
  }
})
