import type {
  NotificationType,
  PolicyDocument,
  PolicyLifecycleStatus,
  PreferredLanguage,
  ReminderType,
} from '@prisma/client'
import { env } from '../../config/env.js'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import {
  addDaysToKey,
  dateToKey,
  daysBetweenKeys,
  keyToDate,
  kolkataTodayKey,
} from '../../lib/kolkata-date.js'
import { assertWorkerCanAccessIndividual, writeAudit } from '../field-worker/access.service.js'
import { REMINDER_OFFSETS, type RenewalDisplayStatus } from './renewal.constants.js'
import { buildNotificationCopy } from './renewal.messages.js'

function approachingDays() {
  return env.COVERAGE_ENDING_SOON_DAYS
}

export function computeRenewalStatus(input: {
  status: string
  lifecycleStatus: PolicyLifecycleStatus | string
  renewable: boolean
  expiryDate: Date | string | null
  todayKey?: string
}): { status: RenewalDisplayStatus; daysRemaining: number | null; expiryDate: string | null } {
  const today = input.todayKey ?? kolkataTodayKey()
  const expiryKey =
    input.expiryDate == null
      ? null
      : typeof input.expiryDate === 'string'
        ? input.expiryDate.slice(0, 10)
        : dateToKey(input.expiryDate)

  if (input.status !== 'CONFIRMED') {
    return { status: 'INACTIVE', daysRemaining: null, expiryDate: expiryKey }
  }
  if (input.lifecycleStatus !== 'ACTIVE') {
    return { status: 'INACTIVE', daysRemaining: null, expiryDate: expiryKey }
  }
  if (!input.renewable) {
    return { status: 'NON_RENEWABLE', daysRemaining: null, expiryDate: expiryKey }
  }
  if (!expiryKey) {
    return { status: 'UNKNOWN', daysRemaining: null, expiryDate: null }
  }

  const remaining = daysBetweenKeys(today, expiryKey)
  if (remaining < 0) return { status: 'EXPIRED', daysRemaining: null, expiryDate: expiryKey }
  if (remaining === 0) return { status: 'EXPIRING_TODAY', daysRemaining: 0, expiryDate: expiryKey }
  if (remaining <= approachingDays()) {
    return { status: 'RENEWAL_APPROACHING', daysRemaining: remaining, expiryDate: expiryKey }
  }
  return { status: 'ACTIVE', daysRemaining: remaining, expiryDate: expiryKey }
}

function isEligibleForReminders(policy: PolicyDocument) {
  return (
    policy.status === 'CONFIRMED' &&
    policy.lifecycleStatus === 'ACTIVE' &&
    policy.renewable &&
    Boolean(policy.expiryDate)
  )
}

function maskPolicyNumber(policyNumber: string | null) {
  if (!policyNumber) return null
  if (policyNumber.length <= 4) return policyNumber
  return `****${policyNumber.slice(-4)}`
}

function toReminderCard(policy: PolicyDocument, todayKey = kolkataTodayKey()) {
  const renewal = computeRenewalStatus({
    status: policy.status,
    lifecycleStatus: policy.lifecycleStatus,
    renewable: policy.renewable,
    expiryDate: policy.expiryDate,
    todayKey,
  })
  return {
    policyId: policy.id,
    insuranceType: policy.insuranceType,
    insurerName: policy.insurerName,
    policyNumberMasked: maskPolicyNumber(policy.policyNumber),
    expiryDate: renewal.expiryDate,
    daysRemaining: renewal.daysRemaining,
    renewalStatus: renewal.status,
    renewable: policy.renewable,
    lifecycleStatus: policy.lifecycleStatus,
  }
}

