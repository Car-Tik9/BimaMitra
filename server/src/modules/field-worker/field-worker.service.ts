import type { AssistanceStatus, AssistanceType, ConsentPurpose, FollowUpPriority, FollowUpStatus } from '@prisma/client'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import {
  assertWorkerCanAccessFamily,
  getActiveConsent,
  isAssigned,
  listAssignedFamilyIds,
  toFamilySummary,
  writeAudit,
} from './access.service.js'

export async function getDashboard(fieldWorkerId: string) {
  const assignedFamilyIds = await listAssignedFamilyIds(fieldWorkerId)
  const now = new Date()

  const [activeAssistance, pendingFollowUps, recentSessions] = await Promise.all([
    prisma.assistanceSession.count({
      where: {
        fieldWorkerId,
        status: { in: ['ACTIVE', 'PENDING_FOLLOW_UP'] },
      },
    }),
    prisma.followUp.count({
      where: { fieldWorkerId, status: 'PENDING' },
    }),
    prisma.assistanceSession.findMany({
      where: { fieldWorkerId },
      orderBy: { lastActivityAt: 'desc' },
      take: 8,
      include: {
        family: {
          select: {
            id: true,
            fullName: true,
            mobile: true,
            village: true,
            district: true,
            stateName: true,
            preferredLanguage: true,
          },
        },
      },
    }),
  ])

  return {
    stats: {
      assignedFamilies: assignedFamilyIds.length,
      activeAssistanceCases: activeAssistance,
      pendingFollowUps,
      pendingSynchronisation: 0,
    },
    recentActivity: recentSessions.map((session) => ({
      id: session.id,
      family: toFamilySummary(session.family),
      assistanceType: session.assistanceType,
      status: session.status,
      lastUpdatedAt: session.lastActivityAt.toISOString(),
    })),
    lastSuccessfulSyncAt: now.toISOString(),
  }
}

export async function listFamilies(
  fieldWorkerId: string,
  query: { search?: string; mobile?: string; assistanceStatus?: AssistanceStatus },
) {
  const assignedIds = await listAssignedFamilyIds(fieldWorkerId)
  if (!assignedIds.length) return []

  const families = await prisma.user.findMany({
    where: {
      id: { in: assignedIds },
      role: 'FAMILY',
      ...(query.mobile ? { mobile: query.mobile } : {}),
      ...(query.search
        ? { fullName: { contains: query.search, mode: 'insensitive' } }
        : {}),
    },
    orderBy: { fullName: 'asc' },
  })

  const consents = await prisma.familyAccessConsent.findMany({
    where: {
      fieldWorkerId,
      familyId: { in: families.map((f) => f.id) },
      status: 'ACTIVE',
      expiresAt: { gt: new Date() },
    },
  })
  const consentByFamily = new Map(consents.map((c) => [c.familyId, c]))

  const sessions = query.assistanceStatus
    ? await prisma.assistanceSession.findMany({
        where: {
          fieldWorkerId,
          familyId: { in: families.map((f) => f.id) },
          status: query.assistanceStatus,
        },
        orderBy: { lastActivityAt: 'desc' },
      })
    : []

  const sessionFamilyIds = new Set(sessions.map((s) => s.familyId))

  return families
    .filter((family) => (query.assistanceStatus ? sessionFamilyIds.has(family.id) : true))
    .map((family) => ({
      ...toFamilySummary(family),
      hasActiveConsent: consentByFamily.has(family.id),
      consentExpiresAt: consentByFamily.get(family.id)?.expiresAt.toISOString() ?? null,
    }))
}

