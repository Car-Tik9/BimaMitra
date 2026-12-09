import type { Locale } from '@/i18n/messages'
import type {
  AuthErrorCode,
  AuthResult,
  AuthSession,
  IndividualRegistration,
  OtpChallenge,
  OtpPurpose,
  RegistrationPending,
  Role,
} from '@/auth/types'
import {
  isIndianMobile,
  validateIndividualRegistration,
} from '@/auth/validation'

/**
 * Frontend auth client for the Express API.
 * OTP verification always happens on the server. This module never checks OTP codes locally.
 */
export const DEMO_INDIVIDUAL = {
  name: 'Anita Devi',
  mobile: '9988776655',
} as const

export const DEMO_WORKERS = [
  { workerId: 'BM-1001', mobile: '9876543210', name: 'Lakshmi Reddy' },
  { workerId: 'BM-1002', mobile: '9123456780', name: 'Ravi Kumar' },
] as const

const SESSION_KEY = 'bimamitra.session'
const CHALLENGE_KEY = 'bimamitra.otp'
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '/api/v1'

type ApiRole = 'INDIVIDUAL' | 'FIELD_WORKER' | 'ADMIN'
type ApiLanguage = 'EN' | 'TE' | 'HI'

type ApiErrorBody = { code?: string; message?: string }

type ApiUser = {
  id: string
  mobile: string
  fullName: string
  role: ApiRole
  workerId?: string | null
  village?: string | null
  preferredLanguage?: ApiLanguage | null
}

type ApiAuthSuccess = {
  accessToken: string
  tokenType: string
  user: ApiUser
}

type ApiRegistrationRequired = {
  needsRegistration: true
  registrationToken: string
  mobile: string
  message: string
}

type ApiOtpRequest = {
  challengeId: string
  mobile: string
  expiresInSeconds: number
  message: string
}

export interface AuthenticationService {
  requestOtp(mobile: string): Promise<AuthResult<OtpChallenge>>
  beginIndividualRegistration(input: IndividualRegistration): Promise<AuthResult<OtpChallenge>>
  /** @deprecated Use requestOtp. */
  requestFamilyOtp(mobile: string): Promise<AuthResult<OtpChallenge>>
  /** @deprecated Use requestOtp. */
  requestWorkerOtp(mobile: string, workerId?: string): Promise<AuthResult<OtpChallenge>>
  /** @deprecated Use requestOtp. */
  requestAdminOtp(mobile: string): Promise<AuthResult<OtpChallenge>>
  resendOtp(purpose: OtpPurpose): Promise<AuthResult<OtpChallenge>>
  verifyOtp(
    purpose: OtpPurpose,
    otp: string,
  ): Promise<AuthResult<AuthSession | RegistrationPending>>
  completeIndividualRegistration(
    registrationToken: string,
    input: Omit<IndividualRegistration, 'mobile'>,
  ): Promise<AuthResult<AuthSession>>
  logout(): Promise<void>
  readChallenge(purpose: OtpPurpose): OtpChallenge | null
  clearChallenge(): void
  readSession(): AuthSession | null
  clearSession(): void
  restoreSession(): Promise<AuthSession | null>
}

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function writeJson(storage: Storage, key: string, value: unknown) {
  storage.setItem(key, JSON.stringify(value))
}

function saveChallenge(challenge: OtpChallenge): OtpChallenge {
  writeJson(sessionStorage, CHALLENGE_KEY, challenge)
  return challenge
}

function readAnyChallenge(): OtpChallenge | null {
  return readJson<OtpChallenge>(sessionStorage, CHALLENGE_KEY)
}

function isSession(value: AuthSession | null): value is AuthSession {
  return Boolean(
    value &&
      value.accessToken &&
      (value.role === 'individual' || value.role === 'field-worker' || value.role === 'admin') &&
      value.mobile &&
      value.name,
  )
}

function toRole(role: ApiRole): Role {
  if (role === 'FIELD_WORKER') return 'field-worker'
  if (role === 'ADMIN') return 'admin'
  return 'individual'
}

function toLocale(language?: ApiLanguage | null): Locale | 'hi' | undefined {
  if (language === 'TE') return 'te'
  if (language === 'EN') return 'en'
  if (language === 'HI') return 'hi'
  return undefined
}

