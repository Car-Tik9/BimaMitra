import { authenticationService } from '@/auth/AuthenticationService'
import type { AppNotification, RenewalListResponse } from '@/renewals/types'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'

type Result<T> = { ok: true; value: T } | { ok: false; message?: string }

function authHeader() {
  const session = authenticationService.readSession()
  if (!session?.accessToken) return null
  return `Bearer ${session.accessToken}`
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<Result<T>> {
  const authorization = authHeader()
  if (!authorization) return { ok: false, message: 'Please sign in again.' }
  try {
    const headers = new Headers(init?.headers)
    headers.set('Authorization', authorization)
    if (init?.body) headers.set('Content-Type', 'application/json')
    const response = await fetch(`${API_BASE}${path}`, { ...init, headers })
    const text = await response.text()
    const body = text ? (JSON.parse(text) as { message?: string }) : null
    if (!response.ok) return { ok: false, message: body?.message }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, message: 'Could not reach the renewal service.' }
  }
}

export const renewalService = {
  list() {
    return apiJson<RenewalListResponse>('/renewal-reminders')
  },
  upcoming() {
    return apiJson<{ items: RenewalListResponse['items'] }>('/renewal-reminders/upcoming')
  },
  expired() {
    return apiJson<{ items: RenewalListResponse['items'] }>('/renewal-reminders/expired')
  },
  individualForWorker(individualId: string) {
    return apiJson<RenewalListResponse>(`/renewal-reminders/individuals/${individualId}`)
  },
}

export const notificationService = {
  list() {
    return apiJson<{ items: AppNotification[] }>('/notifications')
  },
  unreadCount() {
    return apiJson<{ count: number }>('/notifications/unread-count')
  },
  markRead(id: string) {
    return apiJson(`/notifications/${id}/read`, { method: 'PATCH', body: JSON.stringify({}) })
  },
  markAllRead() {
    return apiJson('/notifications/read-all', { method: 'PATCH', body: JSON.stringify({}) })
  },
}
