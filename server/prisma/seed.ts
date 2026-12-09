import { readFile } from 'node:fs/promises'
import { Prisma, PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

type SupportDirectoryEntrySeed = {
  type: 'GOVERNMENT_SCHEME' | 'NGO'
  name: string
  description: string
  whoCanUse: string
  services: string[]
  serviceAreas: string[]
  category: string
  contactPhone: string | null
  contactEmail: string | null
  website: string | null
  applicationUrl: string | null
  sourceUrl: string
  sourceCheckedAt: string | null
  externalId: string | null
  externalIds: string[]
  registrationNumber: string | null
  address: string | null
  addresses: string[]
  pincode: string | null
  stateName: string | null
  district: string | null
  city: string | null
  primaryPurpose: string | null
  mobileNumbers: Prisma.InputJsonValue
  categories: string[]
  activities: string[]
  beneficiaries: string[]
  supportServices: string[]
  operationalAreas: string[]
  sourceUrls: string[]
  farmerSupport: boolean | null
  financialAssistance: boolean | null
  governmentSchemeSupport: boolean | null
  insuranceSupport: boolean | null
  verificationStatus: string | null
  serviceCoverageNote: string | null
  lastVerifiedDate: string | null
  sourceProvider: string | null
}

function directorySlug(entry: SupportDirectoryEntrySeed) {
  const name = entry.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${entry.type.toLowerCase()}-${name}`
}

function parseDirectoryDate(value: string | null, label: string) {
  if (value === null) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ${label} date in support directory: ${value}`)
  }
  return date
}

async function seedDemoAccounts() {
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

async function seedSupportDirectory() {
  const directory = JSON.parse(
    await readFile(new URL('../data/support-directory.json', import.meta.url), 'utf8'),
  ) as {
    checkedAt: string
    records: SupportDirectoryEntrySeed[]
  }
  if (directory.records.length < 100) {
    throw new Error('The support directory must contain at least 100 records.')
  }
  const defaultSourceCheckedAt = parseDirectoryDate(directory.checkedAt, 'checkedAt')
  const slugs = new Set<string>()
  for (const entry of directory.records) {
    if (!entry.name.trim() || !entry.description.trim() || !entry.whoCanUse.trim()) {
      throw new Error('Support directory entries must include a name, description, and eligibility.')
    }
    if (!Array.isArray(entry.services) || entry.services.length === 0) {
      throw new Error(`Support directory services must be a non-empty array: ${entry.name}`)
    }
    if (
      !Array.isArray(entry.serviceAreas) ||
      !Array.isArray(entry.categories) ||
      !Array.isArray(entry.addresses)
    ) {
      throw new Error(`Support directory category and service-area fields must be arrays: ${entry.name}`)
    }
    if (entry.type === 'NGO' && entry.pincode && !/^[1-9]\d{5}$/.test(entry.pincode)) {
      throw new Error(`Invalid NGO pincode: ${entry.name}`)
    }
    const slug = directorySlug(entry)
    if (slugs.has(slug)) {
      throw new Error(`Duplicate support directory entry: ${slug}`)
    }
    if (!entry.sourceUrl.startsWith('https://')) {
      throw new Error(`Support directory source must be HTTPS: ${slug}`)
    }
    slugs.add(slug)
    const {
      sourceCheckedAt: sourceCheckedAtText,
      lastVerifiedDate: lastVerifiedDateText,
      ...entryData
    } = entry
    const data = {
      ...entryData,
      slug,
      sourceCheckedAt: sourceCheckedAtText === null
        ? null
        : parseDirectoryDate(sourceCheckedAtText, 'sourceCheckedAt') ?? defaultSourceCheckedAt,
      lastVerifiedDate: parseDirectoryDate(lastVerifiedDateText, 'lastVerifiedDate'),
    }
    await prisma.supportDirectoryEntry.upsert({
      where: { slug },
      create: data,
      update: data,
    })
  }

  console.info(`Seeded ${directory.records.length} support directory entries`)
}

async function main() {
  if (process.argv.includes('--directory-only')) {
    await seedSupportDirectory()
    return
  }
  await seedDemoAccounts()
  await seedSupportDirectory()
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
