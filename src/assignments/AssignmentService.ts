import { authenticationService } from '@/auth/AuthenticationService'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'

type ApiErrorBody = { code?: string; message?: string }
type Result<T> = { ok: true; value: T } | { ok: false; error: string; message?: string }

function authHeader() {
  const session = authenticationService.readSession()
  if (!session?.accessToken) return null
  return `Bearer ${session.accessToken}`
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<Result<T>> {
  const authorization = authHeader()
  if (!authorization) return { ok: false, error: 'unauthorized' }
  try {
    const headers = new Headers(init?.headers)
    if (!(init?.body instanceof FormData)) headers.set('Content-Type', 'application/json')
    headers.set('Authorization', authorization)
    const response = await fetch(`${API_BASE}${path}`, { ...init, headers })
    const text = await response.text()
    const body = text ? (JSON.parse(text) as unknown) : null
    if (!response.ok) {
      const error = (body as ApiErrorBody | null) ?? {}
      return { ok: false, error: error.code || 'network', message: error.message }
    }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, error: 'network', message: 'Assignment service is unavailable.' }
  }
}

export type MyFieldWorkerView = {
  assigned: boolean
  consentPermitsAssistance: boolean
  canShowContact: boolean
  assignment: {
    id: string
    status: string
    assignmentType: string
    assignedAt: string
    fieldWorker: {
      id: string
      fullName: string
      workerId: string | null
      mobile: string | null
    }
  } | null
}

export type AdminAssignment = {
  id: string
  individualId: string
  fieldWorkerId: string
  assignmentType: string
  status: string
  assignedAt: string
  endedAt: string | null
  individual: {
    id: string
    fullName: string
    mobileMasked: string
    village: string | null
    district: string | null
    stateName: string | null
  }
  fieldWorker: {
    id: string
    fullName: string
    workerId: string | null
    mobile: string
  }
}

export type AdminIndividual = {
  id: string
  fullName: string
  mobile: string
  village: string | null
  district: string | null
  stateName: string | null
  activeAssignment: {
    id: string
    fieldWorkerId: string
    fieldWorkerName: string
    workerId: string | null
    assignmentType: string
    assignedAt: string
  } | null
}

export type AdminWorker = {
  id: string
  fullName: string
  mobile: string
  workerId: string | null
  serviceAreas: Array<{
    id: string
    stateName: string
    district: string | null
    mandal: string | null
    village: string | null
  }>
}

export const assignmentService = {
  myFieldWorker(individualId: string) {
    return apiJson<MyFieldWorkerView>(`/individuals/${individualId}/field-worker`)
  },

  requestAssistance(individualId: string) {
    return apiJson<{ status: string; message: string }>(
      `/individuals/${individualId}/field-worker/request-assistance`,
      { method: 'POST', body: '{}' },
    )
  },

  requestReassignment(individualId: string, reason?: string) {
    return apiJson<{ status: string; message: string }>(
      `/individuals/${individualId}/field-worker/request-reassignment`,
      { method: 'POST', body: JSON.stringify({ reason }) },
    )
  },

  listAssignments(params?: {
    fieldWorkerId?: string
    status?: string
    history?: boolean
    stateName?: string
    district?: string
    village?: string
  }) {
    const query = new URLSearchParams()
    if (params?.fieldWorkerId) query.set('fieldWorkerId', params.fieldWorkerId)
    if (params?.status) query.set('status', params.status)
    if (params?.history) query.set('history', 'true')
    if (params?.stateName) query.set('stateName', params.stateName)
    if (params?.district) query.set('district', params.district)
    if (params?.village) query.set('village', params.village)
    const suffix = query.toString() ? `?${query}` : ''
    return apiJson<{ items: AdminAssignment[] }>(`/admin/assignments${suffix}`)
  },

  searchIndividuals(params?: {
    search?: string
    mobile?: string
    stateName?: string
    district?: string
    village?: string
  }) {
    const query = new URLSearchParams()
    if (params?.search) query.set('search', params.search)
    if (params?.mobile) query.set('mobile', params.mobile)
    if (params?.stateName) query.set('stateName', params.stateName)
    if (params?.district) query.set('district', params.district)
    if (params?.village) query.set('village', params.village)
    const suffix = query.toString() ? `?${query}` : ''
    return apiJson<{ items: AdminIndividual[] }>(`/admin/individuals${suffix}`)
  },

  listWorkers() {
    return apiJson<{ items: AdminWorker[] }>('/admin/field-workers')
  },

  suggestWorkers(individualId: string) {
    return apiJson<{
      items: Array<{
        id: string
        fullName: string
        workerId: string | null
        matchLevel: string
      }>
      familyLocation: { stateName: string | null; district: string | null; village: string | null }
    }>(`/admin/individuals/${individualId}/suggested-workers`)
  },

  assign(input: {
    individualId: string
    fieldWorkerId: string
    assignmentType?: 'MANUAL' | 'GEOGRAPHICAL'
    grantConsent?: boolean
  }) {
    return apiJson('/admin/assignments', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  reassign(input: { individualId: string; fieldWorkerId: string; grantConsent?: boolean }) {
    return apiJson('/admin/assignments/reassign', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },

  addServiceArea(input: {
    fieldWorkerId: string
    stateName: string
    district?: string
    mandal?: string
    village?: string
  }) {
    return apiJson('/admin/service-areas', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
}
