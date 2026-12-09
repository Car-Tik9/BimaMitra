import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../../lib/errors.js'
import * as service from './ngo.service.js'

function requireUser(req: Request) {
  if (!req.user) throw new AppError('unauthorized', 'Please sign in again.', 401)
  return req.user
}

export async function recommendations(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const claimType = String(req.query.claimType || '')
    const individualId =
      typeof req.query.individualId === 'string' && req.query.individualId.trim()
        ? req.query.individualId.trim()
        : undefined
    const limit = req.query.limit ? Number(req.query.limit) : undefined
    const offset = req.query.offset ? Number(req.query.offset) : undefined

    if (!claimType) {
      throw new AppError('invalid-request', 'claimType is required.', 400)
    }

    const result = await service.recommendNgos({
      actorUserId: user.id,
      actorRole: user.role,
      claimType,
      individualId,
      limit: Number.isFinite(limit) ? limit : undefined,
      offset: Number.isFinite(offset) ? offset : undefined,
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
}
