import { authenticationService } from '@/auth/AuthenticationService'
import type { PolicyDocument, PolicyErrorCode, PolicyResult, PolicyStatus } from '@/policies/types'
import { formValuesToPayload, type PolicyFormValues } from '@/policies/form'
import { isLocalId, newLocalId } from '@/offline/outbox'
import { readCached, readThrough, resolveId, writeCached, writeOrQueue } from '@/offline/sync'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'

type ApiErrorBody = { code?: string; message?: string }

function mapError(code?: string): PolicyErrorCode {
  switch (code) {
    case 'unauthorized':
    case 'forbidden':
    case 'invalid-file-type':
    case 'invalid-file-size':
    case 'missing-file':
    case 'invalid-request':
    case 'validation-failed':
    case 'not-found':
    case 'duplicate-policy':
      return code
    default:
      return 'network'
  }
}

async function parseJson(response: Response) {
  const text = await response.text()
  return text ? (JSON.parse(text) as unknown) : null
}

function authHeader() {
  const session = authenticationService.readSession()
  if (!session?.accessToken) return null
  return `Bearer ${session.accessToken}`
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
      return { ok: false, error: mapError(error.code), message: error.message }
    }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, error: 'network', message: 'The policy service is unavailable.' }
  }
}

function appendPayload(form: FormData, values: PolicyFormValues, status: PolicyStatus) {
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
}

function saveWithFormData(
  method: 'POST' | 'PUT',
  path: string,
  values: PolicyFormValues,
  status: PolicyStatus,
  onProgress?: (percent: number) => void,
): Promise<PolicyResult<PolicyDocument>> {
  const authorization = authHeader()
  if (!authorization) return Promise.resolve({ ok: false, error: 'unauthorized' })

  return new Promise((resolve) => {
    const form = new FormData()
    appendPayload(form, values, status)

    const xhr = new XMLHttpRequest()
    xhr.open(method, `${API_BASE}${path}`)
    xhr.setRequestHeader('Authorization', authorization)

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !onProgress) return
      onProgress(Math.round((event.loaded / event.total) * 100))
    }

    xhr.onload = () => {
      try {
        const body = xhr.responseText ? (JSON.parse(xhr.responseText) as unknown) : null
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ ok: true, value: body as PolicyDocument })
          return
        }
        const error = (body as ApiErrorBody | null) ?? {}
        resolve({ ok: false, error: mapError(error.code), message: error.message })
      } catch {
        resolve({ ok: false, error: 'network', message: 'The policy service is unavailable.' })
      }
    }

    xhr.onerror = () => {
      resolve({ ok: false, error: 'network', message: 'The policy service is unavailable.' })
    }

    xhr.send(form)
  })
}

