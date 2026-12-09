import type { NextFunction, Request, Response } from 'express'
import { prisma } from '../db/prisma.js'
import { AppError } from '../lib/errors.js'

export async function requireActiveAccount(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      throw new AppError('unauthorized', 'Please sign in again.', 401)
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } })
    if (!user) {
      throw new AppError('unauthorized', 'Please sign in again.', 401)
    }
    if (user.accountStatus === 'SUSPENDED' || user.accountStatus === 'DEACTIVATED') {
      throw new AppError('account-inactive', 'This account is suspended or deactivated.', 403)
    }
    if ((user.role === 'FIELD_WORKER' || user.role === 'ADMIN') && !user.authorised) {
      throw new AppError('forbidden', 'This account is not authorised.', 403)
    }
    next()
  } catch (error) {
    next(error)
  }
}
