export const ALLOWED_POLICY_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const

export type AllowedPolicyMimeType = (typeof ALLOWED_POLICY_MIME_TYPES)[number]

export const INSURANCE_TYPES = ['HEALTH', 'LIFE', 'MOTOR', 'CROP', 'LIVESTOCK', 'OTHER'] as const

export type InsuranceTypeValue = (typeof INSURANCE_TYPES)[number]

export const POLICY_STATUSES = ['DRAFT', 'CONFIRMED'] as const

export const PREMIUM_FREQUENCIES = [
  'MONTHLY',
  'QUARTERLY',
  'HALF_YEARLY',
  'YEARLY',
  'ONE_TIME',
  'OTHER',
] as const

export const FIELD_SOURCE_VALUES = ['MANUAL', 'OCR', 'FIELD_WORKER'] as const

export type FieldSourceValue = (typeof FIELD_SOURCE_VALUES)[number]

/** Common policy form fields that can carry a MANUAL/OCR source. */
export const COMMON_POLICY_FIELD_KEYS = [
  'insuranceType',
  'insurerName',
  'policyNumber',
  'policyholderName',
  'startDate',
  'expiryDate',
  'sumInsured',
  'premiumAmount',
  'premiumFrequency',
  'nomineeName',
] as const

export type CommonPolicyFieldKey = (typeof COMMON_POLICY_FIELD_KEYS)[number]
