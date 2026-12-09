import type { PreferredLanguage } from '@prisma/client'
import { env } from '../../config/env.js'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import { isIndianMobile, normalizeMobile } from '../../lib/mobile.js'
import { hashSecret, verifySecret } from '../../lib/password.js'
import { createOtpProvider } from '../auth/otp/create-otp-provider.js'
import { createAssignment } from '../assignments/assignment.service.js'
import { grantConsent, toIndividualSummary, writeAudit } from './access.service.js'

const otpProvider = createOtpProvider()

type AssistedRegisterPayload = {
  kind: 'ASSISTED_INDIVIDUAL_REGISTER'
  fieldWorkerId: string
  fullName: string
  state: string
  district: string
  village: string
  preferredLanguage: PreferredLanguage
  registrationConsent: true
  requestOngoingAssistance: boolean
}

type AssistedAccessPayload = {
  kind: 'ASSISTED_INDIVIDUAL_ACCESS'
  fieldWorkerId: string
  individualId: string
  consentPurpose: 'GENERAL_ASSISTANCE' | 'POLICY_ASSISTANCE' | 'CLAIM_PREPARATION'
}

function maskMobile(mobile: string) {
  return `${mobile.slice(0, 2)}******${mobile.slice(-2)}`
}

async function issueChallenge(input: {
  mobile: string
  purpose: 'ASSISTED_INDIVIDUAL_REGISTER' | 'ASSISTED_INDIVIDUAL_ACCESS'
  workerId?: string | null
  registrationPayload: string
}) {
  const issued = await otpProvider.issue(input.mobile, input.purpose)
  const challenge = await prisma.otpChallenge.create({
    data: {
      mobile: input.mobile,
      purpose: input.purpose,
      workerId: input.workerId ?? null,
      registrationPayload: input.registrationPayload,
      otpHash: await hashSecret(issued.code),
      expiresAt: new Date(Date.now() + env.OTP_TTL_SECONDS * 1000),
    },
  })
  return {
    challengeId: challenge.id,
    mobileMasked: maskMobile(challenge.mobile),
    expiresInSeconds: env.OTP_TTL_SECONDS,
    message: 'OTP was sent to the individual mobile number.',
  }
}

export async function checkIndividualMobile(mobileRaw: string) {
  const mobile = normalizeMobile(mobileRaw)
  if (!isIndianMobile(mobile)) {
    throw new AppError('invalid-mobile', 'Enter a valid Indian mobile number.', 400)
  }
  const existing = await prisma.user.findUnique({ where: { mobile } })
  if (!existing) {
    return { status: 'available' as const, mobileMasked: maskMobile(mobile) }
  }
  if (existing.role !== 'INDIVIDUAL') {
    throw new AppError(
      'already-registered',
      'This mobile number cannot be used for a new family account.',
      409,
    )
  }
  return {
    status: 'already_registered' as const,
    mobileMasked: maskMobile(mobile),
    nextStep: 'request_consent' as const,
  }
}

export async function startAssistedRegistration(input: {
  fieldWorkerId: string
  workerCode?: string | null
  fullName: string
  mobile: string
  state: string
  district: string
  village: string
  preferredLanguage: PreferredLanguage
  registrationConsent: boolean
  requestOngoingAssistance: boolean
}) {
  if (!input.registrationConsent) {
    throw new AppError(
      'consent-required',
      'the individual must agree to assisted registration before an account can be created.',
      400,
    )
  }
  const mobile = normalizeMobile(input.mobile)
  if (!isIndianMobile(mobile)) {
    throw new AppError('invalid-mobile', 'Enter a valid Indian mobile number.', 400)
  }
  const worker = await prisma.user.findUnique({ where: { id: input.fieldWorkerId } })
  if (!worker || worker.role !== 'FIELD_WORKER' || !worker.authorised) {
    throw new AppError('forbidden', 'Only an authorised field worker can register an individual.', 403)
  }
  if (worker.mobile === mobile) {
    throw new AppError(
      'invalid-mobile',
      'Use the individual mobile number. The field worker number cannot be used.',
      400,
    )
  }
  const existing = await prisma.user.findUnique({ where: { mobile } })
  if (existing) {
    throw new AppError(
      'already-registered',
      'This number already has an account. Use the existing-family access flow.',
      409,
    )
  }

  const payload: AssistedRegisterPayload = {
    kind: 'ASSISTED_INDIVIDUAL_REGISTER',
    fieldWorkerId: input.fieldWorkerId,
    fullName: input.fullName.trim(),
    state: input.state.trim(),
    district: input.district.trim(),
    village: input.village.trim(),
    preferredLanguage: input.preferredLanguage,
    registrationConsent: true,
    requestOngoingAssistance: input.requestOngoingAssistance,
  }

  return issueChallenge({
    mobile,
    purpose: 'ASSISTED_INDIVIDUAL_REGISTER',
    workerId: input.workerCode ?? null,
    registrationPayload: JSON.stringify(payload),
  })
}

