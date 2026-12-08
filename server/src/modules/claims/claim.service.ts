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
import { assertWorkerCanAccessFamily, writeAudit } from '../field-worker/access.service.js'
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

  return {
    id: claim.id,
    familyId: claim.familyId,
    policyId: claim.policyId,
    fieldWorkerId: claim.fieldWorkerId,
    assistanceSessionId: claim.assistanceSessionId,
    incidentType: claim.incidentType,
    incidentDate: claim.incidentDate?.toISOString().slice(0, 10) ?? null,
    incidentLocation: claim.incidentLocation,
    affectedPersonOrProperty: claim.affectedPersonOrProperty,
    incidentDescription: claim.incidentDescription,
    preparationStatus: claim.preparationStatus,
    familyConfirmedAt: claim.familyConfirmedAt?.toISOString() ?? null,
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

async function loadClaim(id: string) {
  return prisma.claimPreparation.findFirst({
    where: { id },
    include: {
      policy: true,
      checklistItems: { orderBy: { createdAt: 'asc' } },
      documents: { orderBy: { createdAt: 'desc' } },
    },
  })
}

async function assertClaimAccess(input: {
  claimId: string
  userId: string
  role: Role
}) {
  const claim = await loadClaim(input.claimId)
  if (!claim) throw new AppError('not-found', 'Claim preparation was not found.', 404)
  if (input.role === 'FAMILY') {
    if (claim.familyId !== input.userId) {
      throw new AppError('forbidden', 'You cannot access this claim preparation.', 403)
    }
    return claim
  }
  if (input.role === 'FIELD_WORKER') {
    await assertWorkerCanAccessFamily(input.userId, claim.familyId)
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
  familyId: string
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
  if (input.actorRole === 'FAMILY' && input.actorUserId !== input.familyId) {
    throw new AppError('forbidden', 'Families can only create claim preparations for themselves.', 403)
  }
  if (input.actorRole === 'FIELD_WORKER') {
    await assertWorkerCanAccessFamily(input.actorUserId, input.familyId)
  }

  if (input.clientRequestId) {
    const existing = await prisma.claimPreparation.findUnique({
      where: { clientRequestId: input.clientRequestId },
      include: {
        policy: true,
        checklistItems: true,
        documents: true,
      },
    })
    if (existing) return toClaimResponse(existing)
  }

  let policy = null
  if (input.policyId) {
    policy = await prisma.policyDocument.findFirst({
      where: { id: input.policyId, userId: input.familyId },
    })
    if (!policy) throw new AppError('not-found', 'Policy was not found for this family.', 404)
  }

  const schemeDocs = policy
    ? getSchemeByInsuranceType(policy.insuranceType)?.documentsNeeded.map((d) => d.en) ?? []
    : []
  const checklistTypes = buildChecklistDocumentTypes({
    incidentType: input.incidentType,
    insuranceType: policy?.insuranceType,
    schemeDocuments: schemeDocs,
  })

  const claim = await prisma.claimPreparation.create({
    data: {
      familyId: input.familyId,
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
    include: {
      policy: true,
      checklistItems: true,
      documents: true,
    },
  })

  if (input.actorRole === 'FIELD_WORKER') {
    await writeAudit({
      familyId: input.familyId,
      fieldWorkerId: input.actorUserId,
      actionType: 'CLAIM_PREP_CREATED',
      entityType: 'ClaimPreparation',
      entityId: claim.id,
    })
  }

  return toClaimResponse(claim)
}

export async function listClaimPreparations(input: { userId: string; role: Role }) {
  const claims = await prisma.claimPreparation.findMany({
    where:
      input.role === 'FAMILY'
        ? { familyId: input.userId }
        : { fieldWorkerId: input.userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      policy: true,
      checklistItems: true,
      documents: true,
    },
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
    where: { id: claim.familyId },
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
  incidentDate?: string | null
  incidentLocation?: string | null
  affectedPersonOrProperty?: string | null
  incidentDescription?: string | null
  preparationStatus?: ClaimPreparationStatus
  familyConfirmed?: boolean
}) {
  const existing = await assertClaimAccess(input)

  let policyId = existing.policyId
  if (input.policyId !== undefined) {
    if (input.policyId) {
      const policy = await prisma.policyDocument.findFirst({
        where: { id: input.policyId, userId: existing.familyId },
      })
      if (!policy) throw new AppError('not-found', 'Policy was not found for this family.', 404)
      policyId = policy.id
    } else {
      policyId = null
    }
  }

  const claim = await prisma.claimPreparation.update({
    where: { id: existing.id },
    data: {
      policyId,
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
      familyConfirmedAt:
        input.familyConfirmed && input.role === 'FAMILY'
          ? new Date()
          : existing.familyConfirmedAt,
    },
    include: {
      policy: true,
      checklistItems: true,
      documents: true,
    },
  })

  if (input.role === 'FIELD_WORKER') {
    await writeAudit({
      familyId: claim.familyId,
      fieldWorkerId: input.userId,
      actionType: 'CLAIM_PREP_UPDATED',
      entityType: 'ClaimPreparation',
      entityId: claim.id,
      metadata: { preparationStatus: claim.preparationStatus },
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
  const storageKey = `claims/${claim.familyId}/${claim.id}/${docId}.${ext}`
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
        familyId: claim.familyId,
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
  familyId: string
  userId: string
  role: Role
  incidentType: IncidentType
}) {
  if (input.role === 'FAMILY' && input.userId !== input.familyId) {
    throw new AppError('forbidden', 'You cannot view these policies.', 403)
  }
  if (input.role === 'FIELD_WORKER') {
    await assertWorkerCanAccessFamily(input.userId, input.familyId)
  }
  const policies = await prisma.policyDocument.findMany({
    where: { userId: input.familyId, status: 'CONFIRMED' },
    orderBy: { updatedAt: 'desc' },
  })
  // Draft policies (e.g. added by a field worker) cannot be chosen until the family confirms them.
  const pendingConfirmation = await prisma.policyDocument.count({
    where: { userId: input.familyId, status: 'DRAFT' },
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
        ? 'May be relevant based on insurance category. Confirm with the family and insurer.'
        : 'Not an automatic match. Further verification may be needed.',
    })),
    disclaimer:
      'BimaMitra does not declare a policy eligible for a claim. Confirm requirements with the insurer or scheme authority.',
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
