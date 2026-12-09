import type {
  ClaimAssistanceRequestType,
  ClaimAssistanceStatus,
  PreferredLanguage,
  Role,
} from '@prisma/client'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import {
  createAssignment,
  getActiveAssignment,
} from '../assignments/assignment.service.js'
import {
  assertWorkerCanAccessIndividual,
  getActiveConsent,
  listAssignedIndividualIds,
  writeAudit,
} from '../field-worker/access.service.js'
import {
  INDIVIDUAL_REQUEST_TYPES,
  WORKER_REQUEST_TYPES,
} from './assistance.schemas.js'

const TITLE_BY_TYPE: Record<ClaimAssistanceRequestType, string> = {
  UNDERSTAND_REQUIREMENTS: 'Understand claim requirements',
  IDENTIFY_POLICY: 'Identify a relevant insurance policy',
  COMPLETE_INCIDENT_DETAILS: 'Complete incident details',
  UNDERSTAND_DOCUMENTS: 'Understand required documents',
  HELP_UPLOADING_DOCUMENTS: 'Help uploading documents',
  GENERAL_CLAIM_ASSISTANCE: 'General claim preparation assistance',
  MISSING_DOCUMENTS: 'Missing documents',
  ADDITIONAL_INCIDENT_DETAILS: 'Additional incident details',
  POLICY_INFORMATION: 'Policy information',
  INSURED_PERSON_CONFIRMATION: 'Insured-person confirmation',
  DOCUMENT_CLARIFICATION: 'Document clarification',
  REVIEW_ENTERED_DETAILS: 'Review or confirmation of entered details',
  OTHER_INFORMATION: 'Other information',
}

const ALLOWED_TRANSITIONS: Record<ClaimAssistanceStatus, ClaimAssistanceStatus[]> = {
  REQUESTED: ['ACCEPTED', 'CANCELLED', 'WAITING_FOR_INDIVIDUAL', 'IN_PROGRESS'],
  ACCEPTED: ['IN_PROGRESS', 'WAITING_FOR_INDIVIDUAL', 'WAITING_FOR_FIELD_WORKER', 'CANCELLED'],
  IN_PROGRESS: [
    'WAITING_FOR_INDIVIDUAL',
    'WAITING_FOR_FIELD_WORKER',
    'RESPONDED',
    'COMPLETED',
    'CANCELLED',
  ],
  WAITING_FOR_INDIVIDUAL: ['RESPONDED', 'IN_PROGRESS', 'CANCELLED'],
  WAITING_FOR_FIELD_WORKER: ['RESPONDED', 'IN_PROGRESS', 'CANCELLED'],
  RESPONDED: [
    'IN_PROGRESS',
    'WAITING_FOR_INDIVIDUAL',
    'WAITING_FOR_FIELD_WORKER',
    'COMPLETED',
    'CANCELLED',
  ],
  COMPLETED: [],
  CANCELLED: [],
}

function userBrief(user: { id: string; fullName: string; role: Role } | null | undefined) {
  if (!user) return null
  return { id: user.id, fullName: user.fullName, role: user.role }
}

function directionFor(actorId: string, request: { requesterId: string; recipientId: string | null }) {
  if (request.requesterId === actorId) return 'SENT' as const
  if (request.recipientId === actorId) return 'RECEIVED' as const
  return 'OTHER' as const
}

