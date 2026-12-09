import { describe, expect, it } from 'vitest'
import { enqueue, flush, newLocalId, pendingCount, serverIdFor, type OutboxOp, type SendResult } from './outbox'
import { memoryStore } from './store'

function recorder(answer: (op: OutboxOp, file?: Blob) => SendResult) {
  const sent: OutboxOp[] = []
  return {
    sent,
    send: async (op: OutboxOp, file?: Blob) => {
      sent.push(op)
      return answer(op, file)
    },
  }
}

describe('offline outbox', () => {
  it('sends changes in the order they were made and empties the outbox', async () => {
    const store = memoryStore()
    for (const n of [1, 2, 3]) await enqueue(store, { summary: `c${n}`, method: 'PUT', path: `/claim-preparations/c${n}`, body: { n } })
    const { sent, send } = recorder(() => ({ status: 'ok', body: {} }))
    const result = await flush(store, send)
    expect(sent.map((o) => o.summary)).toEqual(['c1', 'c2', 'c3'])
    expect(result).toEqual({ sent: 3, failed: 0, stoppedBy: 'done' })
    expect(await pendingCount(store)).toBe(0)
  })

  it('keeps everything when there is no connection, and tries again later', async () => {
    const store = memoryStore()
    await enqueue(store, { summary: 'a', method: 'PUT', path: '/policies/p1', body: {} })
    await enqueue(store, { summary: 'b', method: 'PUT', path: '/policies/p2', body: {} })
    const offline = recorder(() => ({ status: 'offline' }))
    expect((await flush(store, offline.send)).stoppedBy).toBe('offline')
    expect(offline.sent).toHaveLength(1) // stops at the first failure, so the order is kept
    expect(await pendingCount(store)).toBe(2)
    expect((await store.all<OutboxOp>('outbox'))[0].attempts).toBe(1)

    const online = recorder(() => ({ status: 'ok', body: {} }))
    await flush(store, online.send)
    expect(await pendingCount(store)).toBe(0)
  })

  it('swaps the temporary id of something made offline for the server id in later changes', async () => {
    const store = memoryStore()
    const local = newLocalId()
    await enqueue(store, { summary: 'new claim', method: 'POST', path: '/claim-preparations', body: { incidentType: 'ACCIDENT' }, localId: local })
    await enqueue(store, { summary: 'edit', method: 'PUT', path: `/claim-preparations/${local}`, body: { claimId: local, note: 'x' } })
    const { sent, send } = recorder((op) => ({ status: 'ok', body: op.method === 'POST' ? { id: 'srv-42' } : {} }))
    await flush(store, send)
    expect(sent[1].path).toBe('/claim-preparations/srv-42')
    expect(sent[1].body).toEqual({ claimId: 'srv-42', note: 'x' })
    expect(await serverIdFor(store, local)).toBe('srv-42')
    expect(await serverIdFor(store, 'already-real')).toBe('already-real')
  })

  it('keeps a refused change (not lost) and carries on; changes that depend on it are kept too', async () => {
    const store = memoryStore()
    const local = newLocalId()
    await enqueue(store, { summary: 'new policy', method: 'POST', path: '/policies', body: { bad: true }, localId: local })
    await enqueue(store, { summary: 'edit new policy', method: 'PUT', path: `/policies/${local}`, body: {} })
    await enqueue(store, { summary: 'other', method: 'PUT', path: '/policies/p9', body: {} })
    const { sent, send } = recorder((op) => (op.method === 'POST' ? { status: 'rejected', message: 'Duplicate policy' } : { status: 'ok', body: {} }))
    const result = await flush(store, send)
    expect(sent.map((o) => o.summary)).toEqual(['new policy', 'other'])
    expect(result).toEqual({ sent: 1, failed: 2, stoppedBy: 'done' })
    const failed = await store.all<OutboxOp>('failed')
    expect(failed.map((f) => f.lastError)).toEqual(['Duplicate policy', expect.stringContaining('was not saved')])
  })

  it('stops and keeps everything when the sign-in has expired', async () => {
    const store = memoryStore()
    await enqueue(store, { summary: 'a', method: 'DELETE', path: '/policies/p1' })
    const { send } = recorder(() => ({ status: 'unauthorized' }))
    expect((await flush(store, send)).stoppedBy).toBe('unauthorized')
    expect(await pendingCount(store)).toBe(1)
  })

  it('sends the saved file with an upload and removes it from the phone after', async () => {
    const store = memoryStore()
    const photo = new Blob(['bill'], { type: 'image/jpeg' })
    await enqueue(
      store,
      { summary: 'upload', method: 'POST', path: '/claim-preparations/c1/documents', form: { fields: { checklistItemId: 'i1' }, fileField: 'document', fileKey: 'f1', fileName: 'bill.jpg' } },
      photo,
    )
    let got: Blob | undefined
    await flush(store, async (_op, file) => {
      got = file
      return { status: 'ok', body: {} }
    })
    expect(await got?.text()).toBe('bill')
    expect(await store.get('files', 'f1')).toBeUndefined()
  })
})
