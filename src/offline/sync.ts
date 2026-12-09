/**
 * Offline backup and sync for policies and claims.
 *
 *   Reading:  server first; its answer is saved on the device. With no connection, the saved copy is shown.
 *   Writing:  sent straight away when possible. With no connection, the change is saved in the outbox,
 *             shown on the device at once, and sent when a connection comes (see outbox.ts).
 *   Syncing:  on app start, when the connection returns, when the app is reopened, and every few minutes.
 *
 * No server changes: queued changes are replayed through the same API the pages use.
 * Plain web code (IndexedDB + fetch), so the Android app can reuse it as is.
 */
import { authenticationService } from '@/auth/AuthenticationService'
import type { PolicyResult } from '@/policies/types'
import { enqueue, flush, pendingCount, serverIdFor, type OutboxOp, type SendResult, type Transport } from './outbox'
import { indexedDbStore, type OfflineStore } from './store'

const API_BASE = (import.meta.env?.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'
const SYNC_EVERY_MS = 5 * 60 * 1000

export type SyncState = 'idle' | 'syncing' | 'offline' | 'signin'
export type SyncStatus = { state: SyncState; pending: number; failed: number; lastSyncedAt: string | null }
type Cached<T> = { value: T; savedAt: string }

// ---------- which device store (one per signed-in person) ----------

let makeStore: (name: string) => OfflineStore = indexedDbStore
const stores = new Map<string, OfflineStore>()

function currentUser(): string | null {
  const session = authenticationService.readSession()
  return session ? (session.userId ?? session.mobile) : null
}

export function storeFor(user: string | null = currentUser()): OfflineStore | null {
  if (!user || (typeof indexedDB === 'undefined' && makeStore === indexedDbStore)) return null
  let store = stores.get(user)
  if (!store) stores.set(user, (store = makeStore(`bimamitra-offline-${user}`)))
  return store
}

// ---------- status that the page shows ----------

let status: SyncStatus = { state: 'idle', pending: 0, failed: 0, lastSyncedAt: null }
const listeners = new Set<(s: SyncStatus) => void>()

export function getSyncStatus(): SyncStatus {
  return status
}

export function onSyncStatus(listener: (s: SyncStatus) => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

async function setStatus(store: OfflineStore | null, state?: SyncState) {
  status = {
    state: state ?? status.state,
    pending: store ? await pendingCount(store) : 0,
    failed: store ? (await store.all('failed')).length : 0,
    lastSyncedAt: store ? ((await store.get<string>('meta', 'lastSyncedAt')) ?? null) : null,
  }
  for (const listener of listeners) listener(status)
}

// ---------- sending a queued change ----------

export const fetchTransport: Transport = async (op, file): Promise<SendResult> => {
  const token = authenticationService.readSession()?.accessToken
  if (!token) return { status: 'unauthorized' }
  const headers = new Headers({ Authorization: `Bearer ${token}` })
  let body: BodyInit | undefined
  if (op.form) {
    if (!file) return { status: 'rejected', message: 'The file was not found on this device' }
    const form = new FormData()
    for (const [k, v] of Object.entries(op.form.fields)) form.append(k, v)
    form.append(op.form.fileField, new File([file], op.form.fileName, { type: file.type }))
    body = form
  } else if (op.body !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(op.body)
  }
  try {
    const response = await fetch(`${API_BASE}${op.path}`, { method: op.method, headers, body })
    const text = await response.text()
    const json = text ? (JSON.parse(text) as unknown) : null
    if (response.ok) return { status: 'ok', body: json }
    if (response.status === 401) return { status: 'unauthorized' }
    // Server busy or down: try again later, don't drop the change.
    if (response.status >= 500 || response.status === 408 || response.status === 429) return { status: 'offline' }
    return { status: 'rejected', message: (json as { message?: string } | null)?.message }
  } catch {
    return { status: 'offline' }
  }
}

let transport: Transport = fetchTransport
let running: Promise<void> | null = null

/** Sends everything waiting in the outbox. Safe to call often; only one run at a time. */
export function syncNow(): Promise<void> {
  const store = storeFor()
  if (!store) return Promise.resolve()
  return (running ??= (async () => {
    try {
      if (!(await pendingCount(store))) return void (await setStatus(store, 'idle'))
      await setStatus(store, 'syncing')
      const result = await flush(store, transport)
      if (result.stoppedBy === 'done') await store.put('meta', 'lastSyncedAt', new Date().toISOString())
      await setStatus(store, result.stoppedBy === 'done' ? 'idle' : result.stoppedBy === 'offline' ? 'offline' : 'signin')
    } finally {
      running = null
    }
  })())
}

let started = false
/** Call once when the app starts. */
export function startOfflineSync() {
  if (started || typeof window === 'undefined') return
  started = true
  // Ask the browser not to clear this data when the phone is short of space.
  void navigator.storage?.persist?.().catch(() => undefined)
  window.addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
  setInterval(() => {
    if (navigator.onLine !== false) void syncNow()
  }, SYNC_EVERY_MS)
  void setStatus(storeFor()).then(() => syncNow())
}

// ---------- reading and writing through the device store ----------

/**
 * Server first; saved copy when there is no connection. While changes are still waiting to be sent,
 * the saved copy (which already shows them) is used, so the page never jumps back to old data.
 */
export async function readThrough<T>(key: string, live: () => Promise<PolicyResult<T>>): Promise<PolicyResult<T>> {
  const store = storeFor()
  if (!store) return live()
  if (await pendingCount(store)) {
    await syncNow()
    if (await pendingCount(store)) {
      const saved = await store.get<Cached<T>>('cache', key)
      if (saved) return { ok: true, value: saved.value }
    }
  }
  const result = await live()
  if (result.ok) await store.put('cache', key, { value: result.value, savedAt: new Date().toISOString() } satisfies Cached<T>)
  else if (result.error === 'network') {
    const saved = await store.get<Cached<T>>('cache', key)
    if (saved) return { ok: true, value: saved.value }
  }
  return result
}

/** A temporary id from an offline create becomes the server's id once that create is sent. */
export async function resolveId(id: string): Promise<string> {
  const store = storeFor()
  return store ? serverIdFor(store, id) : id
}

export async function readCached<T>(key: string): Promise<T | undefined> {
  return (await storeFor()?.get<Cached<T>>('cache', key))?.value
}

export async function writeCached<T>(key: string, value: T): Promise<void> {
  await storeFor()?.put('cache', key, { value, savedAt: new Date().toISOString() } satisfies Cached<T>)
}

/**
 * Sends a change now if possible; otherwise saves it for later and shows it on the device.
 * `local` updates the saved copies and returns what the page should show meanwhile.
 */
export async function writeOrQueue<T>(input: {
  live: () => Promise<PolicyResult<T>>
  op: Omit<OutboxOp, 'key' | 'createdAt' | 'attempts'>
  file?: Blob
  local: () => Promise<T>
}): Promise<PolicyResult<T>> {
  const store = storeFor()
  if (!store) return input.live()
  // Changes must reach the server in order: if some are already waiting, this one waits too.
  if (!(await pendingCount(store))) {
    const result = await input.live()
    if (result.ok || result.error !== 'network') return result
  }
  await enqueue(store, input.op, input.file)
  const value = await input.local()
  await setStatus(store, globalThis.navigator?.onLine === false ? 'offline' : status.state)
  void syncNow()
  return { ok: true, value }
}

/** On sign-out: remove the device copy, unless changes are still waiting (they would be lost). */
export async function clearOnSignOut(): Promise<{ kept: boolean }> {
  const user = currentUser()
  const store = storeFor(user)
  if (!store || !user) return { kept: false }
  if ((await pendingCount(store)) || (await store.all('failed')).length) return { kept: true }
  await store.destroy()
  stores.delete(user)
  await setStatus(null, 'idle')
  return { kept: false }
}

// ---------- for tests ----------

export function __setForTests(options: { store?: (name: string) => OfflineStore; transport?: Transport }) {
  if (options.store) makeStore = options.store
  if (options.transport) transport = options.transport
  stores.clear()
  status = { state: 'idle', pending: 0, failed: 0, lastSyncedAt: null }
}