export async function reconcilePolicyReminders(policyId: string) {
  const policy = await prisma.policyDocument.findUnique({ where: { id: policyId } })
  if (!policy) return { created: 0, cancelled: 0 }

  if (!isEligibleForReminders(policy)) {
    const cancelled = await prisma.policyReminder.updateMany({
      where: { policyId, status: 'PENDING' },
      data: { status: 'CANCELLED' },
    })
    return { created: 0, cancelled: cancelled.count }
  }

  const expiryKey = dateToKey(policy.expiryDate!)
  const today = kolkataTodayKey()
  let created = 0
  let cancelled = 0

  for (const offset of REMINDER_OFFSETS) {
    const scheduledKey = addDaysToKey(expiryKey, -offset.daysBefore)
    // Skip future-looking reminders whose schedule is after the policy already expired far in the past
    // only when the scheduled day itself is after expiry (should never happen).
    const existing = await prisma.policyReminder.findUnique({
      where: {
        policyId_reminderType: { policyId: policy.id, reminderType: offset.type },
      },
    })

    const nextScheduled = keyToDate(scheduledKey)
    const existingKey = existing ? dateToKey(existing.scheduledDate) : null

    // If the policy is already expired and this reminder schedule is in the past, cancel pending/failed.
    if (daysBetweenKeys(today, expiryKey) < 0 && scheduledKey < today && offset.type !== 'EXPIRY_DAY') {
      if (existing && (existing.status === 'PENDING' || existing.status === 'FAILED')) {
        await prisma.policyReminder.update({
          where: { id: existing.id },
          data: { status: 'CANCELLED', scheduledDate: nextScheduled },
        })
        cancelled += 1
      }
      continue
    }

    if (existing?.status === 'PROCESSED') {
      // Expiry changed after processing — reschedule a fresh reminder cycle.
      if (existingKey !== scheduledKey) {
        await prisma.notification.deleteMany({ where: { reminderId: existing.id } })
        await prisma.policyReminder.update({
          where: { id: existing.id },
          data: {
            scheduledDate: nextScheduled,
            individualId: policy.userId,
            status: 'PENDING',
            notificationCreatedAt: null,
            lastError: null,
          },
        })
        created += 1
      }
      continue
    }

    if (existing) {
      await prisma.policyReminder.update({
        where: { id: existing.id },
        data: {
          scheduledDate: nextScheduled,
          individualId: policy.userId,
          status: 'PENDING',
          lastError: null,
        },
      })
    } else {
      await prisma.policyReminder.create({
        data: {
          policyId: policy.id,
          individualId: policy.userId,
          reminderType: offset.type,
          scheduledDate: nextScheduled,
          status: 'PENDING',
        },
      })
      created += 1
    }
  }

  return { created, cancelled }
}

export async function cancelPolicyReminders(policyId: string) {
  await prisma.policyReminder.updateMany({
    where: { policyId, status: 'PENDING' },
    data: { status: 'CANCELLED' },
  })
}

export async function processDueReminders(now = new Date()) {
  const today = kolkataTodayKey(now)
  const due = await prisma.policyReminder.findMany({
    where: {
      status: { in: ['PENDING', 'FAILED'] },
      scheduledDate: { lte: keyToDate(today) },
    },
    include: {
      policy: true,
      individual: { select: { preferredLanguage: true } },
    },
    orderBy: { scheduledDate: 'asc' },
    take: 200,
  })

  let processed = 0
  let failed = 0

  for (const reminder of due) {
    try {
      if (!isEligibleForReminders(reminder.policy)) {
        await prisma.policyReminder.update({
          where: { id: reminder.id },
          data: { status: 'CANCELLED' },
        })
        continue
      }

      const offset = REMINDER_OFFSETS.find((item) => item.type === reminder.reminderType)
      if (!offset) {
        await prisma.policyReminder.update({
          where: { id: reminder.id },
          data: { status: 'CANCELLED' },
        })
        continue
      }

      // Do not create "upcoming" notifications after the policy has already expired,
      // except the expiry-day notification itself.
      const expiryKey = dateToKey(reminder.policy.expiryDate!)
      const remaining = daysBetweenKeys(today, expiryKey)
      if (remaining < 0 && reminder.reminderType !== 'EXPIRY_DAY') {
        await prisma.policyReminder.update({
          where: { id: reminder.id },
          data: { status: 'CANCELLED' },
        })
        continue
      }

      const copy = buildNotificationCopy({
        language: (reminder.individual.preferredLanguage ?? 'EN') as PreferredLanguage,
        notificationType: offset.notificationType,
        insuranceType: reminder.policy.insuranceType,
      })

      await prisma.notification.upsert({
        where: { reminderId: reminder.id },
        create: {
          userId: reminder.individualId,
          policyId: reminder.policyId,
          reminderId: reminder.id,
          notificationType: offset.notificationType,
          title: copy.title,
          message: copy.message,
        },
        update: {},
      })

      const claimed = await prisma.policyReminder.updateMany({
        where: { id: reminder.id, status: { in: ['PENDING', 'FAILED'] } },
        data: { status: 'PROCESSED', notificationCreatedAt: new Date(), lastError: null },
      })
      if (claimed.count === 1) processed += 1
    } catch (error) {
      failed += 1
      console.error('[renewals] reminder processing failed', {
        reminderId: reminder.id,
        reminderType: reminder.reminderType,
      })
      await prisma.policyReminder.update({
        where: { id: reminder.id },
        data: {
          status: 'FAILED',
          lastError: error instanceof Error ? error.message.slice(0, 200) : 'unknown',
        },
      })
    }
  }

  return { due: due.length, processed, failed, today }
}

