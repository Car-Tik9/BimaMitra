import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'

/**
 * End-to-end Field Worker Assist API suite.
 * Uses synthetic mobiles only and cleans them up afterwards.
 * Does not wipe shared seed accounts.
 */
const app = createApp()

const WORKER_MOBILE = '9876543210'
const FAMILY_A = '9001122334'
const FAMILY_B = '9001122335'
const UNAUTH_MOBILE = '9000000099'

async function otpLogin(mobile: string, role: 'INDIVIDUAL' | 'FIELD_WORKER') {
  const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({ mobile, role })
  if (otpRequest.status !== 200) {
    return { status: otpRequest.status, body: otpRequest.body, accessToken: '' }
  }
  const verify = await request(app).post('/api/v1/auth/otp/verify').send({
    challengeId: otpRequest.body.challengeId,
    otp: FIXED_OTP_CODE,
  })
  return {
    status: verify.status,
    body: verify.body,
    accessToken: (verify.body.accessToken as string) || '',
  }
}

async function cleanupSynthetic() {
  const mobiles = [FAMILY_A, FAMILY_B]
  const users = await prisma.user.findMany({ where: { mobile: { in: mobiles } } })
  const ids = users.map((u) => u.id)
  if (!ids.length) return
  // Dependent rows cascade from claim preparations / are deleted explicitly for non-cascading relations.
  await prisma.claimPreparation.deleteMany({ where: { individualId: { in: ids } } })
  await prisma.followUp.deleteMany({ where: { individualId: { in: ids } } })
  await prisma.assistanceSession.deleteMany({ where: { individualId: { in: ids } } })
  await prisma.individualAccessConsent.deleteMany({ where: { individualId: { in: ids } } })
  await prisma.individualFieldWorkerAssignment.deleteMany({ where: { individualId: { in: ids } } })
  await prisma.assistedActionAuditLog.deleteMany({ where: { individualId: { in: ids } } })
  await prisma.policyDocument.deleteMany({ where: { userId: { in: ids } } })
  await prisma.user.deleteMany({ where: { id: { in: ids } } })
}

