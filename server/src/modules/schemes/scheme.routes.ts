import { Router } from 'express'
import * as controller from './scheme.controller.js'

export const schemesRouter = Router()

schemesRouter.get('/', controller.list)
schemesRouter.get('/by-type/:type', controller.getByType)
schemesRouter.get('/:id', controller.getOne)
