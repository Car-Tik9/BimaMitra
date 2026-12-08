import type { NextFunction, Request, Response } from 'express'
import type { ZodType } from 'zod'
import { AppError } from '../lib/errors.js'

export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      const field = issue?.path.join('.') ?? 'body'
      const code =
        field.includes('mobile') ? 'invalid-mobile' : field.includes('otp') ? 'invalid-otp' : 'invalid-request'
      next(new AppError(code, issue?.message ?? 'Invalid request', 400))
      return
    }
    req.body = parsed.data
    next()
  }
}
