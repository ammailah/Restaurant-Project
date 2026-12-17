import type { Pool } from 'pg'
import { MIGRATIONS } from './migrations.generated'

let ready = false

/**
 * Applies embedded migrations exactly once per instance (bookkept in
 * applied_migrations). Multi-statement simple queries run as one implicit
 * transaction in Postgres — all or nothing.
 */
export async function ensureSchema(pool: Pool) {
  if (ready) return
  await pool.query(
    `CREATE TABLE IF NOT EXISTS applied_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`,
  )
  for (const m of MIGRATIONS) {
    const done = await pool.query('SELECT 1 FROM applied_migrations WHERE id = $1', [m.id])
    if (done.rows.length) continue
    await pool.query(
      `${m.sql}\nINSERT INTO applied_migrations (id) VALUES ('${m.id}') ON CONFLICT DO NOTHING;`,
    )
    console.log(`applied migration ${m.id}`)
  }
  ready = true
}
