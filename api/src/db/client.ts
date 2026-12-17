import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { env } from '../env'

// One pool per warm serverless instance (globalThis survives invocations).
type DbInstance = ReturnType<typeof drizzle>
const g = globalThis as unknown as { __pgPool?: Pool; __db?: DbInstance }

export const pool = (g.__pgPool ??= new Pool({ connectionString: env.DATABASE_URL, max: 3 }))
export const db: DbInstance = (g.__db ??= drizzle(pool))
export type Db = DbInstance
