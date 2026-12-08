import type { NextFunction, Request, Response } from 'express'
import type { Role } from '@prisma/client'
import { prisma } from '../db/prisma.js'
import { AppError } from '../lib/errors.js'
import { verifyToken, type AccessClaims } from '../lib/jwt.js'

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.header('authorization')
    if (!header?.startsWith('Bearer ')) {
      throw new AppError('unauthorized', 'Please sign in again.', 401)
    }
    const token = header.slice(7)
    const claims = verifyToken<AccessClaims>(token)
    if (claims.typ !== 'access' || !claims.sub || !claims.jti || !claims.role) {
      throw new AppError('unauthorized', 'Please sign in again.', 401)
    }
    const revoked = await prisma.revokedToken.findUnique({ where: { jti: claims.jti } })
    if (revoked) {
      throw new AppError('unauthorized', 'Please sign in again.', 401)
    }
    req.user = {
      id: claims.sub,
      mobile: claims.mobile,
      role: claims.role as Role,
      jti: claims.jti,
    }
    next()
  } catch (error) {
    if (error instanceof AppError) {
      next(error)
      return
    }
    next(new AppError('unauthorized', 'Please sign in again.', 401))
  }
}
