import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import { env } from './env'
import { db } from './db/client'
import { errorHandler, notFound } from './middleware/errors'
import { rlGlobal } from './middleware/rateLimit'
import { requireAdmin, adminIpAllowlist } from './middleware/auth'
import { requireCsrf, setCsrfCookie } from './middleware/csrf'
import { sweepWindows } from './lib/orderState'
import { startRetentionJob } from './lib/retention'
import authRoutes from './routes/auth'
import menuRoutes from './routes/menu'
import verificationRoutes from './routes/verification'
import orderRoutes from './routes/orders'
import promoRoutes from './routes/promo'
import adminOrderRoutes from './routes/adminOrders'
import adminMenuRoutes from './routes/adminMenu'
import adminPromoRoutes from './routes/adminPromos'
import adminSettingsRoutes from './routes/adminSettings'
import uploadRoutes from './routes/uploads'

const app = express()
app.set('trust proxy', env.trustProxy)
app.disable('x-powered-by')

app.use(
  helmet({
    // The API serves JSON + images only. Strict CSP, HSTS, no inline anything.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        imgSrc: ["'self'"],
        formAction: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts: { maxAge: 63_072_000, includeSubDomains: true },
    crossOriginResourcePolicy: { policy: 'same-site' },
  }),
)
app.use(cors({ origin: env.webOrigins, credentials: true, methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'] }))
app.use(express.json({ limit: '256kb' }))

app.get('/api/csrf', setCsrfCookie)

// State-changing requests must pass double-submit CSRF + origin check.
app.use('/api', requireCsrf)
app.use('/api', rlGlobal)

// Admin API is behind auth by default — everything under /api/admin.
app.use('/api/admin', adminIpAllowlist, requireAdmin(db))

app.use('/api/auth', authRoutes(db))
app.use('/api', verificationRoutes(db))
app.use('/api', orderRoutes(db))
app.use('/api', promoRoutes(db))
app.use('/api', menuRoutes(db))
app.use('/api', adminOrderRoutes(db))
app.use('/api', adminMenuRoutes(db))
app.use('/api', adminPromoRoutes(db))
app.use('/api', adminSettingsRoutes(db))
app.use('/api', uploadRoutes())

app.use(notFound)
app.use(errorHandler)

void sweepWindows(db).catch((e) => console.error('window sweep failed:', e))
startRetentionJob(db)

app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`API listening on :${env.PORT}`)
})
