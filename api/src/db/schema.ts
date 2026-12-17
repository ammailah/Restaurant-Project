import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

const ts = (name: string) => timestamp(name, { withTimezone: true })
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' })

// ---------- enums ----------
export const orderStatus = pgEnum('order_status', [
  'RECEIVED',
  'SEEN',
  'PREPARING',
  'READY',
  'COMPLETED',
  'CANCELLED',
])
export const windowState = pgEnum('window_state', ['ACTIVE', 'PAUSED', 'LOCKED'])
export const promoType = pgEnum('promo_type', ['PERCENT', 'FIXED'])
export const selectType = pgEnum('select_type', ['SINGLE', 'MULTIPLE'])

// ---------- admin auth ----------
export const admin = pgTable('admin', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: varchar('username', { length: 64 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(), // argon2id
  totpSecret: text('totp_secret').notNull(), // base32, 2FA mandatory
  failedLoginCount: smallint('failed_login_count').notNull().default(0),
  lockedUntil: ts('locked_until'),
  createdAt: ts('created_at').notNull().defaultNow(),
})

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(), // sha256 of cookie token
    adminId: uuid('admin_id')
      .notNull()
      .references(() => admin.id, { onDelete: 'cascade' }),
    ip: text('ip'),
    createdAt: ts('created_at').notNull().defaultNow(),
    expiresAt: ts('expires_at').notNull(),
  },
  (t) => [index('sessions_expires_idx').on(t.expiresAt)],
)

// ---------- email verification ----------
export const otpCodes = pgTable(
  'otp_codes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    codeHash: varchar('code_hash', { length: 64 }).notNull(), // HMAC-SHA256(code, OTP_PEPPER)
    requestIp: text('request_ip').notNull(),
    attempts: smallint('attempts').notNull().default(0), // max 5
    consumedAt: ts('consumed_at'),
    createdAt: ts('created_at').notNull().defaultNow(),
    expiresAt: ts('expires_at').notNull(), // created + 10 min
  },
  (t) => [
    index('otp_email_created_idx').on(t.email, t.createdAt), // max 3/hour per email
    index('otp_ip_created_idx').on(t.requestIp, t.createdAt), // max 3/hour per IP
  ],
)

// Verified device: signed httpOnly cookie (token + HMAC) <-> sha256(token) here, 30 days.
export const verifiedDevices = pgTable('verified_devices', {
  id: uuid('id').primaryKey().defaultRandom(),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  email: text('email').notNull(), // verified for THIS email only
  createdAt: ts('created_at').notNull().defaultNow(),
  expiresAt: ts('expires_at').notNull(),
})

// ---------- menu ----------
export const categories = pgTable('categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 80 }).notNull(),
  position: integer('position').notNull().default(0),
})

export const menuItems = pgTable('menu_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  categoryId: uuid('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  name: varchar('name', { length: 120 }).notNull(),
  description: text('description').notNull().default(''),
  priceCents: integer('price_cents').notNull(),
  imagePath: text('image_path'), // `/menu/<file>` (static) or `<uuid>.jpg` (images table)
  isSoldOut: boolean('is_sold_out').notNull().default(false),
  position: integer('position').notNull().default(0),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

export const optionGroups = pgTable('option_groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 80 }).notNull(), // "Size", "Spice level"
  selectType: selectType('select_type').notNull().default('SINGLE'),
  minSelect: smallint('min_select').notNull().default(0),
  maxSelect: smallint('max_select').notNull().default(1),
})

export const options = pgTable('options', {
  id: uuid('id').primaryKey().defaultRandom(),
  optionGroupId: uuid('option_group_id')
    .notNull()
    .references(() => optionGroups.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 80 }).notNull(),
  priceDeltaCents: integer('price_delta_cents').notNull().default(0),
  position: integer('position').notNull().default(0),
  isSoldOut: boolean('is_sold_out').notNull().default(false),
})

export const menuItemOptionGroups = pgTable(
  'menu_item_option_groups',
  {
    menuItemId: uuid('menu_item_id')
      .notNull()
      .references(() => menuItems.id, { onDelete: 'cascade' }),
    optionGroupId: uuid('option_group_id')
      .notNull()
      .references(() => optionGroups.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.menuItemId, t.optionGroupId] })],
)

