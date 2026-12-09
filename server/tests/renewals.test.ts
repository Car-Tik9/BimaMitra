import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { addDaysToKey, kolkataTodayKey } from '../src/lib/kolkata-date.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'
import { computeRenewalStatus, processDueReminders, reconcilePolicyReminders } from '../src/modules/renewals/renewal.service.js'
import { runRenewalSchedulerTick } from '../src/modules/renewals/renewal.scheduler.js'

const app = createApp()
const today = kolkataTodayKey()

async function familyToken(mobile: string, fullName: string, preferredLanguage: 'EN' | 'TE' | 'HI' = 'EN') {
  const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
    mobile,
    role: 'INDIVIDUAL',
  })
  const verify = await request(app).post('/api/v1/auth/otp/verify').send({
    challengeId: otpRequest.body.challengeId,
    otp: FIXED_OTP_CODE,
  })
  if (verify.body.needsRegistration) {
    const registered = await request(app).post('/api/v1/auth/family/register').send({
      registrationToken: verify.body.registrationToken,
      fullName,
      state: 'Telangana',
      district: 'Hyderabad',
      village: 'Renewal Village',
      preferredLanguage,
    })
    expect(registered.status).toBe(201)
    return { token: registered.body.accessToken as string, userId: registered.body.user.id as string }
  }
  expect(verify.status).toBe(200)
  return { token: verify.body.accessToken as string, userId: verify.body.user.id as string }
}

async function workerToken(mobile: string) {
  const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
    mobile,
    role: 'FIELD_WORKER',
  })
  const verify = await request(app).post('/api/v1/auth/otp/verify').send({
    challengeId: otpRequest.body.challengeId,
    otp: FIXED_OTP_CODE,
  })
  expect(verify.status).toBe(200)
  return verify.body.accessToken as string
}

