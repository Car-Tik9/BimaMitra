import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'

const app = createApp()

describe('BimaMitra auth API', () => {
  beforeAll(async () => {
    await prisma.user.upsert({
      where: { mobile: '9988776655' },
      update: {
        fullName: 'Anita Devi',
        role: 'FAMILY',
        village: 'Kodur',
        preferredLanguage: 'TE',
        authorised: true,
      },
      create: {
        mobile: '9988776655',
        fullName: 'Anita Devi',
        role: 'FAMILY',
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
      },
      create: {
        mobile: '9876543210',
        fullName: 'Lakshmi Reddy',
        role: 'FIELD_WORKER',
        workerId: 'BM-1001',
        authorised: true,
        preferredLanguage: 'EN',
      },
    })
  })

  it('registers a new family after OTP verification', async () => {
    const mobile = `9${String(Date.now()).slice(-9)}`
    const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
      mobile,
      role: 'FAMILY',
      registration: {
        fullName: 'Rama Rao',
        state: 'Andhra Pradesh',
        district: 'Guntur',
        village: 'Tenali',
        preferredLanguage: 'TE',
      },
    })
    expect(otpRequest.status).toBe(200)
    expect(otpRequest.body.message).toBeTruthy()

    const bad = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: otpRequest.body.challengeId,
      otp: '000000',
    })
    expect(bad.status).toBe(401)
    expect(bad.body.code).toBe('invalid-otp')

    const verify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: otpRequest.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(verify.status).toBe(200)
    expect(verify.body.accessToken).toBeTruthy()
    expect(verify.body.user.role).toBe('FAMILY')
  })

  it('logs in an existing family with OTP and JWT', async () => {
    const login = await request(app).post('/api/v1/auth/family/login').send({ mobile: '9988776655' })
    expect(login.status).toBe(200)

    const verify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: login.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(verify.status).toBe(200)
    expect(verify.body.user.fullName).toBe('Anita Devi')

    const me = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${verify.body.accessToken}`)
    expect(me.status).toBe(200)
    expect(me.body.mobile).toBe('9988776655')

    await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${verify.body.accessToken}`)
      .expect(200)

    await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${verify.body.accessToken}`)
      .expect(401)
  })

  it('allows only authorised field workers and protects roles', async () => {
    const denied = await request(app).post('/api/v1/auth/otp/request').send({
      mobile: '9000000000',
      role: 'FIELD_WORKER',
    })
    expect(denied.status).toBe(403)
    expect(denied.body.code).toBe('worker-not-authorised')

    const login = await request(app).post('/api/v1/auth/otp/request').send({
      mobile: '9876543210',
      role: 'FIELD_WORKER',
    })
    expect(login.status).toBe(200)

    const verify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: login.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(verify.status).toBe(200)
    expect(verify.body.user.role).toBe('FIELD_WORKER')

    await request(app)
      .get('/api/v1/users/field-worker-only')
      .set('Authorization', `Bearer ${verify.body.accessToken}`)
      .expect(200)

    await request(app)
      .get('/api/v1/users/family-only')
      .set('Authorization', `Bearer ${verify.body.accessToken}`)
      .expect(403)
  })

  it('asks new family numbers to register after OTP', async () => {
    const mobile = `8${String(Date.now()).slice(-9)}`
    const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
      mobile,
      role: 'FAMILY',
    })
    expect(otpRequest.status).toBe(200)

    const verify = await request(app).post('/api/v1/auth/otp/verify').send({
      challengeId: otpRequest.body.challengeId,
      otp: FIXED_OTP_CODE,
    })
    expect(verify.status).toBe(200)
    expect(verify.body.needsRegistration).toBe(true)
    expect(verify.body.registrationToken).toBeTruthy()

    const registered = await request(app).post('/api/v1/auth/family/register').send({
      registrationToken: verify.body.registrationToken,
      fullName: 'Sita Devi',
      state: 'Telangana',
      district: 'Warangal',
      village: 'Kazipet',
      preferredLanguage: 'TE',
    })
    expect(registered.status).toBe(201)
    expect(registered.body.accessToken).toBeTruthy()
    expect(registered.body.user.mobile).toBe(mobile)
  })
})
