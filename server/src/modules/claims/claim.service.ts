import { randomUUID } from 'node:crypto'
import path from 'node:path'
import type {
  ChecklistItemStatus,
  ClaimPreparationStatus,
  IncidentType,
  Role,
} from '@prisma/client'
import { env } from '../../config/env.js'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import { getObjectStorage } from '../../storage/object-storage.js'
import { ALLOWED_POLICY_MIME_TYPES, type AllowedPolicyMimeType } from '../policies/policy.constants.js'
import {
  assertWorkerCanAccessIndividual,
  getActiveConsent,
  listAssignedIndividualIds,
  writeAudit,
} from '../field-worker/access.service.js'
import { getSchemeByInsuranceType } from '../schemes/scheme.catalog.js'
import { REQUIREMENTS_FALLBACK, buildChecklistDocumentTypes } from './claim.checklist.js'
import { evaluateClaimHealth } from './claim.health.js'

function sanitizeFilename(name: string) {
  const base = path.basename(name).replace(/[^\w.\-()\s]+/g, '_').trim()
  return base.slice(0, 180) || 'claim-document'
}

function toClaimResponse(claim: Awaited<ReturnType<typeof loadClaim>>) {
  if (!claim) throw new AppError('not-found', 'Claim preparation was not found.', 404)
  const scheme = claim.policy
    ? getSchemeByInsuranceType(claim.policy.insuranceType)
    : null

  const assistanceRequests =
    'assistanceRequests' in claim && Array.isArray(claim.assistanceRequests)
      ? claim.assistanceRequests
      : []
  const fieldWorker =
    'fieldWorker' in claim && claim.fieldWorker
      ? claim.fieldWorker
      : null

  return {
    id: claim.id,
    claimReference: claim.claimReference,
    individualId: claim.individualId,
    policyId: claim.policyId,
    fieldWorkerId: claim.fieldWorkerId,
    assistanceSessionId: claim.assistanceSessionId,
    incidentType: claim.incidentType,
    incidentDate: claim.incidentDate?.toISOString().slice(0, 10) ?? null,
    incidentLocation: claim.incidentLocation,
    affectedPersonOrProperty: claim.affectedPersonOrProperty,
    incidentDescription: claim.incidentDescription,
    preparationStatus: claim.preparationStatus,
    individualConfirmedAt: claim.individualConfirmedAt?.toISOString() ?? null,
    clientRequestId: claim.clientRequestId,
    createdAt: claim.createdAt.toISOString(),
    updatedAt: claim.updatedAt.toISOString(),
    policy: claim.policy
      ? {
          id: claim.policy.id,
          insuranceType: claim.policy.insuranceType,
          insurerName: claim.policy.insurerName,
          policyNumberMasked: claim.policy.policyNumber
            ? `****${claim.policy.policyNumber.slice(-4)}`
            : null,
          status: claim.policy.status,
        }
      : null,
    fieldWorker: fieldWorker
      ? { id: fieldWorker.id, fullName: fieldWorker.fullName }
      : null,
    pendingDocumentCount: claim.checklistItems.filter(
      (item) => item.status === 'TO_BE_COLLECTED' || item.status === 'MISSING',
    ).length,
    pendingAssistanceCount: assistanceRequests.filter(
      (req) => !['COMPLETED', 'CANCELLED'].includes(req.status),
    ).length,
    assistanceSummary: assistanceRequests.map((req) => ({
      id: req.id,
      requestType: req.requestType,
      status: req.status,
      requesterRole: req.requesterRole,
      recipientRole: req.recipientRole,
      updatedAt: req.updatedAt.toISOString(),
    })),
    requirements: {
      documentsNeeded: scheme
        ? scheme.documentsNeeded.map((item) => item.en)
        : [],
      claimSteps: scheme ? scheme.claimSteps.map((item) => item.en) : [],
      deadlines: null as string | null,
      contactInfo: null as string | null,
      fallbackNotice: scheme ? null : REQUIREMENTS_FALLBACK,
    },
    checklist: claim.checklistItems.map((item) => ({
      id: item.id,
      documentType: item.documentType,
      requirementSource: item.requirementSource,
      status: item.status,
      notes: item.notes,
    })),
    documents: claim.documents.map((doc) => ({
      id: doc.id,
      checklistItemId: doc.checklistItemId,
      originalFilename: doc.originalFilename,
      mimeType: doc.mimeType,
      fileSize: doc.fileSize,
      uploadedByRole: doc.uploadedByRole,
      createdAt: doc.createdAt.toISOString(),
    })),
  }
}

