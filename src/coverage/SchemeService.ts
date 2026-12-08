import type { Scheme } from '@/coverage/types'
import type { InsuranceType, PolicyResult } from '@/policies/types'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'

type ApiErrorBody = { code?: string; message?: string }

async function parseJson(response: Response) {
  const text = await response.text()
  return text ? (JSON.parse(text) as unknown) : null
}

async function apiJson<T>(path: string): Promise<PolicyResult<T>> {
  try {
    const response = await fetch(`${API_BASE}${path}`)
    const body = await parseJson(response)
    if (!response.ok) {
      const error = (body as ApiErrorBody | null) ?? {}
      return {
        ok: false,
        error: error.code === 'not-found' ? 'not-found' : 'network',
        message: error.message,
      }
    }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, error: 'network', message: 'The scheme service is unavailable.' }
  }
}

export const schemeService = {
  async list(): Promise<PolicyResult<Scheme[]>> {
    const result = await apiJson<{ items: Scheme[] }>('/schemes')
    if (!result.ok) return result
    return { ok: true, value: result.value.items }
  },

  async get(id: string): Promise<PolicyResult<Scheme>> {
    return apiJson<Scheme>(`/schemes/${id}`)
  },

  async getByType(type: InsuranceType): Promise<PolicyResult<Scheme>> {
    return apiJson<Scheme>(`/schemes/by-type/${type}`)
  },
}

export function pickLocalized(text: { en: string; te: string }, locale: string) {
  return locale === 'te' ? text.te : text.en
}
