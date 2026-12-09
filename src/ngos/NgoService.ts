import { authenticationService } from '@/auth/AuthenticationService'
import type { NgoRecommendationsResponse } from '@/ngos/types'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'

type Result<T> = { ok: true; value: T } | { ok: false; message?: string }

function authHeader() {
  const session = authenticationService.readSession()
  if (!session?.accessToken) return null
  return `Bearer ${session.accessToken}`
}

export const ngoService = {
  async recommendations(claimType: string, individualId?: string): Promise<Result<NgoRecommendationsResponse>> {
    const authorization = authHeader()
    if (!authorization) return { ok: false, message: 'Please sign in again.' }
    try {
      const params = new URLSearchParams({ claimType })
      if (individualId) params.set('individualId', individualId)
      const response = await fetch(`${API_BASE}/ngos/recommendations?${params.toString()}`, {
        headers: { Authorization: authorization },
      })
      const text = await response.text()
      const body = text ? (JSON.parse(text) as { message?: string }) : null
      if (!response.ok) return { ok: false, message: body?.message }
      return { ok: true, value: body as NgoRecommendationsResponse }
    } catch {
      return { ok: false, message: 'Could not load organisation suggestions.' }
    }
  },
}
