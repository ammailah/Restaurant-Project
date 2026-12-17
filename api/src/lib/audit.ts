import type { Db } from '../db/client'
import { auditLog } from '../db/schema'

/**
 * Audit trail for admin actions + auth events. detail must only carry ids and
 * transitions — never passwords, codes, or full emails (see SECURITY.md).
 */
export async function logAudit(
  db: Db,
  entry: {
    adminId?: string
    action: string
    detail?: Record<string, unknown>
    ip: string
  },
) {
  await db.insert(auditLog).values({
    adminId: entry.adminId,
    action: entry.action,
    detail: entry.detail ?? {},
    ip: entry.ip,
  })
}
