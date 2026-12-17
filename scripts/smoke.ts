// E2E smoke for the Vercel-native port (delete after use). Run: npx tsx api/_smoke.ts
const BASE = 'http://127.0.0.1:3000'

function jar() {
  const cookies = new Map()
  return {
    csrf: '',
    header() {
      return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ')
    },
    absorb(res) {
      const set = res.headers.getSetCookie?.() ?? []
      for (const s of set) {
        const [pair] = s.split(';')
        const i = pair.indexOf('=')
        cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim())
      }
    },
    get(n) {
      return cookies.get(n)
    },
  }
}

async function call(j, method, path, body, extraHeaders = {}, noCsrf = false) {
  const headers = { ...extraHeaders }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET' && !noCsrf && !headers['x-csrf-token']) {
    if (!j.csrf) {
      const res = await fetch(BASE + '/api/csrf')
      j.absorb(res)
      j.csrf = (await res.json()).token
    }
    headers['x-csrf-token'] = j.csrf
  }
  const c = j.header()
  if (c) headers['Cookie'] = c
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  j.absorb(res)
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

// TOTP (RFC 6238, SHA-1, 30s, 6 digits) for the login step.
const crypto = require('crypto')
function totp(secret) {
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let value = 0
  const out = []
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch)
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  const counter = Math.floor(Date.now() / 1000 / 30)
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(counter))
  const digest = crypto.createHmac('sha1', Buffer.from(out)).update(msg).digest()
  const off = digest[digest.length - 1] & 0x0f
  const code =
    (((digest[off] & 0x7f) << 24) | (digest[off + 1] << 16) | (digest[off + 2] << 8) | digest[off + 3]) %
    1_000_000
  return code.toString().padStart(6, '0')
}

let passed = 0
function ok(name, cond, detail = '') {
  if (cond) {
    passed++
    console.log(`  ✓ ${name}`)
  } else {
    console.log(`  ✗ ${name} ${detail}`)
    process.exit(1)
  }
}