export async function verifyAssistedRegistration(input: {
  fieldWorkerId: string
  challengeId: string
  otp: string
}) {
  const challenge = await prisma.otpChallenge.findUnique({ where: { id: input.challengeId } })
  if (!challenge || challenge.consumed) {
    throw new AppError('missing-challenge', 'Start registration again with the individual mobile number.', 400)
  }
  if (challenge.purpose !== 'ASSISTED_INDIVIDUAL_REGISTER') {
    throw new AppError('invalid-request', 'This OTP is not for assisted family registration.', 400)
  }
  if (challenge.expiresAt.getTime() <= Date.now()) {
    throw new AppError('expired-otp', 'The code timed out. Request a new code.', 400)
  }
  const ok = await verifySecret(input.otp, challenge.otpHash)
  if (!ok) {
    throw new AppError('invalid-otp', 'That code is not correct. Please try again.', 401)
  }
  if (!challenge.registrationPayload) {
    throw new AppError('invalid-registration', 'Registration details are invalid.', 400)
  }

  const payload = JSON.parse(challenge.registrationPayload) as AssistedRegisterPayload
  if (payload.kind !== 'ASSISTED_INDIVIDUAL_REGISTER' || payload.fieldWorkerId !== input.fieldWorkerId) {
    throw new AppError('forbidden', 'This registration challenge belongs to another field worker.', 403)
  }
  if (challenge.mobile === (await prisma.user.findUnique({ where: { id: input.fieldWorkerId } }))?.mobile) {
    throw new AppError(
      'invalid-mobile',
      'Use the individual mobile number. The field worker number cannot be used.',
      400,
    )
  }

  const existing = await prisma.user.findUnique({ where: { mobile: challenge.mobile } })
  if (existing) {
    throw new AppError('already-registered', 'This number already has an account.', 409)
  }

  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { consumed: true },
  })

  const now = new Date()
  const family = await prisma.user.create({
    data: {
      mobile: challenge.mobile,
      fullName: payload.fullName,
      role: 'INDIVIDUAL',
      stateName: payload.state,
      district: payload.district,
      village: payload.village,
      preferredLanguage: payload.preferredLanguage,
      authorised: true,
      createdByFieldWorkerId: input.fieldWorkerId,
      registeredAt: now,
    },
  })

  await writeAudit({
    individualId: family.id,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'INDIVIDUAL_ASSISTED_REGISTER',
    entityType: 'User',
    entityId: family.id,
    metadata: {
      registrationConsent: true,
      requestOngoingAssistance: payload.requestOngoingAssistance,
      registeredAt: now.toISOString(),
    },
  })

  // Record informed registration consent (does not grant ongoing assistance access).
  await grantConsent({
    individualId: family.id,
    fieldWorkerId: input.fieldWorkerId,
    consentPurpose: 'REGISTRATION',
  })

  let assignmentCreated = false
  if (payload.requestOngoingAssistance) {
    await createAssignment({
      individualId: family.id,
      fieldWorkerId: input.fieldWorkerId,
      assignedBy: input.fieldWorkerId,
      assignmentType: 'ASSISTED_REGISTRATION',
      grantConsent: true,
      consentPurpose: 'GENERAL_ASSISTANCE',
    })
    assignmentCreated = true
  }

  await prisma.assistanceSession.create({
    data: {
      individualId: family.id,
      fieldWorkerId: input.fieldWorkerId,
      assistanceType: 'FIND_INDIVIDUAL',
      status: 'ACTIVE',
      notes: 'Assisted family registration completed',
    },
  })

  return {
    individual: toIndividualSummary(family),
    assignmentCreated,
    canOpenProfile: assignmentCreated,
    message: assignmentCreated
      ? 'Family registered and assistance access granted.'
      : 'Family registered. Ongoing assistance was not authorised, so open access only after the individual grants consent.',
  }
}

