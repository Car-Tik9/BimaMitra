import { authenticationService } from '@/auth/AuthenticationService'
import type { ClaimPreparation } from '@/fieldWorker/types'
import type { PolicyResult } from '@/policies/types'
import { isLocalId, newLocalId } from '@/offline/outbox'
import { readCached, readThrough, resolveId, writeCached, writeOrQueue } from '@/offline/sync'

export type ClaimHealthLevel = 'RED' | 'AMBER' | 'GREEN'
type LocalText = { en: string; te: string }
export type ClaimHealthReport = {
  overall: ClaimHealthLevel
  headline: LocalText
  checks: Array<{ id: string; level: ClaimHealthLevel; title: LocalText; detail: LocalText; action: LocalText | null }>
  deadline: { text: LocalText; basis: 'OFFICIAL' | 'TYPICAL' } | null
  disclaimer: LocalText
}

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'

type ApiErrorBody = { code?: string; message?: string }

function authHeader() {
  const session = authenticationService.readSession()
  if (!session?.accessToken) return null
  return `Bearer ${session.accessToken}`
}

async function parseJson(response: Response) {
  const text = await response.text()
  return text ? (JSON.parse(text) as unknown) : null
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<PolicyResult<T>> {
  const authorization = authHeader()
  if (!authorization) return { ok: false, error: 'unauthorized' }
  try {
    const headers = new Headers(init?.headers)
    if (!(init?.body instanceof FormData)) headers.set('Content-Type', 'application/json')
    headers.set('Authorization', authorization)
    const response = await fetch(`${API_BASE}${path}`, { ...init, headers })
    const body = await parseJson(response)
    if (!response.ok) {
      const error = (body as ApiErrorBody | null) ?? {}
      // Only a missing connection or a server fault counts as "network": the offline outbox
      // retries those. A refused request must not be queued and retried for ever.
      const code = response.status === 401 ? 'unauthorized' : response.status >= 500 ? 'network' : 'invalid-request'
      return { ok: false, error: code, message: error.message }
    }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, error: 'network' }
  }
}

