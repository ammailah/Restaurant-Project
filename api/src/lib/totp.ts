import { createHmac, randomBytes, timingSafeEqual } from 'crypto'

// Minimal RFC 6238 (SHA-1, 30s step, 6 digits) — no dependency needed.

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32Encode(buf: Buffer): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of buf) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

function base32Decode(s: string): Buffer {
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const c of clean) {
    value = (value << 5) | B32.indexOf(c)
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

/** Fresh authenticator secret for the single admin account. */
export const newTotpSecret = () => base32Encode(randomBytes(20))

function hotp(secret: string, counter: number): string {
  const key = base32Decode(secret)
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(counter))
  const digest = createHmac('sha1', key).update(msg).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const code =
    (((digest[offset] & 0x7f) << 24) |
      (digest[offset + 1] << 16) |
      (digest[offset + 2] << 8) |
      digest[offset + 3]) %
    1_000_000
  return code.toString().padStart(6, '0')
}

/** Accepts the current step and ±1 for clock drift. */
export function verifyTotp(secret: string, code: string, step = 30): boolean {
  const counter = Math.floor(Date.now() / 1000 / step)
  for (const c of [counter - 1, counter, counter + 1]) {
    const a = Buffer.from(hotp(secret, c))
    const b = Buffer.from(code)
    if (a.length === b.length && timingSafeEqual(a, b)) return true
  }
  return false
}
