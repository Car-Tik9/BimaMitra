import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { requireActiveAccount } from '../../middleware/requireActiveAccount.js'
import { requireRole } from '../../middleware/requireRole.js'
import * as controller from './assistance.controller.js'

export const assistanceRouter = Router()

assistanceRouter.use(authenticate, requireActiveAccount)

assistanceRouter.get('/', controller.list)
assistanceRouter.post('/', requireRole('INDIVIDUAL', 'FIELD_WORKER'), controller.create)
assistanceRouter.get('/:id', controller.getOne)
assistanceRouter.patch('/:id/status', controller.updateStatus)
assistanceRouter.post('/:id/messages', controller.addMessage)
assistanceRouter.post('/:id/assign', requireRole('ADMIN'), controller.adminAssign)
