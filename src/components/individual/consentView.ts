/**
 * Field worker access as the family should see it: one entry per field worker with their current
 * state, and the older grants kept as history. (The server keeps every grant and revoke as a record,
 * which is right for privacy records, but listing them all made the same worker appear again and again.)
 */
export type ConsentRecord = {
  id: string
  consentPurpose: string
  status: string
  grantedAt: string
  expiresAt: string
  revokedAt?: string | null
  fieldWorker: { id: string; fullName: string; workerId: string | null }
}

export type WorkerAccess = {
  worker: ConsentRecord['fieldWorker']
  /** The access in force now, if any. */
  active: ConsentRecord | null
  /** The most recent record (what the card describes when there is no active access). */
  latest: ConsentRecord
  /** Everything except `active`, newest first. */
  history: ConsentRecord[]
}

/** "ACTIVE" past its end date counts as ended, even before the server tidies it up. */
export function effectiveStatus(record: ConsentRecord, now = new Date()): 'ACTIVE' | 'REVOKED' | 'EXPIRED' {
  if (record.status === 'ACTIVE') return new Date(record.expiresAt) > now ? 'ACTIVE' : 'EXPIRED'
  return record.status === 'REVOKED' ? 'REVOKED' : 'EXPIRED'
}

export function groupByWorker(records: ConsentRecord[], now = new Date()): WorkerAccess[] {
  const byWorker = new Map<string, ConsentRecord[]>()
  for (const record of records) {
    const list = byWorker.get(record.fieldWorker.id) ?? []
    list.push(record)
    byWorker.set(record.fieldWorker.id, list)
  }
  const groups = [...byWorker.values()].map((list) => {
    const sorted = [...list].sort((a, b) => b.grantedAt.localeCompare(a.grantedAt))
    const active = sorted.find((r) => effectiveStatus(r, now) === 'ACTIVE') ?? null
    return { worker: sorted[0].fieldWorker, active, latest: sorted[0], history: sorted.filter((r) => r !== active) }
  })
  // Workers with access first, then by most recent change.
  return groups.sort((a, b) => Number(!!b.active) - Number(!!a.active) || b.latest.grantedAt.localeCompare(a.latest.grantedAt))
}
