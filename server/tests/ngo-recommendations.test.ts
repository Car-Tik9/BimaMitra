import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'
import {
  classifyLocation,
  classifyRelevance,
  deriveVerificationStatus,
  scoreRecommendation,
  verificationRank,
} from '../src/modules/ngos/ngo.service.js'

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
      district: 'Nalgonda',
      village: 'Kodur',
      preferredLanguage: 'EN',
    })
    expect(registered.status).toBe(201)
    return {
      token: registered.body.accessToken as string,
      userId: registered.body.user.id as string,
    }
  }
  expect(verify.status).toBe(200)
  return {
    token: verify.body.accessToken as string,
    userId: verify.body.user.id as string,
  }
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

describe('NGO recommendation ranking helpers', () => {
  it('classifies crop, health and livestock relevance from directory text', () => {
    expect(
      classifyRelevance(
        {
          category: 'agriculture',
          services: ['Agriculture and community institution building'],
        },
        'CROP_LOSS',
      )?.tier,
    ).toBe('EXACT')

    expect(
      classifyRelevance(
        {
          category: 'Health; education; livelihoods; women',
          services: ['Health and nutrition', 'Education support'],
        },
        'ILLNESS_HOSPITALISATION',
      )?.tier,
    ).toBe('EXACT')

    expect(
      classifyRelevance(
        {
          category: 'Rural livelihoods; women',
          services: ['Livelihood support', 'Farmer institution building'],
        },
        'LIVESTOCK_LOSS',
      )?.tier,
    ).toBe('EXACT')

    expect(
      classifyRelevance(
        {
          category: 'Environment',
          services: ['Tree planting', 'Environmental awareness'],
        },
        'ILLNESS_HOSPITALISATION',
      ),
    ).toBeNull()
  })

  it('ranks district matches above state-only matches at equal service relevance', () => {
    const districtScore = scoreRecommendation({
      tier: 'EXACT',
      districtMatch: true,
      stateMatch: true,
      villageMatch: false,
      nationwide: false,
      hasPhone: false,
      hasEmail: false,
      hasWebsite: false,
    })
    const stateScore = scoreRecommendation({
      tier: 'EXACT',
      districtMatch: false,
      stateMatch: true,
      villageMatch: false,
      nationwide: false,
      hasPhone: false,
      hasEmail: false,
      hasWebsite: false,
    })
    expect(districtScore).toBeGreaterThan(stateScore)
    expect(verificationRank('VERIFIED')).toBeLessThan(verificationRank('PARTIALLY_VERIFIED'))
    expect(verificationRank('PARTIALLY_VERIFIED')).toBeLessThan(verificationRank('UNVERIFIED'))
  })

  it('detects location mentions and derives cautious verification labels', () => {
    const location = classifyLocation(
      ['Programme offices are listed in Hyderabad, Nalgonda and Telangana; confirm locally.'],
      { state: 'Telangana', district: 'Nalgonda', village: 'Kodur' },
    )
    expect(location.districtMatch).toBe(true)
    expect(location.stateMatch).toBe(true)
    expect(deriveVerificationStatus({ sourceCheckedAt: new Date() })).toBe('PARTIALLY_VERIFIED')
    expect(deriveVerificationStatus({ sourceCheckedAt: null })).toBe('UNVERIFIED')
  })
})

