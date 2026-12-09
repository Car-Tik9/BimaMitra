import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'

const app = createApp()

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

async function familyToken(mobile: string) {
  const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
    mobile,
    role: 'INDIVIDUAL',
  })
  const verify = await request(app).post('/api/v1/auth/otp/verify').send({
    challengeId: otpRequest.body.challengeId,
    otp: FIXED_OTP_CODE,
  })
  expect(verify.status).toBe(200)
  return verify.body.accessToken as string
}

describe('assisted family registration', () => {
  let workerAccess = ''
  let otherWorkerAccess = ''
  const newMobile = '9000011122'
  const existingMobile = '9988776655'

  beforeAll(async () => {
    await prisma.user.upsert({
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
    await prisma.user.upsert({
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
    await prisma.user.upsert({
      where: { mobile: existingMobile },
      update: { role: 'INDIVIDUAL', authorised: true, fullName: 'Anita Devi' },
      create: {
        mobile: existingMobile,
        fullName: 'Anita Devi',
        role: 'INDIVIDUAL',
        authorised: true,
      },
    })
    await prisma.user.deleteMany({ where: { mobile: newMobile } })

    workerAccess = await workerToken('9876543210')
    otherWorkerAccess = await workerToken('9123456780')
  })

  it('rejects family users and missing registration consent', async () => {
    const familyAccess = await familyToken(existingMobile)
    await request(app)
      .post('/api/v1/field-worker/individuals/check-mobile')
      .set('Authorization', `Bearer ${familyAccess}`)
      .send({ mobile: newMobile })
      .expect(403)

    const denied = await request(app)
      .post('/api/v1/field-worker/individuals/register/start')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({
        fullName: 'Test Family',
        mobile: newMobile,
        state: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
        preferredLanguage: 'HI',
        registrationConsent: false,
        requestOngoingAssistance: true,
      })
    expect(denied.status).toBe(400)
  })

  it('registers a new family with OTP and assignment, blocks duplicates', async () => {
    const available = await request(app)
      .post('/api/v1/field-worker/individuals/check-mobile')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({ mobile: newMobile })
    expect(available.status).toBe(200)
    expect(available.body.status).toBe('available')

    const start = await request(app)
      .post('/api/v1/field-worker/individuals/register/start')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({
        fullName: 'Sita Devi',
        mobile: newMobile,
        state: 'Telangana',
        district: 'Nalgonda',
        village: 'Miryalaguda',
        preferredLanguage: 'TE',
        registrationConsent: true,
        requestOngoingAssistance: true,
      })
    expect(start.status).toBe(201)
    expect(start.body.challengeId).toBeTruthy()

    const badOtp = await request(app)
      .post('/api/v1/field-worker/individuals/register/verify')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({ challengeId: start.body.challengeId, otp: '000000' })
    expect(badOtp.status).toBe(401)

    const verify = await request(app)
      .post('/api/v1/field-worker/individuals/register/verify')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({ challengeId: start.body.challengeId, otp: FIXED_OTP_CODE })
    expect(verify.status).toBe(201)
    expect(verify.body.canOpenProfile).toBe(true)
    expect(verify.body.individual.id).toBeTruthy()

    const created = await prisma.user.findUnique({ where: { mobile: newMobile } })
    expect(created?.role).toBe('INDIVIDUAL')
    expect(created?.createdByFieldWorkerId).toBeTruthy()
    expect(created?.preferredLanguage).toBe('TE')

    const profile = await request(app)
      .get(`/api/v1/field-worker/individuals/${created!.id}`)
      .set('Authorization', `Bearer ${workerAccess}`)
    expect(profile.status).toBe(200)

    const otherBlocked = await request(app)
      .get(`/api/v1/field-worker/individuals/${created!.id}`)
      .set('Authorization', `Bearer ${otherWorkerAccess}`)
    expect(otherBlocked.status).toBe(403)

    const duplicateCheck = await request(app)
      .post('/api/v1/field-worker/individuals/check-mobile')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({ mobile: newMobile })
    expect(duplicateCheck.body.status).toBe('already_registered')

    const duplicateStart = await request(app)
      .post('/api/v1/field-worker/individuals/register/start')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({
        fullName: 'Sita Devi',
        mobile: newMobile,
        state: 'Telangana',
        district: 'Nalgonda',
        village: 'Miryalaguda',
        preferredLanguage: 'TE',
        registrationConsent: true,
        requestOngoingAssistance: true,
      })
    expect(duplicateStart.status).toBe(409)
  })

  it('supports existing-family OTP access without exposing details before consent', async () => {
    const isolatedMobile = '9000011133'
    await prisma.user.deleteMany({ where: { mobile: isolatedMobile } })
    const isolatedFamily = await prisma.user.create({
      data: {
        mobile: isolatedMobile,
        fullName: 'Isolated Family',
        role: 'INDIVIDUAL',
        authorised: true,
        stateName: 'Telangana',
        district: 'Hyderabad',
        village: 'Test',
        preferredLanguage: 'EN',
      },
    })

    const check = await request(app)
      .post('/api/v1/field-worker/individuals/check-mobile')
      .set('Authorization', `Bearer ${otherWorkerAccess}`)
      .send({ mobile: isolatedMobile })
    expect(check.status).toBe(200)
    expect(check.body.status).toBe('already_registered')
    expect(check.body.fullName).toBeUndefined()

    const start = await request(app)
      .post('/api/v1/field-worker/individuals/access-request/start')
      .set('Authorization', `Bearer ${otherWorkerAccess}`)
      .send({ mobile: isolatedMobile })
    expect(start.status).toBe(201)

    const verify = await request(app)
      .post('/api/v1/field-worker/individuals/access-request/verify')
      .set('Authorization', `Bearer ${otherWorkerAccess}`)
      .send({ challengeId: start.body.challengeId, otp: FIXED_OTP_CODE })
    expect(verify.status).toBe(200)
    expect(verify.body.canOpenProfile).toBe(true)

    const profile = await request(app)
      .get(`/api/v1/field-worker/individuals/${isolatedFamily.id}`)
      .set('Authorization', `Bearer ${otherWorkerAccess}`)
    expect(profile.status).toBe(200)

    // Cleanup synthetic access so other suites keep strict ownership expectations.
    await prisma.individualAccessConsent.deleteMany({ where: { individualId: isolatedFamily.id } })
    await prisma.individualFieldWorkerAssignment.deleteMany({ where: { individualId: isolatedFamily.id } })
    await prisma.assistanceSession.deleteMany({ where: { individualId: isolatedFamily.id } })
    await prisma.assistedActionAuditLog.deleteMany({ where: { individualId: isolatedFamily.id } })
    await prisma.user.delete({ where: { id: isolatedFamily.id } })
  })

  it('rejects registration using the field worker mobile number', async () => {
    const denied = await request(app)
      .post('/api/v1/field-worker/individuals/register/start')
      .set('Authorization', `Bearer ${workerAccess}`)
      .send({
        fullName: 'Should Fail',
        mobile: '9876543210',
        state: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
        preferredLanguage: 'EN',
        registrationConsent: true,
        requestOngoingAssistance: true,
      })
    expect(denied.status).toBe(400)
    expect(denied.body.code).toBe('invalid-mobile')
  })
})
