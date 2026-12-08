import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const family = await prisma.user.upsert({
    where: { mobile: '9988776655' },
    update: {
      fullName: 'Anita Devi',
      role: 'FAMILY',
      stateName: 'Telangana',
      district: 'Nalgonda',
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

  const worker1 = await prisma.user.upsert({
    where: { mobile: '9876543210' },
    update: {
      fullName: 'Lakshmi Reddy',
      role: 'FIELD_WORKER',
      workerId: 'BM-1001',
      authorised: true,
      preferredLanguage: 'EN',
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

  await prisma.user.upsert({
    where: { mobile: '9123456780' },
    update: {
      fullName: 'Ravi Kumar',
      role: 'FIELD_WORKER',
      workerId: 'BM-1002',
      authorised: true,
      preferredLanguage: 'EN',
    },
    create: {
      mobile: '9123456780',
      fullName: 'Ravi Kumar',
      role: 'FIELD_WORKER',
      workerId: 'BM-1002',
      authorised: true,
      preferredLanguage: 'EN',
    },
  })

  await prisma.familyWorkerAssignment.upsert({
    where: {
      familyId_fieldWorkerId: {
        familyId: family.id,
        fieldWorkerId: worker1.id,
      },
    },
    update: { status: 'ACTIVE' },
    create: {
      familyId: family.id,
      fieldWorkerId: worker1.id,
      status: 'ACTIVE',
    },
  })

  console.info('Seeded demo family, authorised field workers, and BM-1001 assignment')
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