function policyPayload(overrides: Record<string, unknown> = {}) {
  return {
    insuranceType: 'HEALTH',
    status: 'CONFIRMED',
    insurerName: 'Oriental Insurance',
    policyNumber: `RN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    policyholderName: 'Renewal Tester',
    startDate: addDaysToKey(today, -365),
    expiryDate: addDaysToKey(today, 45),
    sumInsured: 300000,
    premiumAmount: 8000,
    premiumFrequency: 'YEARLY',
    nomineeName: 'Nominee',
    renewable: true,
    lifecycleStatus: 'ACTIVE',
    categoryDetails: { coverageType: 'FAMILY', membersCovered: 3 },
    ...overrides,
  }
}

describe('renewal status calculation', () => {
  it('classifies active, approaching, today, expired, unknown, inactive and non-renewable', () => {
    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'ACTIVE',
        renewable: true,
        expiryDate: addDaysToKey(today, 45),
        todayKey: today,
      }).status,
    ).toBe('ACTIVE')

    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'ACTIVE',
        renewable: true,
        expiryDate: addDaysToKey(today, 30),
        todayKey: today,
      }).status,
    ).toBe('RENEWAL_APPROACHING')

    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'ACTIVE',
        renewable: true,
        expiryDate: addDaysToKey(today, 15),
        todayKey: today,
      }).daysRemaining,
    ).toBe(15)

    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'ACTIVE',
        renewable: true,
        expiryDate: addDaysToKey(today, 7),
        todayKey: today,
      }).daysRemaining,
    ).toBe(7)

    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'ACTIVE',
        renewable: true,
        expiryDate: today,
        todayKey: today,
      }).status,
    ).toBe('EXPIRING_TODAY')

    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'ACTIVE',
        renewable: true,
        expiryDate: addDaysToKey(today, -1),
        todayKey: today,
      }).status,
    ).toBe('EXPIRED')

    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'ACTIVE',
        renewable: true,
        expiryDate: null,
        todayKey: today,
      }).status,
    ).toBe('UNKNOWN')

    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'ACTIVE',
        renewable: false,
        expiryDate: addDaysToKey(today, 10),
        todayKey: today,
      }).status,
    ).toBe('NON_RENEWABLE')

    expect(
      computeRenewalStatus({
        status: 'CONFIRMED',
        lifecycleStatus: 'CANCELLED',
        renewable: true,
        expiryDate: addDaysToKey(today, 10),
        todayKey: today,
      }).status,
    ).toBe('INACTIVE')

    expect(
      computeRenewalStatus({
        status: 'DRAFT',
        lifecycleStatus: 'ACTIVE',
        renewable: true,
        expiryDate: addDaysToKey(today, 10),
        todayKey: today,
      }).status,
    ).toBe('INACTIVE')
  })
})

describe('renewal reminders and notifications APIs', () => {
  let familyAccess = ''
  let individualId = ''
  let otherAccess = ''
  let workerAccess = ''
  let workerId = ''

  beforeAll(async () => {
    const mobile = `91${String(Date.now()).slice(-8)}`
    const family = await familyToken(mobile, 'Renewal Family', 'TE')
    familyAccess = family.token
    individualId = family.userId

    const other = await familyToken(`92${String(Date.now()).slice(-8)}`, 'Other Renewal Family')
    otherAccess = other.token

    const worker = await prisma.user.upsert({
      where: { mobile: '9876543210' },
      update: {
        role: 'FIELD_WORKER',
        authorised: true,
        workerId: 'BM-1001',
        fullName: 'Lakshmi Reddy',
      },
      create: {
        mobile: '9876543210',
        fullName: 'Lakshmi Reddy',
        role: 'FIELD_WORKER',
        workerId: 'BM-1001',
        authorised: true,
      },
    })
    workerId = worker.id
    workerAccess = await workerToken('9876543210')

    await prisma.individualFieldWorkerAssignment.updateMany({
      where: { individualId, status: 'ACTIVE' },
      data: { status: 'INACTIVE', endedAt: new Date() },
    })
    const existingAssignment = await prisma.individualFieldWorkerAssignment.findFirst({
      where: { individualId, fieldWorkerId: workerId },
      orderBy: { assignedAt: 'desc' },
    })
    if (existingAssignment) {
      await prisma.individualFieldWorkerAssignment.update({
        where: { id: existingAssignment.id },
        data: { status: 'ACTIVE', endedAt: null, assignedAt: new Date() },
      })
    } else {
      await prisma.individualFieldWorkerAssignment.create({
        data: {
          individualId,
          fieldWorkerId: workerId,
          assignedBy: workerId,
          assignmentType: 'ASSISTED_REGISTRATION',
          status: 'ACTIVE',
        },
      })
    }
    await prisma.individualAccessConsent.updateMany({
      where: { individualId, fieldWorkerId: workerId, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    })
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 30)
    await prisma.individualAccessConsent.create({
      data: {
        individualId,
        fieldWorkerId: workerId,
        consentPurpose: 'GENERAL_ASSISTANCE',
        status: 'ACTIVE',
        expiresAt,
      },
    })
  })

  it('creates reminders on policy create and lists renewal buckets', async () => {
    const created = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${familyAccess}`)
      .send(policyPayload({ expiryDate: addDaysToKey(today, 45) }))
    expect(created.status).toBe(201)

    const reminders = await prisma.policyReminder.findMany({
      where: { policyId: created.body.id },
    })
    expect(reminders).toHaveLength(4)
    expect(reminders.every((item) => item.status === 'PENDING')).toBe(true)

    const list = await request(app)
      .get('/api/v1/renewal-reminders')
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(list.status).toBe(200)
    expect(list.body.approachingDays).toBe(30)
    expect(list.body.upcoming.some((item: { policyId: string }) => item.policyId === created.body.id)).toBe(true)

    await request(app)
      .delete(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .expect(200)
  })

  it('reconciles on expiry update and cancels for non-renewable / inactive / deleted', async () => {
    const created = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${familyAccess}`)
      .send(policyPayload({ expiryDate: addDaysToKey(today, 40) }))
    expect(created.status).toBe(201)
    const policyId = created.body.id as string

    const updated = await request(app)
      .put(`/api/v1/policies/${policyId}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .send(policyPayload({ expiryDate: addDaysToKey(today, 20), policyNumber: created.body.policyNumber }))
    expect(updated.status).toBe(200)

    const afterUpdate = await prisma.policyReminder.findMany({ where: { policyId } })
    const thirty = afterUpdate.find((item) => item.reminderType === 'THIRTY_DAYS')
    expect(thirty?.scheduledDate.toISOString().slice(0, 10)).toBe(addDaysToKey(today, -10))

    const nonRenewable = await request(app)
      .put(`/api/v1/policies/${policyId}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .send(
        policyPayload({
          expiryDate: addDaysToKey(today, 20),
          policyNumber: created.body.policyNumber,
          renewable: false,
        }),
      )
    expect(nonRenewable.status).toBe(200)
    const cancelled = await prisma.policyReminder.findMany({ where: { policyId, status: 'CANCELLED' } })
    expect(cancelled.length).toBeGreaterThan(0)

    const restored = await request(app)
      .put(`/api/v1/policies/${policyId}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .send(
        policyPayload({
          expiryDate: addDaysToKey(today, 12),
          policyNumber: created.body.policyNumber,
          renewable: true,
          lifecycleStatus: 'CANCELLED',
        }),
      )
    expect(restored.status).toBe(200)
    const inactiveReminders = await prisma.policyReminder.count({
      where: { policyId, status: 'PENDING' },
    })
    expect(inactiveReminders).toBe(0)

    await request(app)
      .put(`/api/v1/policies/${policyId}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .send(
        policyPayload({
          expiryDate: addDaysToKey(today, 5),
          policyNumber: created.body.policyNumber,
          renewable: true,
          lifecycleStatus: 'ACTIVE',
        }),
      )
      .expect(200)

    await request(app)
      .delete(`/api/v1/policies/${policyId}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .expect(200)

    const remaining = await prisma.policyReminder.count({ where: { policyId } })
    expect(remaining).toBe(0)
  })

  it('processes due reminders idempotently and supports notifications', async () => {
    const created = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${familyAccess}`)
      .send(policyPayload({ expiryDate: addDaysToKey(today, 7) }))
    expect(created.status).toBe(201)
    const policyId = created.body.id as string

    await reconcilePolicyReminders(policyId)

    const first = await processDueReminders()
    expect(first.processed).toBeGreaterThan(0)

    const notifications = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(notifications.status).toBe(200)
    expect(notifications.body.items.length).toBeGreaterThan(0)
    expect(notifications.body.items[0].message.length).toBeGreaterThan(10)

    const unread = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(unread.status).toBe(200)
    expect(unread.body.count).toBeGreaterThan(0)

    const second = await processDueReminders()
    expect(second.processed).toBe(0)

    const concurrent = await Promise.all([runRenewalSchedulerTick(), runRenewalSchedulerTick()])
    expect(concurrent.every((item) => item.skipped || item.processed === 0)).toBe(true)

    const noteId = notifications.body.items[0].id as string
    const marked = await request(app)
      .patch(`/api/v1/notifications/${noteId}/read`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .send({})
    expect(marked.status).toBe(200)

    const otherBlocked = await request(app)
      .patch(`/api/v1/notifications/${noteId}/read`)
      .set('Authorization', `Bearer ${otherAccess}`)
      .send({})
    expect(otherBlocked.status).toBe(404)

    await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${familyAccess}`)
      .send({})
      .expect(200)

    const unreadAfter = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(unreadAfter.body.count).toBe(0)

    const otherList = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${otherAccess}`)
    expect(otherList.body.items.every((item: { policyId: string | null }) => item.policyId !== policyId)).toBe(
      true,
    )

    await request(app)
      .delete(`/api/v1/policies/${policyId}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .expect(200)
  })

  it('allows field worker with consent and denies after revoke', async () => {
    const created = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${familyAccess}`)
      .send(policyPayload({ expiryDate: addDaysToKey(today, 10) }))
    expect(created.status).toBe(201)

    const allowed = await request(app)
      .get(`/api/v1/renewal-reminders/individuals/${individualId}`)
      .set('Authorization', `Bearer ${workerAccess}`)
    expect(allowed.status).toBe(200)
    expect(allowed.body.expiringSoon.some((item: { policyId: string }) => item.policyId === created.body.id)).toBe(
      true,
    )

    await prisma.individualAccessConsent.updateMany({
      where: { individualId, fieldWorkerId: workerId, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    })

    const denied = await request(app)
      .get(`/api/v1/renewal-reminders/individuals/${individualId}`)
      .set('Authorization', `Bearer ${workerAccess}`)
    expect(denied.status).toBe(403)

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 30)
    await prisma.individualAccessConsent.create({
      data: {
        individualId,
        fieldWorkerId: workerId,
        consentPurpose: 'GENERAL_ASSISTANCE',
        status: 'ACTIVE',
        expiresAt,
      },
    })

    await request(app)
      .delete(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .expect(200)
  })

  it('does not schedule reminders without expiry date', async () => {
    const draft = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${familyAccess}`)
      .send({
        insuranceType: 'LIFE',
        status: 'DRAFT',
        insurerName: 'LIC',
      })
    expect(draft.status).toBe(201)
    const count = await prisma.policyReminder.count({ where: { policyId: draft.body.id } })
    expect(count).toBe(0)
    await request(app)
      .delete(`/api/v1/policies/${draft.body.id}`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .expect(200)
  })
})
