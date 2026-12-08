import type { PreferredLanguage, Role, User } from '@prisma/client'
import { env } from '../../config/env.js'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import { signAccessToken, signRegistrationToken, verifyToken, type RegistrationClaims } from '../../lib/jwt.js'
import { isIndianMobile, isWorkerId, normalizeMobile, normalizeWorkerId } from '../../lib/mobile.js'
import { hashSecret, verifySecret } from '../../lib/password.js'
import { createOtpProvider } from './otp/create-otp-provider.js'
import type {
  familyLoginSchema,
  familyRegisterSchema,
  fieldWorkerLoginSchema,
  otpRequestSchema,
  otpVerifySchema,
} from './auth.schemas.js'
import type { z } from 'zod'

const otpProvider = createOtpProvider()

function toUserResponse(user: User) {
  return {
    id: user.id,
    mobile: user.mobile,
    fullName: user.fullName,
    role: user.role,
    workerId: user.workerId,
    village: user.village,
    preferredLanguage: user.preferredLanguage,
  }
}

function toAuthSuccess(user: User) {
  const token = signAccessToken({ userId: user.id, mobile: user.mobile, role: user.role })
  return {
    accessToken: token.token,
    tokenType: 'Bearer' as const,
    user: toUserResponse(user),
  }
}

async function createChallenge(input: {
  mobile: string
  purpose: 'FAMILY_LOGIN' | 'FAMILY_REGISTER' | 'WORKER_LOGIN' | 'ASSISTED_FAMILY_REGISTER' | 'ASSISTED_FAMILY_ACCESS'
  workerId?: string
  registrationPayload?: string
}) {
  const issued = await otpProvider.issue(input.mobile, input.purpose)
  const challenge = await prisma.otpChallenge.create({
    data: {
      mobile: input.mobile,
      purpose: input.purpose,
      workerId: input.workerId,
      registrationPayload: input.registrationPayload,
      otpHash: await hashSecret(issued.code),
      expiresAt: new Date(Date.now() + env.OTP_TTL_SECONDS * 1000),
    },
  })
  return {
    challengeId: challenge.id,
    mobile: challenge.mobile,
    expiresInSeconds: env.OTP_TTL_SECONDS,
    message: 'OTP was issued for this mobile number.',
  }
}

export async function requestOtp(body: z.infer<typeof otpRequestSchema>) {
  const mobile = normalizeMobile(body.mobile)
  if (!isIndianMobile(mobile)) {
    throw new AppError('invalid-mobile', 'Enter a valid Indian mobile number.', 400)
  }

  if (body.role === 'FIELD_WORKER') {
    const providedWorkerId = body.workerId ? normalizeWorkerId(body.workerId) : ''
    if (providedWorkerId && !isWorkerId(providedWorkerId)) {
      throw new AppError('invalid-worker-id', 'Enter a worker ID like BM-1001.', 400)
    }
    const worker = await prisma.user.findFirst({
      where: {
        mobile,
        role: 'FIELD_WORKER',
        authorised: true,
        ...(providedWorkerId ? { workerId: providedWorkerId } : {}),
      },
    })
    if (!worker) {
      throw new AppError(
        'worker-not-authorised',
        'Field worker access is given by BimaMitra. Ask your supervisor to add your worker ID.',
        403,
      )
    }
    return createChallenge({
      mobile,
      purpose: 'WORKER_LOGIN',
      workerId: worker.workerId ?? (providedWorkerId || undefined),
    })
  }

  if (body.registration) {
    const existing = await prisma.user.findUnique({ where: { mobile } })
    if (existing) {
      throw new AppError('already-registered', 'This number is already registered. Please log in.', 409)
    }
    return createChallenge({
      mobile,
      purpose: 'FAMILY_REGISTER',
      registrationPayload: JSON.stringify(body.registration),
    })
  }

  return createChallenge({ mobile, purpose: 'FAMILY_LOGIN' })
}

