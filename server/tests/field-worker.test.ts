import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'

const app = createApp()

async function familyToken(mobile: string, fullName: string) {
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
      village: 'Test Village',
      preferredLanguage: 'EN',
    })
    return registered.body.accessToken as string
  }
  return verify.body.accessToken as string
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

describe('field worker assist APIs', () => {
  let individualId = ''
  let workerId = ''
  let familyAccess = ''
  let workerAccess = ''
  let otherWorkerAccess = ''

  beforeAll(async () => {
    const family = await prisma.user.upsert({
      where: { mobile: '9988776655' },
      update: { role: 'INDIVIDUAL', authorised: true, fullName: 'Anita Devi' },
      create: {
        mobile: '9988776655',
        fullName: 'Anita Devi',
        role: 'INDIVIDUAL',
        authorised: true,
        preferredLanguage: 'TE',
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
      },
    })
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
    const otherWorker = await prisma.user.upsert({
      where: { mobile: '9123456780' },
      update: {
        role: 'FIELD_WORKER',
        authorised: true,
        workerId: 'BM-1002',
        fullName: 'Ravi Kumar',
      },
      create: {
        mobile: '9123456780',
        fullName: 'Ravi Kumar',
        role: 'FIELD_WORKER',
        workerId: 'BM-1002',
        authorised: true,
      },
    })
    individualId = family.id
    workerId = worker.id

    await prisma.individualFieldWorkerAssignment.updateMany({
      where: { individualId: family.id, status: 'ACTIVE' },
      data: { status: 'INACTIVE', endedAt: new Date() },
    })
    const existingAssignment = await prisma.individualFieldWorkerAssignment.findFirst({
      where: { individualId: family.id, fieldWorkerId: worker.id },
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
          individualId: family.id,
          fieldWorkerId: worker.id,
          assignedBy: worker.id,
          assignmentType: 'ASSISTED_REGISTRATION',
          status: 'ACTIVE',
        },
      })
    }

    // Start from a clean consent state so ownership assertions are deterministic.
    await prisma.individualFieldWorkerAssignment.deleteMany({
      where: { individualId: family.id, fieldWorkerId: otherWorker.id },
    })
    await prisma.individualAccessConsent.deleteMany({
      where: { individualId: family.id },
    })

    familyAccess = await familyToken('9988776655', 'Anita Devi')
    workerAccess = await workerToken('9876543210')
    otherWorkerAccess = await workerToken('9123456780')
  })

  it('blocks family from field-worker dashboard and unrelated worker from family profile', async () => {
    await request(app)
      .get('/api/v1/field-worker/dashboard')
      .set('Authorization', `Bearer ${familyAccess}`)
      .expect(403)

    await request(app)
      .get(`/api/v1/field-worker/individuals/${individualId}`)
      .set('Authorization', `Bearer ${workerAccess}`)
      .expect(403)

    await request(app)
      .get(`/api/v1/field-worker/individuals/${individualId}`)
      .set('Authorization', `Bearer ${otherWorkerAccess}`)
      .expect(403)
  })

  it('supports consent, assisted policy, claim prep and follow-ups with ownership checks', async () => {
    const consent = await request(app)
      .post(`/api/v1/individuals/${individualId}/access-consent`)
      .set('Authorization', `Bearer ${familyAccess}`)
      .send({
        fieldWorkerId: workerId,
        consentPurpose: 'GENERAL_ASSISTANCE',
      })
    expect(consent.status).toBe(201)

    const deniedGrant = await request(app)
      .post(`/api/v1/individuals/${individualId}/access-consent`)
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({ fieldWorkerId: workerId, consentPurpose: 'GENERAL_ASSISTANCE' })
    expect(deniedGrant.status).toBe(403)

    const dashboard = await request(app)
      .get('/api/v1/field-worker/dashboard')
      .set('Authorization', `Bearer ${workerAccess}`)
    expect(dashboard.status).toBe(200)
    expect(dashboard.body.stats.assignedFamilies).toBeGreaterThanOrEqual(1)

    const families = await request(app)
      .get('/api/v1/field-worker/individuals')
      .set('Authorization', `Bearer ${workerAccess}`)
    expect(families.status).toBe(200)
    expect(families.body.items.some((item: { id: string }) => item.id === individualId)).toBe(true)

    const profile = await request(app)
      .get(`/api/v1/field-worker/individuals/${individualId}`)
      .set('Authorization', `Bearer ${workerAccess}`)
    expect(profile.status).toBe(200)
    expect(profile.body.individual.mobileMasked).toContain('6655')

    const assistedPolicy = await request(app)
      .post(`/api/v1/field-worker/individuals/${individualId}/policies`)
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({
        insuranceType: 'HEALTH',
        status: 'CONFIRMED',
        insurerName: 'Oriental',
        policyNumber: 'H-9001',
        policyholderName: 'Anita Devi',
        startDate: '2025-01-01',
        expiryDate: '2026-01-01',
        sumInsured: 100000,
        premiumAmount: 5000,
        premiumFrequency: 'YEARLY',
        categoryDetails: { coverageType: 'FAMILY' },
      })
    expect(assistedPolicy.status).toBe(201)
    expect(assistedPolicy.body.userId ?? null).toBeNull()
    expect(assistedPolicy.body.status).toBe('DRAFT')
    expect(assistedPolicy.body.pendingIndividualConfirm).toBe(true)
    expect(assistedPolicy.body.fieldSources.insurerName).toBe('FIELD_WORKER')

    const owned = await prisma.policyDocument.findUnique({ where: { id: assistedPolicy.body.id } })
    expect(owned?.userId).toBe(individualId)
    expect(owned?.assistedByWorkerId).toBe(workerId)

    const session = await request(app)
      .post('/api/v1/field-worker/assistance-sessions')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({
        individualId,
        assistanceType: 'CLAIM_PREPARATION',
        notes: 'Helping with hospital claim prep',
      })
    expect(session.status).toBe(201)

    const claim = await request(app)
      .post('/api/v1/claim-preparations')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({
        individualId,
        assistanceSessionId: session.body.id,
        incidentType: 'ILLNESS_HOSPITALISATION',
        incidentDate: '2026-03-01',
        incidentDescription: 'Hospital admission',
        clientRequestId: crypto.randomUUID(),
      })
    expect(claim.status).toBe(201)
    expect(claim.body.checklist.length).toBeGreaterThan(0)

    const familyClaim = await request(app)
      .get(`/api/v1/claim-preparations/${claim.body.id}`)
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(familyClaim.status).toBe(200)

    const otherBlocked = await request(app)
      .get(`/api/v1/claim-preparations/${claim.body.id}`)
      .set('Authorization', `Bearer ${otherWorkerAccess}`)
    expect(otherBlocked.status).toBe(403)

    const followUp = await request(app)
      .post('/api/v1/field-worker/follow-ups')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({
        individualId,
        assistanceSessionId: session.body.id,
        description: 'Collect discharge summary',
        dueDate: '2026-03-10',
        priority: 'HIGH',
      })
    expect(followUp.status).toBe(201)

    const revoked = await request(app)
      .post(`/api/v1/individuals/${individualId}/access-consent/${consent.body.id}/revoke`)
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(revoked.status).toBe(200)

    await request(app)
      .get(`/api/v1/field-worker/individuals/${individualId}`)
      .set('Authorization', `Bearer ${workerAccess}`)
      .expect(403)
  })
})