describe('NGO recommendations API', () => {
  let familyAccess = ''
  let individualId = ''
  let otherAccess = ''
  let workerAccess = ''
  let workerId = ''

  beforeAll(async () => {
    const family = await familyToken(`93${String(Date.now()).slice(-8)}`, 'NGO Family')
    familyAccess = family.token
    individualId = family.userId
    await prisma.user.update({
      where: { id: individualId },
      data: { stateName: 'Telangana', district: 'Nalgonda', village: 'Kodur' },
    })

    const other = await familyToken(`94${String(Date.now()).slice(-8)}`, 'Other NGO Family')
    otherAccess = other.token
    await prisma.user.update({
      where: { id: other.userId },
      data: { stateName: 'Andhra Pradesh', district: 'Guntur', village: 'Other Village' },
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
        consentPurpose: 'CLAIM_PREPARATION',
        status: 'ACTIVE',
        expiresAt,
      },
    })
  })

  it('returns agriculture-related organisations for crop loss', async () => {
    const response = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'CROP_LOSS' })
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(response.status).toBe(200)
    expect(response.body.claimType).toBe('CROP_LOSS')
    expect(response.body.location.district).toBe('Nalgonda')
    expect(response.body.ngos.length).toBeGreaterThan(0)
    for (const item of response.body.ngos) {
      expect(item.type).toBe('NGO')
      const blob = `${item.category} ${item.services.join(' ')}`.toLowerCase()
      expect(
        /agricult|farmer|rural|livelihood|disaster|food|environment/.test(blob),
      ).toBe(true)
      expect(item.assistanceType).toBe('RELATED_SUPPORT')
      expect(item.whyRecommended).toBeTruthy()
      expect(item.shortDescription).toBeTruthy()
      expect(['VERIFIED', 'PARTIALLY_VERIFIED', 'UNVERIFIED']).toContain(item.verificationStatus)
    }
  })

  it('keeps government schemes separate from NGOs', async () => {
    const response = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'CROP_LOSS' })
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(response.status).toBe(200)
    expect(response.body.ngos.every((item: { type: string }) => item.type === 'NGO')).toBe(true)
    expect(
      response.body.governmentSchemes.every((item: { type: string }) => item.type === 'GOVERNMENT_SCHEME'),
    ).toBe(true)
    expect(
      response.body.ngos.some((item: { name: string }) => /fasal bima|pmfby|ration card|food security/i.test(item.name)),
    ).toBe(false)
  })

  it('orders NGOs by verification group before relevance score', async () => {
    const response = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'CROP_LOSS' })
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(response.status).toBe(200)
    const ranks = response.body.ngos.map((item: { verificationStatus: 'VERIFIED' | 'PARTIALLY_VERIFIED' | 'UNVERIFIED' }) =>
      verificationRank(item.verificationStatus),
    )
    for (let index = 1; index < ranks.length; index += 1) {
      expect(ranks[index]).toBeGreaterThanOrEqual(ranks[index - 1])
    }
  })

  it('returns healthcare-related organisations for hospitalisation', async () => {
    const response = await request(app)
      .get('/api/ngos/recommendations')
      .query({ claimType: 'ILLNESS_HOSPITALISATION' })
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(response.status).toBe(200)
    expect(response.body.ngos.length).toBeGreaterThan(0)
    for (const item of response.body.ngos) {
      const blob = `${item.category} ${item.services.join(' ')}`.toLowerCase()
      expect(
        /health|nutrition|medical|patient|blood|first aid|disability|social protection|pension|financial|disaster|senior|relief/.test(
          blob,
        ),
      ).toBe(true)
    }
  })

  it('returns livestock/farmer-related organisations for livestock loss', async () => {
    const response = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'LIVESTOCK_LOSS' })
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(response.status).toBe(200)
    expect(response.body.ngos.length).toBeGreaterThan(0)
    for (const item of response.body.ngos) {
      const blob = `${item.category} ${item.services.join(' ')}`.toLowerCase()
      expect(/livestock|veterinary|animal welfare|farmer|livelihood|agricult|rural/.test(blob)).toBe(true)
    }
  })

  it('labels unverified and partially verified organisations clearly', async () => {
    const response = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'ACCIDENT' })
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(response.status).toBe(200)
    for (const item of response.body.ngos) {
      expect(item.verificationStatus).toBeTruthy()
      expect(item.whyRecommended).toBeTruthy()
      if (item.mobile !== null) expect(typeof item.mobile).toBe('string')
      if (item.email !== null) expect(typeof item.email).toBe('string')
      if (item.website !== null) expect(typeof item.website).toBe('string')
    }
  })

  it('does not return unrelated NGOs for an unsupported claim type', async () => {
    const response = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'MOTOR_CRASH' })
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(response.status).toBe(400)
  })

  it('keeps family location private from other families', async () => {
    const own = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'CROP_LOSS' })
      .set('Authorization', `Bearer ${familyAccess}`)
    const other = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'CROP_LOSS' })
      .set('Authorization', `Bearer ${otherAccess}`)
    expect(own.status).toBe(200)
    expect(other.status).toBe(200)
    expect(other.body.location.district).not.toBe(own.body.location.district)
  })

  it('allows field workers only with authorised family access', async () => {
    const allowed = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'CROP_LOSS', individualId })
      .set('Authorization', `Bearer ${workerAccess}`)
    expect(allowed.status).toBe(200)
    expect(allowed.body.location.district).toBe('Nalgonda')

    await prisma.individualAccessConsent.updateMany({
      where: { individualId, fieldWorkerId: workerId, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    })

    const denied = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'CROP_LOSS', individualId })
      .set('Authorization', `Bearer ${workerAccess}`)
    expect(denied.status).toBe(403)

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 30)
    await prisma.individualAccessConsent.create({
      data: {
        individualId,
        fieldWorkerId: workerId,
        consentPurpose: 'CLAIM_PREPARATION',
        status: 'ACTIVE',
        expiresAt,
      },
    })
  })

  it('picks up newly inserted directory rows without frontend changes', async () => {
    const id = crypto.randomUUID()
    await prisma.$executeRaw`
      INSERT INTO support_directory_entries (
        id, slug, type, name, description, "whoCanUse", services, "serviceAreas",
        category, "contactPhone", "contactEmail", website, "applicationUrl",
        "sourceUrl", "sourceCheckedAt", "createdAt", "updatedAt"
      ) VALUES (
        ${id},
        ${`ngo-test-crop-${id.slice(0, 8)}`},
        'NGO'::"DirectoryEntryType",
        ${'Test Farmer Support NGO'},
        ${'Supports farmers after crop loss for automated tests.'},
        ${'Farming families'},
        ${['Agricultural support', 'Farmer welfare counselling']},
        ${['Nalgonda', 'Telangana']},
        ${'agriculture'},
        ${null},
        ${null},
        ${null},
        ${null},
        ${'https://example.org/source'},
        CURRENT_DATE,
        NOW(),
        NOW()
      )
    `

    const response = await request(app)
      .get('/api/v1/ngos/recommendations')
      .query({ claimType: 'CROP_LOSS' })
      .set('Authorization', `Bearer ${familyAccess}`)
    expect(response.status).toBe(200)
    expect(response.body.ngos.some((item: { id: string }) => item.id === id)).toBe(true)

    await prisma.$executeRaw`DELETE FROM support_directory_entries WHERE id = ${id}`
  })
})
