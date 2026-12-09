import { z } from 'zod'

export const claimCreateSchema = z.object({
  individualId: z.string().uuid().optional(),
  assistanceSessionId: z.string().uuid().optional().nullable(),
  incidentType: z.enum([
    'ILLNESS_HOSPITALISATION',
    'ACCIDENT',
    'CROP_LOSS',
    'LIVESTOCK_LOSS',
    'DEATH_OF_EARNING_MEMBER',
  ]),
  incidentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  incidentLocation: z.string().trim().max(200).optional().nullable(),
  affectedPersonOrProperty: z.string().trim().max(200).optional().nullable(),
  incidentDescription: z.string().trim().max(2000).optional().nullable(),
  policyId: z.string().uuid().optional().nullable(),
  clientRequestId: z.string().uuid().optional().nullable(),
})

export const claimUpdateSchema = z.object({
  policyId: z.string().uuid().optional().nullable(),
  incidentType: z
    .enum([
      'ILLNESS_HOSPITALISATION',
      'ACCIDENT',
      'CROP_LOSS',
      'LIVESTOCK_LOSS',
      'DEATH_OF_EARNING_MEMBER',
    ])
    .optional(),
  incidentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  incidentLocation: z.string().trim().max(200).optional().nullable(),
  affectedPersonOrProperty: z.string().trim().max(200).optional().nullable(),
  incidentDescription: z.string().trim().max(2000).optional().nullable(),
  preparationStatus: z
    .enum([
      'DRAFT',
      'IN_PROGRESS',
      'DOCUMENTS_PENDING',
      'READY_FOR_INDIVIDUAL_REVIEW',
      'READY_FOR_EXTERNAL_SUBMISSION',
      'CLOSED',
    ])
    .optional(),
  individualConfirmed: z.boolean().optional(),
  /** ISO timestamp of the claim's last known updatedAt — rejects silent overwrites. */
  expectedUpdatedAt: z.string().datetime().optional(),
})

export const checklistUpdateSchema = z.object({
  status: z.enum(['AVAILABLE', 'MISSING', 'NOT_APPLICABLE', 'TO_BE_COLLECTED']).optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
})

export const suggestPoliciesSchema = z.object({
  individualId: z.string().uuid().optional(),
  incidentType: z.enum([
    'ILLNESS_HOSPITALISATION',
    'ACCIDENT',
    'CROP_LOSS',
    'LIVESTOCK_LOSS',
    'DEATH_OF_EARNING_MEMBER',
  ]),
})
