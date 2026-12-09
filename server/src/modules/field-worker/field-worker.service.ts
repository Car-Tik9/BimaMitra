import type { AssistanceStatus, AssistanceType, ConsentPurpose, FollowUpPriority, FollowUpStatus } from '@prisma/client'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import {
  assertWorkerCanAccessIndividual,
  getActiveConsent,
  isAssigned,
  listAssignedIndividualIds,
  toIndividualSummary,
  writeAudit,
} from './access.service.js'

export async function getDashboard(fieldWorkerId: string) {
  const assignedFamilyIds = await listAssignedIndividualIds(fieldWorkerId)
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
      include: { individual: { select: {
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
      individual: toIndividualSummary(session.individual),
      assistanceType: session.assistanceType,
      status: session.status,
      lastUpdatedAt: session.lastActivityAt.toISOString(),
    })),
    lastSuccessfulSyncAt: now.toISOString(),
  }
}

export async function listIndividuals(
  fieldWorkerId: string,
  query: {
    search?: string
    mobile?: string
    village?: string
    district?: string
    assistanceStatus?: AssistanceStatus
  },
) {
  const assignedIds = await listAssignedIndividualIds(fieldWorkerId)
  if (!assignedIds.length) return []

  const families = await prisma.user.findMany({
    where: {
      id: { in: assignedIds },
      role: 'INDIVIDUAL',
      ...(query.mobile ? { mobile: query.mobile } : {}),
      ...(query.search
        ? { fullName: { contains: query.search, mode: 'insensitive' } }
        : {}),
      ...(query.village
        ? { village: { equals: query.village, mode: 'insensitive' } }
        : {}),
      ...(query.district
        ? { district: { equals: query.district, mode: 'insensitive' } }
        : {}),
    },
    orderBy: { fullName: 'asc' },
  })

  const familyIds = families.map((f) => f.id)

  const [consents, claimCounts, followUpCounts, sessions] = await Promise.all([
    prisma.individualAccessConsent.findMany({
      where: {
        fieldWorkerId,
        individualId: { in: familyIds },
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
        consentPurpose: { not: 'REGISTRATION' },
      },
    }),
    prisma.claimPreparation.groupBy({
      by: ['individualId'],
      where: {
        individualId: { in: familyIds },
        preparationStatus: {
          in: ['DRAFT', 'IN_PROGRESS', 'DOCUMENTS_PENDING', 'READY_FOR_INDIVIDUAL_REVIEW'],
        },
      },
      _count: { _all: true },
    }),
    prisma.followUp.groupBy({
      by: ['individualId'],
      where: {
        individualId: { in: familyIds },
        fieldWorkerId,
        status: 'PENDING',
      },
      _count: { _all: true },
    }),
    query.assistanceStatus
      ? prisma.assistanceSession.findMany({
          where: {
            fieldWorkerId,
            individualId: { in: familyIds },
            status: query.assistanceStatus,
          },
          orderBy: { lastActivityAt: 'desc' },
        })
      : Promise.resolve([]),
  ])

  const consentByFamily = new Map(consents.map((c) => [c.individualId, c]))
  const claimsByFamily = new Map(claimCounts.map((row) => [row.individualId, row._count._all]))
  const followUpsByFamily = new Map(followUpCounts.map((row) => [row.individualId, row._count._all]))
  const sessionFamilyIds = new Set(sessions.map((s) => s.individualId))

  return families
    .filter((family) => (query.assistanceStatus ? sessionFamilyIds.has(family.id) : true))
    .map((family) => {
      const hasActiveConsent = consentByFamily.has(family.id)
      const summary = toIndividualSummary(family)
      return {
        ...summary,
        mobile: hasActiveConsent ? family.mobile : null,
        hasActiveConsent,
        consentExpiresAt: consentByFamily.get(family.id)?.expiresAt.toISOString() ?? null,
        activeClaimPreparationCount: claimsByFamily.get(family.id) ?? 0,
        pendingFollowUpCount: followUpsByFamily.get(family.id) ?? 0,
      }
    })
}

