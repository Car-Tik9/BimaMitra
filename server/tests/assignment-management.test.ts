import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/db/prisma.js'
import { FIXED_OTP_CODE } from '../src/modules/auth/otp/mock-otp.provider.js'

const app = createApp()

async function tokenFor(mobile: string, role: 'INDIVIDUAL' | 'FIELD_WORKER' | 'ADMIN' = 'FIELD_WORKER') {
  const otpRequest = await request(app).post('/api/v1/auth/otp/request').send({
    mobile,
    role,
    ...(role === 'FIELD_WORKER' ? { workerId: mobile === '9876543210' ? 'BM-1001' : 'BM-1002' } : {}),
  })
  expect(otpRequest.status).toBe(200)
  const verify = await request(app).post('/api/v1/auth/otp/verify').send({
    challengeId: otpRequest.body.challengeId,
    otp: FIXED_OTP_CODE,
  })
  expect(verify.status).toBe(200)
  return verify.body.accessToken as string
}

describe('family–field worker assignment management', () => {
  let worker1Id = ''
  let worker2Id = ''
  let adminId = ''
  let worker1Token = ''
  let worker2Token = ''
  let adminToken = ''
  const assistedMobile = '9000099901'
  const geoFamilyMobile = '9000099902'

  beforeAll(async () => {
    await prisma.user.deleteMany({
      where: { mobile: { in: [assistedMobile, geoFamilyMobile, '9000000001'] } },
    })

    const worker1 = await prisma.user.upsert({
      where: { mobile: '9876543210' },
      update: {
        role: 'FIELD_WORKER',
        authorised: true,
        workerId: 'BM-1001',
        fullName: 'Lakshmi Reddy',
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
      },
      create: {
        mobile: '9876543210',
        fullName: 'Lakshmi Reddy',
        role: 'FIELD_WORKER',
        workerId: 'BM-1001',
        authorised: true,
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
      },
    })
    const worker2 = await prisma.user.upsert({
      where: { mobile: '9123456780' },
      update: {
        role: 'FIELD_WORKER',
        authorised: true,
        workerId: 'BM-1002',
        fullName: 'Ravi Kumar',
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Miryalaguda',
      },
      create: {
        mobile: '9123456780',
        fullName: 'Ravi Kumar',
        role: 'FIELD_WORKER',
        workerId: 'BM-1002',
        authorised: true,
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Miryalaguda',
      },
    })
    const admin = await prisma.user.create({
      data: {
        mobile: '9000000001',
        fullName: 'BimaMitra Admin',
        role: 'ADMIN',
        authorised: true,
      },
    })

    worker1Id = worker1.id
    worker2Id = worker2.id
    adminId = admin.id

    for (const area of [
      {
        fieldWorkerId: worker1Id,
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
      },
      {
        fieldWorkerId: worker2Id,
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Miryalaguda',
      },
    ]) {
      const existing = await prisma.fieldWorkerServiceArea.findFirst({ where: area })
      if (!existing) await prisma.fieldWorkerServiceArea.create({ data: area })
    }

    worker1Token = await tokenFor('9876543210')
    worker2Token = await tokenFor('9123456780')
    adminToken = await tokenFor('9000000001', 'ADMIN')
  })

  it('1–3. assisted registration creates family, verifies OTP, records attribution and assignment', async () => {
    const start = await request(app)
      .post('/api/v1/field-worker/individuals/register/start')
      .set('Authorization', `Bearer ${worker1Token}`)
      .send({
        fullName: 'Assignment Test Family',
        mobile: assistedMobile,
        state: 'Telangana',
        district: 'Nalgonda',
        village: 'Kodur',
        preferredLanguage: 'EN',
        registrationConsent: true,
        requestOngoingAssistance: true,
      })
      .expect(201)

    const verify = await request(app)
      .post('/api/v1/field-worker/individuals/register/verify')
      .set('Authorization', `Bearer ${worker1Token}`)
      .send({ challengeId: start.body.challengeId, otp: FIXED_OTP_CODE })
      .expect(201)

    expect(verify.body.assignmentCreated).toBe(true)
    expect(verify.body.individual.fullName).toBe('Assignment Test Family')

    const family = await prisma.user.findUnique({ where: { mobile: assistedMobile } })
    expect(family?.createdByFieldWorkerId).toBe(worker1Id)
    expect(family?.role).toBe('INDIVIDUAL')

    const assignment = await prisma.individualFieldWorkerAssignment.findFirst({
      where: { individualId: family!.id, status: 'ACTIVE' },
    })
    expect(assignment?.fieldWorkerId).toBe(worker1Id)
    expect(assignment?.assignmentType).toBe('ASSISTED_REGISTRATION')
    expect(assignment?.assignedBy).toBe(worker1Id)
  })

  it('4. geographical matching suggests the correct workers', async () => {
    const family = await prisma.user.create({
      data: {
        mobile: geoFamilyMobile,
        fullName: 'Geo Match Family',
        role: 'INDIVIDUAL',
        stateName: 'Telangana',
        district: 'Nalgonda',
        village: 'Miryalaguda',
        authorised: true,
      },
    })

    const suggested = await request(app)
      .get(`/api/v1/admin/individuals/${family.id}/suggested-workers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)

    expect(suggested.body.items.some((item: { id: string }) => item.id === worker2Id)).toBe(true)
    const top = suggested.body.items[0]
    expect(top.id).toBe(worker2Id)
    expect(top.matchLevel).toBe('village')
  })

  it('5–7. manual admin assignment, reassignment ends previous, history preserved', async () => {
    const family = await prisma.user.findUnique({ where: { mobile: geoFamilyMobile } })
    expect(family).toBeTruthy()

    const assign = await request(app)
      .post('/api/v1/admin/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        individualId: family!.id,
        fieldWorkerId: worker2Id,
        assignmentType: 'MANUAL',
      })
      .expect(201)

    expect(assign.body.fieldWorkerId).toBe(worker2Id)
    expect(assign.body.status).toBe('ACTIVE')

    const reassign = await request(app)
      .post('/api/v1/admin/assignments/reassign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        individualId: family!.id,
        fieldWorkerId: worker1Id,
      })
      .expect(201)

    expect(reassign.body.fieldWorkerId).toBe(worker1Id)

    const rows = await prisma.individualFieldWorkerAssignment.findMany({
      where: { individualId: family!.id },
      orderBy: { assignedAt: 'asc' },
    })
    expect(rows.length).toBeGreaterThanOrEqual(2)
    expect(rows.filter((r) => r.status === 'ACTIVE')).toHaveLength(1)
    expect(rows.filter((r) => r.status === 'INACTIVE').length).toBeGreaterThanOrEqual(1)
    expect(rows.some((r) => r.id === assign.body.id && r.status === 'INACTIVE' && r.endedAt)).toBe(
      true,
    )

    const history = await request(app)
      .get('/api/v1/admin/assignments?history=true')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
    expect(history.body.items.some((item: { id: string }) => item.id === assign.body.id)).toBe(true)
  })

  it('8. unassigned workers cannot access family data', async () => {
    const family = await prisma.user.findUnique({ where: { mobile: assistedMobile } })
    expect(family).toBeTruthy()

    await request(app)
      .get(`/api/v1/field-worker/individuals/${family!.id}`)
      .set('Authorization', `Bearer ${worker2Token}`)
      .expect(403)
  })

  it('9. revoked consent blocks access', async () => {
    const family = await prisma.user.findUnique({ where: { mobile: assistedMobile } })
    expect(family).toBeTruthy()

    const familyToken = await tokenFor(assistedMobile, 'INDIVIDUAL')
    const consents = await request(app)
      .get(`/api/v1/individuals/${family!.id}/access-consent`)
      .set('Authorization', `Bearer ${familyToken}`)
      .expect(200)

    const active = consents.body.items.find(
      (item: { status: string; consentPurpose: string }) =>
        item.status === 'ACTIVE' && item.consentPurpose !== 'REGISTRATION',
    )
    expect(active).toBeTruthy()

    await request(app)
      .post(`/api/v1/individuals/${family!.id}/access-consent/${active.id}/revoke`)
      .set('Authorization', `Bearer ${familyToken}`)
      .expect(200)

    await request(app)
      .get(`/api/v1/field-worker/individuals/${family!.id}`)
      .set('Authorization', `Bearer ${worker1Token}`)
      .expect(403)

    const myWorker = await request(app)
      .get(`/api/v1/individuals/${family!.id}/field-worker`)
      .set('Authorization', `Bearer ${familyToken}`)
      .expect(200)
    expect(myWorker.body.consentPermitsAssistance).toBe(false)
  })

  it('10. existing claim assistance continues for assigned consented family', async () => {
    const seedFamily = await prisma.user.findUnique({ where: { mobile: '9988776655' } })
    expect(seedFamily).toBeTruthy()

    const existingPair = await prisma.individualFieldWorkerAssignment.findFirst({
      where: { individualId: seedFamily!.id, fieldWorkerId: worker1Id },
      orderBy: { assignedAt: 'desc' },
    })
    await prisma.individualFieldWorkerAssignment.updateMany({
      where: { individualId: seedFamily!.id, status: 'ACTIVE' },
      data: { status: 'INACTIVE', endedAt: new Date() },
    })
    if (existingPair) {
      await prisma.individualFieldWorkerAssignment.update({
        where: { id: existingPair.id },
        data: {
          status: 'ACTIVE',
          endedAt: null,
          assignedBy: adminId,
          assignmentType: 'MANUAL',
          assignedAt: new Date(),
        },
      })
    } else {
      await prisma.individualFieldWorkerAssignment.create({
        data: {
          individualId: seedFamily!.id,
          fieldWorkerId: worker1Id,
          assignedBy: adminId,
          assignmentType: 'MANUAL',
          status: 'ACTIVE',
        },
      })
    }
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)
    await prisma.individualAccessConsent.updateMany({
      where: { individualId: seedFamily!.id, fieldWorkerId: worker1Id, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    })
    await prisma.individualAccessConsent.create({
      data: {
        individualId: seedFamily!.id,
        fieldWorkerId: worker1Id,
        consentPurpose: 'CLAIM_PREPARATION',
        status: 'ACTIVE',
        expiresAt,
      },
    })

    const created = await request(app)
      .post('/api/v1/claim-preparations')
      .set('Authorization', `Bearer ${worker1Token}`)
      .send({
        individualId: seedFamily!.id,
        incidentType: 'ILLNESS_HOSPITALISATION',
        incidentDescription: 'Assignment integration claim prep',
      })
      .expect(201)

    expect(created.body.individualId).toBe(seedFamily!.id)

    const listed = await request(app)
      .get('/api/v1/claim-preparations')
      .set('Authorization', `Bearer ${worker1Token}`)
      .expect(200)

    expect(listed.body.items.some((item: { id: string }) => item.id === created.body.id)).toBe(true)

    await request(app)
      .get('/api/v1/claim-preparations')
      .set('Authorization', `Bearer ${worker2Token}`)
      .expect(200)
      .then((res) => {
        expect(res.body.items.some((item: { id: string }) => item.id === created.body.id)).toBe(
          false,
        )
      })
  })

  it('rejects duplicate active assignment', async () => {
    const family = await prisma.user.findUnique({ where: { mobile: geoFamilyMobile } })
    const active = await prisma.individualFieldWorkerAssignment.findFirst({
      where: { individualId: family!.id, status: 'ACTIVE' },
    })
    expect(active).toBeTruthy()

    await request(app)
      .post('/api/v1/admin/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        individualId: family!.id,
        fieldWorkerId: active!.fieldWorkerId,
        assignmentType: 'MANUAL',
      })
      .expect(409)
  })
})