function pendingActionFor(
  actorId: string,
  actorRole: Role,
  request: { status: ClaimAssistanceStatus; requesterId: string; recipientId: string | null },
) {
  if (request.status === 'COMPLETED' || request.status === 'CANCELLED') return null
  if (request.status === 'REQUESTED' && request.recipientId === actorId) return 'ACCEPT_OR_RESPOND'
  if (request.status === 'WAITING_FOR_INDIVIDUAL' && actorRole === 'INDIVIDUAL') return 'PROVIDE_INFORMATION'
  if (request.status === 'WAITING_FOR_FIELD_WORKER' && actorRole === 'FIELD_WORKER') {
    return 'REVIEW_RESPONSE'
  }
  if (request.status === 'RESPONDED' && request.requesterId === actorId) return 'REVIEW_AND_COMPLETE'
  if (
    (request.status === 'ACCEPTED' || request.status === 'IN_PROGRESS') &&
    (request.recipientId === actorId || request.requesterId === actorId)
  ) {
    return 'CONTINUE_ASSISTANCE'
  }
  if (!request.recipientId && actorRole === 'ADMIN') return 'ASSIGN_FIELD_WORKER'
  return null
}

async function notifyUser(input: {
  userId: string
  notificationType:
    | 'CLAIM_ASSISTANCE_REQUESTED'
    | 'CLAIM_ASSISTANCE_MESSAGE'
    | 'CLAIM_ASSISTANCE_STATUS'
    | 'CLAIM_ASSISTANCE_UNASSIGNED'
  title: string
  message: string
  claimPreparationId: string
  assistanceRequestId: string
}) {
  await prisma.notification.create({
    data: {
      userId: input.userId,
      notificationType: input.notificationType,
      title: input.title,
      message: input.message,
      claimPreparationId: input.claimPreparationId,
      assistanceRequestId: input.assistanceRequestId,
    },
  })
}

async function notifyAdminsUnassigned(input: {
  claimPreparationId: string
  assistanceRequestId: string
  claimReference: string
  incidentType: string
}) {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN', authorised: true, accountStatus: 'ACTIVE' },
    select: { id: true },
  })
  await Promise.all(
    admins.map((admin) =>
      notifyUser({
        userId: admin.id,
        notificationType: 'CLAIM_ASSISTANCE_UNASSIGNED',
        title: 'Unassigned claim assistance',
        message: `A new assistance request for ${input.claimReference} (${input.incidentType.replaceAll('_', ' ').toLowerCase()}) needs a field worker.`,
        claimPreparationId: input.claimPreparationId,
        assistanceRequestId: input.assistanceRequestId,
      }),
    ),
  )
}

async function loadAssistanceRequest(id: string) {
  return prisma.claimAssistanceRequest.findFirst({
    where: { id },
    include: {
      claimPreparation: {
        include: {
          policy: {
            select: {
              id: true,
              insuranceType: true,
              insurerName: true,
              policyNumber: true,
            },
          },
          individual: {
            select: {
              id: true,
              fullName: true,
              village: true,
              district: true,
              stateName: true,
            },
          },
        },
      },
      individual: { select: { id: true, fullName: true, role: true, village: true, district: true } },
      requester: { select: { id: true, fullName: true, role: true } },
      recipient: { select: { id: true, fullName: true, role: true } },
      messages: {
        orderBy: { createdAt: 'asc' },
        include: { sender: { select: { id: true, fullName: true, role: true } } },
      },
      statusHistory: {
        orderBy: { createdAt: 'asc' },
        include: { actor: { select: { id: true, fullName: true, role: true } } },
      },
    },
  })
}

