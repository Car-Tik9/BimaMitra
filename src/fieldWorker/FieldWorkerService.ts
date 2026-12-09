import { authenticationService } from '@/auth/AuthenticationService'
import type { IndividualProfile, IndividualSummary, WorkerDashboard } from '@/fieldWorker/types'
import type { PolicyDocument, PolicyResult } from '@/policies/types'
import { formValuesToPayload, type PolicyFormValues } from '@/policies/form'
import type { PolicyStatus } from '@/policies/types'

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
      return {
        ok: false,
        error: error.code === 'forbidden' ? 'forbidden' : error.code === 'not-found' ? 'not-found' : 'network',
        message: error.message,
      }
    }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, error: 'network', message: 'The field worker service is unavailable.' }
  }
}

export const fieldWorkerService = {
  dashboard() {
    return apiJson<WorkerDashboard>('/field-worker/dashboard')
  },

  listIndividuals(params?: {
    search?: string
    mobile?: string
    village?: string
    district?: string
  }) {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.mobile) query.set('mobile', params.mobile)
    if (params?.village) query.set('village', params.village)
    if (params?.district) query.set('district', params.district)
    const suffix = query.toString() ? `?${query}` : ''
    return apiJson<{ items: IndividualSummary[] }>(`/field-worker/individuals${suffix}`)
  },

  getIndividual(individualId: string) {
    return apiJson<IndividualProfile>(`/field-worker/individuals/${individualId}`)
  },

  startAssistance(individualId: string, assistanceType: string, notes?: string) {
    return apiJson('/field-worker/assistance-sessions', {
      method: 'POST',
      body: JSON.stringify({ individualId, assistanceType, notes }),
    })
  },

  listAssistance() {
    return apiJson<{ items: WorkerDashboard['recentActivity'] }>('/field-worker/assistance-sessions')
  },

  createFollowUp(input: {
    individualId: string
    assistanceSessionId?: string
    description: string
    dueDate: string
    priority: 'LOW' | 'MEDIUM' | 'HIGH'
  }) {
    return apiJson('/field-worker/follow-ups', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  listFollowUps() {
    return apiJson<{
      items: Array<{
        id: string
        description: string
        dueDate: string
        priority: string
        status: string
        individual: IndividualSummary
      }>
    }>('/field-worker/follow-ups')
  },

  completeFollowUp(id: string) {
    return apiJson(`/field-worker/follow-ups/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'COMPLETED' }),
    })
  },

  checkIndividualMobile(mobile: string) {
    return apiJson<{
      status: 'available' | 'already_registered'
      mobileMasked: string
      nextStep?: 'request_consent'
    }>('/field-worker/individuals/check-mobile', {
      method: 'POST',
      body: JSON.stringify({ mobile }),
    })
  },

  startAssistedRegistration(input: {
    fullName: string
    mobile: string
    state: string
    district: string
    village: string
    preferredLanguage: 'EN' | 'TE' | 'HI'
    registrationConsent: true
    requestOngoingAssistance: boolean
  }) {
    return apiJson<{
      challengeId: string
      mobileMasked: string
      expiresInSeconds: number
      message: string
    }>('/field-worker/individuals/register/start', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  verifyAssistedRegistration(challengeId: string, otp: string) {
    return apiJson<{
      individual: IndividualSummary
      assignmentCreated: boolean
      canOpenProfile: boolean
      message: string
    }>('/field-worker/individuals/register/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId, otp }),
    })
  },

  startAssistedAccess(mobile: string) {
    return apiJson<{
      challengeId: string
      mobileMasked: string
      expiresInSeconds: number
      message: string
    }>('/field-worker/individuals/access-request/start', {
      method: 'POST',
      body: JSON.stringify({ mobile, consentPurpose: 'GENERAL_ASSISTANCE' }),
    })
  },

  verifyAssistedAccess(challengeId: string, otp: string) {
    return apiJson<{
      individual: IndividualSummary
      assignmentCreated: boolean
      canOpenProfile: boolean
      message: string
    }>('/field-worker/individuals/access-request/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId, otp }),
    })
  },

  async createAssistedPolicy(
    individualId: string,
    values: PolicyFormValues,
    status: PolicyStatus,
  ): Promise<PolicyResult<PolicyDocument>> {
    const authorization = authHeader()
    if (!authorization) return { ok: false, error: 'unauthorized' }
    try {
      const form = new FormData()
      const payload = formValuesToPayload(values, status)
      for (const [key, value] of Object.entries(payload)) {
        if (key === 'categoryDetails') {
          form.append('categoryDetails', JSON.stringify(value))
          continue
        }
        if (value == null) continue
        form.append(key, String(value))
      }
      if (values.document) form.append('document', values.document)
      const response = await fetch(`${API_BASE}/field-worker/individuals/${individualId}/policies`, {
        method: 'POST',
        headers: { Authorization: authorization },
        body: form,
      })
      const body = await parseJson(response)
      if (!response.ok) {
        const error = (body as ApiErrorBody | null) ?? {}
        return { ok: false, error: 'network', message: error.message }
      }
      return { ok: true, value: body as PolicyDocument }
    } catch {
      return { ok: false, error: 'network' }
    }
  },
}

export const individualConsentService = {
  list(individualId: string) {
    return apiJson<{
      items: Array<{
        id: string
        consentPurpose: string
        status: string
        grantedAt: string
        expiresAt: string
        fieldWorker: { id: string; fullName: string; workerId: string | null }
      }>
      assignedWorkers: Array<{ id: string; fullName: string; workerId: string | null }>
    }>(`/individuals/${individualId}/access-consent`)
  },

  grant(individualId: string, fieldWorkerId: string, consentPurpose = 'GENERAL_ASSISTANCE') {
    return apiJson(`/individuals/${individualId}/access-consent`, {
      method: 'POST',
      body: JSON.stringify({ fieldWorkerId, consentPurpose }),
    })
  },

  revoke(individualId: string, consentId: string) {
    return apiJson(`/individuals/${individualId}/access-consent/${consentId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({}),
    })
  },
}