function mapList(policies: PolicyDocument[], todayKey: string) {
  return policies.map((policy) => toReminderCard(policy, todayKey))
}

export async function listRenewalRemindersForUser(userId: string) {
  const today = kolkataTodayKey()
  const policies = await prisma.policyDocument.findMany({
    where: { userId },
    orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
  })
  const cards = mapList(policies, today)
  return {
    approachingDays: approachingDays(),
    today,
    upcoming: cards.filter((item) => item.renewalStatus === 'ACTIVE'),
    expiringSoon: cards.filter(
      (item) => item.renewalStatus === 'RENEWAL_APPROACHING' || item.renewalStatus === 'EXPIRING_TODAY',
    ),
    expired: cards.filter((item) => item.renewalStatus === 'EXPIRED'),
    noExpiryInformation: cards.filter(
      (item) =>
        item.renewalStatus === 'UNKNOWN' ||
        item.renewalStatus === 'NON_RENEWABLE' ||
        item.renewalStatus === 'INACTIVE',
    ),
    items: cards,
  }
}

export async function listUpcomingForUser(userId: string) {
  const all = await listRenewalRemindersForUser(userId)
  return {
    approachingDays: all.approachingDays,
    today: all.today,
    items: [...all.expiringSoon, ...all.upcoming],
  }
}

export async function listExpiredForUser(userId: string) {
  const all = await listRenewalRemindersForUser(userId)
  return {
    approachingDays: all.approachingDays,
    today: all.today,
    items: all.expired,
  }
}

export async function listIndividualRenewalsForWorker(fieldWorkerId: string, individualId: string) {
  await assertWorkerCanAccessIndividual(fieldWorkerId, individualId)
  const result = await listRenewalRemindersForUser(individualId)
  await writeAudit({
    individualId,
    fieldWorkerId,
    actionType: 'VIEW_RENEWAL_REMINDERS',
    entityType: 'FAMILY',
    entityId: individualId,
    metadata: {
      upcoming: result.upcoming.length,
      expiringSoon: result.expiringSoon.length,
      expired: result.expired.length,
    },
  })
  return result
}

export async function listNotifications(userId: string) {
  const items = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      policy: {
        select: {
          id: true,
          insuranceType: true,
          insurerName: true,
          policyNumber: true,
          expiryDate: true,
        },
      },
    },
  })
  return {
    items: items.map((item) => ({
      id: item.id,
      notificationType: item.notificationType,
      title: item.title,
      message: item.message,
      isRead: item.isRead,
      createdAt: item.createdAt.toISOString(),
      readAt: item.readAt?.toISOString() ?? null,
      policyId: item.policyId,
      claimPreparationId: item.claimPreparationId,
      assistanceRequestId: item.assistanceRequestId,
      policy: item.policy
        ? {
            id: item.policy.id,
            insuranceType: item.policy.insuranceType,
            insurerName: item.policy.insurerName,
            policyNumberMasked: maskPolicyNumber(item.policy.policyNumber),
            expiryDate: item.policy.expiryDate ? dateToKey(item.policy.expiryDate) : null,
          }
        : null,
    })),
  }
}

export async function unreadNotificationCount(userId: string) {
  const count = await prisma.notification.count({ where: { userId, isRead: false } })
  return { count }
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  })
  if (!existing) throw new AppError('not-found', 'Notification was not found.', 404)
  if (existing.isRead) return existing
  return prisma.notification.update({
    where: { id: existing.id },
    data: { isRead: true, readAt: new Date() },
  })
}

export async function markAllNotificationsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  })
  return { updated: result.count }
}

export function reminderTypeToNotificationType(type: ReminderType): NotificationType {
  return REMINDER_OFFSETS.find((item) => item.type === type)!.notificationType
}
