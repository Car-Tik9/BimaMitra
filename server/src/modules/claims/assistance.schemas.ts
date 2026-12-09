import { z } from 'zod'

const individualRequestTypes = [
  'UNDERSTAND_REQUIREMENTS',
  'IDENTIFY_POLICY',
  'COMPLETE_INCIDENT_DETAILS',
  'UNDERSTAND_DOCUMENTS',
  'HELP_UPLOADING_DOCUMENTS',
  'GENERAL_CLAIM_ASSISTANCE',
] as const

const workerRequestTypes = [
  'MISSING_DOCUMENTS',
  'ADDITIONAL_INCIDENT_DETAILS',
  'POLICY_INFORMATION',
  'INSURED_PERSON_CONFIRMATION',
  'DOCUMENT_CLARIFICATION',
  'REVIEW_ENTERED_DETAILS',
  'OTHER_INFORMATION',
] as const

export const assistanceRequestTypes = [...individualRequestTypes, ...workerRequestTypes] as const

export const createAssistanceRequestSchema = z.object({
  claimPreparationId: z.string().uuid(),
  requestType: z.enum(assistanceRequestTypes),
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(3).max(4000),
  dueAt: z.string().datetime().optional().nullable(),
  checklistItemId: z.string().uuid().optional().nullable(),
  message: z.string().trim().max(4000).optional().nullable(),
})

export const updateAssistanceStatusSchema = z.object({
  status: z.enum([
    'REQUESTED',
    'ACCEPTED',
    'IN_PROGRESS',
    'WAITING_FOR_INDIVIDUAL',
    'WAITING_FOR_FIELD_WORKER',
    'RESPONDED',
    'COMPLETED',
    'CANCELLED',
  ]),
  note: z.string().trim().max(1000).optional().nullable(),
})

export const assistanceMessageSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  attachmentDocumentId: z.string().uuid().optional().nullable(),
})

export const listAssistanceQuerySchema = z.object({
  claimPreparationId: z.string().uuid().optional(),
  status: z
    .enum([
      'REQUESTED',
      'ACCEPTED',
      'IN_PROGRESS',
      'WAITING_FOR_INDIVIDUAL',
      'WAITING_FOR_FIELD_WORKER',
      'RESPONDED',
      'COMPLETED',
      'CANCELLED',
    ])
    .optional(),
  direction: z.enum(['SENT', 'RECEIVED', 'ALL']).optional(),
  incidentType: z
    .enum([
      'ILLNESS_HOSPITALISATION',
      'ACCIDENT',
      'CROP_LOSS',
      'LIVESTOCK_LOSS',
      'DEATH_OF_EARNING_MEMBER',
    ])
    .optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  unassigned: z.enum(['true', 'false']).optional(),
  overdue: z.enum(['true', 'false']).optional(),
})

export const adminAssignAssistanceSchema = z.object({
  fieldWorkerId: z.string().uuid(),
  note: z.string().trim().max(1000).optional().nullable(),
})

export const INDIVIDUAL_REQUEST_TYPES = individualRequestTypes
export const WORKER_REQUEST_TYPES = workerRequestTypes
