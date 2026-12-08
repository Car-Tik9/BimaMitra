import type { NextFunction, Request, Response } from 'express'
import { INSURANCE_TYPES } from '../policies/policy.constants.js'
import { AppError } from '../../lib/errors.js'
import * as schemeService from './scheme.service.js'

export function list(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json({ items: schemeService.listAllSchemes() })
  } catch (error) {
    next(error)
  }
}

export function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(schemeService.getScheme(String(req.params.id)))
  } catch (error) {
    next(error)
  }
}

export function getByType(req: Request, res: Response, next: NextFunction) {
  try {
    const type = String(req.params.type).toUpperCase()
    if (!(INSURANCE_TYPES as readonly string[]).includes(type)) {
      throw new AppError('invalid-request', 'Unknown insurance type.', 400)
    }
    res.json(schemeService.getSchemeForType(type as (typeof INSURANCE_TYPES)[number]))
  } catch (error) {
    next(error)
  }
}
