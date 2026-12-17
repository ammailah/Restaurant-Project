import { z } from 'zod'
import {
  MAX_DISTINCT_ITEMS,
  MAX_OPTIONS_PER_ITEM,
  MAX_QTY_PER_ITEM,
  ORDER_STATUSES,
} from './constants'

const id = z.string().uuid()

export const contactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number'),
  email: z.string().trim().toLowerCase().email().max(254),
})

const notes = z.string().trim().max(1000).default('')

export const cartItemSchema = z.object({
  menuItemId: id,
  quantity: z.number().int().min(1).max(MAX_QTY_PER_ITEM),
  optionIds: z.array(id).max(MAX_OPTIONS_PER_ITEM).default([]),
})

const cartItems = z.array(cartItemSchema).min(1).max(MAX_DISTINCT_ITEMS)

export const orderCreateSchema = z.object({
  items: cartItems,
  contact: contactSchema,
  notes,
  promoCode: z.string().trim().max(40).optional(),
  turnstileToken: z.string().min(1).max(2048),
  // Honeypot: humans leave this empty.
  website: z.literal('').optional(),
})

export const orderEditSchema = z.object({
  items: cartItems,
  notes,
})

export const verificationStartSchema = z.object({
  email: contactSchema.shape.email,
})

export const verificationVerifySchema = z.object({
  email: contactSchema.shape.email,
  code: z.string().regex(/^\d{6}$/),
})

export const orderTokenSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
})

export const orderParamsSchema = z.object({ id })

export const promoQuoteSchema = z.object({
  code: z.string().trim().min(1).max(40),
  items: cartItems,
})

// ── Admin ────────────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(256),
})

export const totpSchema = z.object({
  ticket: z.string().min(20).max(512),
  code: z.string().regex(/^\d{6}$/),
})

export const statusChangeSchema = z.object({
  status: z.enum(ORDER_STATUSES),
})

export const prepTimeSchema = z.object({
  prepMinutes: z.number().int().min(0).max(600),
})

export const adminCancelSchema = z.object({
  reason: z.string().trim().min(1).max(500),
})

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  position: z.number().int().min(0).max(10_000).optional(),
})

export const itemCreateSchema = z.object({
  categoryId: id,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).default(''),
  priceCents: z.number().int().min(0).max(10_000_000),
  isSoldOut: z.boolean().default(false),
  position: z.number().int().min(0).max(10_000).default(0),
  optionGroupIds: z.array(id).max(8).default([]),
})

export const itemUpdateSchema = itemCreateSchema.partial()

export const soldOutSchema = z.object({ isSoldOut: z.boolean() })

export const reorderSchema = z.object({
  ids: z.array(id).min(1).max(200),
})

export const optionGroupBase = z.object({
  name: z.string().trim().min(1).max(80),
  selectType: z.enum(['SINGLE', 'MULTIPLE']).default('SINGLE'),
  minSelect: z.number().int().min(0).max(10).default(0),
  maxSelect: z.number().int().min(1).max(10).default(1),
})
export const optionGroupSchema = optionGroupBase.refine((g) => g.maxSelect >= g.minSelect, {
  message: 'maxSelect must be >= minSelect',
})
export const optionGroupUpdateSchema = optionGroupBase
  .partial()
  .refine((g) => g.maxSelect === undefined || g.minSelect === undefined || g.maxSelect >= g.minSelect, {
    message: 'maxSelect must be >= minSelect',
  })

export const optionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  priceDeltaCents: z.number().int().min(-10_000).max(10_000).default(0),
  position: z.number().int().min(0).max(10_000).default(0),
  isSoldOut: z.boolean().default(false),
})

export const itemOptionGroupsSchema = z.object({
  optionGroupIds: z.array(id).max(8),
})

export const promoBase = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only'),
  type: z.enum(['PERCENT', 'FIXED']),
  value: z.number().int().min(1).max(10_000_000),
  description: z.string().trim().max(140).default(''),
  minOrderCents: z.number().int().min(0).max(10_000_000).nullable().default(null),
  usageLimit: z.number().int().min(1).max(1_000_000).nullable().default(null),
  expiresAt: z.string().datetime().nullable().default(null),
  isActive: z.boolean().default(true),
  showAsPopup: z.boolean().default(false),
})
const percentOk = (p: { type?: 'PERCENT' | 'FIXED'; value?: number }) =>
  p.type !== 'PERCENT' || p.value === undefined || p.value <= 100

export const promoSchema = promoBase.refine(percentOk, {
  message: 'Percent value must be 1–100',
  path: ['value'],
})

export const promoUpdateSchema = promoBase.partial().refine(percentOk, {
  message: 'Percent value must be 1–100',
  path: ['value'],
})

export const settingsSchema = z.object({
  isOpen: z.boolean(),
  isPaused: z.boolean(),
})

export const historyQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})

export type Contact = z.infer<typeof contactSchema>
export type CartItem = z.infer<typeof cartItemSchema>
export type OrderCreate = z.infer<typeof orderCreateSchema>
export type OrderEdit = z.infer<typeof orderEditSchema>
export type PromoQuote = z.infer<typeof promoQuoteSchema>
export type Login = z.infer<typeof loginSchema>
export type Totp = z.infer<typeof totpSchema>
export type StatusChange = z.infer<typeof statusChangeSchema>
export type PrepTime = z.infer<typeof prepTimeSchema>
export type AdminCancel = z.infer<typeof adminCancelSchema>
export type Category = z.infer<typeof categorySchema>
export type ItemCreate = z.infer<typeof itemCreateSchema>
export type ItemUpdate = z.infer<typeof itemUpdateSchema>
export type OptionGroup = z.infer<typeof optionGroupSchema>
export type Option = z.infer<typeof optionSchema>
export type Promo = z.infer<typeof promoSchema>
export type PromoUpdate = z.infer<typeof promoUpdateSchema>
export type Settings = z.infer<typeof settingsSchema>
export type HistoryQuery = z.infer<typeof historyQuerySchema>
