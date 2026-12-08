import type { NextFunction, Request, Response } from 'express'
import { getMe } from '../auth/auth.service.js'

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await getMe(req.user!.id))
  } catch (error) {
    next(error)
  }
}
