import type { IndividualRegistration, PreferredLanguageCode } from '@/auth/types'
import { INDIAN_STATES } from '@/auth/states'

export function normalizeMobile(value: string) {
  return value.replace(/\D/g, '').slice(0, 10)
}

export function isIndianMobile(value: string) {
  return /^[6-9]\d{9}$/.test(value)
}

export function normalizeWorkerId(value: string) {
  return value.toUpperCase().replace(/\s/g, '').slice(0, 7)
}

export function isWorkerId(value: string) {
  return /^BM-\d{4}$/.test(value)
}

export function isPersonName(value: string) {
  const trimmed = value.trim()
  return trimmed.length >= 2 && trimmed.length <= 80 && /\p{L}/u.test(trimmed)
}

export function isPlaceName(value: string) {
  const trimmed = value.trim()
  return trimmed.length >= 2 && trimmed.length <= 60 && /\p{L}/u.test(trimmed)
}

export function isPreferredLanguage(value: string): value is PreferredLanguageCode {
  return value === 'en' || value === 'te' || value === 'hi'
}

export function validateIndividualRegistration(input: IndividualRegistration) {
  if (!isPersonName(input.name)) return 'invalid-name' as const
  if (!isIndianMobile(input.mobile)) return 'invalid-mobile' as const
  if (!INDIAN_STATES.some((state) => state.value === input.state)) return 'invalid-state' as const
  if (!isPlaceName(input.district) || !isPlaceName(input.village)) return 'invalid-place' as const
  if (!isPreferredLanguage(input.preferredLanguage)) return 'invalid-language' as const
  return null
}
