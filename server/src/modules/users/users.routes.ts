import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { requireRole } from '../../middleware/requireRole.js'
import * as controller from './users.controller.js'

export const usersRouter = Router()

usersRouter.get('/me', authenticate, controller.me)

usersRouter.get('/family-only', authenticate, requireRole('FAMILY'), (_req, res) => {
  res.json({ ok: true, scope: 'FAMILY' })
})

usersRouter.get('/field-worker-only', authenticate, requireRole('FIELD_WORKER'), (_req, res) => {
  res.json({ ok: true, scope: 'FIELD_WORKER' })
})
