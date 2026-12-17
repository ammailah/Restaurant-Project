import { Router } from 'express'
import type { PromoQuote } from '@saltline/shared'
import type { Db } from '../db/client'
import { priceCart } from '../lib/pricing'
import { rlPromo } from '../middleware/rateLimit'
import { validateBody } from '../middleware/validate'
import { ah } from '../middleware/errors'
import { promoQuoteSchema } from '@saltline/shared'

export default function promoRoutes(db: Db) {
  const r = Router()

  // Cart preview only — the order endpoint re-prices and is authoritative.
  r.post(
    '/promo/quote',
    rlPromo,
    validateBody(promoQuoteSchema),
    ah(async (req, res) => {
      const { code, items } = req.body as PromoQuote
      const priced = await priceCart(db, items, code)
      res.json({
        subtotalCents: priced.subtotalCents,
        discountCents: priced.discountCents,
        totalCents: priced.totalCents,
        promoCodeText: priced.promoCodeText,
      })
    }),
  )

  return r
}