export async function getFamilyProfile(fieldWorkerId: string, familyId: string) {
  await assertWorkerCanAccessFamily(fieldWorkerId, familyId)
  const family = await prisma.user.findFirst({
    where: { id: familyId, role: 'FAMILY' },
  })
  if (!family) throw new AppError('not-found', 'Family was not found.', 404)

  const [policies, sessions, claimPreparations, followUps] = await Promise.all([
    prisma.policyDocument.findMany({
      where: { userId: familyId },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.assistanceSession.findMany({
      where: { familyId, fieldWorkerId },
      orderBy: { lastActivityAt: 'desc' },
      take: 20,
    }),
    prisma.claimPreparation.findMany({
      where: { familyId },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    }),
    prisma.followUp.findMany({
      where: { familyId, fieldWorkerId },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    }),
  ])

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return {
    family: toFamilySummary(family),
    policies: policies.map((policy) => ({
      id: policy.id,
      insuranceType: policy.insuranceType,
      status: policy.status,
      insurerName: policy.insurerName,
      policyNumberMasked: policy.policyNumber
        ? `****${policy.policyNumber.slice(-4)}`
        : null,
      policyholderName: policy.policyholderName,
      startDate: policy.startDate?.toISOString().slice(0, 10) ?? null,
      expiryDate: policy.expiryDate?.toISOString().slice(0, 10) ?? null,
      sumInsured: policy.sumInsured ? Number(policy.sumInsured.toString()) : null,
      pendingFamilyConfirm: policy.pendingFamilyConfirm,
    })),
    renewals: policies
      .filter((p) => p.status === 'CONFIRMED' && p.expiryDate && p.expiryDate >= today)
      .map((p) => ({
        id: p.id,
        insuranceType: p.insuranceType,
        expiryDate: p.expiryDate!.toISOString().slice(0, 10),
      })),
    expiredPolicies: policies
      .filter((p) => p.expiryDate && p.expiryDate < today)
      .map((p) => ({
        id: p.id,
        insuranceType: p.insuranceType,
        expiryDate: p.expiryDate!.toISOString().slice(0, 10),
      })),
    assistanceHistory: sessions.map((session) => ({
      id: session.id,
      assistanceType: session.assistanceType,
      status: session.status,
      startedAt: session.startedAt.toISOString(),
      lastUpdatedAt: session.lastActivityAt.toISOString(),
      notes: session.notes,
    })),
    claimPreparations: claimPreparations.map((claim) => ({
      id: claim.id,
      incidentType: claim.incidentType,
      preparationStatus: claim.preparationStatus,
      updatedAt: claim.updatedAt.toISOString(),
      policyId: claim.policyId,
    })),
    followUps: followUps.map((item) => ({
      id: item.id,
      description: item.description,
      dueDate: item.dueDate.toISOString().slice(0, 10),
      priority: item.priority,
      status: item.status,
    })),
  }
}

export async function createAssistanceSession(input: {
  fieldWorkerId: string
  familyId: string
  assistanceType: AssistanceType
  notes?: string | null
}) {
  await assertWorkerCanAccessFamily(input.fieldWorkerId, input.familyId)
  const session = await prisma.assistanceSession.create({
    data: {
      familyId: input.familyId,
      fieldWorkerId: input.fieldWorkerId,
      assistanceType: input.assistanceType,
      notes: input.notes ?? null,
      status: 'ACTIVE',
    },
  })
  await writeAudit({
    familyId: input.familyId,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'ASSISTANCE_STARTED',
    entityType: 'AssistanceSession',
    entityId: session.id,
    metadata: { assistanceType: input.assistanceType },
  })
  return session
}

export async function listAssistanceSessions(fieldWorkerId: string) {
  const sessions = await prisma.assistanceSession.findMany({
    where: { fieldWorkerId },
    orderBy: { lastActivityAt: 'desc' },
    include: {
      family: {
        select: {
          id: true,
          fullName: true,
          mobile: true,
          village: true,
          district: true,
          stateName: true,
          preferredLanguage: true,
        },
      },
    },
  })
  return sessions.map((session) => ({
    id: session.id,
    assistanceType: session.assistanceType,
    status: session.status,
    notes: session.notes,
    startedAt: session.startedAt.toISOString(),
    completedAt: session.completedAt?.toISOString() ?? null,
    lastUpdatedAt: session.lastActivityAt.toISOString(),
    family: toFamilySummary(session.family),
  }))
}

export async function getAssistanceSession(fieldWorkerId: string, sessionId: string) {
  const session = await prisma.assistanceSession.findFirst({
    where: { id: sessionId, fieldWorkerId },
    include: {
      family: {
        select: {
          id: true,
          fullName: true,
          mobile: true,
          village: true,
          district: true,
          stateName: true,
          preferredLanguage: true,
        },
      },
    },
  })
  if (!session) throw new AppError('not-found', 'Assistance session was not found.', 404)
  return {
    id: session.id,
    assistanceType: session.assistanceType,
    status: session.status,
    notes: session.notes,
    startedAt: session.startedAt.toISOString(),
    completedAt: session.completedAt?.toISOString() ?? null,
    lastUpdatedAt: session.lastActivityAt.toISOString(),
    family: toFamilySummary(session.family),
  }
}

export async function updateAssistanceSession(input: {
  fieldWorkerId: string
  sessionId: string
  status?: AssistanceStatus
  notes?: string | null
}) {
  const existing = await prisma.assistanceSession.findFirst({
    where: { id: input.sessionId, fieldWorkerId: input.fieldWorkerId },
  })
  if (!existing) throw new AppError('not-found', 'Assistance session was not found.', 404)

  const session = await prisma.assistanceSession.update({
    where: { id: existing.id },
    data: {
      status: input.status ?? existing.status,
      notes: input.notes === undefined ? existing.notes : input.notes,
      completedAt:
        input.status === 'COMPLETED' || input.status === 'CANCELLED' ? new Date() : existing.completedAt,
      lastActivityAt: new Date(),
    },
  })
  await writeAudit({
    familyId: session.familyId,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'ASSISTANCE_UPDATED',
    entityType: 'AssistanceSession',
    entityId: session.id,
    metadata: { status: session.status },
  })
  return session
}

export async function createFollowUp(input: {
  fieldWorkerId: string
  familyId: string
  assistanceSessionId?: string | null
  description: string
  dueDate: string
  priority: FollowUpPriority
}) {
  await assertWorkerCanAccessFamily(input.fieldWorkerId, input.familyId)
  if (input.assistanceSessionId) {
    const session = await prisma.assistanceSession.findFirst({
      where: {
        id: input.assistanceSessionId,
        fieldWorkerId: input.fieldWorkerId,
        familyId: input.familyId,
      },
    })
    if (!session) throw new AppError('not-found', 'Assistance session was not found.', 404)
  }

  const followUp = await prisma.followUp.create({
    data: {
      familyId: input.familyId,
      fieldWorkerId: input.fieldWorkerId,
      assistanceSessionId: input.assistanceSessionId ?? null,
      description: input.description,
      dueDate: new Date(`${input.dueDate}T00:00:00.000Z`),
      priority: input.priority,
    },
  })
  await writeAudit({
    familyId: input.familyId,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'FOLLOW_UP_CREATED',
    entityType: 'FollowUp',
    entityId: followUp.id,
  })
  return followUp
}

export async function listFollowUps(fieldWorkerId: string, status?: FollowUpStatus) {
  const items = await prisma.followUp.findMany({
    where: {
      fieldWorkerId,
      ...(status ? { status } : {}),
    },
    orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    include: {
      family: {
        select: {
          id: true,
          fullName: true,
          mobile: true,
          village: true,
          district: true,
          stateName: true,
          preferredLanguage: true,
        },
      },
    },
  })
  return items.map((item) => ({
    id: item.id,
    description: item.description,
    dueDate: item.dueDate.toISOString().slice(0, 10),
    priority: item.priority,
    status: item.status,
    completedAt: item.completedAt?.toISOString() ?? null,
    family: toFamilySummary(item.family),
    assistanceSessionId: item.assistanceSessionId,
  }))
}

export async function updateFollowUp(input: {
  fieldWorkerId: string
  followUpId: string
  status?: FollowUpStatus
  description?: string
  dueDate?: string
  priority?: FollowUpPriority
}) {
  const existing = await prisma.followUp.findFirst({
    where: { id: input.followUpId, fieldWorkerId: input.fieldWorkerId },
  })
  if (!existing) throw new AppError('not-found', 'Follow-up was not found.', 404)

  const updated = await prisma.followUp.update({
    where: { id: existing.id },
    data: {
      status: input.status ?? existing.status,
      description: input.description ?? existing.description,
      priority: input.priority ?? existing.priority,
      dueDate: input.dueDate ? new Date(`${input.dueDate}T00:00:00.000Z`) : existing.dueDate,
      completedAt: input.status === 'COMPLETED' ? new Date() : existing.completedAt,
    },
  })
  await writeAudit({
    familyId: updated.familyId,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'FOLLOW_UP_UPDATED',
    entityType: 'FollowUp',
    entityId: updated.id,
    metadata: { status: updated.status },
  })
  return updated
}

export async function listFamilyConsents(familyId: string) {
  const consents = await prisma.familyAccessConsent.findMany({
    where: { familyId },
    orderBy: { grantedAt: 'desc' },
    include: {
      fieldWorker: { select: { id: true, fullName: true, workerId: true } },
    },
  })
  return consents.map((consent) => ({
    id: consent.id,
    consentPurpose: consent.consentPurpose,
    status: consent.status,
    grantedAt: consent.grantedAt.toISOString(),
    expiresAt: consent.expiresAt.toISOString(),
    revokedAt: consent.revokedAt?.toISOString() ?? null,
    fieldWorker: {
      id: consent.fieldWorker.id,
      fullName: consent.fieldWorker.fullName,
      workerId: consent.fieldWorker.workerId,
    },
  }))
}

export async function listAssignedWorkersForFamily(familyId: string) {
  const rows = await prisma.familyWorkerAssignment.findMany({
    where: { familyId, status: 'ACTIVE' },
    include: {
      fieldWorker: { select: { id: true, fullName: true, workerId: true } },
    },
  })
  return rows.map((row) => ({
    id: row.fieldWorker.id,
    fullName: row.fieldWorker.fullName,
    workerId: row.fieldWorker.workerId,
    assignedAt: row.assignedAt.toISOString(),
  }))
}

export async function ensureAssignedOrThrow(fieldWorkerId: string, familyId: string) {
  if (!(await isAssigned(fieldWorkerId, familyId))) {
    throw new AppError('forbidden', 'Family is not assigned to you.', 403)
  }
}

export async function requireConsentSnapshot(fieldWorkerId: string, familyId: string) {
  const consent = await getActiveConsent(fieldWorkerId, familyId)
  if (!consent) throw new AppError('forbidden', 'Active family consent is required.', 403)
  return consent
}

export type { ConsentPurpose }