export async function startAssistedAccessRequest(input: {
  fieldWorkerId: string
  workerCode?: string | null
  mobile: string
  consentPurpose?: 'GENERAL_ASSISTANCE' | 'POLICY_ASSISTANCE' | 'CLAIM_PREPARATION'
}) {
  const mobile = normalizeMobile(input.mobile)
  if (!isIndianMobile(mobile)) {
    throw new AppError('invalid-mobile', 'Enter a valid Indian mobile number.', 400)
  }
  const family = await prisma.user.findFirst({ where: { mobile, role: 'INDIVIDUAL' } })
  if (!family) {
    // Do not reveal whether a non-family account exists with extra detail.
    throw new AppError(
      'unknown-individual',
      'No family account was found for this mobile number. Register a new family instead.',
      404,
    )
  }

  const payload: AssistedAccessPayload = {
    kind: 'ASSISTED_INDIVIDUAL_ACCESS',
    fieldWorkerId: input.fieldWorkerId,
    individualId: family.id,
    consentPurpose: input.consentPurpose ?? 'GENERAL_ASSISTANCE',
  }

  return issueChallenge({
    mobile,
    purpose: 'ASSISTED_INDIVIDUAL_ACCESS',
    workerId: input.workerCode ?? null,
    registrationPayload: JSON.stringify(payload),
  })
}

export async function verifyAssistedAccessRequest(input: {
  fieldWorkerId: string
  challengeId: string
  otp: string
}) {
  const challenge = await prisma.otpChallenge.findUnique({ where: { id: input.challengeId } })
  if (!challenge || challenge.consumed) {
    throw new AppError('missing-challenge', 'Start the access request again.', 400)
  }
  if (challenge.purpose !== 'ASSISTED_INDIVIDUAL_ACCESS') {
    throw new AppError('invalid-request', 'This OTP is not for family access consent.', 400)
  }
  if (challenge.expiresAt.getTime() <= Date.now()) {
    throw new AppError('expired-otp', 'The code timed out. Request a new code.', 400)
  }
  const ok = await verifySecret(input.otp, challenge.otpHash)
  if (!ok) {
    throw new AppError('invalid-otp', 'That code is not correct. Please try again.', 401)
  }
  if (!challenge.registrationPayload) {
    throw new AppError('invalid-request', 'Access request details are invalid.', 400)
  }

  const payload = JSON.parse(challenge.registrationPayload) as AssistedAccessPayload
  if (payload.kind !== 'ASSISTED_INDIVIDUAL_ACCESS' || payload.fieldWorkerId !== input.fieldWorkerId) {
    throw new AppError('forbidden', 'This access challenge belongs to another field worker.', 403)
  }

  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { consumed: true },
  })

  const existingActive = await prisma.individualFieldWorkerAssignment.findFirst({
    where: {
      individualId: payload.individualId,
      fieldWorkerId: input.fieldWorkerId,
      status: 'ACTIVE',
    },
  })

  if (!existingActive) {
    await createAssignment({
      individualId: payload.individualId,
      fieldWorkerId: input.fieldWorkerId,
      assignedBy: input.fieldWorkerId,
      assignmentType: 'ASSISTED_REGISTRATION',
      grantConsent: true,
      consentPurpose: payload.consentPurpose,
    })
  } else {
    await grantConsent({
      individualId: payload.individualId,
      fieldWorkerId: input.fieldWorkerId,
      consentPurpose: payload.consentPurpose,
    })
  }

  await writeAudit({
    individualId: payload.individualId,
    fieldWorkerId: input.fieldWorkerId,
    actionType: 'INDIVIDUAL_ASSISTED_ACCESS_GRANTED',
    entityType: 'individualAccessConsent',
    entityId: payload.individualId,
    metadata: { consentPurpose: payload.consentPurpose },
  })

  const family = await prisma.user.findUnique({ where: { id: payload.individualId } })
  if (!family) throw new AppError('not-found', 'Individual was not found.', 404)

  return {
    individual: toIndividualSummary(family),
    assignmentCreated: true,
    canOpenProfile: true,
    message: 'Family authorised this field worker for assistance.',
  }
}