async function nextClaimReference() {
  const latest = await prisma.claimPreparation.findFirst({
    orderBy: { claimReference: 'desc' },
    select: { claimReference: true },
  })
  const current = latest?.claimReference?.match(/(\d+)/)?.[1]
  const next = (current ? Number(current) : 0) + 1
  return `CLM-${String(next).padStart(4, '0')}`
}

const claimInclude = {
  policy: true,
  fieldWorker: { select: { id: true, fullName: true } },
  checklistItems: { orderBy: { createdAt: 'asc' as const } },
  documents: { orderBy: { createdAt: 'desc' as const } },
  assistanceRequests: {
    orderBy: { updatedAt: 'desc' as const },
    select: {
      id: true,
      requestType: true,
      status: true,
      requesterRole: true,
      recipientRole: true,
      updatedAt: true,
    },
  },
} as const

async function loadClaim(id: string) {
  return prisma.claimPreparation.findFirst({
    where: { id },
    include: claimInclude,
  })
}

async function assertClaimAccess(input: {
  claimId: string
  userId: string
  role: Role
}) {
  const claim = await loadClaim(input.claimId)
  if (!claim) throw new AppError('not-found', 'Claim preparation was not found.', 404)
  if (input.role === 'INDIVIDUAL') {
    if (claim.individualId !== input.userId) {
      throw new AppError('forbidden', 'You cannot access this claim preparation.', 403)
    }
    return claim
  }
  if (input.role === 'FIELD_WORKER') {
    await assertWorkerCanAccessIndividual(input.userId, claim.individualId)
    return claim
  }
  throw new AppError('forbidden', 'You cannot access this claim preparation.', 403)
}

function relevantPolicies(incidentType: IncidentType, insuranceType: string) {
  if (incidentType === 'ILLNESS_HOSPITALISATION') return insuranceType === 'HEALTH'
  if (incidentType === 'ACCIDENT') return insuranceType === 'MOTOR' || insuranceType === 'HEALTH'
  if (incidentType === 'CROP_LOSS') return insuranceType === 'CROP'
  if (incidentType === 'LIVESTOCK_LOSS') return insuranceType === 'LIVESTOCK'
  if (incidentType === 'DEATH_OF_EARNING_MEMBER') return insuranceType === 'LIFE'
  return true
}

export async function createClaimPreparation(input: {
  actorUserId: string
  actorRole: Role
  individualId: string
  fieldWorkerId?: string | null
  assistanceSessionId?: string | null
  incidentType: IncidentType
  incidentDate?: string | null
  incidentLocation?: string | null
  affectedPersonOrProperty?: string | null
  incidentDescription?: string | null
  policyId?: string | null
  clientRequestId?: string | null
}) {
  if (input.actorRole === 'INDIVIDUAL' && input.actorUserId !== input.individualId) {
    throw new AppError('forbidden', 'Families can only create claim preparations for themselves.', 403)
  }
  if (input.actorRole === 'FIELD_WORKER') {
    await assertWorkerCanAccessIndividual(input.actorUserId, input.individualId)
  }

  if (input.clientRequestId) {
    const existing = await prisma.claimPreparation.findUnique({
      where: { clientRequestId: input.clientRequestId },
      include: claimInclude,
    })
    if (existing) return toClaimResponse(existing)
  }

  let policy = null
  if (input.policyId) {
    policy = await prisma.policyDocument.findFirst({
      where: { id: input.policyId, userId: input.individualId },
    })
    if (!policy) throw new AppError('not-found', 'Policy was not found for this individual.', 404)
  }

  const schemeDocs = policy
    ? getSchemeByInsuranceType(policy.insuranceType)?.documentsNeeded.map((d) => d.en) ?? []
    : []
  const checklistTypes = buildChecklistDocumentTypes({
    incidentType: input.incidentType,
    insuranceType: policy?.insuranceType,
    schemeDocuments: schemeDocs,
  })

  const claimReference = await nextClaimReference()
  const claim = await prisma.claimPreparation.create({
    data: {
      claimReference,
      individualId: input.individualId,
      policyId: policy?.id ?? null,
      fieldWorkerId: input.actorRole === 'FIELD_WORKER' ? input.actorUserId : input.fieldWorkerId ?? null,
      assistanceSessionId: input.assistanceSessionId ?? null,
      incidentType: input.incidentType,
      incidentDate: input.incidentDate ? new Date(`${input.incidentDate}T00:00:00.000Z`) : null,
      incidentLocation: input.incidentLocation ?? null,
      affectedPersonOrProperty: input.affectedPersonOrProperty ?? null,
      incidentDescription: input.incidentDescription ?? null,
      preparationStatus: 'DRAFT',
      clientRequestId: input.clientRequestId ?? null,
      checklistItems: {
        create: checklistTypes.map((documentType) => ({
          documentType,
          requirementSource: schemeDocs.includes(documentType) ? 'SCHEME' : 'INCIDENT',
          status: 'TO_BE_COLLECTED',
        })),
      },
    },
    include: claimInclude,
  })

  if (input.actorRole === 'FIELD_WORKER') {
    await writeAudit({
      individualId: input.individualId,
      fieldWorkerId: input.actorUserId,
      actionType: 'CLAIM_PREP_CREATED',
      entityType: 'ClaimPreparation',
      entityId: claim.id,
    })
  }

  return toClaimResponse(claim)
}