async function main() {
  const web = jar() // admin browser
  const cust = jar() // customer browser

  console.log('— first-run setup —')
  let r = await call(web, 'GET', '/api/setup')
  ok('GET /api/setup → needsSetup true', r.data.needsSetup === true, JSON.stringify(r.data))
  r = await call(web, 'POST', '/api/setup', { password: 'smoke-password-12345' })
  ok('POST /api/setup → account + totpUri', r.status === 200 && !!r.data.totpUri, JSON.stringify(r.data))
  const secret = new URL(r.data.totpUri).searchParams.get('secret')!
  const username = r.data.username
  r = await call(web, 'GET', '/api/setup')
  ok('setup now closed', r.data.needsSetup === false)

  console.log('— menu + state + csrf —')
  r = await call(web, 'GET', '/api/menu')
  const items = r.data.categories.flatMap((c) => c.items)
  ok('GET /api/menu → 4 categories / 12 items', r.data.categories.length === 4 && items.length === 12)
  r = await call(web, 'GET', '/api/state')
  ok('GET /api/state → open', r.data.isOpen === true)
  const before = r
  r = await call(web, 'POST', '/api/admin/settings', { isOpen: true, isPaused: false }, {}, true)
  ok('POST without CSRF token rejected', r.status === 403, `got ${r.status}`)

  console.log('— admin login (password + TOTP) —')
  r = await call(web, 'GET', '/api/csrf')
  const csrf = r.data.token
  ok('GET /api/csrf → token', typeof csrf === 'string' && csrf.length > 10)
  const ch = { 'x-csrf-token': csrf }
  r = await call(web, 'POST', '/api/auth/login', { username, password: 'wrong-password-x' }, ch)
  ok('wrong password → generic 401', r.status === 401 && r.data.error.code === 'BAD_CREDENTIALS')
  r = await call(web, 'POST', '/api/auth/login', { username, password: 'smoke-password-12345' }, ch)
  ok('password step → ticket', r.status === 200 && !!r.data.ticket, JSON.stringify(r.data))
  r = await call(web, 'POST', '/api/auth/login/totp', { ticket: r.data.ticket, code: totp(secret) }, ch)
  ok('TOTP step → session cookie', r.status === 200 && !!web.get('sid'), JSON.stringify(r.data))
  r = await call(web, 'GET', '/api/auth/me')
  ok('GET /api/auth/me', r.data.username === username)
  r = await call(web, 'GET', '/api/admin/orders')
  ok('admin live board empty', r.data.orders.length === 0)

  console.log('— email verification (mail sink) —')
  const email = 'smoke@test.local'
  r = await call(cust, 'POST', '/api/verification/start', { email })
  ok('verification/start → code sent', r.status === 200 && r.data.verified === false, JSON.stringify(r.data))
  const fs = require('fs')
  const mailLog = fs.readFileSync('.mail-log', 'utf8')
  const code = [...mailLog.matchAll(/Your verification code is (\d{6})/g)].pop()![1]
  ok('OTP code found in mail log', /^\d{6}$/.test(code))
  r = await call(cust, 'POST', '/api/verification/verify', { email, code })
  ok('verification/verify → device cookie', r.status === 200 && !!cust.get('device_id'), JSON.stringify(r.data))

  console.log('— order lifecycle —')
  const burger = items.find((i) => i.name === 'Zinger Burger')
  const cart = [{ menuItemId: burger.id, quantity: 2, optionIds: [burger.optionGroups[0].options[1].id] }]
  r = await call(cust, 'GET', '/api/csrf')
  const cch = { 'x-csrf-token': r.data.token }
  r = await call(
    cust,
    'POST',
    '/api/orders',
    {
      items: cart,
      contact: { name: 'Smoke Tester', phone: '03001234567', email },
      notes: 'extra napkins',
      promoCode: 'SALTY10',
      turnstileToken: 'test',
    },
    cch,
  )
  ok('order created → unguessable token', r.status === 201 && r.data.token?.length >= 20, JSON.stringify(r.data))
  const token = r.data.token
  r = await call(cust, 'GET', `/api/orders/${token}`)
  const priced = r.data
  ok('order view ACTIVE window', priced.windowState === 'ACTIVE' && priced.windowRemainingMs > 0)
  ok('price server-side (450×2 −10%)', priced.totalCents === 81000, `total=${priced.totalCents}`)
  ok('promo applied', priced.promoCodeText === 'SALTY10')
  r = await call(web, 'GET', '/api/admin/orders')
  ok('admin board hides in-window order', r.data.orders.length === 0)

  r = await call(cust, 'POST', `/api/orders/${token}/edit/start`, {}, cch)
  ok('edit/start pauses window', r.data.windowState === 'PAUSED')
  r = await call(
    cust,
    'POST',
    `/api/orders/${token}/edit`,
    { items: cart, notes: 'no onions' },
    cch,
  )
  ok('edit re-arms 30s', r.data.windowState === 'ACTIVE' && r.data.windowRemainingMs > 29000, JSON.stringify({ s: r.data.windowState, ms: r.data.windowRemainingMs }))

  console.log('  … waiting 31s for the server-side window lock')
  await new Promise((res) => setTimeout(res, 31_000))
  r = await call(cust, 'GET', `/api/orders/${token}`)
  ok('window lazily LOCKED after 30s', r.data.windowState === 'LOCKED' && r.data.windowRemainingMs === 0)
  r = await call(cust, 'POST', `/api/orders/${token}/cancel`, {}, cch)
  ok('cancel after lock → 410', r.status === 410)
  r = await call(web, 'GET', '/api/admin/orders')
  ok('admin board now shows the order', r.data.orders.length === 1 && r.data.orders[0].lines.length === 1)

  console.log('— admin order actions —')
  const oid = r.data.orders[0].id
  r = await call(web, 'POST', `/api/admin/orders/${oid}/status`, { status: 'SEEN' }, ch)
  ok('status → SEEN', r.data.status === 'SEEN', JSON.stringify(r.data))
  r = await call(web, 'POST', `/api/admin/orders/${oid}/prep`, { prepMinutes: 15 }, ch)
  ok('prep time set', r.data.ok === true)
  r = await call(cust, 'GET', `/api/orders/${token}`)
  ok('customer sees prep estimate', r.data.prepMinutes === 15 && r.data.status === 'SEEN')
  r = await call(web, 'POST', `/api/admin/orders/${oid}/status`, { status: 'RECEIVED' }, ch)
  ok('illegal transition rejected', r.status === 409 && r.data.error.code === 'ILLEGAL_TRANSITION')
  r = await call(web, 'POST', `/api/admin/orders/${oid}/cancel`, { reason: 'Out of broast, sorry!' }, ch)
  ok('admin cancel with reason', r.data.ok === true)
  r = await call(cust, 'GET', `/api/orders/${token}`)
  ok('customer sees CANCELLED + reason', r.data.status === 'CANCELLED' && r.data.cancelReason.includes('broast'))

  console.log('— idor + authz —')
  r = await call(cust, 'GET', `/api/orders/${crypto.randomBytes(16).toString('base64url')}`)
  ok('unknown token → 404', r.status === 404)
  const cust2 = jar()
  r = await call(cust2, 'GET', '/api/admin/orders')
  ok('admin API without session → 401', r.status === 401)

  console.log(`\nALL ${passed} CHECKS PASSED`)
}

main().catch((e) => {
  console.error('SMOKE FAILED:', e)
  process.exit(1)
})
