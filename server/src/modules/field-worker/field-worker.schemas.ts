import { z } from 'zod'

export const individualsQuerySchema = z.object({
  search: z.string().trim().optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/)
    .optional(),
  village: z.string().trim().min(1).max(80).optional(),
  district: z.string().trim().min(1).max(80).optional(),
  assistanceStatus: z
    .enum(['ACTIVE', 'PENDING_FOLLOW_UP', 'COMPLETED', 'CANCELLED'])
    .optional(),
})

export const assistanceCreateSchema = z.object({
  individualId: z.string().uuid(),
  assistanceType: z.enum([
    'FIND_INDIVIDUAL',
    'POLICY_MANAGEMENT',
    'CLAIM_PREPARATION',
    'FOLLOW_UP',
    'OTHER',
  ]),
  notes: z.string().trim().max(2000).optional().nullable(),
})

export const assistanceUpdateSchema = z.object({
  status: z.enum(['ACTIVE', 'PENDING_FOLLOW_UP', 'COMPLETED', 'CANCELLED']).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
})

export const followUpCreateSchema = z.object({
  individualId: z.string().uuid(),
  assistanceSessionId: z.string().uuid().optional().nullable(),
  description: z.string().trim().min(3).max(500),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
})

export const followUpUpdateSchema = z.object({
  status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).optional(),
  description: z.string().trim().min(3).max(500).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
})

export const consentGrantSchema = z.object({
  fieldWorkerId: z.string().uuid(),
  consentPurpose: z
    .enum(['POLICY_ASSISTANCE', 'CLAIM_PREPARATION', 'GENERAL_ASSISTANCE'])
    .default('GENERAL_ASSISTANCE'),
})

export const checkIndividualMobileSchema = z.object({
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid Indian mobile number'),
})

export const assistedRegisterStartSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid Indian mobile number'),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().min(2).max(80),
  preferredLanguage: z.enum(['EN', 'TE', 'HI']),
  registrationConsent: z.literal(true),
  requestOngoingAssistance: z.boolean(),
})

export const assistedRegisterVerifySchema = z.object({
  challengeId: z.string().uuid(),
  otp: z.string().regex(/^\d{6}$/),
})

export const assistedAccessStartSchema = z.object({
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid Indian mobile number'),
  consentPurpose: z
    .enum(['POLICY_ASSISTANCE', 'CLAIM_PREPARATION', 'GENERAL_ASSISTANCE'])
    .default('GENERAL_ASSISTANCE'),
})

export const assistedAccessVerifySchema = z.object({
  challengeId: z.string().uuid(),
  otp: z.string().regex(/^\d{6}$/),
})
