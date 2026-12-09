import { authenticationService } from '@/auth/AuthenticationService'
import type { PolicyResult } from '@/policies/types'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'

export const INDIVIDUAL_ASSISTANCE_TYPES = [
  'UNDERSTAND_REQUIREMENTS',
  'IDENTIFY_POLICY',
  'COMPLETE_INCIDENT_DETAILS',
  'UNDERSTAND_DOCUMENTS',
  'HELP_UPLOADING_DOCUMENTS',
  'GENERAL_CLAIM_ASSISTANCE',
] as const

export const WORKER_ASSISTANCE_TYPES = [
  'MISSING_DOCUMENTS',
  'ADDITIONAL_INCIDENT_DETAILS',
  'POLICY_INFORMATION',
  'INSURED_PERSON_CONFIRMATION',
  'DOCUMENT_CLARIFICATION',
  'REVIEW_ENTERED_DETAILS',
  'OTHER_INFORMATION',
] as const

export type AssistanceRequestType =
  | (typeof INDIVIDUAL_ASSISTANCE_TYPES)[number]
  | (typeof WORKER_ASSISTANCE_TYPES)[number]

export type AssistanceStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  | 'WAITING_FOR_INDIVIDUAL'
  | 'WAITING_FOR_FIELD_WORKER'
  | 'RESPONDED'
  | 'COMPLETED'
  | 'CANCELLED'

export type AssistanceRequest = {
  id: string
  claimPreparationId: string
  claimReference: string
  incidentType: string
  incidentDate: string | null
  incidentLocation: string | null
  preparationStatus: string
  individualId: string
  individual: {
    id: string
    fullName: string
    village: string | null
    district: string | null
    stateName: string | null
  }
  requesterId: string
  recipientId: string | null
  requester: { id: string; fullName: string; role: string } | null
  recipient: { id: string; fullName: string; role: string } | null
  requesterRole: string
  recipientRole: string | null
  requestType: AssistanceRequestType
  title: string
  description: string
  status: AssistanceStatus
  dueAt: string | null
  checklistItemId: string | null
  createdAt: string
  updatedAt: string
  completedAt: string | null
  direction: 'SENT' | 'RECEIVED' | 'OTHER' | null
  pendingAction: string | null
  policy: {
    id: string
    insuranceType: string
    insurerName: string | null
    policyNumberMasked: string | null
  } | null
  messages: Array<{
    id: string
    senderId: string
    sender: { id: string; fullName: string; role: string } | null
    message: string
    attachmentDocumentId: string | null
    createdAt: string
  }>
  statusHistory: Array<{
    id: string
    fromStatus: AssistanceStatus | null
    toStatus: AssistanceStatus
    actor: { id: string; fullName: string; role: string } | null
    note: string | null
    createdAt: string
  }>
}

type ApiErrorBody = { code?: string; message?: string }

function authHeader() {
  const session = authenticationService.readSession()
  return session?.accessToken ? `Bearer ${session.accessToken}` : null
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<PolicyResult<T>> {
  const authorization = authHeader()
  if (!authorization) return { ok: false, error: 'unauthorized' }
  try {
    const headers = new Headers(init?.headers)
    headers.set('Content-Type', 'application/json')
    headers.set('Authorization', authorization)
    const response = await fetch(`${API_BASE}${path}`, { ...init, headers })
    const text = await response.text()
    const body = text ? (JSON.parse(text) as unknown) : null
    if (!response.ok) {
      const error = (body as ApiErrorBody | null) ?? {}
      return { ok: false, error: 'network', message: error.message }
    }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, error: 'network' }
  }
}

export type AssistanceListParams = {
  claimPreparationId?: string
  status?: AssistanceStatus
  direction?: 'SENT' | 'RECEIVED' | 'ALL'
  incidentType?: string
  from?: string
  to?: string
  unassigned?: boolean
  overdue?: boolean
}

export const assistanceService = {
  list(params: AssistanceListParams = {}) {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && value !== false) query.set(key, String(value))
    })
    const suffix = query.toString() ? `?${query}` : ''
    return apiJson<{ items: AssistanceRequest[] }>(`/claim-assistance-requests${suffix}`)
  },

  get(id: string) {
    return apiJson<AssistanceRequest>(`/claim-assistance-requests/${id}`)
  },

  create(body: {
    claimPreparationId: string
    requestType: AssistanceRequestType
    title?: string
    description: string
    dueAt?: string | null
    checklistItemId?: string | null
    message?: string | null
  }) {
    return apiJson<AssistanceRequest>('/claim-assistance-requests', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  updateStatus(id: string, status: AssistanceStatus, note?: string) {
    return apiJson<AssistanceRequest>(`/claim-assistance-requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    })
  },

  addMessage(id: string, message: string, attachmentDocumentId?: string) {
    return apiJson<AssistanceRequest>(`/claim-assistance-requests/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message, attachmentDocumentId }),
    })
  },

  assign(id: string, fieldWorkerId: string, note?: string) {
    return apiJson<AssistanceRequest>(`/claim-assistance-requests/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ fieldWorkerId, note }),
    })
  },
}
