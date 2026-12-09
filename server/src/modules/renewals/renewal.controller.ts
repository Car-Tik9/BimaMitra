import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../../lib/errors.js'
import * as service from './renewal.service.js'

function requireUser(req: Request) {
  if (!req.user) throw new AppError('unauthorized', 'Please sign in again.', 401)
  return req.user
}

export async function listAll(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'INDIVIDUAL') throw new AppError('forbidden', 'Individual access only.', 403)
    res.json(await service.listRenewalRemindersForUser(user.id))
  } catch (error) {
    next(error)
  }
}

export async function listUpcoming(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'INDIVIDUAL') throw new AppError('forbidden', 'Individual access only.', 403)
    res.json(await service.listUpcomingForUser(user.id))
  } catch (error) {
    next(error)
  }
}

export async function listExpired(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'INDIVIDUAL') throw new AppError('forbidden', 'Individual access only.', 403)
    res.json(await service.listExpiredForUser(user.id))
  } catch (error) {
    next(error)
  }
}

export async function listIndividualRenewals(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'FIELD_WORKER') throw new AppError('forbidden', 'Field worker access only.', 403)
    res.json(await service.listIndividualRenewalsForWorker(user.id, String(req.params.individualId)))
  } catch (error) {
    next(error)
  }
}

export async function listNotifications(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'INDIVIDUAL') throw new AppError('forbidden', 'Individual access only.', 403)
    res.json(await service.listNotifications(user.id))
  } catch (error) {
    next(error)
  }
}

export async function unreadCount(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'INDIVIDUAL') throw new AppError('forbidden', 'Individual access only.', 403)
    res.json(await service.unreadNotificationCount(user.id))
  } catch (error) {
    next(error)
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'INDIVIDUAL') throw new AppError('forbidden', 'Individual access only.', 403)
    res.json(await service.markNotificationRead(user.id, String(req.params.id)))
  } catch (error) {
    next(error)
  }
}

export async function markAllRead(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'INDIVIDUAL') throw new AppError('forbidden', 'Individual access only.', 403)
    res.json(await service.markAllNotificationsRead(user.id))
  } catch (error) {
    next(error)
  }
}