function fromLocale(locale: Locale | 'hi'): ApiLanguage {
  if (locale === 'te') return 'TE'
  if (locale === 'hi') return 'HI'
  return 'EN'
}

function mapErrorCode(code?: string): AuthErrorCode {
  switch (code) {
    case 'invalid-mobile':
    case 'invalid-otp':
    case 'expired-otp':
    case 'unknown-individual':
    case 'account-inactive':
    case 'already-registered':
    case 'worker-not-authorised':
    case 'invalid-worker-id':
    case 'invalid-name':
    case 'invalid-place':
    case 'invalid-state':
    case 'invalid-language':
    case 'missing-challenge':
    case 'unauthorized':
      return code
    default:
      return 'network'
  }
}

async function api<T>(path: string, init?: RequestInit & { token?: string }): Promise<AuthResult<T>> {
  try {
    const headers = new Headers(init?.headers)
    headers.set('Content-Type', 'application/json')
    if (init?.token) headers.set('Authorization', `Bearer ${init.token}`)
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
    })
    const text = await response.text()
    const body = text ? (JSON.parse(text) as unknown) : null
    if (!response.ok) {
      const error = (body as ApiErrorBody | null) ?? {}
      return { ok: false, error: mapErrorCode(error.code), message: error.message }
    }
    return { ok: true, value: body as T }
  } catch {
    return { ok: false, error: 'network', message: 'The sign-in service is unavailable.' }
  }
}

function toSession(payload: ApiAuthSuccess): AuthSession {
  return {
    accessToken: payload.accessToken,
    userId: payload.user.id,
    role: toRole(payload.user.role),
    name: payload.user.fullName,
    mobile: payload.user.mobile,
    place: payload.user.village ?? undefined,
    workerId: payload.user.workerId ?? undefined,
    preferredLanguage: toLocale(payload.user.preferredLanguage),
  }
}

function persistSession(session: AuthSession) {
  writeJson(localStorage, SESSION_KEY, session)
}