export async function getIndividualProfile(fieldWorkerId: string, individualId: string) {
  await assertWorkerCanAccessIndividual(fieldWorkerId, individualId)
  const family = await prisma.user.findFirst({
    where: { id: individualId, role: 'INDIVIDUAL' },
  })
  if (!family) throw new AppError('not-found', 'Individual was not found.', 404)

  const [policies, sessions, claimPreparations, followUps] = await Promise.all([
    prisma.policyDocument.findMany({
      where: { userId: individualId },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.assistanceSession.findMany({
      where: { individualId, fieldWorkerId },
      orderBy: { lastActivityAt: 'desc' },
      take: 20,
    }),
    prisma.claimPreparation.findMany({
      where: { individualId },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    }),
    prisma.followUp.findMany({
      where: { individualId, fieldWorkerId },
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
    }),
  ])

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return {
    individual: toIndividualSummary(family),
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
      pendingIndividualConfirm: policy.pendingIndividualConfirm,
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
  individualId: string
  assistanceType: AssistanceType
  notes?: string | null
}) {
  await assertWorkerCanAccessIndividual(input.fieldWorkerId, input.individualId)
  const session = await prisma.assistanceSession.create({
    data: {
      individualId: input.individualId,
      fieldWorkerId: input.fieldWorkerId,
      assistanceType: input.assistanceType,
      notes: input.notes ?? null,
      status: 'ACTIVE',
    },
  })
  await writeAudit({
    individualId: input.individualId,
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
    include: { individual: { select: {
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
    individual: toIndividualSummary(session.individual),
  }))
}

export async function getAssistanceSession(fieldWorkerId: string, sessionId: string) {
  const session = await prisma.assistanceSession.findFirst({
    where: { id: sessionId, fieldWorkerId },
    include: { individual: { select: {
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
    individual: toIndividualSummary(session.individual),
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
    individualId: session.individualId,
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
  individualId: string
  assistanceSessionId?: string | null
  description: string
  dueDate: string
  priority: FollowUpPriority
}) {
  await assertWorkerCanAccessIndividual(input.fieldWorkerId, input.individualId)
  if (input.assistanceSessionId) {
    const session = await prisma.assistanceSession.findFirst({
      where: {
        id: input.assistanceSessionId,
        fieldWorkerId: input.fieldWorkerId,
        individualId: input.individualId,
      },
    })
    if (!session) throw new AppError('not-found', 'Assistance session was not found.', 404)
  }

  const followUp = await prisma.followUp.create({
    data: {
      individualId: input.individualId,
      fieldWorkerId: input.fieldWorkerId,
      assistanceSessionId: input.assistanceSessionId ?? null,
      description: input.description,
      dueDate: new Date(`${input.dueDate}T00:00:00.000Z`),
      priority: input.priority,
    },
  })
  await writeAudit({
    individualId: input.individualId,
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
    include: { individual: { select: {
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
    individual: toIndividualSummary(item.individual),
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
    individualId: updated.individualId,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'FOLLOW_UP_UPDATED',
    entityType: 'FollowUp',
    entityId: updated.id,
    metadata: { status: updated.status },
  })
  return updated
}

export async function listIndividualConsents(individualId: string) {
  const consents = await prisma.individualAccessConsent.findMany({
    where: { individualId },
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

export async function listAssignedWorkersForIndividual(individualId: string) {
  const rows = await prisma.individualFieldWorkerAssignment.findMany({
    where: { individualId, status: 'ACTIVE' },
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

export async function ensureAssignedOrThrow(fieldWorkerId: string, individualId: string) {
  if (!(await isAssigned(fieldWorkerId, individualId))) {
    throw new AppError('forbidden', 'Family is not assigned to you.', 403)
  }
}

export async function requireConsentSnapshot(fieldWorkerId: string, individualId: string) {
  const consent = await getActiveConsent(fieldWorkerId, individualId)
  if (!consent) throw new AppError('forbidden', 'Active family consent is required.', 403)
  return consent
}

export type { ConsentPurpose }
