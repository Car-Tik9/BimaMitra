export type InsuranceType = 'HEALTH' | 'LIFE' | 'MOTOR' | 'CROP' | 'LIVESTOCK' | 'OTHER'

export type PolicyStatus = 'DRAFT' | 'CONFIRMED'

export type PolicyInputMethod = 'MANUAL' | 'OCR'

export type FieldSource = 'MANUAL' | 'OCR'

export type PremiumFrequency =
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'HALF_YEARLY'
  | 'YEARLY'
  | 'ONE_TIME'
  | 'OTHER'

export type PolicyDocument = {
  id: string
  insuranceType: InsuranceType
  status: PolicyStatus
  inputMethod: PolicyInputMethod
  insurerName: string | null
  policyNumber: string | null
  policyholderName: string | null
  startDate: string | null
  expiryDate: string | null
  sumInsured: number | null
  premiumAmount: number | null
  premiumFrequency: PremiumFrequency | null
  nomineeName: string | null
  categoryDetails: Record<string, unknown>
  fieldSources: Record<string, FieldSource>
  hasDocument: boolean
  originalFilename: string | null
  mimeType: string | null
  fileSize: number | null
  processingStatus: 'UPLOADED' | null
  createdAt: string
  updatedAt: string
  uploadedAt: string | null
}

export type PolicyErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'invalid-file-type'
  | 'invalid-file-size'
  | 'missing-file'
  | 'invalid-request'
  | 'validation-failed'
  | 'not-found'
  | 'duplicate-policy'
  | 'network'

export type PolicyResult<T> = { ok: true; value: T } | { ok: false; error: PolicyErrorCode; message?: string }

export const INSURANCE_TYPE_OPTIONS: InsuranceType[] = [
  'HEALTH',
  'LIFE',
  'MOTOR',
  'CROP',
  'LIVESTOCK',
  'OTHER',
]

export const PREMIUM_FREQUENCY_OPTIONS: PremiumFrequency[] = [
  'MONTHLY',
  'QUARTERLY',
  'HALF_YEARLY',
  'YEARLY',
  'ONE_TIME',
  'OTHER',
]

export const POLICY_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'
export const POLICY_MAX_BYTES = 10 * 1024 * 1024
export const POLICY_ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png'] as const