function toAssistanceResponse(
  request: NonNullable<Awaited<ReturnType<typeof loadAssistanceRequest>>>,
  viewer?: { userId: string; role: Role },
) {
  const claim = request.claimPreparation
  return {
    id: request.id,
    claimPreparationId: request.claimPreparationId,
    claimReference: claim.claimReference,
    incidentType: claim.incidentType,
    incidentDate: claim.incidentDate?.toISOString().slice(0, 10) ?? null,
    incidentLocation: claim.incidentLocation,
    preparationStatus: claim.preparationStatus,
    individualId: request.individualId,
    individual: {
      id: claim.individual.id,
      fullName: claim.individual.fullName,
      village: claim.individual.village,
      district: claim.individual.district,
      stateName: claim.individual.stateName,
    },
    requesterId: request.requesterId,
    recipientId: request.recipientId,
    requester: userBrief(request.requester),
    recipient: userBrief(request.recipient),
    requesterRole: request.requesterRole,
    recipientRole: request.recipientRole,
    requestType: request.requestType,
    title: request.title,
    description: request.description,
    status: request.status,
    dueAt: request.dueAt?.toISOString() ?? null,
    checklistItemId: request.checklistItemId,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
    completedAt: request.completedAt?.toISOString() ?? null,
    direction: viewer ? directionFor(viewer.userId, request) : null,
    pendingAction: viewer ? pendingActionFor(viewer.userId, viewer.role, request) : null,
    policy: claim.policy
      ? {
          id: claim.policy.id,
          insuranceType: claim.policy.insuranceType,
          insurerName: claim.policy.insurerName,
          policyNumberMasked: claim.policy.policyNumber
            ? `****${claim.policy.policyNumber.slice(-4)}`
            : null,
        }
      : null,
    messages: request.messages.map((msg) => ({
      id: msg.id,
      senderId: msg.senderId,
      sender: userBrief(msg.sender),
      message: msg.message,
      attachmentDocumentId: msg.attachmentDocumentId,
      createdAt: msg.createdAt.toISOString(),
    })),
    statusHistory: request.statusHistory.map((row) => ({
      id: row.id,
      fromStatus: row.fromStatus,
      toStatus: row.toStatus,
      actor: userBrief(row.actor),
      note: row.note,
      createdAt: row.createdAt.toISOString(),
    })),
  }
}

async function assertAssistanceAccess(input: {
  requestId: string
  userId: string
  role: Role
}) {
  const request = await loadAssistanceRequest(input.requestId)
  if (!request) throw new AppError('not-found', 'Assistance request was not found.', 404)

  if (input.role === 'ADMIN') return request

  if (input.role === 'INDIVIDUAL') {
    if (request.individualId !== input.userId) {
      throw new AppError('forbidden', 'You cannot access this assistance request.', 403)
    }
    return request
  }

  if (input.role === 'FIELD_WORKER') {
    const isParty =
      request.requesterId === input.userId || request.recipientId === input.userId
    if (isParty) {
      // Assigned recipient/requester may open the request, but private claim details
      // still require active assignment + consent when viewing the linked claim.
      await assertWorkerCanAccessIndividual(input.userId, request.individualId)
      return request
    }
    // Unassigned workers cannot browse private requests.
    throw new AppError('forbidden', 'You cannot access this assistance request.', 403)
  }

  throw new AppError('forbidden', 'You cannot access this assistance request.', 403)
}

async function recordStatusChange(input: {
  assistanceRequestId: string
  fromStatus: ClaimAssistanceStatus | null
  toStatus: ClaimAssistanceStatus
  actorId: string
  note?: string | null
}) {
  await prisma.claimAssistanceStatusHistory.create({
    data: {
      assistanceRequestId: input.assistanceRequestId,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      actorId: input.actorId,
      note: input.note ?? null,
    },
  })
}

