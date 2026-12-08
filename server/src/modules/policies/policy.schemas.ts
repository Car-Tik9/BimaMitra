import { z } from 'zod'
import {
  INSURANCE_TYPES,
  POLICY_STATUSES,
  PREMIUM_FREQUENCIES,
} from './policy.constants.js'

export const insuranceTypeSchema = z.enum(INSURANCE_TYPES)
export const policyStatusSchema = z.enum(POLICY_STATUSES)
export const premiumFrequencySchema = z.enum(PREMIUM_FREQUENCIES)

function emptyToNull(value: unknown) {
  if (value == null) return null
  if (typeof value === 'string' && value.trim() === '') return null
  return value
}

const optionalText = z.preprocess(emptyToNull, z.string().trim().min(1).nullable()).optional()

const optionalDate = z.preprocess((value, ctx) => {
  const normalized = emptyToNull(value)
  if (normalized == null) return null
  const text = String(normalized).trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    ctx.addIssue({ code: 'custom', message: 'Use a valid date (YYYY-MM-DD).' })
    return z.NEVER
  }
  const date = new Date(`${text}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) {
    ctx.addIssue({ code: 'custom', message: 'Use a valid date (YYYY-MM-DD).' })
    return z.NEVER
  }
  return text
}, z.string().nullable()).optional()

const optionalMoney = z.preprocess((value, ctx) => {
  const normalized = emptyToNull(value)
  if (normalized == null) return null
  const amount =
    typeof normalized === 'number' ? normalized : Number(String(normalized).replace(/,/g, '').trim())
  if (!Number.isFinite(amount) || amount < 0) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid amount.' })
    return z.NEVER
  }
  return amount
}, z.number().nullable()).optional()

const optionalPositiveInt = z.preprocess((value) => {
  const normalized = emptyToNull(value)
  if (normalized == null) return null
  return Number(normalized)
}, z.number().int().positive().nullable()).optional()

const optionalYear = z.preprocess((value) => {
  const normalized = emptyToNull(value)
  if (normalized == null) return null
  return Number(normalized)
}, z.number().int().min(1950).max(2100).nullable()).optional()

const healthDetailsSchema = z.object({
  coverageType: z.preprocess(emptyToNull, z.enum(['INDIVIDUAL', 'FAMILY']).nullable()).optional(),
  membersCovered: optionalPositiveInt,
  preExistingNotes: optionalText,
})

const lifeDetailsSchema = z.object({
  lifeAssuredName: optionalText,
  termYears: optionalPositiveInt,
  maturityDate: optionalDate,
})

const motorDetailsSchema = z.object({
  vehicleNumber: optionalText,
  vehicleMakeModel: optionalText,
  vehicleType: z
    .preprocess(emptyToNull, z.enum(['TWO_WHEELER', 'FOUR_WHEELER', 'COMMERCIAL', 'OTHER']).nullable())
    .optional(),
  registrationYear: optionalYear,
})

const cropDetailsSchema = z.object({
  cropName: optionalText,
  season: optionalText,
  landArea: optionalText,
  surveyNumber: optionalText,
})

const livestockDetailsSchema = z.object({
  animalType: optionalText,
  animalCount: optionalPositiveInt,
  tagNumbers: optionalText,
})

const otherDetailsSchema = z.object({
  description: optionalText,
})

export const policyPayloadSchema = z.object({
  insuranceType: insuranceTypeSchema,
  status: policyStatusSchema.default('DRAFT'),
  insurerName: optionalText,
  policyNumber: optionalText,
  policyholderName: optionalText,
  startDate: optionalDate,
  expiryDate: optionalDate,
  sumInsured: optionalMoney,
  premiumAmount: optionalMoney,
  premiumFrequency: z.preprocess(emptyToNull, premiumFrequencySchema.nullable()).optional(),
  nomineeName: optionalText,
  categoryDetails: z.unknown().optional(),
})

export type PolicyPayload = z.infer<typeof policyPayloadSchema>

export function parseCategoryDetails(insuranceType: z.infer<typeof insuranceTypeSchema>, raw: unknown) {
  const value = raw ?? {}
  switch (insuranceType) {
    case 'HEALTH':
      return healthDetailsSchema.parse(value)
    case 'LIFE':
      return lifeDetailsSchema.parse(value)
    case 'MOTOR':
      return motorDetailsSchema.parse(value)
    case 'CROP':
      return cropDetailsSchema.parse(value)
    case 'LIVESTOCK':
      return livestockDetailsSchema.parse(value)
    case 'OTHER':
      return otherDetailsSchema.parse(value)
  }
}

export function assertConfirmedPolicy(payload: PolicyPayload, categoryDetails: Record<string, unknown>) {
  const missing: string[] = []
  if (!payload.insurerName) missing.push('insurerName')
  if (!payload.policyNumber) missing.push('policyNumber')
  if (!payload.policyholderName) missing.push('policyholderName')
  if (!payload.startDate) missing.push('startDate')
  if (!payload.expiryDate) missing.push('expiryDate')
  if (payload.sumInsured == null) missing.push('sumInsured')
  if (payload.premiumAmount == null) missing.push('premiumAmount')
  if (!payload.premiumFrequency) missing.push('premiumFrequency')

  if (payload.startDate && payload.expiryDate && payload.expiryDate < payload.startDate) {
    throw Object.assign(new Error('Policy expiry date must be on or after the start date.'), {
      code: 'invalid-request',
    })
  }

  if (payload.insuranceType === 'LIFE' && !payload.nomineeName) missing.push('nomineeName')
  if (payload.insuranceType === 'HEALTH' && !categoryDetails.coverageType) missing.push('coverageType')
  if (payload.insuranceType === 'MOTOR' && !categoryDetails.vehicleNumber) missing.push('vehicleNumber')
  if (payload.insuranceType === 'CROP' && !categoryDetails.cropName) missing.push('cropName')
  if (payload.insuranceType === 'LIVESTOCK' && !categoryDetails.animalType) missing.push('animalType')

  if (missing.length) {
    throw Object.assign(new Error(`Complete required fields before confirming: ${missing.join(', ')}.`), {
      code: 'validation-failed',
      fields: missing,
    })
  }
}

export function parsePolicyBody(raw: unknown) {
  const body = (raw ?? {}) as Record<string, unknown>
  let categoryDetails = body.categoryDetails
  if (typeof categoryDetails === 'string') {
    try {
      categoryDetails = JSON.parse(categoryDetails)
    } catch {
      throw Object.assign(new Error('categoryDetails must be valid JSON.'), { code: 'invalid-request' })
    }
  }

  const parsed = policyPayloadSchema.parse({
    ...body,
    premiumFrequency:
      body.premiumFrequency === '' || body.premiumFrequency == null ? null : body.premiumFrequency,
  })

  const details = parseCategoryDetails(parsed.insuranceType, categoryDetails)
  return { ...parsed, categoryDetails: details }
}
