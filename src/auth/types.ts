import type { Locale } from '@/i18n/messages'

export type Role = 'family' | 'field-worker'

export type OtpPurpose = 'family-login' | 'family-register' | 'worker-login'

export type AuthErrorCode =
  | 'invalid-mobile'
  | 'invalid-otp'
  | 'expired-otp'
  | 'unknown-family'
  | 'already-registered'
  | 'worker-not-authorised'
  | 'invalid-worker-id'
  | 'invalid-name'
  | 'invalid-place'
  | 'invalid-state'
  | 'invalid-language'
  | 'missing-challenge'
  | 'network'
  | 'unauthorized'

export type PreferredLanguageCode = Locale | 'hi'

export type FamilyRegistration = {
  name: string
  mobile: string
  state: string
  district: string
  village: string
  preferredLanguage: PreferredLanguageCode
}

export type AuthSession = {
  accessToken: string
  userId?: string
  role: Role
  name: string
  mobile: string
  place?: string
  workerId?: string
  preferredLanguage?: PreferredLanguageCode
}

export type OtpChallenge = {
  challengeId: string
  purpose: OtpPurpose
  mobile: string
  expiresInSeconds: number
  message: string
  workerId?: string
  /** Draft kept only for family registration UX; never used to verify OTP. */
  draft?: FamilyRegistration
}

export type RegistrationPending = {
  registrationToken: string
  mobile: string
  message: string
}

export type AuthResult<T> = { ok: true; value: T } | { ok: false; error: AuthErrorCode; message?: string }
