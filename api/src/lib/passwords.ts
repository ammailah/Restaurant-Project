import { hash, verify } from '@node-rs/argon2'

// @node-rs/argon2 hashes with Argon2id by default (its Algorithm enum is a
// const enum that breaks under isolatedModules, so no options are passed).
export const hashPassword = (password: string) => hash(password)

export async function verifyPassword(passwordHash: string, password: string) {
  try {
    return await verify(passwordHash, password)
  } catch {
    return false
  }
}

// Fixed-cost dummy verify so "unknown user" and "wrong password" look identical.
const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$6U8pK1n1QZxj4H6dPn7Xk5M3eO9tG1Z0vLx7Qj8Yb3E'

/** Burns the same CPU as a real verify against a missing account. */
export const burnDummyVerify = (password: string) => verify(DUMMY_HASH, password)
