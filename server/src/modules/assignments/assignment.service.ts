import type { AssignmentType, ConsentPurpose, Prisma } from '@prisma/client'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import { getActiveConsent, grantConsent, writeAudit } from '../field-worker/access.service.js'

function normalizePlace(value: string | null | undefined) {
  return (value ?? '').trim().toLowerCase()
}

function placesMatch(left: string | null | undefined, right: string | null | undefined) {
  const a = normalizePlace(left)
  const b = normalizePlace(right)
  if (!a || !b) return false
  return a === b
}

async function assertFamily(individualId: string) {
  const family = await prisma.user.findFirst({ where: { id: individualId, role: 'INDIVIDUAL' } })
  if (!family) throw new AppError('not-found', 'Individual was not found.', 404)
  return family
}

async function assertFieldWorker(fieldWorkerId: string) {
  const worker = await prisma.user.findFirst({
    where: { id: fieldWorkerId, role: 'FIELD_WORKER', authorised: true },
  })
  if (!worker) throw new AppError('not-found', 'Field worker was not found or is not authorised.', 404)
  return worker
}

export async function getActiveAssignment(individualId: string) {
  return prisma.individualFieldWorkerAssignment.findFirst({
    where: { individualId, status: 'ACTIVE' },
    include: {
      fieldWorker: {
        select: {
          id: true,
          fullName: true,
          mobile: true,
          workerId: true,
          village: true,
          district: true,
          stateName: true,
        },
      },
    },
  })
}

export async function endActiveAssignments(individualId: string, endedBy: string) {
  const active = await prisma.individualFieldWorkerAssignment.findMany({
    where: { individualId, status: 'ACTIVE' },
  })
  if (!active.length) return []

  const now = new Date()
  await prisma.individualFieldWorkerAssignment.updateMany({
    where: { individualId, status: 'ACTIVE' },
    data: { status: 'INACTIVE', endedAt: now },
  })

  for (const row of active) {
    await writeAudit({
      individualId,
      fieldWorkerId: row.fieldWorkerId,
      actionType: 'ASSIGNMENT_ENDED',
      entityType: 'individualFieldWorkerAssignment',
      entityId: row.id,
      metadata: {
        endedBy,
        previousAssignmentType: row.assignmentType,
      },
    })
  }
  return active
}

export async function createAssignment(input: {
  individualId: string
  fieldWorkerId: string
  assignedBy: string
  assignmentType: AssignmentType
  grantConsent?: boolean
  consentPurpose?: ConsentPurpose
}) {
  await assertFamily(input.individualId)
  await assertFieldWorker(input.fieldWorkerId)

  const current = await getActiveAssignment(input.individualId)
  if (current && current.fieldWorkerId === input.fieldWorkerId) {
    throw new AppError(
      'duplicate-assignment',
      'this individual already has an active assignment to that field worker.',
      409,
    )
  }

  if (current) {
    await endActiveAssignments(input.individualId, input.assignedBy)
  }

  const assignment = await prisma.individualFieldWorkerAssignment.create({
    data: {
      individualId: input.individualId,
      fieldWorkerId: input.fieldWorkerId,
      assignedBy: input.assignedBy,
      assignmentType: input.assignmentType,
      status: 'ACTIVE',
    },
    include: {
      fieldWorker: {
        select: { id: true, fullName: true, mobile: true, workerId: true },
      },
      individual: { select: {
          id: true,
          fullName: true,
          mobile: true,
          village: true,
          district: true,
          stateName: true,
        },
      },
    },
  })

  await writeAudit({
    individualId: input.individualId,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'ASSIGNMENT_CREATED',
    entityType: 'individualFieldWorkerAssignment',
    entityId: assignment.id,
    metadata: {
      assignedBy: input.assignedBy,
      assignmentType: input.assignmentType,
      previousAssignmentId: current?.id ?? null,
    },
  })

  if (input.grantConsent) {
    await grantConsent({
      individualId: input.individualId,
      fieldWorkerId: input.fieldWorkerId,
      consentPurpose: input.consentPurpose ?? 'GENERAL_ASSISTANCE',
    })
  }

  return assignment
}

