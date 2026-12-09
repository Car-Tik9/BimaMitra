import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import * as controller from './ngo.controller.js'

export const ngosRouter = Router()
ngosRouter.use(authenticate)
ngosRouter.get('/recommendations', controller.recommendations)
