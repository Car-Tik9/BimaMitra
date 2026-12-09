import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import * as controller from './renewal.controller.js'

export const renewalRemindersRouter = Router()
renewalRemindersRouter.use(authenticate)
renewalRemindersRouter.get('/', controller.listAll)
renewalRemindersRouter.get('/upcoming', controller.listUpcoming)
renewalRemindersRouter.get('/expired', controller.listExpired)
renewalRemindersRouter.get('/individuals/:individualId', controller.listIndividualRenewals)

export const notificationsRouter = Router()
notificationsRouter.use(authenticate)
notificationsRouter.get('/', controller.listNotifications)
notificationsRouter.get('/unread-count', controller.unreadCount)
notificationsRouter.patch('/read-all', controller.markAllRead)
notificationsRouter.patch('/:id/read', controller.markRead)
