import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { validateBody } from '../../middleware/validate.js'
import * as controller from './auth.controller.js'
import {
  individualRegisterSchema,
  otpRequestSchema,
  otpVerifySchema,
} from './auth.schemas.js'

export const authRouter = Router()

authRouter.post('/otp/request', validateBody(otpRequestSchema), controller.requestOtp)
authRouter.post('/otp/verify', validateBody(otpVerifySchema), controller.verifyOtp)
authRouter.post('/individual/register', validateBody(individualRegisterSchema), controller.registerIndividual)
// Backward-compatible alias during migration
authRouter.post('/family/register', validateBody(individualRegisterSchema), controller.registerIndividual)
authRouter.post('/logout', authenticate, controller.logout)