const liveClaimService = {
  list() {
    return apiJson<{ items: ClaimPreparation[] }>('/claim-preparations')
  },

  get(id: string) {
    return apiJson<ClaimPreparation>(`/claim-preparations/${id}`)
  },

  healthCheck(id: string) {
    return apiJson<ClaimHealthReport>(`/claim-preparations/${id}/health-check`)
  },

  create(body: Record<string, unknown>) {
    return apiJson<ClaimPreparation>('/claim-preparations', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  update(id: string, body: Record<string, unknown>) {
    return apiJson<ClaimPreparation>(`/claim-preparations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },

  updateChecklist(id: string, checklistItemId: string, body: Record<string, unknown>) {
    return apiJson(`/claim-preparations/${id}/checklist/${checklistItemId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },

  suggestPolicies(incidentType: string, individualId?: string) {
    return apiJson<{
      items: Array<{
        id: string
        insuranceType: string
        insurerName: string | null
        policyNumberMasked: string | null
        possiblyRelevant: boolean
        note: string
      }>
      disclaimer: string
      pendingConfirmation?: number
    }>('/claim-preparations/suggest-policies', {
      method: 'POST',
      body: JSON.stringify({ incidentType, individualId }),
    })
  },

  async uploadDocument(id: string, file: File, checklistItemId?: string) {
    const authorization = authHeader()
    if (!authorization) return { ok: false as const, error: 'unauthorized' as const }
    const form = new FormData()
    form.append('document', file)
    if (checklistItemId) form.append('checklistItemId', checklistItemId)
    try {
      const response = await fetch(`${API_BASE}/claim-preparations/${id}/documents`, {
        method: 'POST',
        headers: { Authorization: authorization },
        body: form,
      })
      const body = await parseJson(response)
      if (!response.ok) {
        const error = response.status === 401 ? ('unauthorized' as const) : response.status >= 500 ? ('network' as const) : ('invalid-request' as const)
        return { ok: false as const, error, message: (body as ApiErrorBody)?.message }
      }
      return { ok: true as const, value: body }
    } catch {
      return { ok: false as const, error: 'network' as const }
    }
  },
}

const LIST = '/claim-preparations'
const one = (id: string) => `/claim-preparations/${id}`

async function keepClaimLocally(claim: ClaimPreparation) {
  const list = (await readCached<{ items: ClaimPreparation[] }>(LIST))?.items ?? []
  await writeCached(LIST, { items: [claim, ...list.filter((c) => c.id !== claim.id)] })
  await writeCached(one(claim.id), claim)
}

async function savedClaim(id: string): Promise<ClaimPreparation | undefined> {
  return (await readCached<ClaimPreparation>(one(id))) ?? (await readCached<{ items: ClaimPreparation[] }>(LIST))?.items.find((c) => c.id === id)
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null)

/** What the device shows for a claim started offline. The server adds the checklist when it is sent. */
function localClaim(id: string, body: Record<string, unknown>): ClaimPreparation {
  const now = new Date().toISOString()
  return {
    id,
    claimReference: 'Not sent yet',
    individualId: text(body.individualId) ?? '',
    policyId: text(body.policyId),
    incidentType: text(body.incidentType) ?? 'OTHER',
    incidentDate: text(body.incidentDate),
    incidentLocation: text(body.incidentLocation),
    affectedPersonOrProperty: text(body.affectedPersonOrProperty),
    incidentDescription: text(body.incidentDescription),
    preparationStatus: 'DRAFT',
    individualConfirmedAt: null,
    createdAt: now,
    updatedAt: now,
    policy: null,
    fieldWorker: null,
    pendingDocumentCount: 0,
    pendingAssistanceCount: 0,
    assistanceSummary: [],
    requirements: {
      documentsNeeded: [],
      claimSteps: [],
      deadlines: null,
      contactInfo: null,
      fallbackNotice: 'Saved on this phone. The document list will appear when you are connected again.',
    },
    checklist: [],
    documents: [],
  }
}

/**
 * Claims with offline backup: reads fall back to the copy on the device, and changes made with no
 * connection are saved and sent later (src/offline/sync.ts). Same functions as before.
 */
export const claimService = {
  list() {
    return readThrough(LIST, () => liveClaimService.list())
  },

  async get(id: string): Promise<PolicyResult<ClaimPreparation>> {
    const realId = await resolveId(id)
    if (isLocalId(realId)) {
      const saved = await savedClaim(realId)
      return saved ? { ok: true, value: saved } : { ok: false, error: 'not-found' }
    }
    const result = await readThrough(one(realId), () => liveClaimService.get(realId))
    if (!result.ok && result.error === 'network') {
      const saved = await savedClaim(realId)
      if (saved) return { ok: true, value: saved }
    }
    return result
  },

  async healthCheck(id: string) {
    const realId = await resolveId(id)
    if (isLocalId(realId)) return { ok: false as const, error: 'network' as const }
    return readThrough(`${one(realId)}/health-check`, () => liveClaimService.healthCheck(realId))
  },

  create(body: Record<string, unknown>) {
    const localId = newLocalId()
    return writeOrQueue({
      live: () => liveClaimService.create(body),
      op: { summary: 'New claim', method: 'POST', path: LIST, body, localId },
      local: async () => {
        const claim = localClaim(localId, body)
        await keepClaimLocally(claim)
        return claim
      },
    })
  },

  async update(id: string, body: Record<string, unknown>) {
    const realId = await resolveId(id)
    return writeOrQueue({
      live: () => liveClaimService.update(realId, body),
      op: { summary: 'Claim changed', method: 'PUT', path: one(realId), body },
      local: async () => {
        const before = (await savedClaim(realId)) ?? localClaim(realId, body)
        const claim = { ...before, ...body, id: realId, updatedAt: new Date().toISOString() } as ClaimPreparation
        await keepClaimLocally(claim)
        return claim
      },
    })
  },

  async updateChecklist(id: string, checklistItemId: string, body: Record<string, unknown>) {
    const realId = await resolveId(id)
    return writeOrQueue<unknown>({
      live: () => liveClaimService.updateChecklist(realId, checklistItemId, body),
      op: { summary: 'Document list changed', method: 'PUT', path: `${one(realId)}/checklist/${checklistItemId}`, body },
      local: async () => {
        const before = await savedClaim(realId)
        if (!before) return body
        const checklist = before.checklist.map((item) => (item.id === checklistItemId ? { ...item, ...body } : item))
        await keepClaimLocally({ ...before, checklist })
        return checklist.find((item) => item.id === checklistItemId) ?? body
      },
    })
  },

  async suggestPolicies(incidentType: string, individualId?: string) {
    return readThrough(`suggest:${incidentType}:${individualId ?? ''}`, () => liveClaimService.suggestPolicies(incidentType, individualId))
  },

  async uploadDocument(id: string, file: File, checklistItemId?: string) {
    const realId = await resolveId(id)
    const fileKey = `${realId}-${Date.now()}-${file.name}`
    return writeOrQueue<unknown>({
      live: () => liveClaimService.uploadDocument(realId, file, checklistItemId) as Promise<PolicyResult<unknown>>,
      op: {
        summary: `Upload ${file.name}`,
        method: 'POST',
        path: `${one(realId)}/documents`,
        form: { fields: checklistItemId ? { checklistItemId } : {}, fileField: 'document', fileKey, fileName: file.name },
      },
      file,
      local: async () => {
        const before = await savedClaim(realId)
        const document = { id: newLocalId(), checklistItemId: checklistItemId ?? null, originalFilename: file.name, mimeType: file.type, fileSize: file.size }
        if (before) await keepClaimLocally({ ...before, documents: [...before.documents, document] })
        return document
      },
    })
  },
}
