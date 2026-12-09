import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import type { Role } from '@prisma/client'

export type AccessClaims = {
  sub: string
  mobile: string
  role: Role
  typ: 'access'
  jti: string
}

export type RegistrationClaims = {
  sub: string
  mobile: string
  role: 'INDIVIDUAL'
  typ: 'registration'
  jti: string
}

export function signAccessToken(input: { userId: string; mobile: string; role: Role }) {
  const jti = crypto.randomUUID()
  const expiresInSeconds = env.JWT_ACCESS_MINUTES * 60
  const token = jwt.sign(
    {
      mobile: input.mobile,
      role: input.role,
      typ: 'access',
      jti,
    },
    env.JWT_SECRET,
    {
      subject: input.userId,
      issuer: env.JWT_ISSUER,
      expiresIn: expiresInSeconds,
    },
  )
  return { token, jti, expiresInSeconds }
}

export function signRegistrationToken(mobile: string) {
  const jti = crypto.randomUUID()
  const expiresInSeconds = env.JWT_REGISTRATION_MINUTES * 60
  const token = jwt.sign(
    {
      mobile,
      role: 'INDIVIDUAL',
      typ: 'registration',
      jti,
    },
    env.JWT_SECRET,
    {
      subject: mobile,
      issuer: env.JWT_ISSUER,
      expiresIn: expiresInSeconds,
    },
  )
  return { token, jti, expiresInSeconds }
}

export function verifyToken<T extends object>(token: string) {
  return jwt.verify(token, env.JWT_SECRET, { issuer: env.JWT_ISSUER }) as T & jwt.JwtPayload
}
