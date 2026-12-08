import type { PolicyDocument, PolicyStatus } from '@/policies/types'
import type { CoverageStatus } from '@/coverage/types'

const DEFAULT_ENDING_SOON_DAYS = 30

export function getEndingSoonDays() {
  const raw = import.meta.env.VITE_COVERAGE_ENDING_SOON_DAYS
  const parsed = raw ? Number(raw) : DEFAULT_ENDING_SOON_DAYS
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : DEFAULT_ENDING_SOON_DAYS
}

/** Calendar date in local timezone as YYYY-MM-DD for consistent day math. */
export function toLocalDateKey(date: Date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function daysBetween(fromKey: string, toKey: string) {
  const from = new Date(`${fromKey}T00:00:00`)
  const to = new Date(`${toKey}T00:00:00`)
  return Math.round((to.getTime() - from.getTime()) / 86_400_000)
}

/**
 * Respect explicit inactive policy statuses from the backend.
 * Date-based Active is never applied over DRAFT / future cancelled-style statuses.
 */
export function isExplicitlyInactive(status: PolicyStatus | string) {
  return status !== 'CONFIRMED'
}

export function getCoverageStatus(
  policy: Pick<PolicyDocument, 'status' | 'expiryDate'>,
  todayKey = toLocalDateKey(),
  endingSoonDays = getEndingSoonDays(),
): CoverageStatus {
  if (isExplicitlyInactive(policy.status)) {
    return { kind: 'inactive', daysRemaining: null }
  }

  if (!policy.expiryDate) {
    return { kind: 'unknown', daysRemaining: null }
  }

  const remaining = daysBetween(todayKey, policy.expiryDate)
  if (remaining < 0) return { kind: 'expired', daysRemaining: null }
  if (remaining === 0) return { kind: 'endingSoon', daysRemaining: 0 }
  if (remaining <= endingSoonDays) return { kind: 'endingSoon', daysRemaining: remaining }
  return { kind: 'active', daysRemaining: remaining }
}

export function maskPolicyNumber(policyNumber: string | null | undefined) {
  const value = policyNumber?.trim() ?? ''
  if (!value) return '—'
  if (value.length <= 4) return value
  return `****${value.slice(-4)}`
}