export async function createAssistanceRequest(input: {
  userId: string
  role: Role
  claimPreparationId: string
  requestType: ClaimAssistanceRequestType
  title?: string
  description: string
  dueAt?: string | null
  checklistItemId?: string | null
  message?: string | null
}) {
  if (input.role !== 'INDIVIDUAL' && input.role !== 'FIELD_WORKER') {
    throw new AppError('forbidden', 'Only individuals and field workers can create assistance requests.', 403)
  }

  const claim = await prisma.claimPreparation.findFirst({
    where: { id: input.claimPreparationId },
    include: {
      individual: { select: { id: true, fullName: true, preferredLanguage: true } },
    },
  })
  if (!claim) throw new AppError('not-found', 'Claim preparation was not found.', 404)

  if (input.role === 'INDIVIDUAL') {
    if (claim.individualId !== input.userId) {
      throw new AppError('forbidden', 'You can only request help on your own claim preparation.', 403)
    }
    if (!(INDIVIDUAL_REQUEST_TYPES as readonly string[]).includes(input.requestType)) {
      throw new AppError('invalid-request', 'This assistance type is not available for individuals.', 400)
    }
  } else {
    await assertWorkerCanAccessIndividual(input.userId, claim.individualId)
    if (!(WORKER_REQUEST_TYPES as readonly string[]).includes(input.requestType)) {
      throw new AppError('invalid-request', 'This assistance type is not available for field workers.', 400)
    }
  }

  if (input.checklistItemId) {
    const item = await prisma.claimDocumentChecklist.findFirst({
      where: { id: input.checklistItemId, claimPreparationId: claim.id },
    })
    if (!item) throw new AppError('not-found', 'Checklist item was not found.', 404)
  }

  let recipientId: string | null = null
  let recipientRole: Role | null = null
  let initialStatus: ClaimAssistanceStatus = 'REQUESTED'

  if (input.role === 'INDIVIDUAL') {
    const assignment = await getActiveAssignment(claim.individualId)
    if (assignment) {
      recipientId = assignment.fieldWorkerId
      recipientRole = 'FIELD_WORKER'
      // Keep claim linked to assigned worker for shared preparation.
      if (!claim.fieldWorkerId) {
        await prisma.claimPreparation.update({
          where: { id: claim.id },
          data: { fieldWorkerId: assignment.fieldWorkerId },
        })
      }
    }
  } else {
    recipientId = claim.individualId
    recipientRole = 'INDIVIDUAL'
    initialStatus = 'WAITING_FOR_INDIVIDUAL'
  }

  const title = input.title?.trim() || TITLE_BY_TYPE[input.requestType]
  const created = await prisma.claimAssistanceRequest.create({
    data: {
      claimPreparationId: claim.id,
      individualId: claim.individualId,
      requesterId: input.userId,
      recipientId,
      requesterRole: input.role,
      recipientRole,
      requestType: input.requestType,
      title,
      description: input.description,
      status: initialStatus,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      checklistItemId: input.checklistItemId ?? null,
      messages: input.message
        ? {
            create: {
              senderId: input.userId,
              message: input.message,
            },
          }
        : undefined,
      statusHistory: {
        create: {
          fromStatus: null,
          toStatus: initialStatus,
          actorId: input.userId,
          note: 'Request created',
        },
      },
    },
  })

  if (input.role === 'INDIVIDUAL') {
    if (recipientId) {
      await notifyUser({
        userId: recipientId,
        notificationType: 'CLAIM_ASSISTANCE_REQUESTED',
        title: 'New claim assistance request',
        message: `${claim.individual.fullName} asked for help with ${claim.claimReference}.`,
        claimPreparationId: claim.id,
        assistanceRequestId: created.id,
      })
    } else {
      await notifyAdminsUnassigned({
        claimPreparationId: claim.id,
        assistanceRequestId: created.id,
        claimReference: claim.claimReference,
        incidentType: claim.incidentType,
      })
    }
  } else {
    await notifyUser({
      userId: claim.individualId,
      notificationType: 'CLAIM_ASSISTANCE_REQUESTED',
      title: 'Information requested for your claim',
      message: `Your field worker asked for information on ${claim.claimReference}.`,
      claimPreparationId: claim.id,
      assistanceRequestId: created.id,
    })
    await writeAudit({
      individualId: claim.individualId,
      fieldWorkerId: input.userId,
      actionType: 'CLAIM_ASSISTANCE_REQUESTED',
      entityType: 'ClaimAssistanceRequest',
      entityId: created.id,
      metadata: { requestType: input.requestType },
    })
  }

  const full = await assertAssistanceAccess({
    requestId: created.id,
    userId: input.userId,
    role: input.role,
  })
  return toAssistanceResponse(full, { userId: input.userId, role: input.role })
}