export async function reassignFamily(input: {
  individualId: string
  fieldWorkerId: string
  assignedBy: string
  assignmentType?: AssignmentType
  grantConsent?: boolean
}) {
  return createAssignment({
    individualId: input.individualId,
    fieldWorkerId: input.fieldWorkerId,
    assignedBy: input.assignedBy,
    assignmentType: input.assignmentType ?? 'MANUAL',
    grantConsent: input.grantConsent ?? false,
  })
}

export async function listAssignments(query: {
  fieldWorkerId?: string
  individualId?: string
  status?: 'ACTIVE' | 'INACTIVE'
  stateName?: string
  district?: string
  village?: string
  history?: boolean
}) {
  const familyFilter: Prisma.UserWhereInput = {
    role: 'INDIVIDUAL',
    ...(query.stateName
      ? { stateName: { equals: query.stateName, mode: 'insensitive' } }
      : {}),
    ...(query.district
      ? { district: { equals: query.district, mode: 'insensitive' } }
      : {}),
    ...(query.village
      ? { village: { equals: query.village, mode: 'insensitive' } }
      : {}),
  }

  const rows = await prisma.individualFieldWorkerAssignment.findMany({
    where: {
      ...(query.fieldWorkerId ? { fieldWorkerId: query.fieldWorkerId } : {}),
      ...(query.individualId ? { individualId: query.individualId } : {}),
      ...(query.status ? { status: query.status } : query.history ? {} : { status: 'ACTIVE' }),
      individual: familyFilter,
    },
    orderBy: [{ assignedAt: 'desc' }],
    include: { individual: { select: {
          id: true,
          fullName: true,
          mobile: true,
          village: true,
          district: true,
          stateName: true,
        },
      },
      fieldWorker: {
        select: { id: true, fullName: true, mobile: true, workerId: true },
      },
      assignedByUser: {
        select: { id: true, fullName: true, role: true, workerId: true },
      },
    },
  })

  return rows.map((row) => ({
    id: row.id,
    individualId: row.individualId,
    fieldWorkerId: row.fieldWorkerId,
    assignmentType: row.assignmentType,
    status: row.status,
    assignedAt: row.assignedAt.toISOString(),
    endedAt: row.endedAt?.toISOString() ?? null,
    assignedBy: row.assignedByUser
      ? {
          id: row.assignedByUser.id,
          fullName: row.assignedByUser.fullName,
          role: row.assignedByUser.role,
          workerId: row.assignedByUser.workerId,
        }
      : null,
    individual: {
      id: row.individual.id,
      fullName: row.individual.fullName,
      mobileMasked: `${'*'.repeat(Math.max(0, row.individual.mobile.length - 4))}${row.individual.mobile.slice(-4)}`,
      village: row.individual.village,
      district: row.individual.district,
      stateName: row.individual.stateName,
    },
    fieldWorker: {
      id: row.fieldWorker.id,
      fullName: row.fieldWorker.fullName,
      workerId: row.fieldWorker.workerId,
      mobile: row.fieldWorker.mobile,
    },
  }))
}

export async function suggestWorkersForIndividual(individualId: string) {
  const family = await assertFamily(individualId)
  if (!family.stateName) {
    return { items: [], message: 'Family location is incomplete, so geographical matching is limited.' }
  }

  const areas = await prisma.fieldWorkerServiceArea.findMany({
    where: {
      stateName: { equals: family.stateName, mode: 'insensitive' },
      fieldWorker: { role: 'FIELD_WORKER', authorised: true },
    },
    include: {
      fieldWorker: {
        select: {
          id: true,
          fullName: true,
          workerId: true,
          mobile: true,
          authorised: true,
        },
      },
    },
  })

  const scored = new Map<
    string,
    {
      id: string
      fullName: string
      workerId: string | null
      score: number
      matchLevel: 'village' | 'mandal' | 'district' | 'state'
      areas: Array<{ stateName: string; district: string | null; mandal: string | null; village: string | null }>
    }
  >()

  for (const area of areas) {
    if (area.village && family.village && !placesMatch(area.village, family.village)) continue
    if (area.district && family.district && !placesMatch(area.district, family.district)) continue

    let score = 1
    let matchLevel: 'village' | 'mandal' | 'district' | 'state' = 'state'
    if (area.district && placesMatch(area.district, family.district)) {
      score = 2
      matchLevel = 'district'
    }
    if (area.mandal) {
      score = 3
      matchLevel = 'mandal'
    }
    if (area.village && placesMatch(area.village, family.village)) {
      score = 4
      matchLevel = 'village'
    }

    const existing = scored.get(area.fieldWorkerId)
    if (!existing || score > existing.score) {
      scored.set(area.fieldWorkerId, {
        id: area.fieldWorker.id,
        fullName: area.fieldWorker.fullName,
        workerId: area.fieldWorker.workerId,
        score,
        matchLevel,
        areas: [
          {
            stateName: area.stateName,
            district: area.district,
            mandal: area.mandal,
            village: area.village,
          },
        ],
      })
    } else if (existing) {
      existing.areas.push({
        stateName: area.stateName,
        district: area.district,
        mandal: area.mandal,
        village: area.village,
      })
    }
  }

  const items = [...scored.values()].sort((a, b) => b.score - a.score)
  return {
    items: items.map(({ score: _score, ...rest }) => rest),
    familyLocation: {
      stateName: family.stateName,
      district: family.district,
      village: family.village,
    },
  }
}