export async function listClaimPreparations(input: { userId: string; role: Role }) {
  if (input.role === 'INDIVIDUAL') {
    const claims = await prisma.claimPreparation.findMany({
      where: { individualId: input.userId },
      orderBy: { updatedAt: 'desc' },
      include: claimInclude,
    })
    return claims.map((claim) => toClaimResponse(claim))
  }

  if (input.role !== 'FIELD_WORKER') {
    throw new AppError('forbidden', 'You cannot list claim preparations.', 403)
  }

  const assignedFamilyIds = await listAssignedIndividualIds(input.userId)
  if (!assignedFamilyIds.length) return []

  const permittedFamilyIds: string[] = []
  for (const individualId of assignedFamilyIds) {
    const consent = await getActiveConsent(input.userId, individualId)
    if (consent) permittedFamilyIds.push(individualId)
  }
  if (!permittedFamilyIds.length) return []

  const claims = await prisma.claimPreparation.findMany({
    where: { individualId: { in: permittedFamilyIds } },
    orderBy: { updatedAt: 'desc' },
    include: claimInclude,
  })
  return claims.map((claim) => toClaimResponse(claim))
}

export async function getClaimPreparation(input: {
  claimId: string
  userId: string
  role: Role
}) {
  const claim = await assertClaimAccess(input)
  return toClaimResponse(claim)
}

const isoDay = (d: Date | null | undefined) => d?.toISOString().slice(0, 10) ?? null

/** Today's date in India (IST), as YYYY-MM-DD. */
function todayInIndia() {
  return new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10)
}

export async function getClaimHealthCheck(input: {
  claimId: string
  userId: string
  role: Role
}) {
  const claim = await assertClaimAccess(input)
  const family = await prisma.user.findUnique({
    where: { id: claim.individualId },
    select: { fullName: true },
  })
  const policy = claim.policy
  return evaluateClaimHealth({
    today: todayInIndia(),
    incidentType: claim.incidentType,
    incidentDate: isoDay(claim.incidentDate),
    claimantName: family?.fullName ?? '',
    policy: policy
      ? {
          insuranceType: policy.insuranceType,
          status: policy.status,
          lifecycleStatus: policy.lifecycleStatus,
          policyholderName: policy.policyholderName,
          nomineeName: policy.nomineeName,
          startDate: isoDay(policy.startDate),
          expiryDate: isoDay(policy.expiryDate),
        }
      : null,
    checklist: claim.checklistItems.map((item) => ({
      documentType: item.documentType,
      status: item.status,
      hasUpload: claim.documents.some((doc) => doc.checklistItemId === item.id),
    })),
  })
}