export async function listAssistanceRequests(input: {
  userId: string
  role: Role
  claimPreparationId?: string
  status?: ClaimAssistanceStatus
  direction?: 'SENT' | 'RECEIVED' | 'ALL'
  incidentType?: string
  from?: string
  to?: string
  unassigned?: boolean
  overdue?: boolean
}) {
  const where: Record<string, unknown> = {}

  if (input.claimPreparationId) where.claimPreparationId = input.claimPreparationId
  if (input.status) where.status = input.status
  if (input.unassigned) {
    where.recipientId = null
    where.status = input.status ?? { notIn: ['COMPLETED', 'CANCELLED'] }
  }
  if (input.overdue) {
    where.dueAt = { lt: new Date() }
    where.status = { notIn: ['COMPLETED', 'CANCELLED'] }
  }
  if (input.from || input.to) {
    where.createdAt = {
      ...(input.from ? { gte: new Date(`${input.from}T00:00:00.000Z`) } : {}),
      ...(input.to ? { lte: new Date(`${input.to}T23:59:59.999Z`) } : {}),
    }
  }
  if (input.incidentType) {
    where.claimPreparation = { incidentType: input.incidentType }
  }

  if (input.role === 'INDIVIDUAL') {
    where.individualId = input.userId
    if (input.direction === 'SENT') where.requesterId = input.userId
    if (input.direction === 'RECEIVED') where.recipientId = input.userId
  } else if (input.role === 'FIELD_WORKER') {
    const assignedIds = await listAssignedIndividualIds(input.userId)
    const permitted: string[] = []
    for (const individualId of assignedIds) {
      const consent = await getActiveConsent(input.userId, individualId)
      if (consent) permitted.push(individualId)
    }
    if (!permitted.length && input.direction !== 'SENT') {
      // Still allow listing requests the worker themselves sent/received.
      where.OR = [{ requesterId: input.userId }, { recipientId: input.userId }]
    } else if (input.direction === 'SENT') {
      where.requesterId = input.userId
    } else if (input.direction === 'RECEIVED') {
      where.recipientId = input.userId
    } else {
      where.OR = [
        { requesterId: input.userId },
        { recipientId: input.userId },
        { individualId: { in: permitted }, recipientId: null },
      ]
    }
  } else if (input.role === 'ADMIN') {
    // Admin listing is primarily for unassigned/overdue monitoring.
  } else {
    throw new AppError('forbidden', 'You cannot list assistance requests.', 403)
  }

  const rows = await prisma.claimAssistanceRequest.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    include: {
      claimPreparation: {
        include: {
          policy: {
            select: { id: true, insuranceType: true, insurerName: true, policyNumber: true },
          },
          individual: {
            select: {
              id: true,
              fullName: true,
              village: true,
              district: true,
              stateName: true,
            },
          },
        },
      },
      individual: { select: { id: true, fullName: true, role: true, village: true, district: true } },
      requester: { select: { id: true, fullName: true, role: true } },
      recipient: { select: { id: true, fullName: true, role: true } },
      messages: {
        orderBy: { createdAt: 'asc' },
        include: { sender: { select: { id: true, fullName: true, role: true } } },
      },
      statusHistory: {
        orderBy: { createdAt: 'asc' },
        include: { actor: { select: { id: true, fullName: true, role: true } } },
      },
    },
  })

  return {
    items: rows.map((row) => toAssistanceResponse(row, { userId: input.userId, role: input.role })),
  }
}

export async function getAssistanceRequest(input: {
  requestId: string
  userId: string
  role: Role
}) {
  const request = await assertAssistanceAccess(input)
  return toAssistanceResponse(request, { userId: input.userId, role: input.role })
}

