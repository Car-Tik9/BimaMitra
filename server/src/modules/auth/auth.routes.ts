import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { validateBody } from '../../middleware/validate.js'
import * as controller from './auth.controller.js'
import {
  familyLoginSchema,
  familyRegisterSchema,
  fieldWorkerLoginSchema,
  otpRequestSchema,
  otpVerifySchema,
} from './auth.schemas.js'

export const authRouter = Router()

authRouter.post('/otp/request', validateBody(otpRequestSchema), controller.requestOtp)
authRouter.post('/otp/verify', validateBody(otpVerifySchema), controller.verifyOtp)
authRouter.post('/family/register', validateBody(familyRegisterSchema), controller.registerFamily)
authRouter.post('/family/login', validateBody(familyLoginSchema), controller.familyLogin)
authRouter.post('/field-worker/login', validateBody(fieldWorkerLoginSchema), controller.fieldWorkerLogin)
authRouter.post('/logout', authenticate, controller.logout)
