import { eq, sql } from 'drizzle-orm'
import type { OrderCreate } from '@saltline/shared'
import { ORDER_WINDOW_MS, orderCreateSchema } from '@saltline/shared'
import { db } from '@saltline/api/db/client'
import { orders, promoCodes, settings } from '@saltline/api/db/schema'
import { env } from '@saltline/api/env'
import { logAudit } from '@saltline/api/lib/audit'
import { verifiedEmailFor } from '@saltline/api/lib/devices'
import { ApiError, body } from '@saltline/api/lib/errors'
import { insertOrderLines } from '@saltline/api/lib/orderViews'
import { priceCart } from '@saltline/api/lib/pricing'
import { randomToken } from '@saltline/api/lib/tokens'
import { route } from '@saltline/api/http'

async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_ENABLED) return true
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: ip,
      }),
    })
    if (!r.ok) return false
    return ((await r.json()) as { success?: boolean }).success === true
  } catch {
    return false // fail closed
  }
}

export const POST = route({ key: 'order-create', rl: [5, 600_000] }, async ({ req, ip }) => {
  const data = await body(req, orderCreateSchema)
  const body_ = data as OrderCreate

  if (!(await verifyTurnstile(body_.turnstileToken, ip))) {
    throw new ApiError(400, 'BAD_TURNSTILE', 'Verification failed. Please try again.')
  }

  const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1)
  if (!s?.isOpen) throw new ApiError(409, 'RESTAURANT_CLOSED', 'We are resting right now.')
  if (s.isPaused) throw new ApiError(409, 'RESTAURANT_PAUSED', 'The kitchen is catching up.')

  // Blocked server-side until this email is verified on this device.
  if ((await verifiedEmailFor(db)) !== body_.contact.email) {
    throw new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email first.')
  }

  const priced = await priceCart(db, body_.items, body_.promoCode)
  const token = randomToken(16) // 128 bits — the order lives at an unguessable URL
  const [order] = await db
    .insert(orders)
    .values({
      token,
      customerName: body_.contact.name,
      customerPhone: body_.contact.phone,
      customerEmail: body_.contact.email,
      customerNotes: body_.notes,
      windowState: 'ACTIVE',
      windowDeadline: new Date(Date.now() + ORDER_WINDOW_MS),
      windowRemainingMs: ORDER_WINDOW_MS,
      subtotalCents: priced.subtotalCents,
      discountCents: priced.discountCents,
      totalCents: priced.totalCents,
      promoCodeId: priced.promoCodeId,
      promoCodeText: priced.promoCodeText,
    })
    .returning()
  await insertOrderLines(db, order.id, priced)

  if (priced.promoCodeId) {
    await db
      .update(promoCodes)
      .set({ usedCount: sql`${promoCodes.usedCount} + 1` })
      .where(eq(promoCodes.id, priced.promoCodeId))
  }
  await logAudit(db, { action: 'order.created', detail: { orderId: order.id }, ip })

  return new Response(JSON.stringify({ token: order.token }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  })
})