export async function updateAssistanceStatus(input: {
  requestId: string
  userId: string
  role: Role
  status: ClaimAssistanceStatus
  note?: string | null
}) {
  const existing = await assertAssistanceAccess(input)
  const allowed = ALLOWED_TRANSITIONS[existing.status]
  if (!allowed.includes(input.status)) {
    throw new AppError(
      'invalid-status-transition',
      `Cannot change status from ${existing.status} to ${input.status}.`,
      400,
    )
  }

  // Individuals may cancel their own requests, respond, or mark responded when waiting.
  if (input.role === 'INDIVIDUAL') {
    const individualAllowed: ClaimAssistanceStatus[] = [
      'CANCELLED',
      'RESPONDED',
      'WAITING_FOR_FIELD_WORKER',
    ]
    if (!individualAllowed.includes(input.status) && existing.requesterId !== input.userId) {
      // Allow cancel of own request from REQUESTED/ACCEPTED
      if (!(input.status === 'CANCELLED' && existing.requesterId === input.userId)) {
        throw new AppError('forbidden', 'You cannot set this status.', 403)
      }
    }
  }

  const updated = await prisma.claimAssistanceRequest.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      completedAt: input.status === 'COMPLETED' ? new Date() : existing.completedAt,
    },
  })
  await recordStatusChange({
    assistanceRequestId: existing.id,
    fromStatus: existing.status,
    toStatus: input.status,
    actorId: input.userId,
    note: input.note,
  })

  const parties = new Set(
    [existing.requesterId, existing.recipientId, existing.individualId].filter(Boolean) as string[],
  )
  parties.delete(input.userId)
  await Promise.all(
    [...parties].map((userId) =>
      notifyUser({
        userId,
        notificationType: 'CLAIM_ASSISTANCE_STATUS',
        title: 'Claim assistance status updated',
        message: `${existing.title} is now ${input.status.replaceAll('_', ' ').toLowerCase()}.`,
        claimPreparationId: existing.claimPreparationId,
        assistanceRequestId: existing.id,
      }),
    ),
  )

  if (input.role === 'FIELD_WORKER') {
    await writeAudit({
      individualId: existing.individualId,
      fieldWorkerId: input.userId,
      actionType: 'CLAIM_ASSISTANCE_STATUS',
      entityType: 'ClaimAssistanceRequest',
      entityId: existing.id,
      metadata: { from: existing.status, to: input.status },
    })
  }

  void updated
  const full = await assertAssistanceAccess(input)
  return toAssistanceResponse(full, { userId: input.userId, role: input.role })
}

export async function addAssistanceMessage(input: {
  requestId: string
  userId: string
  role: Role
  message: string
  attachmentDocumentId?: string | null
}) {
  const existing = await assertAssistanceAccess(input)
  if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
    throw new AppError('invalid-request', 'This assistance request is closed.', 400)
  }

  if (input.attachmentDocumentId) {
    const doc = await prisma.claimSupportingDocument.findFirst({
      where: {
        id: input.attachmentDocumentId,
        claimPreparationId: existing.claimPreparationId,
      },
    })
    if (!doc) throw new AppError('not-found', 'Attachment document was not found on this claim.', 404)
  }

  await prisma.claimAssistanceMessage.create({
    data: {
      assistanceRequestId: existing.id,
      senderId: input.userId,
      message: input.message,
      attachmentDocumentId: input.attachmentDocumentId ?? null,
    },
  })

  // Auto-move waiting states when the other party replies.
  let nextStatus: ClaimAssistanceStatus | null = null
  if (existing.status === 'WAITING_FOR_INDIVIDUAL' && input.role === 'INDIVIDUAL') {
    nextStatus = 'RESPONDED'
  } else if (existing.status === 'WAITING_FOR_FIELD_WORKER' && input.role === 'FIELD_WORKER') {
    nextStatus = 'RESPONDED'
  } else if (existing.status === 'REQUESTED' && existing.recipientId === input.userId) {
    nextStatus = 'IN_PROGRESS'
  }

  if (nextStatus && nextStatus !== existing.status) {
    await prisma.claimAssistanceRequest.update({
      where: { id: existing.id },
      data: { status: nextStatus },
    })
    await recordStatusChange({
      assistanceRequestId: existing.id,
      fromStatus: existing.status,
      toStatus: nextStatus,
      actorId: input.userId,
      note: 'Updated after new message',
    })
  }

  const parties = new Set(
    [existing.requesterId, existing.recipientId].filter(Boolean) as string[],
  )
  parties.delete(input.userId)
  await Promise.all(
    [...parties].map((userId) =>
      notifyUser({
        userId,
        notificationType: 'CLAIM_ASSISTANCE_MESSAGE',
        title: 'New assistance message',
        message: `New message on ${existing.claimPreparation.claimReference}: ${existing.title}`,
        claimPreparationId: existing.claimPreparationId,
        assistanceRequestId: existing.id,
      }),
    ),
  )

  const full = await assertAssistanceAccess(input)
  return toAssistanceResponse(full, { userId: input.userId, role: input.role })
}

