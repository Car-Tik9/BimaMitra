/**
 * Offline storage on the device. Four tables:
 *   cache  - last copy of what the server sent (policies, claims), so pages open with no network
 *   outbox - changes made offline, sent in order when a connection comes
 *   failed - changes the server refused; kept so nothing the family typed is lost
 *   files  - documents and photos waiting to upload
 *   meta   - small values (local id -> server id, last sync time, next outbox number)
 * The browser uses IndexedDB; tests use the in-memory version. One database per signed-in person.
 */
export type Table = 'cache' | 'outbox' | 'failed' | 'files' | 'meta'
const TABLES: Table[] = ['cache', 'outbox', 'failed', 'files', 'meta']

export interface OfflineStore {
  get<T>(table: Table, key: string): Promise<T | undefined>
  put(table: Table, key: string, value: unknown): Promise<void>
  delete(table: Table, key: string): Promise<void>
  /** All values in key order. */
  all<T>(table: Table): Promise<T[]>
  /** Removes the whole database. */
  destroy(): Promise<void>
}

export function memoryStore(): OfflineStore {
  const tables = new Map<Table, Map<string, unknown>>(TABLES.map((t) => [t, new Map()]))
  const of = (t: Table) => tables.get(t)!
  return {
    async get<T>(t: Table, key: string) {
      return structuredClone(of(t).get(key)) as T | undefined
    },
    async put(t, key, value) {
      of(t).set(key, structuredClone(value))
    },
    async delete(t, key) {
      of(t).delete(key)
    },
    async all<T>(t: Table) {
      return [...of(t).entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, v]) => structuredClone(v) as T)
    },
    async destroy() {
      for (const t of TABLES) of(t).clear()
    },
  }
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export function indexedDbStore(name: string): OfflineStore {
  let opening: Promise<IDBDatabase> | null = null
  const db = () =>
    (opening ??= new Promise((resolve, reject) => {
      const open = indexedDB.open(name, 1)
      open.onupgradeneeded = () => {
        for (const t of TABLES) if (!open.result.objectStoreNames.contains(t)) open.result.createObjectStore(t)
      }
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    }))
  const table = async (t: Table, mode: IDBTransactionMode) => (await db()).transaction(t, mode).objectStore(t)

  return {
    async get<T>(t: Table, key: string) {
      return (await request((await table(t, 'readonly')).get(key))) as T | undefined
    },
    async put(t, key, value) {
      await request((await table(t, 'readwrite')).put(value, key))
    },
    async delete(t, key) {
      await request((await table(t, 'readwrite')).delete(key))
    },
    async all<T>(t: Table) {
      return (await request((await table(t, 'readonly')).getAll())) as T[]
    },
    async destroy() {
      if (opening) (await opening).close()
      opening = null
      await request(indexedDB.deleteDatabase(name))
    },
  }
}