export async function listServiceAreas(fieldWorkerId: string) {
  await assertFieldWorker(fieldWorkerId)
  const areas = await prisma.fieldWorkerServiceArea.findMany({
    where: { fieldWorkerId },
    orderBy: [{ stateName: 'asc' }, { district: 'asc' }, { village: 'asc' }],
  })
  return areas.map((area) => ({
    id: area.id,
    fieldWorkerId: area.fieldWorkerId,
    stateName: area.stateName,
    district: area.district,
    mandal: area.mandal,
    village: area.village,
  }))
}

export async function upsertServiceArea(input: {
  fieldWorkerId: string
  stateName: string
  district?: string | null
  mandal?: string | null
  village?: string | null
}) {
  await assertFieldWorker(input.fieldWorkerId)
  const area = await prisma.fieldWorkerServiceArea.create({
    data: {
      fieldWorkerId: input.fieldWorkerId,
      stateName: input.stateName.trim(),
      district: input.district?.trim() || null,
      mandal: input.mandal?.trim() || null,
      village: input.village?.trim() || null,
    },
  })
  return {
    id: area.id,
    fieldWorkerId: area.fieldWorkerId,
    stateName: area.stateName,
    district: area.district,
    mandal: area.mandal,
    village: area.village,
  }
}

export async function deleteServiceArea(areaId: string) {
  const existing = await prisma.fieldWorkerServiceArea.findUnique({ where: { id: areaId } })
  if (!existing) throw new AppError('not-found', 'Service area was not found.', 404)
  await prisma.fieldWorkerServiceArea.delete({ where: { id: areaId } })
  return { status: 'deleted' as const }
}

export async function getIndividualFieldWorkerView(individualId: string) {
  const assignment = await getActiveAssignment(individualId)
  if (!assignment) {
    return {
      assigned: false as const,
      assignment: null,
      consentPermitsAssistance: false,
      canShowContact: false,
    }
  }

  const consent = await getActiveConsent(assignment.fieldWorkerId, individualId)
  const consentPermitsAssistance = Boolean(consent)
  return {
    assigned: true as const,
    consentPermitsAssistance,
    canShowContact: consentPermitsAssistance,
    assignment: {
      id: assignment.id,
      status: assignment.status,
      assignmentType: assignment.assignmentType,
      assignedAt: assignment.assignedAt.toISOString(),
      fieldWorker: {
        id: assignment.fieldWorker.id,
        fullName: assignment.fieldWorker.fullName,
        workerId: assignment.fieldWorker.workerId,
        mobile: consentPermitsAssistance ? assignment.fieldWorker.mobile : null,
      },
    },
  }
}

