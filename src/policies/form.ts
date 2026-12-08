import type { Messages } from '@/i18n/messages'
import {
  POLICY_ALLOWED_MIME,
  POLICY_MAX_BYTES,
  type InsuranceType,
  type PolicyDocument,
  type PolicyStatus,
  type PremiumFrequency,
} from '@/policies/types'

export type PolicyFormValues = {
  insuranceType: InsuranceType
  insurerName: string
  policyNumber: string
  policyholderName: string
  startDate: string
  expiryDate: string
  sumInsured: string
  premiumAmount: string
  premiumFrequency: PremiumFrequency | ''
  nomineeName: string
  categoryDetails: Record<string, string>
  document: File | null
}

export type PolicyFieldKey =
  | keyof PolicyFormValues
  | `categoryDetails.${string}`

export type CategoryFieldDef = {
  key: string
  input: 'text' | 'number' | 'date' | 'select' | 'textarea'
  options?: string[]
  requiredOnConfirm?: boolean
}

export const CATEGORY_FIELDS: Record<InsuranceType, CategoryFieldDef[]> = {
  HEALTH: [
    {
      key: 'coverageType',
      input: 'select',
      options: ['INDIVIDUAL', 'FAMILY'],
      requiredOnConfirm: true,
    },
    { key: 'membersCovered', input: 'number' },
    { key: 'preExistingNotes', input: 'textarea' },
  ],
  LIFE: [
    { key: 'lifeAssuredName', input: 'text' },
    { key: 'termYears', input: 'number' },
    { key: 'maturityDate', input: 'date' },
  ],
  MOTOR: [
    { key: 'vehicleNumber', input: 'text', requiredOnConfirm: true },
    { key: 'vehicleMakeModel', input: 'text' },
    {
      key: 'vehicleType',
      input: 'select',
      options: ['TWO_WHEELER', 'FOUR_WHEELER', 'COMMERCIAL', 'OTHER'],
    },
    { key: 'registrationYear', input: 'number' },
  ],
  CROP: [
    { key: 'cropName', input: 'text', requiredOnConfirm: true },
    { key: 'season', input: 'text' },
    { key: 'landArea', input: 'text' },
    { key: 'surveyNumber', input: 'text' },
  ],
  LIVESTOCK: [
    { key: 'animalType', input: 'text', requiredOnConfirm: true },
    { key: 'animalCount', input: 'number' },
    { key: 'tagNumbers', input: 'text' },
  ],
  OTHER: [{ key: 'description', input: 'textarea' }],
}

export function emptyCategoryDetails(type: InsuranceType): Record<string, string> {
  return Object.fromEntries(CATEGORY_FIELDS[type].map((field) => [field.key, '']))
}

export function createEmptyPolicyForm(type: InsuranceType): PolicyFormValues {
  return {
    insuranceType: type,
    insurerName: '',
    policyNumber: '',
    policyholderName: '',
    startDate: '',
    expiryDate: '',
    sumInsured: '',
    premiumAmount: '',
    premiumFrequency: '',
    nomineeName: '',
    categoryDetails: emptyCategoryDetails(type),
    document: null,
  }
}

/** Switches the policy type, keeping the common details and attached document. */
export function changePolicyType(values: PolicyFormValues, type: InsuranceType): PolicyFormValues {
  if (values.insuranceType === type) return values
  return { ...values, insuranceType: type, categoryDetails: emptyCategoryDetails(type) }
}

export function policyToFormValues(policy: PolicyDocument): PolicyFormValues {
  const base = emptyCategoryDetails(policy.insuranceType)
  for (const key of Object.keys(base)) {
    const value = policy.categoryDetails[key]
    base[key] = value == null ? '' : String(value)
  }
  return {
    insuranceType: policy.insuranceType,
    insurerName: policy.insurerName ?? '',
    policyNumber: policy.policyNumber ?? '',
    policyholderName: policy.policyholderName ?? '',
    startDate: policy.startDate ?? '',
    expiryDate: policy.expiryDate ?? '',
    sumInsured: policy.sumInsured == null ? '' : String(policy.sumInsured),
    premiumAmount: policy.premiumAmount == null ? '' : String(policy.premiumAmount),
    premiumFrequency: policy.premiumFrequency ?? '',
    nomineeName: policy.nomineeName ?? '',
    categoryDetails: base,
    document: null,
  }
}

export type PolicyFormErrors = Partial<Record<string, string>>

export function validatePolicyForm(
  values: PolicyFormValues,
  status: PolicyStatus,
  copy: Messages['policyForm'],
): PolicyFormErrors {
  const errors: PolicyFormErrors = {}

  if (values.document) {
    if (!POLICY_ALLOWED_MIME.includes(values.document.type as (typeof POLICY_ALLOWED_MIME)[number])) {
      errors.document = copy.errors.fileType
    } else if (values.document.size > POLICY_MAX_BYTES) {
      errors.document = copy.errors.fileSize
    }
  }

  if (status === 'DRAFT') return errors

  if (!values.insurerName.trim()) errors.insurerName = copy.errors.required
  if (!values.policyNumber.trim()) errors.policyNumber = copy.errors.required
  if (!values.policyholderName.trim()) errors.policyholderName = copy.errors.required
  if (!values.startDate) errors.startDate = copy.errors.required
  if (!values.expiryDate) errors.expiryDate = copy.errors.required
  if (!values.sumInsured.trim()) errors.sumInsured = copy.errors.required
  if (!values.premiumAmount.trim()) errors.premiumAmount = copy.errors.required
  if (!values.premiumFrequency) errors.premiumFrequency = copy.errors.required

  if (values.startDate && values.expiryDate && values.expiryDate < values.startDate) {
    errors.expiryDate = copy.errors.dateOrder
  }

  if (values.insuranceType === 'LIFE' && !values.nomineeName.trim()) {
    errors.nomineeName = copy.errors.required
  }

  for (const field of CATEGORY_FIELDS[values.insuranceType]) {
    if (field.requiredOnConfirm && !values.categoryDetails[field.key]?.trim()) {
      errors[`categoryDetails.${field.key}`] = copy.errors.required
    }
  }

  return errors
}

export function formValuesToPayload(values: PolicyFormValues, status: PolicyStatus) {
  const categoryDetails: Record<string, string | number | null> = {}
  for (const field of CATEGORY_FIELDS[values.insuranceType]) {
    const raw = values.categoryDetails[field.key]?.trim() ?? ''
    if (!raw) {
      categoryDetails[field.key] = null
      continue
    }
    if (field.input === 'number') {
      categoryDetails[field.key] = Number(raw)
    } else {
      categoryDetails[field.key] = raw
    }
  }

  return {
    insuranceType: values.insuranceType,
    status,
    insurerName: values.insurerName.trim() || null,
    policyNumber: values.policyNumber.trim() || null,
    policyholderName: values.policyholderName.trim() || null,
    startDate: values.startDate || null,
    expiryDate: values.expiryDate || null,
    sumInsured: values.sumInsured.trim() ? Number(values.sumInsured.replace(/,/g, '')) : null,
    premiumAmount: values.premiumAmount.trim() ? Number(values.premiumAmount.replace(/,/g, '')) : null,
    premiumFrequency: values.premiumFrequency || null,
    nomineeName: values.nomineeName.trim() || null,
    categoryDetails,
  }
}
