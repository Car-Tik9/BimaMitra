import { authenticationService } from '@/auth/AuthenticationService'
import type { ClaimPreparation } from '@/fieldWorker/types'
import type { PolicyResult } from '@/policies/types'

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
      return { ok: false, error: 'network', message: error.message }
    }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, error: 'network' }
  }
}

export const claimService = {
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
        return { ok: false as const, error: 'network' as const, message: (body as ApiErrorBody)?.message }
      }
      return { ok: true as const, value: body }
    } catch {
      return { ok: false as const, error: 'network' as const }
    }
  },
}