export async function requestAssistance(individualId: string) {
  const assignment = await getActiveAssignment(individualId)
  if (!assignment) {
    throw new AppError('not-found', 'No active field worker assignment was found.', 404)
  }
  const consent = await getActiveConsent(assignment.fieldWorkerId, individualId)
  if (!consent) {
    throw new AppError(
      'forbidden',
      'Grant assistance consent before requesting help from your field worker.',
      403,
    )
  }

  const session = await prisma.assistanceSession.create({
    data: {
      individualId,
      fieldWorkerId: assignment.fieldWorkerId,
      assistanceType: 'FOLLOW_UP',
      status: 'ACTIVE',
      notes: 'Family requested assistance from My Field Worker',
    },
  })

  await writeAudit({
    individualId,
    fieldWorkerId: assignment.fieldWorkerId,
    actionType: 'FAMILY_REQUESTED_ASSISTANCE',
    entityType: 'AssistanceSession',
    entityId: session.id,
  })

  return {
    status: 'requested' as const,
    assistanceSessionId: session.id,
    message: 'Your field worker has been notified of your request.',
  }
}

export async function requestReassignment(individualId: string, reason?: string) {
  const assignment = await getActiveAssignment(individualId)
  if (!assignment) {
    throw new AppError('not-found', 'No active field worker assignment was found.', 404)
  }

  await writeAudit({
    individualId,
    fieldWorkerId: assignment.fieldWorkerId,
    actionType: 'FAMILY_REQUESTED_REASSIGNMENT',
    entityType: 'individualFieldWorkerAssignment',
    entityId: assignment.id,
    metadata: { reason: reason?.trim() || null },
  })

  await prisma.followUp.create({
    data: {
      individualId,
      fieldWorkerId: assignment.fieldWorkerId,
      description: reason?.trim()
        ? `Family requested reassignment: ${reason.trim()}`
        : 'Family requested reassignment to another field worker.',
      dueDate: new Date(),
      priority: 'MEDIUM',
      status: 'PENDING',
    },
  })

  return {
    status: 'requested' as const,
    message: 'Your reassignment request was recorded. A coordinator will review it.',
  }
}

export async function searchIndividualsForAdmin(query: {
  search?: string
  mobile?: string
  stateName?: string
  district?: string
  village?: string
}) {
  const families = await prisma.user.findMany({
    where: {
      role: 'INDIVIDUAL',
      ...(query.mobile ? { mobile: query.mobile } : {}),
      ...(query.search
        ? { fullName: { contains: query.search, mode: 'insensitive' } }
        : {}),
      ...(query.stateName
        ? { stateName: { equals: query.stateName, mode: 'insensitive' } }
        : {}),
      ...(query.district
        ? { district: { equals: query.district, mode: 'insensitive' } }
        : {}),
      ...(query.village
        ? { village: { equals: query.village, mode: 'insensitive' } }
        : {}),
    },
    orderBy: { fullName: 'asc' },
    take: 50,
    select: {
      id: true,
      fullName: true,
      mobile: true,
      village: true,
      district: true,
      stateName: true,
    },
  })

  const familyIds = families.map((f) => f.id)
  const active = familyIds.length
    ? await prisma.individualFieldWorkerAssignment.findMany({
        where: { individualId: { in: familyIds }, status: 'ACTIVE' },
        include: {
          fieldWorker: { select: { id: true, fullName: true, workerId: true } },
        },
      })
    : []
  const byFamily = new Map(active.map((row) => [row.individualId, row]))

  return families.map((family) => {
    const assignment = byFamily.get(family.id)
    return {
      id: family.id,
      fullName: family.fullName,
      mobile: family.mobile,
      village: family.village,
      district: family.district,
      stateName: family.stateName,
      activeAssignment: assignment
        ? {
            id: assignment.id,
            fieldWorkerId: assignment.fieldWorkerId,
            fieldWorkerName: assignment.fieldWorker.fullName,
            workerId: assignment.fieldWorker.workerId,
            assignmentType: assignment.assignmentType,
            assignedAt: assignment.assignedAt.toISOString(),
          }
        : null,
    }
  })
}

export async function listFieldWorkersForAdmin() {
  const workers = await prisma.user.findMany({
    where: { role: 'FIELD_WORKER', authorised: true },
    orderBy: { fullName: 'asc' },
    select: {
      id: true,
      fullName: true,
      mobile: true,
      workerId: true,
      serviceAreas: {
        select: {
          id: true,
          stateName: true,
          district: true,
          mandal: true,
          village: true,
        },
      },
    },
  })
  return workers
}
