import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'

const app = createApp()

describe('BimaMitra unified auth API', () => {
  beforeAll(async () => {
    await prisma.user.upsert({
      where: { mobile: '9988776655' },
      update: {
        fullName: 'Anita Devi',
        role: 'INDIVIDUAL',
        accountStatus: 'ACTIVE',
        village: 'Kodur',
        preferredLanguage: 'TE',
        authorised: true,
      },
      create: {
        mobile: '9988776655',
        fullName: 'Anita Devi',
        role: 'INDIVIDUAL',
        accountStatus: 'ACTIVE',
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
        preferredLanguage: 'TE',
        authorised: true,
      },
    })
    await prisma.user.upsert({
      where: { mobile: '9876543210' },
      update: {
        fullName: 'Lakshmi Reddy',
        role: 'FIELD_WORKER',
        workerId: 'BM-1001',
        authorised: true,
        accountStatus: 'ACTIVE',
      },
      create: {
        mobile: '9876543210',
        fullName: 'Lakshmi Reddy',
        role: 'FIELD_WORKER',
        workerId: 'BM-1001',
        authorised: true,
        accountStatus: 'ACTIVE',
        preferredLanguage: 'EN',
      },
    })
    await prisma.user.upsert({
      where: { mobile: '9000000001' },
      update: {
        fullName: 'BimaMitra Admin',
        role: 'ADMIN',
        authorised: true,
        accountStatus: 'ACTIVE',
      },
      create: {
        mobile: '9000000001',
        fullName: 'BimaMitra Admin',
        role: 'ADMIN',
        authorised: true,
        accountStatus: 'ACTIVE',
        preferredLanguage: 'EN',
      },
    })
  })

  it('registers only INDIVIDUAL accounts via public registration', async () => {
    const mobile = `9${String(Date.now()).slice(-9)}`
    const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
      mobile,
      registration: {
        fullName: 'Rama Rao',
        state: 'Andhra Pradesh',
        district: 'Guntur',
        village: 'Tenali',
        preferredLanguage: 'TE',
      },
    })
    expect(otpRequest.status).toBe(200)

    const verify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: otpRequest.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(verify.status).toBe(200)
    expect(verify.body.accessToken).toBeTruthy()
    expect(verify.body.user.role).toBe('INDIVIDUAL')
  })

  it('logs in an existing individual and redirects role comes from backend', async () => {
    const login = await request(app).post('/api/v1/auth/otp/request').send({ mobile: '9988776655' })
    expect(login.status).toBe(200)

    const verify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: login.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(verify.status).toBe(200)
    expect(verify.body.user.role).toBe('INDIVIDUAL')
    expect(verify.body.user.fullName).toBe('Anita Devi')

    const me = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${verify.body.accessToken}`)
    expect(me.status).toBe(200)
    expect(me.body.role).toBe('INDIVIDUAL')
  })

  it('logs in field worker and admin from the same OTP entry point', async () => {
    const workerLogin = await request(app).post('/api/v1/auth/otp/request').send({ mobile: '9876543210' })
    const workerVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: workerLogin.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(workerVerify.status).toBe(200)
    expect(workerVerify.body.user.role).toBe('FIELD_WORKER')

    const adminLogin = await request(app).post('/api/v1/auth/otp/request').send({ mobile: '9000000001' })
    const adminVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: adminLogin.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(adminVerify.status).toBe(200)
    expect(adminVerify.body.user.role).toBe('ADMIN')
  })

  it('rejects role spoofing on OTP request and blocks suspended accounts', async () => {
    // Extra role field is ignored; unknown mobile gets LOGIN challenge (registration after verify).
    const unknown = await request(app).post('/api/v1/auth/otp/request').send({
      mobile: '9000000099',
      role: 'ADMIN',
    })
    expect(unknown.status).toBe(200)

    const verifyUnknown = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: unknown.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(verifyUnknown.status).toBe(200)
    expect(verifyUnknown.body.needsRegistration).toBe(true)

    await prisma.user.upsert({
      where: { mobile: '9000000088' },
      update: { role: 'INDIVIDUAL', accountStatus: 'SUSPENDED', authorised: false },
      create: {
        mobile: '9000000088',
        fullName: 'Suspended User',
        role: 'INDIVIDUAL',
        accountStatus: 'SUSPENDED',
        authorised: false,
      },
    })
    const suspendedLogin = await request(app).post('/api/v1/auth/otp/request').send({ mobile: '9000000088' })
    const suspendedVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: suspendedLogin.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(suspendedVerify.status).toBe(403)
    expect(suspendedVerify.body.code).toBe('account-inactive')
  })

  it('protects individual-only routes by backend role', async () => {
    const workerLogin = await request(app).post('/api/v1/auth/otp/request').send({ mobile: '9876543210' })
    const workerVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: workerLogin.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    await request(app)
      .get('/api/v1/users/individual-only')
      .set('Authorization', `Bearer ${workerVerify.body.accessToken}`)
      .expect(403)

    const individualLogin = await request(app).post('/api/v1/auth/otp/request').send({ mobile: '9988776655' })
    const individualVerify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: individualLogin.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    await request(app)
      .get('/api/v1/users/individual-only')
      .set('Authorization', `Bearer ${individualVerify.body.accessToken}`)
      .expect(200)
  })
})