export async function updateClaimPreparation(input: {
  claimId: string
  userId: string
  role: Role
  policyId?: string | null
  incidentType?: IncidentType
  incidentDate?: string | null
  incidentLocation?: string | null
  affectedPersonOrProperty?: string | null
  incidentDescription?: string | null
  preparationStatus?: ClaimPreparationStatus
  individualConfirmed?: boolean
  expectedUpdatedAt?: string
}) {
  const existing = await assertClaimAccess(input)

  if (input.expectedUpdatedAt) {
    const expectedMs = Date.parse(input.expectedUpdatedAt)
    if (Number.isFinite(expectedMs) && existing.updatedAt.getTime() !== expectedMs) {
      throw new AppError(
        'conflict',
        'This claim was updated elsewhere. Refresh and try again.',
        409,
      )
    }
  }

  let policyId = existing.policyId
  if (input.policyId !== undefined) {
    if (input.policyId) {
      const policy = await prisma.policyDocument.findFirst({
        where: { id: input.policyId, userId: existing.individualId },
      })
      if (!policy) throw new AppError('not-found', 'Policy was not found for this individual.', 404)
      policyId = policy.id
    } else {
      policyId = null
    }
  }

  const nextIncidentType = input.incidentType ?? existing.incidentType
  const incidentTypeChanged =
    input.incidentType !== undefined && input.incidentType !== existing.incidentType

  if (incidentTypeChanged) {
    // Keep uploaded documents, but flag checklist rows that may no longer match.
    await prisma.claimDocumentChecklist.updateMany({
      where: {
        claimPreparationId: existing.id,
        status: { in: ['AVAILABLE', 'TO_BE_COLLECTED'] },
      },
      data: {
        notes: 'Needs review after incident type change',
      },
    })

    const policy = policyId
      ? await prisma.policyDocument.findFirst({ where: { id: policyId } })
      : null
    const schemeDocs = policy
      ? getSchemeByInsuranceType(policy.insuranceType)?.documentsNeeded.map((d) => d.en) ?? []
      : []
    const checklistTypes = buildChecklistDocumentTypes({
      incidentType: nextIncidentType,
      insuranceType: policy?.insuranceType,
      schemeDocuments: schemeDocs,
    })
    const existingTypes = new Set(existing.checklistItems.map((item) => item.documentType))
    const toCreate = checklistTypes.filter((documentType) => !existingTypes.has(documentType))
    if (toCreate.length) {
      await prisma.claimDocumentChecklist.createMany({
        data: toCreate.map((documentType) => ({
          claimPreparationId: existing.id,
          documentType,
          requirementSource: schemeDocs.includes(documentType) ? 'SCHEME' : 'INCIDENT',
          status: 'TO_BE_COLLECTED' as const,
          notes: 'Added after incident type change — please review',
        })),
      })
    }
  }

  const claim = await prisma.claimPreparation.update({
    where: { id: existing.id },
    data: {
      policyId,
      incidentType: nextIncidentType,
      incidentDate:
        input.incidentDate === undefined
          ? existing.incidentDate
          : input.incidentDate
            ? new Date(`${input.incidentDate}T00:00:00.000Z`)
            : null,
      incidentLocation:
        input.incidentLocation === undefined ? existing.incidentLocation : input.incidentLocation,
      affectedPersonOrProperty:
        input.affectedPersonOrProperty === undefined
          ? existing.affectedPersonOrProperty
          : input.affectedPersonOrProperty,
      incidentDescription:
        input.incidentDescription === undefined
          ? existing.incidentDescription
          : input.incidentDescription,
      preparationStatus: input.preparationStatus ?? existing.preparationStatus,
      individualConfirmedAt:
        input.individualConfirmed && input.role === 'INDIVIDUAL'
          ? new Date()
          : existing.individualConfirmedAt,
    },
    include: claimInclude,
  })

  if (input.role === 'FIELD_WORKER') {
    await writeAudit({
      individualId: claim.individualId,
      fieldWorkerId: input.userId,
      actionType: 'CLAIM_PREP_UPDATED',
      entityType: 'ClaimPreparation',
      entityId: claim.id,
      metadata: {
        preparationStatus: claim.preparationStatus,
        incidentTypeChanged,
      },
    })
  }

  return toClaimResponse(claim)
}

export async function updateChecklistItem(input: {
  claimId: string
  checklistItemId: string
  userId: string
  role: Role
  status?: ChecklistItemStatus
  notes?: string | null
}) {
  await assertClaimAccess({ claimId: input.claimId, userId: input.userId, role: input.role })
  const item = await prisma.claimDocumentChecklist.findFirst({
    where: { id: input.checklistItemId, claimPreparationId: input.claimId },
  })
  if (!item) throw new AppError('not-found', 'Checklist item was not found.', 404)

  const updated = await prisma.claimDocumentChecklist.update({
    where: { id: item.id },
    data: {
      status: input.status ?? item.status,
      notes: input.notes === undefined ? item.notes : input.notes,
    },
  })
  return updated
}

