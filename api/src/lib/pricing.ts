import { and, eq, inArray } from 'drizzle-orm'
import type { CartItem, PricedCart, PricedLine } from '@saltline/shared'
import { CURRENCY } from '@saltline/shared'
import type { Db } from '../db/client'
import { menuItemOptionGroups, menuItems, options, optionGroups, promoCodes } from '../db/schema'
import { ApiError } from '../middleware/errors'

/**
 * The single source of truth for money. The client never sends prices:
 * every line, option delta, discount and total is resolved from the DB here.
 */
export async function priceCart(
  db: Db,
  items: CartItem[],
  promoCodeRaw?: string,
): Promise<PricedCart> {
  const itemIds = [...new Set(items.map((i) => i.menuItemId))]
  const rows = await db
    .select()
    .from(menuItems)
    .where(inArray(menuItems.id, itemIds))
  const itemById = new Map(rows.map((r) => [r.id, r]))

  // Option groups + options for every requested item, one round trip.
  const links = await db
    .select()
    .from(menuItemOptionGroups)
    .where(inArray(menuItemOptionGroups.menuItemId, itemIds))
  const groupIds = [...new Set(links.map((l) => l.optionGroupId))]
  const groups = groupIds.length
    ? await db.select().from(optionGroups).where(inArray(optionGroups.id, groupIds))
    : []
  const opts = groupIds.length
    ? await db.select().from(options).where(inArray(options.optionGroupId, groupIds))
    : []
  const groupById = new Map(groups.map((g) => [g.id, g]))
  const optsByGroup = new Map<string, (typeof opts)[number][]>()
  for (const o of opts) {
    const list = optsByGroup.get(o.optionGroupId) ?? []
    list.push(o)
    optsByGroup.set(o.optionGroupId, list)
  }

  const allOptionIds = [...new Set(items.flatMap((i) => i.optionIds))]
  const optById = new Map(opts.filter((o) => allOptionIds.includes(o.id)).map((o) => [o.id, o]))

  const lines: PricedLine[] = []
  for (const cartItem of items) {
    const item = itemById.get(cartItem.menuItemId)
    if (!item) throw new ApiError(400, 'ITEM_UNAVAILABLE', 'An item in your order is unavailable.')
    if (item.isSoldOut) throw new ApiError(400, 'ITEM_SOLD_OUT', `${item.name} is sold out.`)

    const itemGroupIds = new Set(links.filter((l) => l.menuItemId === item.id).map((l) => l.optionGroupId))

    // Every chosen option must belong to one of this item's groups.
    const chosen = cartItem.optionIds.map((id) => {
      const o = optById.get(id)
      if (!o || !itemGroupIds.has(o.optionGroupId)) {
        throw new ApiError(400, 'INVALID_OPTION', 'Invalid option combination.')
      }
      if (o.isSoldOut) throw new ApiError(400, 'OPTION_SOLD_OUT', `An option for ${item.name} is sold out.`)
      return o
    })

    // Enforce min/max selection per group.
    for (const gid of itemGroupIds) {
      const g = groupById.get(gid)!
      const n = chosen.filter((o) => o.optionGroupId === gid).length
      if (n < g.minSelect) {
        throw new ApiError(400, 'OPTION_REQUIRED', `Choose an option for ${g.name} on ${item.name}.`)
      }
      if (n > g.maxSelect) {
        throw new ApiError(400, 'INVALID_OPTION', `Too many options selected for ${g.name}.`)
      }
    }

    const delta = chosen.reduce((s, o) => s + o.priceDeltaCents, 0)
    const unitPriceCents = item.priceCents + delta
    lines.push({
      menuItemId: item.id,
      itemName: item.name,
      unitPriceCents,
      quantity: cartItem.quantity,
      lineTotalCents: unitPriceCents * cartItem.quantity,
      options: chosen.map((o) => ({
        optionId: o.id,
        optionGroupName: groupById.get(o.optionGroupId)!.name,
        optionName: o.name,
        priceDeltaCents: o.priceDeltaCents,
      })),
    })
  }

  const subtotalCents = lines.reduce((s, l) => s + l.lineTotalCents, 0)

  let discountCents = 0
  let promoCodeId: string | null = null
  let promoCodeText: string | null = null
  if (promoCodeRaw) {
    const code = promoCodeRaw.toUpperCase()
    const [promo] = await db
      .select()
      .from(promoCodes)
      .where(eq(promoCodes.code, code))
      .limit(1)
    const invalid = new ApiError(400, 'PROMO_INVALID', "That promo code can't be used.")
    if (!promo || !promo.isActive) throw invalid
    if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) throw invalid
    if (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit) throw invalid
    if (promo.minOrderCents !== null && subtotalCents < promo.minOrderCents) {
      throw new ApiError(
        400,
        'PROMO_MIN_ORDER',
        `This code needs a minimum order of ${CURRENCY}${(promo.minOrderCents / 100).toFixed(2)}.`,
      )
    }
    discountCents =
      promo.type === 'PERCENT'
        ? Math.round((subtotalCents * promo.value) / 100)
        : Math.min(promo.value, subtotalCents)
    promoCodeId = promo.id
    promoCodeText = promo.code
  }

  return {
    lines,
    subtotalCents,
    discountCents,
    totalCents: subtotalCents - discountCents,
    promoCodeId,
    promoCodeText,
  }
}
