/**
 * The outbox: changes made with no connection, sent to the server in the order they were made.
 *
 * Things made offline get a temporary id ("local-..."). When the server creates the real record,
 * later changes that mention the temporary id are rewritten to the real id before they are sent.
 *
 * When sending:
 *   - no connection or server trouble -> stop, keep everything, try again later
 *   - sign-in expired                 -> stop, keep everything, ask the person to sign in
 *   - server refuses one change       -> move it to "failed" (kept, not lost) and carry on
 */
import type { OfflineStore } from './store'

export type OutboxOp = {
  key: string
  summary: string
  method: 'POST' | 'PUT' | 'DELETE'
  path: string
  body?: unknown
  /** Multipart upload: form fields plus one file kept in the files table. */
  form?: { fields: Record<string, string>; fileField: string; fileKey: string; fileName: string }
  /** For a create made offline: the temporary id the server's id replaces. */
  localId?: string
  createdAt: string
  attempts: number
  lastError?: string
}

export type SendResult =
  | { status: 'ok'; body: unknown }
  | { status: 'offline' }
  | { status: 'unauthorized' }
  | { status: 'rejected'; message?: string }

export type Transport = (op: OutboxOp, file: Blob | undefined) => Promise<SendResult>

export type FlushResult = { sent: number; failed: number; stoppedBy: 'done' | 'offline' | 'unauthorized' }

const LOCAL_ID = /local-[a-z0-9]+(?:-[a-z0-9]+)*/g
const ID_MAP = 'idMap'
const NEXT = 'nextSeq'

export function newLocalId(): string {
  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function isLocalId(id: string | null | undefined): boolean {
  return !!id && id.startsWith('local-')
}

export async function enqueue(store: OfflineStore, op: Omit<OutboxOp, 'key' | 'createdAt' | 'attempts'>, file?: Blob): Promise<OutboxOp> {
  const seq = ((await store.get<number>('meta', NEXT)) ?? 0) + 1
  await store.put('meta', NEXT, seq)
  const full: OutboxOp = { ...op, key: String(seq).padStart(10, '0'), createdAt: new Date().toISOString(), attempts: 0 }
  if (file && op.form) await store.put('files', op.form.fileKey, file)
  await store.put('outbox', full.key, full)
  return full
}

export async function pendingCount(store: OfflineStore): Promise<number> {
  return (await store.all('outbox')).length
}

/** Real server id for a temporary id, once the create has been sent. */
export async function serverIdFor(store: OfflineStore, id: string): Promise<string> {
  if (!isLocalId(id)) return id
  return (await store.get<Record<string, string>>('meta', ID_MAP))?.[id] ?? id
}

function rewrite<T>(value: T, ids: Record<string, string>): T {
  if (value == null) return value
  const json = JSON.stringify(value).replace(LOCAL_ID, (id) => ids[id] ?? id)
  return JSON.parse(json) as T
}

function stillLocal(op: OutboxOp): string | null {
  const text = `${op.path} ${JSON.stringify(op.body ?? null)} ${JSON.stringify(op.form?.fields ?? null)}`
  return text.match(LOCAL_ID)?.[0] ?? null
}

export async function flush(store: OfflineStore, send: Transport): Promise<FlushResult> {
  const ids = (await store.get<Record<string, string>>('meta', ID_MAP)) ?? {}
  const result: FlushResult = { sent: 0, failed: 0, stoppedBy: 'done' }

  for (const queued of await store.all<OutboxOp>('outbox')) {
    const op: OutboxOp = { ...queued, path: rewrite(queued.path, ids), body: rewrite(queued.body, ids), form: rewrite(queued.form, ids) }

    // Depends on something the server refused to create: it can never be sent.
    const orphan = stillLocal(op)
    if (orphan) {
      await moveToFailed(store, op, `Depends on ${orphan}, which was not saved`)
      result.failed++
      continue
    }

    const file = op.form ? await store.get<Blob>('files', op.form.fileKey) : undefined
    const sent = await send(op, file)

    if (sent.status === 'offline' || sent.status === 'unauthorized') {
      await store.put('outbox', op.key, { ...queued, attempts: queued.attempts + 1, lastError: sent.status })
      result.stoppedBy = sent.status
      break
    }
    if (sent.status === 'rejected') {
      await moveToFailed(store, op, sent.message ?? 'Refused by the server')
      result.failed++
      continue
    }

    const serverId = (sent.body as { id?: unknown } | null)?.id
    if (op.localId && typeof serverId === 'string') {
      ids[op.localId] = serverId
      await store.put('meta', ID_MAP, ids)
    }
    if (op.form) await store.delete('files', op.form.fileKey)
    await store.delete('outbox', op.key)
    result.sent++
  }
  return result
}

async function moveToFailed(store: OfflineStore, op: OutboxOp, reason: string) {
  await store.put('failed', op.key, { ...op, lastError: reason })
  await store.delete('outbox', op.key)
}
