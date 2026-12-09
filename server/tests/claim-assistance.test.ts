import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'
import { grantConsent } from '../src/modules/field-worker/access.service.js'

const app = createApp()

async function tokenFor(mobile: string, role: 'INDIVIDUAL' | 'FIELD_WORKER' | 'ADMIN' = 'INDIVIDUAL') {
  const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
    mobile,
    role,
    ...(role === 'FIELD_WORKER'
      ? { workerId: mobile === '9876543210' ? 'BM-1001' : 'BM-1999' }
      : {}),
  })
  expect(otpRequest.status).toBe(200)
  const verify = await request(app).post('/api/v1/auth/otp/verify').send({
    challengeId: otpRequest.body.challengeId,
    otp: FIXED_OTP_CODE,
  })
  expect(verify.status).toBe(200)
  return verify.body.accessToken as string
}

describe('two-way claim assistance', () => {
  let individualId = ''
  let workerId = ''
  let otherWorkerId = ''
  let individualToken = ''
  let workerToken = ''
  let otherWorkerToken = ''
  let adminToken = ''
  let claimId = ''
  let claimReference = ''

  beforeAll(async () => {
    const individual = await prisma.user.upsert({
      where: { mobile: '9988776655' },
      update: {
        role: 'INDIVIDUAL',
        authorised: true,
        fullName: 'Anita Devi',
        accountStatus: 'ACTIVE',
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
      },
      create: {
        mobile: '9988776655',
        fullName: 'Anita Devi',
        role: 'INDIVIDUAL',
        authorised: true,
        accountStatus: 'ACTIVE',
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
        preferredLanguage: 'TE',
      },
    })
    const worker = await prisma.user.upsert({
      where: { mobile: '9876543210' },
      update: {
        role: 'FIELD_WORKER',
        authorised: true,
        workerId: 'BM-1001',
        fullName: 'Lakshmi Reddy',
        accountStatus: 'ACTIVE',
      },
      create: {
        mobile: '9876543210',
        fullName: 'Lakshmi Reddy',
        role: 'FIELD_WORKER',
        workerId: 'BM-1001',
        authorised: true,
        accountStatus: 'ACTIVE',
      },
    })
    const otherWorker = await prisma.user.upsert({
      where: { mobile: '9123499999' },
      update: {
        role: 'FIELD_WORKER',
        authorised: true,
        workerId: 'BM-1999',
        fullName: 'Unauthorised Worker',
        accountStatus: 'ACTIVE',
      },
      create: {
        mobile: '9123499999',
        fullName: 'Unauthorised Worker',
        role: 'FIELD_WORKER',
        workerId: 'BM-1999',
        authorised: true,
        accountStatus: 'ACTIVE',
      },
    })
    await prisma.user.upsert({
      where: { mobile: '9000000001' },
      update: {
        role: 'ADMIN',
        authorised: true,
        fullName: 'BimaMitra Admin',
        accountStatus: 'ACTIVE',
      },
      create: {
        mobile: '9000000001',
        fullName: 'BimaMitra Admin',
        role: 'ADMIN',
        authorised: true,
        accountStatus: 'ACTIVE',
      },
    })

    individualId = individual.id
    workerId = worker.id
    otherWorkerId = otherWorker.id

    await prisma.individualAccessConsent.updateMany({
      where: { individualId, fieldWorkerId: workerId, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    })
    await prisma.individualFieldWorkerAssignment.updateMany({
      where: { individualId, status: 'ACTIVE' },
      data: { status: 'INACTIVE', endedAt: new Date() },
    })
    await prisma.individualFieldWorkerAssignment.create({
      data: {
        individualId,
        fieldWorkerId: workerId,
        assignmentType: 'MANUAL',
        status: 'ACTIVE',
      },
    })
    await grantConsent({
      individualId,
      fieldWorkerId: workerId,
      consentPurpose: 'GENERAL_ASSISTANCE',
    })

    individualToken = await tokenFor('9988776655', 'INDIVIDUAL')
    workerToken = await tokenFor('9876543210', 'FIELD_WORKER')
    otherWorkerToken = await tokenFor('9123499999', 'FIELD_WORKER')
    adminToken = await tokenFor('9000000001', 'ADMIN')
  })

  it('1–4. individual creates claim with claim type and shared reference', async () => {
    const created = await request(app)
      .post('/api/v1/claim-preparations')
      .set('Authorization', `Bearer ${individualToken}`)
      .send({
        incidentType: 'CROP_LOSS',
        incidentDate: '2026-12-08',
        incidentLocation: 'Kodur fields',
        incidentDescription: 'Heavy rain damaged paddy crop',
        clientRequestId: crypto.randomUUID(),
      })

    expect(created.status).toBe(201)
    expect(created.body.incidentType).toBe('CROP_LOSS')
    expect(created.body.claimReference).toMatch(/^CLM-\d{4,}$/)
    claimId = created.body.id
    claimReference = created.body.claimReference

    const listed = await request(app)
      .get('/api/v1/claim-preparations')
      .set('Authorization', `Bearer ${individualToken}`)
    expect(listed.status).toBe(200)
    expect(listed.body.items.some((item: { id: string }) => item.id === claimId)).toBe(true)

    const workerList = await request(app)
      .get('/api/v1/claim-preparations')
      .set('Authorization', `Bearer ${workerToken}`)
    expect(workerList.status).toBe(200)
    const shared = workerList.body.items.find((item: { id: string }) => item.id === claimId)
    expect(shared).toBeTruthy()
    expect(shared.claimReference).toBe(claimReference)
    expect(shared.incidentType).toBe('CROP_LOSS')
  })

  it('5–6. individual requests assistance and field worker receives it', async () => {
    const created = await request(app)
      .post('/api/v1/claim-assistance-requests')
      .set('Authorization', `Bearer ${individualToken}`)
      .send({
        claimPreparationId: claimId,
        requestType: 'UNDERSTAND_DOCUMENTS',
        description: 'Please help me understand which documents are needed for crop loss.',
        message: 'I am unsure about land documents.',
      })

    expect(created.status).toBe(201)
    expect(created.body.claimPreparationId).toBe(claimId)
    expect(created.body.claimReference).toBe(claimReference)
    expect(created.body.incidentType).toBe('CROP_LOSS')
    expect(created.body.recipientId).toBe(workerId)
    expect(created.body.status).toBe('REQUESTED')
    expect(created.body.messages.length).toBeGreaterThanOrEqual(1)

    const workerInbox = await request(app)
      .get('/api/v1/claim-assistance-requests?direction=RECEIVED')
      .set('Authorization', `Bearer ${workerToken}`)
    expect(workerInbox.status).toBe(200)
    expect(workerInbox.body.items.some((item: { id: string }) => item.id === created.body.id)).toBe(
      true,
    )

    const accepted = await request(app)
      .patch(`/api/v1/claim-assistance-requests/${created.body.id}/status`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({ status: 'ACCEPTED' })
    expect(accepted.status).toBe(200)
    expect(accepted.body.status).toBe('ACCEPTED')
    expect(accepted.body.statusHistory.length).toBeGreaterThanOrEqual(2)
  })

  it('7–9. field worker requests information; individual responds; shared claim updates', async () => {
    const infoRequest = await request(app)
      .post('/api/v1/claim-assistance-requests')
      .set('Authorization', `Bearer ${workerToken}`)
      .send({
        claimPreparationId: claimId,
        requestType: 'MISSING_DOCUMENTS',
        description: 'Please upload land ownership proof for the crop claim.',
        message: 'A clear photo of the land record is enough for now.',
      })
    expect(infoRequest.status).toBe(201)
    expect(infoRequest.body.status).toBe('WAITING_FOR_INDIVIDUAL')
    expect(infoRequest.body.recipientId).toBe(individualId)

    const individualInbox = await request(app)
      .get('/api/v1/claim-assistance-requests?direction=RECEIVED')
      .set('Authorization', `Bearer ${individualToken}`)
    expect(individualInbox.status).toBe(200)
    expect(
      individualInbox.body.items.some((item: { id: string }) => item.id === infoRequest.body.id),
    ).toBe(true)

    const reply = await request(app)
      .post(`/api/v1/claim-assistance-requests/${infoRequest.body.id}/messages`)
      .set('Authorization', `Bearer ${individualToken}`)
      .send({ message: 'I will upload the land record today.' })
    expect(reply.status).toBe(201)
    expect(reply.body.status).toBe('RESPONDED')

    const checklistItemId = (
      await request(app)
        .get(`/api/v1/claim-preparations/${claimId}`)
        .set('Authorization', `Bearer ${individualToken}`)
    ).body.checklist[0]?.id as string | undefined

    if (checklistItemId) {
      const updated = await request(app)
        .put(`/api/v1/claim-preparations/${claimId}/checklist/${checklistItemId}`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ status: 'MISSING', notes: 'Waiting for land record' })
      expect(updated.status).toBe(200)

      const refreshed = await request(app)
        .get(`/api/v1/claim-preparations/${claimId}`)
        .set('Authorization', `Bearer ${individualToken}`)
      expect(refreshed.status).toBe(200)
      const item = refreshed.body.checklist.find((row: { id: string }) => row.id === checklistItemId)
      expect(item.status).toBe('MISSING')
      expect(item.notes).toContain('Waiting for land record')
    }

    const completed = await request(app)
      .patch(`/api/v1/claim-assistance-requests/${infoRequest.body.id}/status`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({ status: 'COMPLETED', note: 'Information received' })
    expect(completed.status).toBe(200)
    expect(completed.body.status).toBe('COMPLETED')
  })

  it('10–13. both parties see same claim; messages and notifications stored', async () => {
    const [individualClaim, workerClaim] = await Promise.all([
      request(app)
        .get(`/api/v1/claim-preparations/${claimId}`)
        .set('Authorization', `Bearer ${individualToken}`),
      request(app)
        .get(`/api/v1/claim-preparations/${claimId}`)
        .set('Authorization', `Bearer ${workerToken}`),
    ])
    expect(individualClaim.body.id).toBe(workerClaim.body.id)
    expect(individualClaim.body.claimReference).toBe(workerClaim.body.claimReference)
    expect(individualClaim.body.updatedAt).toBe(workerClaim.body.updatedAt)

    const notifications = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${individualToken}`)
    expect(notifications.status).toBe(200)
    expect(
      notifications.body.items.some((item: { notificationType: string }) =>
        String(item.notificationType).startsWith('CLAIM_ASSISTANCE_'),
      ),
    ).toBe(true)
  })

  it('14–15. admin assigns unassigned request; unauthorised worker blocked', async () => {
    await prisma.individualFieldWorkerAssignment.updateMany({
      where: { individualId, status: 'ACTIVE' },
      data: { status: 'INACTIVE', endedAt: new Date() },
    })

    const unassignedClaim = await request(app)
      .post('/api/v1/claim-preparations')
      .set('Authorization', `Bearer ${individualToken}`)
      .send({
        incidentType: 'ACCIDENT',
        incidentDate: '2026-12-01',
        clientRequestId: crypto.randomUUID(),
      })
    expect(unassignedClaim.status).toBe(201)

    const unassignedRequest = await request(app)
      .post('/api/v1/claim-assistance-requests')
      .set('Authorization', `Bearer ${individualToken}`)
      .send({
        claimPreparationId: unassignedClaim.body.id,
        requestType: 'GENERAL_CLAIM_ASSISTANCE',
        description: 'I need help preparing this accident claim.',
      })
    expect(unassignedRequest.status).toBe(201)
    expect(unassignedRequest.body.recipientId).toBeNull()

    const adminList = await request(app)
      .get('/api/v1/claim-assistance-requests?unassigned=true')
      .set('Authorization', `Bearer ${adminToken}`)
    expect(adminList.status).toBe(200)
    expect(
      adminList.body.items.some((item: { id: string }) => item.id === unassignedRequest.body.id),
    ).toBe(true)

    const assigned = await request(app)
      .post(`/api/v1/claim-assistance-requests/${unassignedRequest.body.id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ fieldWorkerId: workerId })
    expect(assigned.status).toBe(200)
    expect(assigned.body.recipientId).toBe(workerId)

    await grantConsent({
      individualId,
      fieldWorkerId: workerId,
      consentPurpose: 'GENERAL_ASSISTANCE',
    })

    const blocked = await request(app)
      .get(`/api/v1/claim-preparations/${claimId}`)
      .set('Authorization', `Bearer ${otherWorkerToken}`)
    expect(blocked.status).toBe(403)

    const blockedAssist = await request(app)
      .get(`/api/v1/claim-assistance-requests/${unassignedRequest.body.id}`)
      .set('Authorization', `Bearer ${otherWorkerToken}`)
    expect(blockedAssist.status).toBe(403)

    void otherWorkerId
  })

  it('16–17. revoked consent blocks access; other individuals cannot read claims', async () => {
    await prisma.individualAccessConsent.updateMany({
      where: { individualId, fieldWorkerId: workerId, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    })

    const denied = await request(app)
      .get(`/api/v1/claim-preparations/${claimId}`)
      .set('Authorization', `Bearer ${workerToken}`)
    expect(denied.status).toBe(403)

    const stranger = await prisma.user.upsert({
      where: { mobile: '9111222333' },
      update: { role: 'INDIVIDUAL', authorised: true, accountStatus: 'ACTIVE' },
      create: {
        mobile: '9111222333',
        fullName: 'Stranger',
        role: 'INDIVIDUAL',
        authorised: true,
        accountStatus: 'ACTIVE',
      },
    })
    const strangerToken = await tokenFor('9111222333', 'INDIVIDUAL')
    const cross = await request(app)
      .get(`/api/v1/claim-preparations/${claimId}`)
      .set('Authorization', `Bearer ${strangerToken}`)
    expect(cross.status).toBe(403)
    void stranger
  })

  it('rejects invalid status transitions', async () => {
    const activeAssignment = await prisma.individualFieldWorkerAssignment.findFirst({
      where: { individualId, fieldWorkerId: workerId, status: 'ACTIVE' },
    })
    if (!activeAssignment) {
      await prisma.individualFieldWorkerAssignment.create({
        data: {
          individualId,
          fieldWorkerId: workerId,
          assignmentType: 'MANUAL',
          status: 'ACTIVE',
        },
      })
    }
    await grantConsent({
      individualId,
      fieldWorkerId: workerId,
      consentPurpose: 'GENERAL_ASSISTANCE',
    })

    const created = await request(app)
      .post('/api/v1/claim-assistance-requests')
      .set('Authorization', `Bearer ${individualToken}`)
      .send({
        claimPreparationId: claimId,
        requestType: 'HELP_UPLOADING_DOCUMENTS',
        description: 'Need upload help',
      })
    expect(created.status).toBe(201)

    const invalid = await request(app)
      .patch(`/api/v1/claim-assistance-requests/${created.body.id}/status`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({ status: 'COMPLETED' })
    expect(invalid.status).toBe(400)
  })
})
