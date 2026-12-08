import { ConsentStatus, type ConsentPurpose } from '@prisma/client'
import { env } from '../../config/env.js'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'

function maskMobile(mobile: string) {
  if (mobile.length < 4) return mobile
  return `${'*'.repeat(Math.max(0, mobile.length - 4))}${mobile.slice(-4)}`
}

export function toFamilySummary(user: {
  id: string
  fullName: string
  mobile: string
  village: string | null
  district: string | null
  stateName: string | null
  preferredLanguage: string
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    mobileMasked: maskMobile(user.mobile),
    village: user.village,
    district: user.district,
    stateName: user.stateName,
    preferredLanguage: user.preferredLanguage,
  }
}

export async function listAssignedFamilyIds(fieldWorkerId: string) {
  const rows = await prisma.familyWorkerAssignment.findMany({
    where: { fieldWorkerId, status: 'ACTIVE' },
    select: { familyId: true },
  })
  return rows.map((row) => row.familyId)
}

export async function isAssigned(fieldWorkerId: string, familyId: string) {
  const row = await prisma.familyWorkerAssignment.findFirst({
    where: { fieldWorkerId, familyId, status: 'ACTIVE' },
  })
  return Boolean(row)
}

export async function getActiveConsent(fieldWorkerId: string, familyId: string) {
  const now = new Date()
  const consent = await prisma.familyAccessConsent.findFirst({
    where: {
      fieldWorkerId,
      familyId,
      status: 'ACTIVE',
      revokedAt: null,
      expiresAt: { gt: now },
      // Registration consent only records participation; it does not unlock family data.
      consentPurpose: { not: 'REGISTRATION' },
    },
    orderBy: { grantedAt: 'desc' },
  })
  if (!consent) {
    // Mark expired active rows lazily
    await prisma.familyAccessConsent.updateMany({
      where: {
        fieldWorkerId,
        familyId,
        status: 'ACTIVE',
        expiresAt: { lte: now },
      },
      data: { status: 'EXPIRED' },
    })
  }
  return consent
}

export async function assertWorkerCanAccessFamily(fieldWorkerId: string, familyId: string) {
  const assigned = await isAssigned(fieldWorkerId, familyId)
  const consent = await getActiveConsent(fieldWorkerId, familyId)
  if (!assigned || !consent) {
    throw new AppError('forbidden', 'You are not authorised to access this family.', 403)
  }
  return consent
}

export async function writeAudit(input: {
  familyId: string
  fieldWorkerId: string
  actionType: string
  entityType: string
  entityId?: string | null
  metadata?: Record<string, string | number | boolean | null>
}) {
  await prisma.assistedActionAuditLog.create({
    data: {
      familyId: input.familyId,
      fieldWorkerId: input.fieldWorkerId,
      actionType: input.actionType,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata ?? {},
    },
  })
}

export async function grantConsent(input: {
  familyId: string
  fieldWorkerId: string
  consentPurpose: ConsentPurpose
}) {
  const worker = await prisma.user.findFirst({
    where: { id: input.fieldWorkerId, role: 'FIELD_WORKER', authorised: true },
  })
  if (!worker) {
    throw new AppError('not-found', 'Field worker was not found.', 404)
  }
  const assigned = await isAssigned(input.fieldWorkerId, input.familyId)
  if (!assigned && input.consentPurpose !== 'REGISTRATION') {
    throw new AppError(
      'forbidden',
      'You can only grant access to a field worker assigned to your family.',
      403,
    )
  }

  const expiresAt = new Date()
  if (input.consentPurpose === 'REGISTRATION') {
    expiresAt.setDate(expiresAt.getDate() + 1)
  } else {
    expiresAt.setDate(expiresAt.getDate() + env.FAMILY_CONSENT_DAYS)
  }

  await prisma.familyAccessConsent.updateMany({
    where: {
      familyId: input.familyId,
      fieldWorkerId: input.fieldWorkerId,
      status: 'ACTIVE',
    },
    data: { status: 'REVOKED', revokedAt: new Date() },
  })

  const consent = await prisma.familyAccessConsent.create({
    data: {
      familyId: input.familyId,
      fieldWorkerId: input.fieldWorkerId,
      consentPurpose: input.consentPurpose,
      expiresAt,
      status: 'ACTIVE',
    },
  })

  await writeAudit({
    familyId: input.familyId,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'CONSENT_GRANTED',
    entityType: 'FamilyAccessConsent',
    entityId: consent.id,
    metadata: { consentPurpose: input.consentPurpose, expiresAt: expiresAt.toISOString() },
  })

  return consent
}

export async function revokeConsent(input: { familyId: string; consentId: string }) {
  const consent = await prisma.familyAccessConsent.findFirst({
    where: { id: input.consentId, familyId: input.familyId },
  })
  if (!consent) {
    throw new AppError('not-found', 'Consent was not found.', 404)
  }
  if (consent.status !== 'ACTIVE') {
    return consent
  }
  const updated = await prisma.familyAccessConsent.update({
    where: { id: consent.id },
    data: { status: ConsentStatus.REVOKED, revokedAt: new Date() },
  })
  await writeAudit({
    familyId: input.familyId,
    fieldWorkerId: consent.fieldWorkerId,
    actionType: 'CONSENT_REVOKED',
    entityType: 'FamilyAccessConsent',
    entityId: consent.id,
  })
  return updated
}

export type { ConsentStatus }