export async function verifyOtp(body: z.infer<typeof otpVerifySchema>) {
  const challenge = await prisma.otpChallenge.findUnique({ where: { id: body.challengeId } })
  if (!challenge || challenge.consumed) {
    throw new AppError('missing-challenge', 'Start again with your mobile number.', 400)
  }
  if (challenge.expiresAt.getTime() <= Date.now()) {
    throw new AppError('expired-otp', 'The code timed out. Request a new code.', 400)
  }
  const ok = await verifySecret(body.otp, challenge.otpHash)
  if (!ok) {
    throw new AppError('invalid-otp', 'That code is not correct. Please try again.', 401)
  }

  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { consumed: true },
  })

  if (challenge.purpose === 'FAMILY_LOGIN') {
    const user = await prisma.user.findFirst({
      where: { mobile: challenge.mobile, role: 'FAMILY' },
    })
    if (user) return toAuthSuccess(user)
    const registration = signRegistrationToken(challenge.mobile)
    return {
      needsRegistration: true as const,
      registrationToken: registration.token,
      mobile: challenge.mobile,
      message: 'This number is new. Complete family registration to create your account.',
    }
  }

  if (challenge.purpose === 'FAMILY_REGISTER') {
    const existing = await prisma.user.findUnique({ where: { mobile: challenge.mobile } })
    if (existing) {
      throw new AppError('already-registered', 'This number is already registered. Please log in.', 409)
    }
    if (!challenge.registrationPayload) {
      throw new AppError('invalid-registration', 'Registration details are invalid.', 400)
    }
    const draft = JSON.parse(challenge.registrationPayload) as {
      fullName: string
      state: string
      district: string
      village: string
      preferredLanguage: PreferredLanguage
    }
    const user = await prisma.user.create({
      data: {
        mobile: challenge.mobile,
        fullName: draft.fullName.trim(),
        role: 'FAMILY',
        stateName: draft.state.trim(),
        district: draft.district.trim(),
        village: draft.village.trim(),
        preferredLanguage: draft.preferredLanguage,
        authorised: true,
      },
    })
    return toAuthSuccess(user)
  }

  const worker = await prisma.user.findFirst({
    where: {
      mobile: challenge.mobile,
      role: 'FIELD_WORKER',
      authorised: true,
      ...(challenge.workerId ? { workerId: challenge.workerId } : {}),
    },
  })
  if (!worker) {
    throw new AppError('worker-not-authorised', 'Field worker access is given by BimaMitra.', 403)
  }
  return toAuthSuccess(worker)
}

export async function registerFamily(body: z.infer<typeof familyRegisterSchema>) {
  let claims: RegistrationClaims
  try {
    claims = verifyToken<RegistrationClaims>(body.registrationToken)
  } catch {
    throw new AppError('missing-challenge', 'Complete OTP verification again.', 401)
  }
  if (claims.typ !== 'registration' || !claims.mobile) {
    throw new AppError('missing-challenge', 'Complete OTP verification again.', 401)
  }
  const mobile = claims.mobile
  if (!isIndianMobile(mobile)) {
    throw new AppError('invalid-mobile', 'Enter a valid Indian mobile number.', 400)
  }
  const existing = await prisma.user.findUnique({ where: { mobile } })
  if (existing) {
    throw new AppError('already-registered', 'This number is already registered. Please log in.', 409)
  }
  const user = await prisma.user.create({
    data: {
      mobile,
      fullName: body.fullName.trim(),
      role: 'FAMILY',
      stateName: body.state.trim(),
      district: body.district.trim(),
      village: body.village.trim(),
      preferredLanguage: body.preferredLanguage,
      authorised: true,
    },
  })
  return toAuthSuccess(user)
}

export async function familyLogin(body: z.infer<typeof familyLoginSchema>) {
  const mobile = normalizeMobile(body.mobile)
  const user = await prisma.user.findFirst({ where: { mobile, role: 'FAMILY' } })
  if (!user) {
    throw new AppError('unknown-family', 'This number is not registered. Register your family first.', 404)
  }
  return createChallenge({ mobile, purpose: 'FAMILY_LOGIN' })
}

export async function fieldWorkerLogin(body: z.infer<typeof fieldWorkerLoginSchema>) {
  const mobile = normalizeMobile(body.mobile)
  const workerId = normalizeWorkerId(body.workerId)
  const worker = await prisma.user.findFirst({
    where: { mobile, workerId, role: 'FIELD_WORKER', authorised: true },
  })
  if (!worker) {
    throw new AppError(
      'worker-not-authorised',
      'Field worker access is given by BimaMitra. Ask your supervisor to add your worker ID.',
      403,
    )
  }
  return createChallenge({ mobile, purpose: 'WORKER_LOGIN', workerId })
}

export async function logout(user: { jti: string }) {
  await prisma.revokedToken.upsert({
    where: { jti: user.jti },
    create: {
      jti: user.jti,
      expiresAt: new Date(Date.now() + env.JWT_ACCESS_MINUTES * 60 * 1000),
    },
    update: {},
  })
  return { status: 'logged_out' }
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) {
    throw new AppError('unauthorized', 'Please sign in again.', 401)
  }
  return toUserResponse(user)
}

export function assertRoleFromToken(actual: Role, expected: Role) {
  if (actual !== expected) {
    throw new AppError('forbidden', 'This page is for a different login.', 403)
  }
}
