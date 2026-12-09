import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const individual = await prisma.user.upsert({
    where: { mobile: '9988776655' },
    update: {
      fullName: 'Anita Devi',
      role: 'INDIVIDUAL',
      accountStatus: 'ACTIVE',
      stateName: 'Telangana',
      district: 'Nalgonda',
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

  const worker1 = await prisma.user.upsert({
    where: { mobile: '9876543210' },
    update: {
      fullName: 'Lakshmi Reddy',
      role: 'FIELD_WORKER',
      workerId: 'BM-1001',
      authorised: true,
      accountStatus: 'ACTIVE',
      preferredLanguage: 'EN',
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
      accountStatus: 'ACTIVE',
      preferredLanguage: 'EN',
      stateName: 'Telangana',
      district: 'Nalgonda',
      village: 'Kodur',
    },
  })

  const worker2 = await prisma.user.upsert({
    where: { mobile: '9123456780' },
    update: {
      fullName: 'Ravi Kumar',
      role: 'FIELD_WORKER',
      workerId: 'BM-1002',
      authorised: true,
      accountStatus: 'ACTIVE',
      preferredLanguage: 'EN',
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
      accountStatus: 'ACTIVE',
      preferredLanguage: 'EN',
      stateName: 'Telangana',
      district: 'Nalgonda',
      village: 'Miryalaguda',
    },
  })

  await prisma.user.upsert({
    where: { mobile: '9000000001' },
    update: {
      fullName: 'BimaMitra Admin',
      role: 'ADMIN',
      authorised: true,
      accountStatus: 'ACTIVE',
      preferredLanguage: 'EN',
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

  const existingActive = await prisma.individualFieldWorkerAssignment.findFirst({
    where: { individualId: individual.id, status: 'ACTIVE' },
  })
  if (!existingActive) {
    await prisma.individualFieldWorkerAssignment.create({
      data: {
        individualId: individual.id,
        fieldWorkerId: worker1.id,
        assignedBy: worker1.id,
        assignmentType: 'ASSISTED_REGISTRATION',
        status: 'ACTIVE',
      },
    })
  } else if (existingActive.fieldWorkerId !== worker1.id) {
    await prisma.individualFieldWorkerAssignment.update({
      where: { id: existingActive.id },
      data: { status: 'INACTIVE', endedAt: new Date() },
    })
    await prisma.individualFieldWorkerAssignment.create({
      data: {
        individualId: individual.id,
        fieldWorkerId: worker1.id,
        assignedBy: worker1.id,
        assignmentType: 'ASSISTED_REGISTRATION',
        status: 'ACTIVE',
      },
    })
  }

  const activeConsent = await prisma.individualAccessConsent.findFirst({
    where: {
      individualId: individual.id,
      fieldWorkerId: worker1.id,
      status: 'ACTIVE',
      consentPurpose: { not: 'REGISTRATION' },
      expiresAt: { gt: new Date() },
    },
  })
  if (!activeConsent) {
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 30)
    await prisma.individualAccessConsent.create({
      data: {
        individualId: individual.id,
        fieldWorkerId: worker1.id,
        consentPurpose: 'GENERAL_ASSISTANCE',
        status: 'ACTIVE',
        expiresAt,
      },
    })
  }

  const areaSpecs = [
    {
      fieldWorkerId: worker1.id,
      stateName: 'Telangana',
      district: 'Nalgonda',
      mandal: null as string | null,
      village: 'Kodur',
    },
    {
      fieldWorkerId: worker1.id,
      stateName: 'Telangana',
      district: 'Nalgonda',
      mandal: null,
      village: null,
    },
    {
      fieldWorkerId: worker2.id,
      stateName: 'Telangana',
      district: 'Nalgonda',
      mandal: null,
      village: 'Miryalaguda',
    },
  ]

  for (const area of areaSpecs) {
    const existing = await prisma.fieldWorkerServiceArea.findFirst({
      where: {
        fieldWorkerId: area.fieldWorkerId,
        stateName: area.stateName,
        district: area.district,
        village: area.village,
      },
    })
    if (!existing) {
      await prisma.fieldWorkerServiceArea.create({ data: area })
    }
  }

  console.info('Seeded individual, field workers, admin, service areas, and BM-1001 assignment')
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