// ---------- promo codes ----------
export const promoCodes = pgTable('promo_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: varchar('code', { length: 40 }).notNull().unique(), // normalized uppercase
  type: promoType('type').notNull(),
  value: integer('value').notNull(), // PERCENT: 1-100 · FIXED: cents
  description: varchar('description', { length: 140 }).notNull().default(''),
  minOrderCents: integer('min_order_cents'), // null = no minimum
  usageLimit: integer('usage_limit'), // null = unlimited
  usedCount: integer('used_count').notNull().default(0),
  expiresAt: ts('expires_at'), // null = never
  isActive: boolean('is_active').notNull().default(true),
  showAsPopup: boolean('show_as_popup').notNull().default(false),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

// ---------- orders ----------
export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    token: varchar('token', { length: 44 }).notNull().unique(), // 128-bit random, never sequential

    // Nullable so the retention job can blank them; app requires them at creation.
    customerName: varchar('customer_name', { length: 120 }),
    customerPhone: varchar('customer_phone', { length: 32 }),
    customerEmail: text('customer_email'),
    customerNotes: text('customer_notes').notNull().default(''),
    status: orderStatus('status').notNull().default('RECEIVED'),

    // Cancel/edit window — server owns the timer, client countdown is display only.
    // ACTIVE: running, windowDeadline = end. PAUSED: editing, windowRemainingMs kept.
    // Edit confirmed -> ACTIVE + 30s again. Deadline passed -> LOCKED (lazily, on access).
    windowState: windowState('window_state').notNull().default('ACTIVE'),
    windowDeadline: ts('window_deadline').notNull(),
    windowRemainingMs: integer('window_remaining_ms').notNull().default(30000),

    // Pricing snapshot, all calculated server side
    subtotalCents: integer('subtotal_cents').notNull(),
    discountCents: integer('discount_cents').notNull().default(0),
    totalCents: integer('total_cents').notNull(),
    promoCodeId: uuid('promo_code_id').references(() => promoCodes.id, {
      onDelete: 'set null',
    }),
    promoCodeText: varchar('promo_code_text', { length: 40 }),

    prepMinutes: smallint('prep_minutes'), // admin estimate, live on customer page
    cancelReason: text('cancel_reason'), // required when admin cancels, shown to customer
    contactPurgedAt: ts('contact_purged_at'),

    createdAt: ts('created_at').notNull().defaultNow(),
    updatedAt: ts('updated_at').notNull().defaultNow(),
  },
  (t) => [
    index('orders_status_idx').on(t.status),
    index('orders_created_idx').on(t.createdAt),
    index('orders_window_idx').on(t.windowState, t.windowDeadline),
  ],
)

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    menuItemId: uuid('menu_item_id').references(() => menuItems.id, {
      onDelete: 'set null',
    }),
    itemName: varchar('item_name', { length: 120 }).notNull(), // snapshot
    unitPriceCents: integer('unit_price_cents').notNull(), // base + option deltas, snapshot
    quantity: smallint('quantity').notNull(),
    lineTotalCents: integer('line_total_cents').notNull(),
  },
  (t) => [index('order_items_order_idx').on(t.orderId)],
)

export const orderItemOptions = pgTable(
  'order_item_options',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    optionId: uuid('option_id').references(() => options.id, {
      onDelete: 'set null',
    }),
    optionGroupName: varchar('option_group_name', { length: 80 }).notNull(), // snapshot
    optionName: varchar('option_name', { length: 80 }).notNull(), // snapshot
    priceDeltaCents: integer('price_delta_cents').notNull(), // snapshot
  },
  (t) => [index('order_item_opts_idx').on(t.orderItemId)],
)

// ---------- restaurant state (singleton row id = 1) ----------
export const settings = pgTable('settings', {
  id: smallint('id').primaryKey().default(1),
  isOpen: boolean('is_open').notNull().default(false),
  isPaused: boolean('is_paused').notNull().default(false),
  updatedAt: ts('updated_at').notNull().defaultNow(),
})

// ---------- audit log ----------
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminId: uuid('admin_id').references(() => admin.id, {
      onDelete: 'set null',
    }),
    action: varchar('action', { length: 64 }).notNull(),
    detail: jsonb('detail').notNull().default({}), // ids / transitions only — never secrets or PII
    ip: text('ip').notNull(),
    createdAt: ts('created_at').notNull().defaultNow(),
  },
  (t) => [index('audit_created_idx').on(t.createdAt)],
)

// ---------- serverless support ----------
// Uploaded menu images as bytes: a lambda has no durable disk, and images must
// never live under a web root (SECURITY.md).
export const images = pgTable('images', {
  file: varchar('file', { length: 80 }).primaryKey(), // random <uuid>.jpg
  data: bytea('data').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
})

// DB-backed rate limiting — counts survive across serverless instances.
export const rateLimits = pgTable(
  'rate_limits',
  {
    key: varchar('key', { length: 160 }).primaryKey(), // tier + identity
    count: integer('count').notNull().default(1),
    resetAt: ts('reset_at').notNull(),
  },
  (t) => [index('rate_limits_reset_idx').on(t.resetAt)],
)
