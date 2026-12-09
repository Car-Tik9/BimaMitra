import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/auth/AuthenticationService', () => ({
  authenticationService: { readSession: () => ({ accessToken: 't', userId: 'u1', role: 'individual', name: 'A', mobile: '9' }) },
}))

import { claimService } from '@/claims/ClaimService'
import { policyService } from '@/policies/PolicyService'
import type { OutboxOp, SendResult } from './outbox'
import { memoryStore } from './store'
import { __setForTests, clearOnSignOut, getSyncStatus, syncNow } from './sync'

/** A pretend server: `online` decides whether fetch reaches it. */
let online = true
let server: { policies: Array<Record<string, unknown>>; claims: Array<Record<string, unknown>> }
const sent: OutboxOp[] = []

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

beforeEach(() => {
  online = true
  server = {
    policies: [{ id: 'p1', insuranceType: 'HEALTH', insurerName: 'LIC', status: 'CONFIRMED' }],
    claims: [{ id: 'c1', incidentType: 'ACCIDENT', checklist: [{ id: 'i1', documentType: 'Bill', status: 'MISSING' }], documents: [] }],
  }
  sent.length = 0
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (!online) throw new TypeError('Failed to fetch')
    const path = url.replace('/api/v1', '')
    if (path === '/policies' && (!init?.method || init.method === 'GET')) return json({ items: server.policies })
    if (path === '/claim-preparations' && (!init?.method || init.method === 'GET')) return json({ items: server.claims })
    if (path.startsWith('/claim-preparations/') && !init?.method) return json(server.claims.find((c) => path.endsWith(String(c.id))))
    return json({}, 404)
  })
  const store = memoryStore()
  __setForTests({
    store: () => store,
    transport: async (op): Promise<SendResult> => {
      if (!online) return { status: 'offline' }
      sent.push(op)
      if (op.method === 'POST' && op.path === '/claim-preparations') return { status: 'ok', body: { id: 'c-server' } }
      return { status: 'ok', body: {} }
    },
  })
})

describe('offline backup and sync', () => {
  it('opens saved policies and claims with no connection', async () => {
    expect((await policyService.list()).ok).toBe(true) // first visit online saves a copy
    expect((await claimService.get('c1')).ok).toBe(true)
    online = false
    const policies = await policyService.list()
    const claim = await claimService.get('c1')
    expect(policies.ok && policies.value.map((p) => p.id)).toEqual(['p1'])
    expect(claim.ok && claim.value.id).toBe('c1')
  })

  it('saves a claim made offline, shows it at once, and sends it with later edits when connected', async () => {
    await claimService.list()
    online = false
    const created = await claimService.create({ incidentType: 'ILLNESS_HOSPITALISATION', incidentDescription: 'fever' })
    expect(created.ok).toBe(true)
    const localId = created.ok ? created.value.id : ''
    expect(localId).toMatch(/^local-/)
    await claimService.update(localId, { incidentLocation: 'Kurnool' })

    const list = await claimService.list()
    expect(list.ok && list.value.items.map((c) => c.id)).toEqual([localId, 'c1'])
    const shown = await claimService.get(localId)
    expect(shown.ok && shown.value.incidentLocation).toBe('Kurnool')
    expect(getSyncStatus().pending).toBe(2)

    online = true
    await syncNow()
    expect(sent.map((o) => `${o.method} ${o.path}`)).toEqual(['POST /claim-preparations', 'PUT /claim-preparations/c-server'])
    expect(getSyncStatus()).toMatchObject({ pending: 0, state: 'idle' })
  })

  it('marks a checklist document offline and keeps the photo until it can be uploaded', async () => {
    await claimService.get('c1')
    online = false
    await claimService.updateChecklist('c1', 'i1', { status: 'AVAILABLE' })
    await claimService.uploadDocument('c1', new File(['x'], 'bill.jpg', { type: 'image/jpeg' }), 'i1')
    const claim = await claimService.get('c1')
    expect(claim.ok && claim.value.checklist[0].status).toBe('AVAILABLE')
    expect(claim.ok && claim.value.documents.map((d) => d.originalFilename)).toEqual(['bill.jpg'])
    expect(await clearOnSignOut()).toEqual({ kept: true }) // unsent changes are never wiped
  })

  it('does not queue a change the server refuses', async () => {
    vi.stubGlobal('fetch', async () => json({ code: 'validation-failed', message: 'Bad date' }, 400))
    const result = await claimService.update('c1', { incidentDate: 'nonsense' })
    expect(result.ok).toBe(false)
    expect(getSyncStatus().pending).toBe(0)
  })
})
