import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { requireActiveAccount } from '../../middleware/requireActiveAccount.js'
import { requireRole } from '../../middleware/requireRole.js'
import * as controller from './assignment.controller.js'

export const adminAssignmentRouter = Router()

adminAssignmentRouter.use(authenticate, requireActiveAccount, requireRole('ADMIN'))

adminAssignmentRouter.get('/assignments', controller.listAssignments)
adminAssignmentRouter.post('/assignments', controller.assignFamily)
adminAssignmentRouter.post('/assignments/reassign', controller.reassignFamily)
adminAssignmentRouter.get('/individuals', controller.searchFamilies)
adminAssignmentRouter.get('/field-workers', controller.listWorkers)
adminAssignmentRouter.get('/individuals/:individualId/suggested-workers', controller.suggestWorkers)
adminAssignmentRouter.get('/field-workers/:fieldWorkerId/service-areas', controller.listServiceAreas)
adminAssignmentRouter.post('/service-areas', controller.createServiceArea)
adminAssignmentRouter.delete('/service-areas/:areaId', controller.removeServiceArea)

export const individualAssignmentRouter = Router()

individualAssignmentRouter.use(authenticate, requireActiveAccount, requireRole('INDIVIDUAL'))
individualAssignmentRouter.get('/:individualId/field-worker', controller.myFieldWorker)
individualAssignmentRouter.post('/:individualId/field-worker/request-assistance', controller.requestAssistance)
individualAssignmentRouter.post('/:individualId/field-worker/request-reassignment', controller.requestReassignment)
