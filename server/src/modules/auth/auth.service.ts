import type { PreferredLanguage, Role, User } from '@prisma/client'
import { env } from '../../config/env.js'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import { signAccessToken, signRegistrationToken, verifyToken, type RegistrationClaims } from '../../lib/jwt.js'
import { isIndianMobile, normalizeMobile } from '../../lib/mobile.js'
import { hashSecret, verifySecret } from '../../lib/password.js'
import { createOtpProvider } from './otp/create-otp-provider.js'
import type { individualRegisterSchema, otpRequestSchema, otpVerifySchema } from './auth.schemas.js'
import type { z } from 'zod'

const otpProvider = createOtpProvider()

function assertAccountActive(user: User) {
  if (user.accountStatus === 'SUSPENDED' || user.accountStatus === 'DEACTIVATED') {
    throw new AppError('account-inactive', 'This account is suspended or deactivated.', 403)
  }
  if (user.role === 'FIELD_WORKER' && !user.authorised) {
    throw new AppError(
      'worker-not-authorised',
      'Field worker access is given by Suraksha Saathi. Ask your supervisor to add your worker ID.',
      403,
    )
  }
  if (user.role === 'ADMIN' && !user.authorised) {
    throw new AppError('worker-not-authorised', 'Admin access is given by Suraksha Saathi.', 403)
  }
}

function toUserResponse(user: User) {
  return {
    id: user.id,
    mobile: user.mobile,
    fullName: user.fullName,
    role: user.role,
    workerId: user.workerId,
    village: user.village,
    preferredLanguage: user.preferredLanguage,
    accountStatus: user.accountStatus,
  }
}

function toAuthSuccess(user: User) {
  assertAccountActive(user)
  const token = signAccessToken({ userId: user.id, mobile: user.mobile, role: user.role })
  return {
    accessToken: token.token,
    tokenType: 'Bearer' as const,
    user: toUserResponse(user),
  }
}

async function createChallenge(input: {
  mobile: string
  purpose: 'LOGIN' | 'INDIVIDUAL_REGISTER'
  registrationPayload?: string
}) {
  const issued = await otpProvider.issue(input.mobile, input.purpose)
  const challenge = await prisma.otpChallenge.create({
    data: {
      mobile: input.mobile,
      purpose: input.purpose,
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

  // Public registration draft may only create INDIVIDUAL accounts after OTP.
  if (body.registration) {
    const existing = await prisma.user.findUnique({ where: { mobile } })
    if (existing) {
      throw new AppError('already-registered', 'This number is already registered. Please log in.', 409)
    }
    return createChallenge({
      mobile,
      purpose: 'INDIVIDUAL_REGISTER',
      registrationPayload: JSON.stringify(body.registration),
    })
  }

  // Unified login: do not accept role from the client.
  return createChallenge({ mobile, purpose: 'LOGIN' })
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

  if (challenge.purpose === 'INDIVIDUAL_REGISTER' || challenge.purpose === 'FAMILY_REGISTER') {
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
        role: 'INDIVIDUAL',
        accountStatus: 'ACTIVE',
        stateName: draft.state.trim(),
        district: draft.district.trim(),
        village: draft.village.trim(),
        preferredLanguage: draft.preferredLanguage,
        authorised: true,
      },
    })
    return toAuthSuccess(user)
  }

  // LOGIN (and legacy login purposes): resolve account by mobile only.
  const user = await prisma.user.findUnique({ where: { mobile: challenge.mobile } })
  if (user) return toAuthSuccess(user)

  const registration = signRegistrationToken(challenge.mobile)
  return {
    needsRegistration: true as const,
    registrationToken: registration.token,
    mobile: challenge.mobile,
    message: 'This number is new. Complete registration to create your account.',
  }
}

export async function registerIndividual(body: z.infer<typeof individualRegisterSchema>) {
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
      role: 'INDIVIDUAL',
      accountStatus: 'ACTIVE',
      stateName: body.state.trim(),
      district: body.district.trim(),
      village: body.village.trim(),
      preferredLanguage: body.preferredLanguage,
      authorised: true,
    },
  })
  return toAuthSuccess(user)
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
  assertAccountActive(user)
  return toUserResponse(user)
}

export function assertRoleFromToken(actual: Role, expected: Role) {
  if (actual !== expected) {
    throw new AppError('forbidden', 'This page is for a different login.', 403)
  }
}
