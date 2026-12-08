import type { Role } from '@prisma/client'
import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../lib/errors.js'

/** Role is taken from the verified JWT only. Request body role is ignored. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError('unauthorized', 'Please sign in again.', 401))
      return
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError('forbidden', 'This page is for a different login.', 403))
      return
    }
    next()
  }
}
