import { z } from 'zod'

export const assignIndividualSchema = z.object({
  individualId: z.string().uuid(),
  fieldWorkerId: z.string().uuid(),
  assignmentType: z.enum(['MANUAL', 'GEOGRAPHICAL']).default('MANUAL'),
  grantConsent: z.boolean().optional().default(false),
  consentPurpose: z
    .enum(['POLICY_ASSISTANCE', 'CLAIM_PREPARATION', 'GENERAL_ASSISTANCE'])
    .optional()
    .default('GENERAL_ASSISTANCE'),
})

export const reassignIndividualSchema = z.object({
  individualId: z.string().uuid(),
  fieldWorkerId: z.string().uuid(),
  grantConsent: z.boolean().optional().default(false),
})

export const assignmentListQuerySchema = z.object({
  fieldWorkerId: z.string().uuid().optional(),
  individualId: z.string().uuid().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  stateName: z.string().trim().min(1).max(80).optional(),
  district: z.string().trim().min(1).max(80).optional(),
  village: z.string().trim().min(1).max(80).optional(),
  history: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .optional()
    .transform((value) => value === true || value === 'true'),
})

export const individualSearchQuerySchema = z.object({
  search: z.string().trim().optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/)
    .optional(),
  stateName: z.string().trim().min(1).max(80).optional(),
  district: z.string().trim().min(1).max(80).optional(),
  village: z.string().trim().min(1).max(80).optional(),
})

export const serviceAreaSchema = z.object({
  fieldWorkerId: z.string().uuid(),
  stateName: z.string().trim().min(2).max(80),
  district: z.string().trim().min(1).max(80).optional().nullable(),
  mandal: z.string().trim().min(1).max(80).optional().nullable(),
  village: z.string().trim().min(1).max(80).optional().nullable(),
})

export const reassignmentRequestSchema = z.object({
  reason: z.string().trim().max(500).optional(),
})