describe('Field Worker Assist end-to-end', () => {
  let workerToken = ''
  let workerId = ''
  let familyAId = ''
  let familyAToken = ''

  beforeAll(async () => {
    await cleanupSynthetic()
    await prisma.user.upsert({
      where: { mobile: WORKER_MOBILE },
      update: {
        role: 'FIELD_WORKER',
        authorised: true,
        workerId: 'BM-1001',
        fullName: 'Lakshmi Reddy',
      },
      create: {
        mobile: WORKER_MOBILE,
        fullName: 'Lakshmi Reddy',
        role: 'FIELD_WORKER',
        workerId: 'BM-1001',
        authorised: true,
      },
    })
    const worker = await prisma.user.findUniqueOrThrow({ where: { mobile: WORKER_MOBILE } })
    workerId = worker.id
    const login = await otpLogin(WORKER_MOBILE, 'FIELD_WORKER')
    expect(login.status).toBe(200)
    workerToken = login.accessToken
  })

  afterAll(async () => {
    await cleanupSynthetic()
  })

  describe('Scenario A – authentication and role protection', () => {
    it('rejects unauthorised worker mobile and invalid mobile format', async () => {
      const denied = await request(app).post('/api/v1/auth/otp/request').send({
        mobile: UNAUTH_MOBILE,
        role: 'FIELD_WORKER',
      })
      expect(denied.status).toBe(403)
      expect(denied.body.code).toBe('worker-not-authorised')

      const badFormat = await request(app).post('/api/v1/auth/otp/request').send({
        mobile: '12345',
        role: 'FIELD_WORKER',
      })
      expect(badFormat.status).toBe(400)
    })

    it('rejects invalid and empty OTP for authorised worker', async () => {
      const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
        mobile: WORKER_MOBILE,
        role: 'FIELD_WORKER',
      })
      expect(otpRequest.status).toBe(200)

      const invalid = await request(app).post('/api/v1/auth/otp/verify').send({
        challengeId: otpRequest.body.challengeId,
        otp: '000000',
      })
      expect(invalid.status).toBe(401)

      const empty = await request(app).post('/api/v1/auth/otp/verify').send({
        challengeId: otpRequest.body.challengeId,
        otp: '',
      })
      expect(empty.status).toBe(400)
    })

    it('rejects unauthenticated and family tokens on field-worker APIs', async () => {
      await request(app).get('/api/v1/field-worker/dashboard').expect(401)

      // Create a throwaway family session from seed Anita if available.
      const IndividualLogin = await otpLogin('9988776655', 'INDIVIDUAL')
      expect(IndividualLogin.status).toBe(200)
      await request(app)
        .get('/api/v1/field-worker/dashboard')
        .set('Authorization', `Bearer ${IndividualLogin.accessToken}`)
        .expect(403)

      await request(app)
        .get('/api/v1/users/individual-only')
        .set('Authorization', `Bearer ${workerToken}`)
        .expect(403)
    })

    it('logout revokes the access token', async () => {
      const login = await otpLogin(WORKER_MOBILE, 'FIELD_WORKER')
      expect(login.status).toBe(200)
      await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${login.accessToken}`)
        .expect(200)
      await request(app)
        .get('/api/v1/field-worker/dashboard')
        .set('Authorization', `Bearer ${login.accessToken}`)
        .expect(401)
    })
  })

  describe('Scenario B – assisted family registration', () => {
    it('rejects missing consent, invalid fields, own mobile, and role spoofing', async () => {
      const noConsent = await request(app)
        .post('/api/v1/field-worker/individuals/register/start')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          fullName: 'X',
          mobile: FAMILY_A,
          state: 'Telangana',
          district: 'Nalgonda',
          village: 'Kodur',
          preferredLanguage: 'EN',
          registrationConsent: false,
          requestOngoingAssistance: true,
        })
      expect(noConsent.status).toBe(400)

      const ownMobile = await request(app)
        .post('/api/v1/field-worker/individuals/register/start')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          fullName: 'Own Number',
          mobile: WORKER_MOBILE,
          state: 'Telangana',
          district: 'Nalgonda',
          village: 'Kodur',
          preferredLanguage: 'EN',
          registrationConsent: true,
          requestOngoingAssistance: true,
        })
      expect(ownMobile.status).toBe(400)
      expect(ownMobile.body.code).toBe('invalid-mobile')

      // Role cannot be chosen by client — endpoint always creates FAMILY.
      const spoof = await request(app)
        .post('/api/v1/field-worker/individuals/register/start')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          fullName: 'Role Spoof',
          mobile: FAMILY_A,
          state: 'Telangana',
          district: 'Nalgonda',
          village: 'Kodur',
          preferredLanguage: 'HI',
          registrationConsent: true,
          requestOngoingAssistance: true,
          role: 'FIELD_WORKER',
        })
      expect(spoof.status).toBe(201)
    })

    it('registers family with OTP, assignment, audit, and independent family login', async () => {
      // Previous spoof start created a challenge for FAMILY_A — consume with verify.
      const pending = await prisma.otpChallenge.findFirst({
        where: {
          mobile: FAMILY_A,
          purpose: 'ASSISTED_INDIVIDUAL_REGISTER',
          consumed: false,
        },
        orderBy: { createdAt: 'desc' },
      })
      expect(pending).toBeTruthy()

      const badOtp = await request(app)
        .post('/api/v1/field-worker/individuals/register/verify')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ challengeId: pending!.id, otp: '111111' })
      expect(badOtp.status).toBe(401)

      const verify = await request(app)
        .post('/api/v1/field-worker/individuals/register/verify')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ challengeId: pending!.id, otp: FIXED_OTP_CODE })
      expect(verify.status).toBe(201)
      expect(verify.body.canOpenProfile).toBe(true)
      familyAId = verify.body.individual.id

      const stored = await prisma.user.findUniqueOrThrow({ where: { id: familyAId } })
      expect(stored.role).toBe('INDIVIDUAL')
      expect(stored.createdByFieldWorkerId).toBe(workerId)
      expect(stored.preferredLanguage).toBe('HI')
      expect(stored.registeredAt).toBeTruthy()

      const assignment = await prisma.individualFieldWorkerAssignment.findFirst({
        where: { individualId: familyAId, fieldWorkerId: workerId, status: 'ACTIVE' },
      })
      expect(assignment).toBeTruthy()

      const audit = await prisma.assistedActionAuditLog.findFirst({
        where: { individualId: familyAId, actionType: 'INDIVIDUAL_ASSISTED_REGISTER' },
      })
      expect(audit).toBeTruthy()

      const IndividualLogin = await otpLogin(FAMILY_A, 'INDIVIDUAL')
      expect(IndividualLogin.status).toBe(200)
      expect(IndividualLogin.body.user.role).toBe('INDIVIDUAL')
      familyAToken = IndividualLogin.accessToken

      const dashboard = await request(app)
        .get('/api/v1/field-worker/dashboard')
        .set('Authorization', `Bearer ${workerToken}`)
      expect(dashboard.status).toBe(200)
      expect(dashboard.body.stats.assignedFamilies).toBeGreaterThanOrEqual(1)

      const families = await request(app)
        .get('/api/v1/field-worker/individuals')
        .set('Authorization', `Bearer ${workerToken}`)
      expect(families.body.items.some((item: { id: string }) => item.id === familyAId)).toBe(true)
    })

    it('blocks duplicate registration and offers existing access flow', async () => {
      const check = await request(app)
        .post('/api/v1/field-worker/individuals/check-mobile')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ mobile: FAMILY_A })
      expect(check.body.status).toBe('already_registered')
      expect(check.body.fullName).toBeUndefined()

      const duplicate = await request(app)
        .post('/api/v1/field-worker/individuals/register/start')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          fullName: 'Dup',
          mobile: FAMILY_A,
          state: 'Telangana',
          district: 'Nalgonda',
          village: 'Kodur',
          preferredLanguage: 'EN',
          registrationConsent: true,
          requestOngoingAssistance: true,
        })
      expect(duplicate.status).toBe(409)
    })

    it('registers without ongoing assistance and blocks profile until consent', async () => {
      const start = await request(app)
        .post('/api/v1/field-worker/individuals/register/start')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          fullName: 'No Assist Yet',
          mobile: FAMILY_B,
          state: 'Telangana',
          district: 'Warangal',
          village: 'Kazipet',
          preferredLanguage: 'TE',
          registrationConsent: true,
          requestOngoingAssistance: false,
        })
      expect(start.status).toBe(201)

      const verify = await request(app)
        .post('/api/v1/field-worker/individuals/register/verify')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ challengeId: start.body.challengeId, otp: FIXED_OTP_CODE })
      expect(verify.status).toBe(201)
      expect(verify.body.canOpenProfile).toBe(false)

      const familyB = await prisma.user.findUniqueOrThrow({ where: { mobile: FAMILY_B } })
      await request(app)
        .get(`/api/v1/field-worker/individuals/${familyB.id}`)
        .set('Authorization', `Bearer ${workerToken}`)
        .expect(403)

      // Existing-family OTP access then opens profile.
      const accessStart = await request(app)
        .post('/api/v1/field-worker/individuals/access-request/start')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ mobile: FAMILY_B })
      expect(accessStart.status).toBe(201)
      const accessVerify = await request(app)
        .post('/api/v1/field-worker/individuals/access-request/verify')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ challengeId: accessStart.body.challengeId, otp: FIXED_OTP_CODE })
      expect(accessVerify.status).toBe(200)
      expect(accessVerify.body.canOpenProfile).toBe(true)
      await request(app)
        .get(`/api/v1/field-worker/individuals/${familyB.id}`)
        .set('Authorization', `Bearer ${workerToken}`)
        .expect(200)
    })
  })

  describe('Assisted policy, claims, checklist, follow-ups, revoke', () => {
    it('creates assisted policy owned by family with pending confirmation', async () => {
      const policy = await request(app)
        .post(`/api/v1/field-worker/individuals/${familyAId}/policies`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          insuranceType: 'HEALTH',
          status: 'CONFIRMED',
          insurerName: 'Test Insurer',
          policyNumber: 'E2E-H-100',
          policyholderName: 'Role Spoof',
          startDate: '2025-01-01',
          expiryDate: '2026-12-31',
          sumInsured: 200000,
          premiumAmount: 4000,
          premiumFrequency: 'YEARLY',
          categoryDetails: { coverageType: 'FAMILY' },
        })
      expect(policy.status).toBe(201)
      expect(policy.body.status).toBe('DRAFT')
      expect(policy.body.pendingIndividualConfirm).toBe(true)

      const owned = await prisma.policyDocument.findUniqueOrThrow({ where: { id: policy.body.id } })
      expect(owned.userId).toBe(familyAId)
      expect(owned.assistedByWorkerId).toBe(workerId)
    })

    it('runs shared claim preparation and checklist updates for worker and family', async () => {
      const session = await request(app)
        .post('/api/v1/field-worker/assistance-sessions')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          individualId: familyAId,
          assistanceType: 'CLAIM_PREPARATION',
          notes: 'E2E claim prep',
        })
      expect(session.status).toBe(201)

      const clientRequestId = crypto.randomUUID()
      const claim = await request(app)
        .post('/api/v1/claim-preparations')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          individualId: familyAId,
          assistanceSessionId: session.body.id,
          incidentType: 'ILLNESS_HOSPITALISATION',
          incidentDate: '2026-04-01',
          incidentDescription: 'Hospital admission for fever',
          clientRequestId,
        })
      expect(claim.status).toBe(201)
      expect(claim.body.checklist.length).toBeGreaterThan(0)

      const duplicate = await request(app)
        .post('/api/v1/claim-preparations')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          individualId: familyAId,
          incidentType: 'ILLNESS_HOSPITALISATION',
          clientRequestId,
        })
      expect(duplicate.status).toBe(201)
      expect(duplicate.body.id).toBe(claim.body.id)

      const itemId = claim.body.checklist[0].id as string
      const checklist = await request(app)
        .put(`/api/v1/claim-preparations/${claim.body.id}/checklist/${itemId}`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ status: 'MISSING', notes: 'Collect discharge summary' })
      expect(checklist.status).toBe(200)

      const familyView = await request(app)
        .get(`/api/v1/claim-preparations/${claim.body.id}`)
        .set('Authorization', `Bearer ${familyAToken}`)
      expect(familyView.status).toBe(200)
      expect(familyView.body.id).toBe(claim.body.id)

      const ready = await request(app)
        .put(`/api/v1/claim-preparations/${claim.body.id}`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ preparationStatus: 'READY_FOR_INDIVIDUAL_REVIEW' })
      expect(ready.status).toBe(200)

      const confirm = await request(app)
        .put(`/api/v1/claim-preparations/${claim.body.id}`)
        .set('Authorization', `Bearer ${familyAToken}`)
        .send({ individualConfirmed: true, preparationStatus: 'READY_FOR_EXTERNAL_SUBMISSION' })
      expect(confirm.status).toBe(200)
      expect(confirm.body.individualConfirmedAt).toBeTruthy()
    })

    it('creates and completes follow-ups', async () => {
      const created = await request(app)
        .post('/api/v1/field-worker/follow-ups')
        .set('Authorization', `Bearer ${workerToken}`)
        .send({
          individualId: familyAId,
          description: 'Collect hospital bill copy',
          dueDate: '2026-04-15',
          priority: 'HIGH',
        })
      expect(created.status).toBe(201)

      const listed = await request(app)
        .get('/api/v1/field-worker/follow-ups')
        .set('Authorization', `Bearer ${workerToken}`)
      expect(listed.status).toBe(200)
      expect(listed.body.items.some((item: { id: string }) => item.id === created.body.id)).toBe(true)

      const completed = await request(app)
        .put(`/api/v1/field-worker/follow-ups/${created.body.id}`)
        .set('Authorization', `Bearer ${workerToken}`)
        .send({ status: 'COMPLETED' })
      expect(completed.status).toBe(200)
      expect(completed.body.status).toBe('COMPLETED')
    })

    it('allows family to revoke consent and blocks further worker access', async () => {
      const consents = await request(app)
        .get(`/api/v1/individuals/${familyAId}/access-consent`)
        .set('Authorization', `Bearer ${familyAToken}`)
      expect(consents.status).toBe(200)
      const active = (consents.body.items as Array<{ id: string; status: string }>).find(
        (item) => item.status === 'ACTIVE',
      )
      expect(active).toBeTruthy()

      const revoked = await request(app)
        .post(`/api/v1/individuals/${familyAId}/access-consent/${active!.id}/revoke`)
        .set('Authorization', `Bearer ${familyAToken}`)
      expect(revoked.status).toBe(200)

      await request(app)
        .get(`/api/v1/field-worker/individuals/${familyAId}`)
        .set('Authorization', `Bearer ${workerToken}`)
        .expect(403)
    })
  })
})
