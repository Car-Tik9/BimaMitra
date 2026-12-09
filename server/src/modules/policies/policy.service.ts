import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { Prisma, type InsuranceType, type PolicyDocument, type PremiumFrequency } from '@prisma/client'
import { env } from '../../config/env.js'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import { getObjectStorage } from '../../storage/object-storage.js'
import {
  ALLOWED_POLICY_MIME_TYPES,
  COMMON_POLICY_FIELD_KEYS,
  type AllowedPolicyMimeType,
  type FieldSourceValue,
} from './policy.constants.js'
import {
  cancelPolicyReminders,
  reconcilePolicyReminders,
} from '../renewals/renewal.service.js'
import {
  assertConfirmedPolicy,
  parsePolicyBody,
  type PolicyPayload,
} from './policy.schemas.js'

function extensionForMime(mimeType: AllowedPolicyMimeType) {
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType === 'image/png') return 'png'
  return 'jpg'
}

function sanitizeFilename(name: string) {
  const base = path.basename(name).replace(/[^\w.\-()\s]+/g, '_').trim()
  return base.slice(0, 180) || 'policy-document'
}

function decimalToNumber(value: Prisma.Decimal | null) {
  if (value == null) return null
  return Number(value.toString())
}

function toDateOnlyIso(value: Date | null) {
  if (!value) return null
  return value.toISOString().slice(0, 10)
}

function asFieldSources(value: unknown): Record<string, FieldSourceValue> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const result: Record<string, FieldSourceValue> = {}
  for (const [key, source] of Object.entries(value as Record<string, unknown>)) {
    if (source === 'MANUAL' || source === 'OCR' || source === 'FIELD_WORKER') result[key] = source
  }
  return result
}

function buildFieldSources(
  payload: PolicyPayload & { categoryDetails: Record<string, unknown> },
  source: FieldSourceValue,
  previous?: Record<string, FieldSourceValue>,
) {
  const sources: Record<string, FieldSourceValue> = { ...(previous ?? {}) }
  sources.insuranceType = source

  for (const key of COMMON_POLICY_FIELD_KEYS) {
    if (key === 'insuranceType') continue
    const value = payload[key as keyof PolicyPayload]
    if (value != null && value !== '') sources[key] = source
  }

  for (const [key, value] of Object.entries(payload.categoryDetails)) {
    if (value != null && value !== '') sources[`categoryDetails.${key}`] = source
  }

  return sources
}

function parseRenewable(body: unknown) {
  if (!body || typeof body !== 'object') return true
  const value = (body as Record<string, unknown>).renewable
  if (typeof value === 'boolean') return value
  if (value === 'false' || value === '0') return false
  return true
}

function parseLifecycleStatus(body: unknown) {
  if (!body || typeof body !== 'object') return 'ACTIVE' as const
  const value = (body as Record<string, unknown>).lifecycleStatus
  if (value === 'CANCELLED' || value === 'SUSPENDED' || value === 'INACTIVE' || value === 'ACTIVE') {
    return value
  }
  return 'ACTIVE' as const
}

export function toPolicyResponse(policy: PolicyDocument) {
  return {
    id: policy.id,
    insuranceType: policy.insuranceType,
    status: policy.status,
    lifecycleStatus: policy.lifecycleStatus,
    renewable: policy.renewable,
    inputMethod: policy.inputMethod,
    insurerName: policy.insurerName,
    policyNumber: policy.policyNumber,
    policyholderName: policy.policyholderName,
    startDate: toDateOnlyIso(policy.startDate),
    expiryDate: toDateOnlyIso(policy.expiryDate),
    sumInsured: decimalToNumber(policy.sumInsured),
    premiumAmount: decimalToNumber(policy.premiumAmount),
    premiumFrequency: policy.premiumFrequency,
    nomineeName: policy.nomineeName,
    categoryDetails: (policy.categoryDetails ?? {}) as Record<string, unknown>,
    fieldSources: asFieldSources(policy.fieldSources),
    hasDocument: Boolean(policy.storageKey),
    originalFilename: policy.originalFilename,
    mimeType: policy.mimeType,
    fileSize: policy.fileSize,
    processingStatus: policy.processingStatus,
    assistedByWorkerId: policy.assistedByWorkerId,
    pendingIndividualConfirm: policy.pendingIndividualConfirm,
    createdAt: policy.createdAt.toISOString(),
    updatedAt: policy.updatedAt.toISOString(),
    uploadedAt: policy.uploadedAt?.toISOString() ?? null,
  }
}

function validateOptionalFile(file?: Express.Multer.File) {
  if (!file) return
  if (!ALLOWED_POLICY_MIME_TYPES.includes(file.mimetype as AllowedPolicyMimeType)) {
    throw new AppError('invalid-file-type', 'Upload a PDF, JPG or PNG document.', 400)
  }
  if (file.size <= 0 || file.size > env.POLICY_MAX_BYTES) {
    throw new AppError(
      'invalid-file-size',
      `File must be between 1 byte and ${Math.floor(env.POLICY_MAX_BYTES / (1024 * 1024))} MB.`,
      400,
    )
  }
}

