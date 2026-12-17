import { pool } from './client'
import { ensureSchema } from './migrations'

ensureSchema(pool)
  .then(() => {
    console.log('Schema up to date.')
    return pool.end()
  })
  .catch((e) => {
    console.error('Migration failed:', e instanceof Error ? e.message : e)
    process.exit(1)
  })