const livePolicyService = {
  async list(): Promise<PolicyResult<PolicyDocument[]>> {
    const result = await apiJson<{ items: PolicyDocument[] }>('/policies')
    if (!result.ok) return result
    return { ok: true, value: result.value.items }
  },

  async get(id: string): Promise<PolicyResult<PolicyDocument>> {
    return apiJson<PolicyDocument>(`/policies/${id}`)
  },

  async create(
    values: PolicyFormValues,
    status: PolicyStatus,
    onProgress?: (percent: number) => void,
  ): Promise<PolicyResult<PolicyDocument>> {
    if (values.document) return saveWithFormData('POST', '/policies', values, status, onProgress)
    return apiJson<PolicyDocument>('/policies', {
      method: 'POST',
      body: JSON.stringify(formValuesToPayload(values, status)),
    })
  },

  async update(
    id: string,
    values: PolicyFormValues,
    status: PolicyStatus,
    onProgress?: (percent: number) => void,
  ): Promise<PolicyResult<PolicyDocument>> {
    if (values.document) return saveWithFormData('PUT', `/policies/${id}`, values, status, onProgress)
    return apiJson<PolicyDocument>(`/policies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(formValuesToPayload(values, status)),
    })
  },

  async remove(id: string): Promise<PolicyResult<{ status: 'deleted' }>> {
    return apiJson<{ status: 'deleted' }>(`/policies/${id}`, { method: 'DELETE' })
  },

  async fetchFileBlob(id: string): Promise<PolicyResult<Blob>> {
    const authorization = authHeader()
    if (!authorization) return { ok: false, error: 'unauthorized' }
    try {
      const response = await fetch(`${API_BASE}/policies/${id}/file`, {
        headers: { Authorization: authorization },
      })
      if (!response.ok) {
        const body = (await parseJson(response)) as ApiErrorBody | null
        return { ok: false, error: mapError(body?.code), message: body?.message }
      }
      return { ok: true, value: await response.blob() }
    } catch {
      return { ok: false, error: 'network', message: 'The policy service is unavailable.' }
    }
  },
}

/** Policy fields as multipart form fields (for uploads waiting in the offline outbox). */
function payloadFields(values: PolicyFormValues, status: PolicyStatus): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const [key, value] of Object.entries(formValuesToPayload(values, status))) {
    if (key === 'categoryDetails') fields[key] = JSON.stringify(value)
    else if (value != null) fields[key] = String(value)
  }
  return fields
}

const LIST = '/policies'

/** What the device shows for a policy saved offline, until the server's copy arrives. */
function localPolicy(id: string, values: PolicyFormValues, status: PolicyStatus, before?: PolicyDocument): PolicyDocument {
  const now = new Date().toISOString()
  const payload = formValuesToPayload(values, status)
  return {
    inputMethod: 'MANUAL',
    fieldSources: {},
    hasDocument: false,
    originalFilename: null,
    mimeType: null,
    fileSize: null,
    processingStatus: null,
    uploadedAt: null,
    createdAt: now,
    ...before,
    ...payload,
    ...(values.document
      ? { hasDocument: true, originalFilename: values.document.name, mimeType: values.document.type, fileSize: values.document.size, uploadedAt: now }
      : {}),
    categoryDetails: payload.categoryDetails,
    id,
    updatedAt: now,
  }
}

async function keepLocally(policy: PolicyDocument, replaceId = policy.id) {
  const list = (await readCached<PolicyDocument[]>(LIST)) ?? []
  const others = list.filter((p) => p.id !== replaceId)
  await writeCached(LIST, [policy, ...others])
  await writeCached(`/policies/${policy.id}`, policy)
}

/**
 * Policies with offline backup: reads fall back to the copy on the device, and changes made with
 * no connection are saved and sent later (src/offline/sync.ts). Same functions as before.
 */
export const policyService = {
  list(): Promise<PolicyResult<PolicyDocument[]>> {
    return readThrough(LIST, () => livePolicyService.list())
  },

  async get(id: string): Promise<PolicyResult<PolicyDocument>> {
    const realId = await resolveId(id)
    if (isLocalId(realId)) {
      const saved = await readCached<PolicyDocument>(`/policies/${realId}`)
      return saved ? { ok: true, value: saved } : { ok: false, error: 'not-found' }
    }
    const result = await readThrough(`/policies/${realId}`, () => livePolicyService.get(realId))
    if (!result.ok && result.error === 'network') {
      const fromList = (await readCached<PolicyDocument[]>(LIST))?.find((p) => p.id === realId)
      if (fromList) return { ok: true, value: fromList }
    }
    return result
  },

  create(values: PolicyFormValues, status: PolicyStatus, onProgress?: (percent: number) => void): Promise<PolicyResult<PolicyDocument>> {
    const localId = newLocalId()
    return writeOrQueue({
      live: () => livePolicyService.create(values, status, onProgress),
      op: values.document
        ? {
            summary: 'New policy',
            method: 'POST',
            path: '/policies',
            localId,
            form: { fields: payloadFields(values, status), fileField: 'document', fileKey: localId, fileName: values.document.name },
          }
        : { summary: 'New policy', method: 'POST', path: '/policies', localId, body: formValuesToPayload(values, status) },
      file: values.document ?? undefined,
      local: async () => {
        const policy = localPolicy(localId, values, status)
        await keepLocally(policy)
        return policy
      },
    })
  },

  async update(id: string, values: PolicyFormValues, status: PolicyStatus, onProgress?: (percent: number) => void): Promise<PolicyResult<PolicyDocument>> {
    const realId = await resolveId(id)
    return writeOrQueue({
      live: () => livePolicyService.update(realId, values, status, onProgress),
      op: values.document
        ? {
            summary: 'Policy changed',
            method: 'PUT',
            path: `/policies/${realId}`,
            form: { fields: payloadFields(values, status), fileField: 'document', fileKey: `${realId}-${Date.now()}`, fileName: values.document.name },
          }
        : { summary: 'Policy changed', method: 'PUT', path: `/policies/${realId}`, body: formValuesToPayload(values, status) },
      file: values.document ?? undefined,
      local: async () => {
        const before = await readCached<PolicyDocument>(`/policies/${realId}`)
        const policy = localPolicy(realId, values, status, before)
        await keepLocally(policy)
        return policy
      },
    })
  },

  async remove(id: string): Promise<PolicyResult<{ status: 'deleted' }>> {
    const realId = await resolveId(id)
    return writeOrQueue({
      live: () => livePolicyService.remove(realId),
      op: { summary: 'Policy removed', method: 'DELETE', path: `/policies/${realId}` },
      local: async () => {
        const list = (await readCached<PolicyDocument[]>(LIST)) ?? []
        await writeCached(LIST, list.filter((p) => p.id !== realId))
        return { status: 'deleted' as const }
      },
    })
  },

  async fetchFileBlob(id: string): Promise<PolicyResult<Blob>> {
    return livePolicyService.fetchFileBlob(await resolveId(id))
  },
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatUploadDate(value: string, locale: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatMoney(value: number | null, locale: string) {
  if (value == null) return '—'
  return new Intl.NumberFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}