async function storeDocument(userId: string, policyId: string, file: Express.Multer.File) {
  const ext = extensionForMime(file.mimetype as AllowedPolicyMimeType)
  const storageKey = `policies/${userId}/${policyId}.${ext}`
  const storage = getObjectStorage()
  await storage.put({
    key: storageKey,
    body: file.buffer,
    contentType: file.mimetype,
  })
  return {
    storageKey,
    originalFilename: sanitizeFilename(file.originalname),
    mimeType: file.mimetype,
    fileSize: file.size,
    processingStatus: 'UPLOADED' as const,
    uploadedAt: new Date(),
  }
}

function toDbDates(payload: PolicyPayload) {
  return {
    startDate: payload.startDate ? new Date(`${payload.startDate}T00:00:00.000Z`) : null,
    expiryDate: payload.expiryDate ? new Date(`${payload.expiryDate}T00:00:00.000Z`) : null,
  }
}

function prepareConfirmed(payload: ReturnType<typeof parsePolicyBody>) {
  try {
    if (payload.status === 'CONFIRMED') {
      assertConfirmedPolicy(payload, payload.categoryDetails as Record<string, unknown>)
    }
  } catch (error) {
    const err = error as Error & { code?: string; fields?: string[] }
    throw new AppError(err.code ?? 'validation-failed', err.message, 400)
  }
}

function normalizeKey(value: string | null | undefined) {
  return (value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

/** Stops the same policy being saved twice for one user. */
async function assertNotDuplicate(input: {
  userId: string
  insurerName: string | null | undefined
  policyNumber: string | null | undefined
  file?: Express.Multer.File
  excludeId?: string
}) {
  const insurer = normalizeKey(input.insurerName)
  const number = normalizeKey(input.policyNumber)
  const candidates = await prisma.policyDocument.findMany({
    where: {
      userId: input.userId,
      ...(input.excludeId ? { id: { not: input.excludeId } } : {}),
    },
    select: {
      insurerName: true,
      policyNumber: true,
      originalFilename: true,
      fileSize: true,
    },
  })
  const sameNumber = number
    ? candidates.some(
        (c) => normalizeKey(c.policyNumber) === number && normalizeKey(c.insurerName) === insurer,
      )
    : false
  const sameFile = input.file
    ? candidates.some(
        (c) =>
          c.originalFilename === input.file!.originalname && c.fileSize === input.file!.size,
      )
    : false
  if (sameNumber || sameFile) {
    throw new AppError(
      'duplicate-policy',
      'This policy is already added to your account. Open it from your policy list instead of adding it again.',
      409,
    )
  }
}

export async function createPolicy(input: {
  userId: string
  body: unknown
  file?: Express.Multer.File
  assistedByWorkerId?: string | null
  fieldSource?: FieldSourceValue
}) {
  validateOptionalFile(input.file)
  let payload: ReturnType<typeof parsePolicyBody>
  try {
    payload = parsePolicyBody(input.body)
  } catch (error) {
    if (error instanceof AppError) throw error
    throw error
  }
  prepareConfirmed(payload)
  await assertNotDuplicate({
    userId: input.userId,
    insurerName: payload.insurerName,
    policyNumber: payload.policyNumber,
    file: input.file,
  })

  const policyId = randomUUID()
  let documentFields: Awaited<ReturnType<typeof storeDocument>> | null = null
  if (input.file) {
    documentFields = await storeDocument(input.userId, policyId, input.file)
  }

  const dates = toDbDates(payload)
  const source = input.fieldSource ?? 'MANUAL'
  const fieldSources = buildFieldSources(payload, source)
  const assisted = Boolean(input.assistedByWorkerId)
  const status =
    assisted && payload.status === 'CONFIRMED' ? 'DRAFT' : payload.status

  try {
    const policy = await prisma.policyDocument.create({
      data: {
        id: policyId,
        userId: input.userId,
        insuranceType: payload.insuranceType,
        status,
        inputMethod: 'MANUAL',
        insurerName: payload.insurerName,
        policyNumber: payload.policyNumber,
        policyholderName: payload.policyholderName,
        startDate: dates.startDate,
        expiryDate: dates.expiryDate,
        sumInsured: payload.sumInsured == null ? null : new Prisma.Decimal(payload.sumInsured),
        premiumAmount: payload.premiumAmount == null ? null : new Prisma.Decimal(payload.premiumAmount),
        premiumFrequency: (payload.premiumFrequency ?? null) as PremiumFrequency | null,
        nomineeName: payload.nomineeName,
        categoryDetails: payload.categoryDetails as Prisma.InputJsonValue,
        fieldSources: fieldSources as Prisma.InputJsonValue,
        originalFilename: documentFields?.originalFilename ?? null,
        storageKey: documentFields?.storageKey ?? null,
        mimeType: documentFields?.mimeType ?? null,
        fileSize: documentFields?.fileSize ?? null,
        processingStatus: documentFields?.processingStatus ?? null,
        uploadedAt: documentFields?.uploadedAt ?? null,
        assistedByWorkerId: input.assistedByWorkerId ?? null,
        pendingIndividualConfirm: assisted && payload.status === 'CONFIRMED',
        renewable: parseRenewable(input.body),
        lifecycleStatus: parseLifecycleStatus(input.body),
      },
    })
    await reconcilePolicyReminders(policy.id)
    return toPolicyResponse(policy)
  } catch (error) {
    if (documentFields?.storageKey) {
      await getObjectStorage().delete(documentFields.storageKey).catch(() => undefined)
    }
    throw error
  }
}

export async function updatePolicy(input: {
  userId: string
  policyId: string
  body: unknown
  file?: Express.Multer.File
}) {
  validateOptionalFile(input.file)
  const existing = await prisma.policyDocument.findFirst({
    where: { id: input.policyId, userId: input.userId },
  })
  if (!existing) {
    throw new AppError('not-found', 'Policy was not found.', 404)
  }

  const payload = parsePolicyBody(input.body)
  prepareConfirmed(payload)
  await assertNotDuplicate({
    userId: input.userId,
    insurerName: payload.insurerName,
    policyNumber: payload.policyNumber,
    excludeId: existing.id,
  })

  const previousSources = asFieldSources(existing.fieldSources)
  const fieldSources = buildFieldSources(payload, 'MANUAL', previousSources)
  const dates = toDbDates(payload)

  let documentFields: Awaited<ReturnType<typeof storeDocument>> | null = null
  let previousStorageKey: string | null = null
  if (input.file) {
    previousStorageKey = existing.storageKey
    documentFields = await storeDocument(input.userId, existing.id, input.file)
  }

  try {
    const policy = await prisma.policyDocument.update({
      where: { id: existing.id },
      data: {
        insuranceType: payload.insuranceType,
        status: payload.status,
        // Keep MANUAL unless already OCR-created; manual edits remain MANUAL input method.
        inputMethod: existing.inputMethod === 'OCR' ? 'OCR' : 'MANUAL',
        insurerName: payload.insurerName,
        policyNumber: payload.policyNumber,
        policyholderName: payload.policyholderName,
        startDate: dates.startDate,
        expiryDate: dates.expiryDate,
        sumInsured: payload.sumInsured == null ? null : new Prisma.Decimal(payload.sumInsured),
        premiumAmount: payload.premiumAmount == null ? null : new Prisma.Decimal(payload.premiumAmount),
        premiumFrequency: (payload.premiumFrequency ?? null) as PremiumFrequency | null,
        nomineeName: payload.nomineeName,
        categoryDetails: payload.categoryDetails as Prisma.InputJsonValue,
        fieldSources: fieldSources as Prisma.InputJsonValue,
        ...(documentFields
          ? {
              originalFilename: documentFields.originalFilename,
              storageKey: documentFields.storageKey,
              mimeType: documentFields.mimeType,
              fileSize: documentFields.fileSize,
              processingStatus: documentFields.processingStatus,
              uploadedAt: documentFields.uploadedAt,
            }
          : {}),
        renewable: parseRenewable(input.body),
        lifecycleStatus: parseLifecycleStatus(input.body),
      },
    })

    if (previousStorageKey && documentFields && previousStorageKey !== documentFields.storageKey) {
      await getObjectStorage().delete(previousStorageKey).catch(() => undefined)
    }

    await reconcilePolicyReminders(policy.id)
    return toPolicyResponse(policy)
  } catch (error) {
    if (documentFields?.storageKey) {
      await getObjectStorage().delete(documentFields.storageKey).catch(() => undefined)
    }
    throw error
  }
}

export async function listPolicies(userId: string) {
  const policies = await prisma.policyDocument.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  })
  return policies.map(toPolicyResponse)
}

