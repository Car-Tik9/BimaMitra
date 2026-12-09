import type { AuthErrorCode } from '@/auth/types'
import type { Messages } from '@/i18n/messages'

export function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '')
}

export function authErrorMessage(code: AuthErrorCode, auth: Messages['auth'], message?: string) {
  if (message && (code === 'network' || code === 'unauthorized')) return message
  switch (code) {
    case 'invalid-mobile':
      return auth.errors.mobile
    case 'invalid-otp':
      return auth.errors.otp
    case 'expired-otp':
      return auth.errors.expired
    case 'unknown-individual':
      return auth.errors.unknownIndividual
    case 'account-inactive':
      return auth.errors.accountInactive
    case 'already-registered':
      return auth.errors.alreadyRegistered
    case 'invalid-worker-id':
      return auth.errors.workerId
    case 'invalid-name':
      return auth.errors.name
    case 'invalid-place':
      return auth.errors.place
    case 'invalid-state':
    case 'invalid-language':
      return auth.errors.required
    case 'worker-not-authorised':
      return auth.accessBody
    case 'missing-challenge':
      return auth.errors.expired
    case 'unauthorized':
      return message ?? auth.errors.required
    case 'network':
      return message ?? auth.waiting
    default:
      return auth.errors.required
  }
}
