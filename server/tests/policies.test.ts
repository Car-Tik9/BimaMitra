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
  expect(otpRequest.status).toBe(200)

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
    expect(registered.status).toBe(201)
    return registered.body.accessToken as string
  }

  expect(verify.status).toBe(200)
  return verify.body.accessToken as string
}

function tinyPng() {
  return Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  )
}

const confirmedHealth = {
  insuranceType: 'HEALTH',
  status: 'CONFIRMED',
  insurerName: 'Oriental Insurance',
  policyNumber: 'H-1001',
  policyholderName: 'Anita Devi',
  startDate: '2025-01-01',
  expiryDate: '2026-01-01',
  sumInsured: 500000,
  premiumAmount: 12000,
  premiumFrequency: 'YEARLY',
  nomineeName: 'Ravi Kumar',
  categoryDetails: {
    coverageType: 'FAMILY',
    membersCovered: 4,
  },
}

describe('policy document APIs', () => {
  let ownerToken = ''
  let otherToken = ''

  beforeAll(async () => {
    await prisma.user.upsert({
      where: { mobile: '9988776655' },
      update: { role: 'INDIVIDUAL', authorised: true, fullName: 'Anita Devi' },
      create: {
        mobile: '9988776655',
        fullName: 'Anita Devi',
        role: 'INDIVIDUAL',
        authorised: true,
        preferredLanguage: 'TE',
      },
    })
    ownerToken = await familyToken('9988776655', 'Anita Devi')
    otherToken = await familyToken(`9${String(Date.now()).slice(-9)}`, 'Other Family')
  })

  it('creates drafts, confirms, edits, lists, downloads and deletes owned policies', async () => {
    const draft = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        insuranceType: 'MOTOR',
        status: 'DRAFT',
        insurerName: 'New India',
        categoryDetails: { vehicleNumber: 'TS09AB1234' },
      })

    expect(draft.status).toBe(201)
    expect(draft.body.status).toBe('DRAFT')
    expect(draft.body.inputMethod).toBe('MANUAL')
    expect(draft.body.fieldSources.insurerName).toBe('MANUAL')
    expect(draft.body.hasDocument).toBe(false)
    expect(draft.body.storageKey).toBeUndefined()

    const incomplete = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        insuranceType: 'HEALTH',
        status: 'CONFIRMED',
        insurerName: 'Only Name',
      })
    expect(incomplete.status).toBe(400)
    expect(incomplete.body.code).toBe('validation-failed')

    const created = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('insuranceType', confirmedHealth.insuranceType)
      .field('status', confirmedHealth.status)
      .field('insurerName', confirmedHealth.insurerName)
      .field('policyNumber', confirmedHealth.policyNumber)
      .field('policyholderName', confirmedHealth.policyholderName)
      .field('startDate', confirmedHealth.startDate)
      .field('expiryDate', confirmedHealth.expiryDate)
      .field('sumInsured', String(confirmedHealth.sumInsured))
      .field('premiumAmount', String(confirmedHealth.premiumAmount))
      .field('premiumFrequency', confirmedHealth.premiumFrequency)
      .field('nomineeName', confirmedHealth.nomineeName)
      .field('categoryDetails', JSON.stringify(confirmedHealth.categoryDetails))
      .attach('document', tinyPng(), { filename: 'health-card.png', contentType: 'image/png' })

    expect(created.status).toBe(201)
    expect(created.body.status).toBe('CONFIRMED')
    expect(created.body.hasDocument).toBe(true)
    expect(created.body.originalFilename).toBe('health-card.png')
    expect(created.body.categoryDetails.coverageType).toBe('INDIVIDUAL')

    const updated = await request(app)
      .put(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        ...confirmedHealth,
        policyNumber: 'H-1001-B',
        categoryDetails: { coverageType: 'INDIVIDUAL', membersCovered: 1 },
      })
    expect(updated.status).toBe(200)
    expect(updated.body.policyNumber).toBe('H-1001-B')
    expect(updated.body.categoryDetails.coverageType).toBe('INDIVIDUAL')
    expect(updated.body.fieldSources.policyNumber).toBe('MANUAL')

    const list = await request(app)
      .get('/api/v1/policies')
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(list.status).toBe(200)
    expect(list.body.items.some((item: { id: string }) => item.id === created.body.id)).toBe(true)
    expect(list.body.items.some((item: { id: string }) => item.id === draft.body.id)).toBe(true)

    const detail = await request(app)
      .get(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(detail.status).toBe(200)
    expect(detail.body.policyholderName).toBe('Anita Devi')

    const file = await request(app)
      .get(`/api/v1/policies/${created.body.id}/file`)
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(file.status).toBe(200)
    expect(file.headers['content-type']).toContain('image/png')

    const deleted = await request(app)
      .delete(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
    expect(deleted.status).toBe(200)

    await request(app)
      .delete(`/api/v1/policies/${draft.body.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200)
  })

  it('rejects unsupported types and cross-user access', async () => {
    const badType = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${ownerToken}`)
      .field('insuranceType', 'LIFE')
      .field('status', 'DRAFT')
      .attach('document', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' })
    expect(badType.status).toBe(400)
    expect(badType.body.code).toBe('invalid-file-type')

    const created = await request(app)
      .post('/api/v1/policies')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        insuranceType: 'CROP',
        status: 'DRAFT',
        insurerName: 'AIC',
        categoryDetails: { cropName: 'Paddy' },
      })
    expect(created.status).toBe(201)

    const blocked = await request(app)
      .get(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
    expect(blocked.status).toBe(404)

    const blockedUpdate = await request(app)
      .put(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({
        insuranceType: 'CROP',
        status: 'DRAFT',
        insurerName: 'Hacked',
      })
    expect(blockedUpdate.status).toBe(404)

    const blockedDelete = await request(app)
      .delete(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
    expect(blockedDelete.status).toBe(404)

    await request(app)
      .delete(`/api/v1/policies/${created.body.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200)
  })
})