export async function uploadClaimDocument(input: {
  claimId: string
  checklistItemId?: string | null
  userId: string
  role: Role
  file: Express.Multer.File
}) {
  const claim = await assertClaimAccess({
    claimId: input.claimId,
    userId: input.userId,
    role: input.role,
  })

  if (!ALLOWED_POLICY_MIME_TYPES.includes(input.file.mimetype as AllowedPolicyMimeType)) {
    throw new AppError('invalid-file-type', 'Upload a PDF, JPG or PNG document.', 400)
  }
  if (input.file.size <= 0 || input.file.size > env.POLICY_MAX_BYTES) {
    throw new AppError('invalid-file-size', 'File is too large.', 400)
  }

  if (input.checklistItemId) {
    const item = await prisma.claimDocumentChecklist.findFirst({
      where: { id: input.checklistItemId, claimPreparationId: claim.id },
    })
    if (!item) throw new AppError('not-found', 'Checklist item was not found.', 404)
  }

  const docId = randomUUID()
  const ext =
    input.file.mimetype === 'application/pdf'
      ? 'pdf'
      : input.file.mimetype === 'image/png'
        ? 'png'
        : 'jpg'
  const storageKey = `claims/${claim.individualId}/${claim.id}/${docId}.${ext}`
  await getObjectStorage().put({
    key: storageKey,
    body: input.file.buffer,
    contentType: input.file.mimetype,
  })

  try {
    const doc = await prisma.claimSupportingDocument.create({
      data: {
        id: docId,
        claimPreparationId: claim.id,
        checklistItemId: input.checklistItemId ?? null,
        originalFilename: sanitizeFilename(input.file.originalname),
        storageKey,
        mimeType: input.file.mimetype,
        fileSize: input.file.size,
        uploadedByRole: input.role,
        uploadedByUserId: input.userId,
      },
    })
    if (input.checklistItemId) {
      await prisma.claimDocumentChecklist.update({
        where: { id: input.checklistItemId },
        data: { status: 'AVAILABLE' },
      })
    }
    if (input.role === 'FIELD_WORKER') {
      await writeAudit({
        individualId: claim.individualId,
        fieldWorkerId: input.userId,
        actionType: 'CLAIM_DOCUMENT_UPLOADED',
        entityType: 'ClaimSupportingDocument',
        entityId: doc.id,
      })
    }
    return doc
  } catch (error) {
    await getObjectStorage().delete(storageKey).catch(() => undefined)
    throw error
  }
}

export async function suggestPoliciesForIncident(input: {
  individualId: string
  userId: string
  role: Role
  incidentType: IncidentType
}) {
  if (input.role === 'INDIVIDUAL' && input.userId !== input.individualId) {
    throw new AppError('forbidden', 'You cannot view these policies.', 403)
  }
  if (input.role === 'FIELD_WORKER') {
    await assertWorkerCanAccessIndividual(input.userId, input.individualId)
  }
  const policies = await prisma.policyDocument.findMany({
    where: { userId: input.individualId, status: 'CONFIRMED' },
    orderBy: { updatedAt: 'desc' },
  })
  // Draft policies (e.g. added by a field worker) cannot be chosen until the individual confirms them.
  const pendingConfirmation = await prisma.policyDocument.count({
    where: { userId: input.individualId, status: 'DRAFT' },
  })
  return {
    pendingConfirmation,
    items: policies.map((policy) => ({
      id: policy.id,
      insuranceType: policy.insuranceType,
      insurerName: policy.insurerName,
      policyNumberMasked: policy.policyNumber ? `****${policy.policyNumber.slice(-4)}` : null,
      possiblyRelevant: relevantPolicies(input.incidentType, policy.insuranceType),
      note: relevantPolicies(input.incidentType, policy.insuranceType)
        ? 'May be relevant based on insurance category. Confirm with the individual and insurer.'
        : 'Not an automatic match. Further verification may be needed.',
    })),
    disclaimer:
      'Suraksha Saathi does not declare a policy eligible for a claim. Confirm requirements with the insurer or scheme authority.',
  }
}

export async function getClaimDocumentFile(input: {
  claimId: string
  documentId: string
  userId: string
  role: Role
}) {
  const claim = await assertClaimAccess({
    claimId: input.claimId,
    userId: input.userId,
    role: input.role,
  })
  const doc = await prisma.claimSupportingDocument.findFirst({
    where: { id: input.documentId, claimPreparationId: claim.id },
  })
  if (!doc) throw new AppError('not-found', 'Document was not found.', 404)
  const stored = await getObjectStorage().get(doc.storageKey)
  return { doc, stream: stored.body, contentType: stored.contentType ?? doc.mimeType }
}