export const authenticationService: AuthenticationService = {
  async requestOtp(mobile) {
    if (!isIndianMobile(mobile)) return { ok: false, error: 'invalid-mobile' }
    const result = await api<ApiOtpRequest>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ mobile }),
    })
    if (!result.ok) return result
    return {
      ok: true,
      value: saveChallenge({
        challengeId: result.value.challengeId,
        purpose: 'login',
        mobile: result.value.mobile,
        expiresInSeconds: result.value.expiresInSeconds,
        message: result.value.message,
      }),
    }
  },

  async beginIndividualRegistration(input) {
    const invalid = validateIndividualRegistration(input)
    if (invalid) return { ok: false, error: invalid }
    const draft: IndividualRegistration = {
      name: input.name.trim(),
      mobile: input.mobile,
      state: input.state,
      district: input.district.trim(),
      village: input.village.trim(),
      preferredLanguage: input.preferredLanguage,
    }
    const result = await api<ApiOtpRequest>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({
        mobile: draft.mobile,
        registration: {
          fullName: draft.name,
          state: draft.state,
          district: draft.district,
          village: draft.village,
          preferredLanguage: fromLocale(draft.preferredLanguage),
        },
      }),
    })
    if (!result.ok) return result
    return {
      ok: true,
      value: saveChallenge({
        challengeId: result.value.challengeId,
        purpose: 'individual-register',
        mobile: result.value.mobile,
        expiresInSeconds: result.value.expiresInSeconds,
        message: result.value.message,
        draft,
      }),
    }
  },

  /** @deprecated Compatibility wrapper; login is unified. */
  requestFamilyOtp(mobile) {
    return this.requestOtp(mobile)
  },

  /** @deprecated Compatibility wrapper; login is unified (worker ID is ignored). */
  requestWorkerOtp(mobile, workerId) {
    void workerId
    return this.requestOtp(mobile)
  },

  /** @deprecated Compatibility wrapper; login is unified. */
  requestAdminOtp(mobile) {
    return this.requestOtp(mobile)
  },

  async resendOtp(purpose) {
    const current = readAnyChallenge()
    if (!current || current.purpose !== purpose) return { ok: false, error: 'missing-challenge' }
    if (purpose === 'login') return this.requestOtp(current.mobile)
    if (purpose === 'individual-register' && current.draft) {
      return this.beginIndividualRegistration(current.draft)
    }
    return { ok: false, error: 'missing-challenge' }
  },
  async verifyOtp(purpose, otp) {
    const current = readAnyChallenge()
    if (!current || current.purpose !== purpose) return { ok: false, error: 'missing-challenge' }
    const result = await api<ApiAuthSuccess | ApiRegistrationRequired>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId: current.challengeId, otp }),
    })
    if (!result.ok) return result

    const payload = result.value
    if ('needsRegistration' in payload && payload.needsRegistration) {
      sessionStorage.removeItem(CHALLENGE_KEY)
      return {
        ok: true,
        value: {
          registrationToken: payload.registrationToken,
          mobile: payload.mobile,
          message: payload.message,
        },
      }
    }

    if (!('accessToken' in payload)) return { ok: false, error: 'network' }
    const session = toSession(payload)
    persistSession(session)
    sessionStorage.removeItem(CHALLENGE_KEY)
    return { ok: true, value: session }
  },

  async completeIndividualRegistration(registrationToken, input) {
    const result = await api<ApiAuthSuccess>('/auth/individual/register', {
      method: 'POST',
      body: JSON.stringify({
        registrationToken,
        fullName: input.name.trim(),
        state: input.state,
        district: input.district.trim(),
        village: input.village.trim(),
        preferredLanguage: fromLocale(input.preferredLanguage),
      }),
    })
    if (!result.ok) return result
    const session = toSession(result.value)
    persistSession(session)
    sessionStorage.removeItem(CHALLENGE_KEY)
    return { ok: true, value: session }
  },

  async logout() {
    const session = this.readSession()
    if (session?.accessToken) {
      await api('/auth/logout', { method: 'POST', token: session.accessToken })
    }
    // Remove the offline copy on this phone, unless some changes were never sent (those are kept).
    await import('@/offline/sync').then((m) => m.clearOnSignOut()).catch(() => undefined)
    this.clearSession()
  },

  readChallenge(purpose) {
    const current = readAnyChallenge()
    if (!current || current.purpose !== purpose) return null
    return current
  },

  clearChallenge() {
    sessionStorage.removeItem(CHALLENGE_KEY)
  },

  readSession() {
    const session = readJson<AuthSession>(localStorage, SESSION_KEY)
    return isSession(session) ? session : null
  },

  clearSession() {
    localStorage.removeItem(SESSION_KEY)
    sessionStorage.removeItem(CHALLENGE_KEY)
  },

  async restoreSession() {
    const session = this.readSession()
    if (!session) return null
    const result = await api<ApiUser>('/users/me', { method: 'GET', token: session.accessToken })
    if (!result.ok) {
      // No connection: stay signed in so the policies and claims saved on this phone still open.
      // Only a refused sign-in (expired or revoked) signs the person out.
      if (result.error === 'network') return session
      this.clearSession()
      return null
    }
    const next: AuthSession = {
      accessToken: session.accessToken,
      userId: result.value.id,
      role: toRole(result.value.role),
      name: result.value.fullName,
      mobile: result.value.mobile,
      place: result.value.village ?? undefined,
      workerId: result.value.workerId ?? undefined,
      preferredLanguage: toLocale(result.value.preferredLanguage),
    }
    persistSession(next)
    return next
  },
}

export function loginPath(_role?: AuthSession['role']) {
  return '/'
}

export function homePath(role: AuthSession['role']) {
  if (role === 'individual') return '/individual/dashboard'
  if (role === 'admin') return '/admin/dashboard'
  return '/field-worker/dashboard'
}

export function formatMobile(mobile: string) {
  return `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`
}

export function preferredLanguageOf(draft: IndividualRegistration | undefined): Locale | 'hi' | null {
  return draft?.preferredLanguage ?? null
}

export function isAuthSession(value: AuthSession | RegistrationPending): value is AuthSession {
  return 'accessToken' in value
}
