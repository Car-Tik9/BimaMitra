import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { requireRole } from '../../middleware/requireRole.js'
import * as controller from './users.controller.js'

export const usersRouter = Router()

usersRouter.get('/me', authenticate, controller.me)

usersRouter.get('/individual-only', authenticate, requireRole('INDIVIDUAL'), (_req, res) => {
  res.json({ ok: true, scope: 'INDIVIDUAL' })
})

usersRouter.get('/field-worker-only', authenticate, requireRole('FIELD_WORKER'), (_req, res) => {
  res.json({ ok: true, scope: 'FIELD_WORKER' })
})