export async function getPolicy(userId: string, policyId: string) {
  const policy = await prisma.policyDocument.findFirst({
    where: { id: policyId, userId },
  })
  if (!policy) {
    throw new AppError('not-found', 'Policy was not found.', 404)
  }
  return toPolicyResponse(policy)
}

export async function getPolicyFile(userId: string, policyId: string) {
  const policy = await prisma.policyDocument.findFirst({
    where: { id: policyId, userId },
  })
  if (!policy) {
    throw new AppError('not-found', 'Policy was not found.', 404)
  }
  if (!policy.storageKey || !policy.mimeType || policy.fileSize == null) {
    throw new AppError('not-found', 'No document is attached to this policy.', 404)
  }
  const stored = await getObjectStorage().get(policy.storageKey)
  return {
    policy,
    stream: stored.body,
    contentType: stored.contentType ?? policy.mimeType,
  }
}

export async function deletePolicy(userId: string, policyId: string) {
  const policy = await prisma.policyDocument.findFirst({
    where: { id: policyId, userId },
  })
  if (!policy) {
    throw new AppError('not-found', 'Policy was not found.', 404)
  }

  await cancelPolicyReminders(policy.id)
  await prisma.policyDocument.delete({ where: { id: policy.id } })
  if (policy.storageKey) {
    await getObjectStorage().delete(policy.storageKey).catch(() => undefined)
  }
  return { status: 'deleted' as const }
}

export type { InsuranceType }