export async function adminAssignAssistanceRequest(input: {
  requestId: string
  adminUserId: string
  fieldWorkerId: string
  note?: string | null
}) {
  const request = await loadAssistanceRequest(input.requestId)
  if (!request) throw new AppError('not-found', 'Assistance request was not found.', 404)

  const worker = await prisma.user.findFirst({
    where: {
      id: input.fieldWorkerId,
      role: 'FIELD_WORKER',
      authorised: true,
      accountStatus: 'ACTIVE',
    },
  })
  if (!worker) throw new AppError('not-found', 'Field worker was not found or is not authorised.', 404)

  const previousRecipientId = request.recipientId
  const updated = await prisma.claimAssistanceRequest.update({
    where: { id: request.id },
    data: {
      recipientId: worker.id,
      recipientRole: 'FIELD_WORKER',
      status: request.status === 'REQUESTED' ? 'REQUESTED' : request.status,
    },
  })

  await prisma.claimPreparation.update({
    where: { id: request.claimPreparationId },
    data: { fieldWorkerId: worker.id },
  })

  await recordStatusChange({
    assistanceRequestId: request.id,
    fromStatus: request.status,
    toStatus: updated.status,
    actorId: input.adminUserId,
    note:
      input.note ||
      (previousRecipientId
        ? `Reassigned from ${previousRecipientId} to ${worker.id}`
        : `Assigned to ${worker.fullName}`),
  })

  const activeAssignment = await getActiveAssignment(request.individualId)
  if (!activeAssignment || activeAssignment.fieldWorkerId !== worker.id) {
    await createAssignment({
      individualId: request.individualId,
      fieldWorkerId: worker.id,
      assignedBy: input.adminUserId,
      assignmentType: 'MANUAL',
    })
  }

  await notifyUser({
    userId: worker.id,
    notificationType: 'CLAIM_ASSISTANCE_REQUESTED',
    title: 'Claim assistance assigned to you',
    message: `You were assigned to help with ${request.claimPreparation.claimReference}.`,
    claimPreparationId: request.claimPreparationId,
    assistanceRequestId: request.id,
  })

  await notifyUser({
    userId: request.individualId,
    notificationType: 'CLAIM_ASSISTANCE_STATUS',
    title: 'Field worker assigned',
    message: `${worker.fullName} was assigned to your claim assistance request.`,
    claimPreparationId: request.claimPreparationId,
    assistanceRequestId: request.id,
  })

  const full = await loadAssistanceRequest(request.id)
  if (!full) throw new AppError('not-found', 'Assistance request was not found.', 404)
  return toAssistanceResponse(full, { userId: input.adminUserId, role: 'ADMIN' })
}

export function assistanceCopy(_language: PreferredLanguage) {
  return TITLE_BY_TYPE
}
