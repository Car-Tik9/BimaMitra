import cors from 'cors'
import express from 'express'
import multer from 'multer'
import { ZodError } from 'zod'
import { env } from './config/env.js'
import { AppError } from './lib/errors.js'
import { authRouter } from './modules/auth/auth.routes.js'
import { assistanceRouter } from './modules/claims/assistance.routes.js'
import { claimsRouter } from './modules/claims/claim.routes.js'
import {
  adminAssignmentRouter,
  individualAssignmentRouter,
} from './modules/assignments/assignment.routes.js'
import {
  individualConsentRouter,
  fieldWorkerRouter,
} from './modules/field-worker/field-worker.routes.js'
import { policiesRouter } from './modules/policies/policy.routes.js'
import {
  notificationsRouter,
  renewalRemindersRouter,
} from './modules/renewals/renewal.routes.js'
import { ngosRouter } from './modules/ngos/ngo.routes.js'
import { schemesRouter } from './modules/schemes/scheme.routes.js'
import { usersRouter } from './modules/users/users.routes.js'

export function createApp() {
  const app = express()
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  )
  app.use(express.json())

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api/v1/auth', authRouter)
  app.use('/api/v1/users', usersRouter)
  app.use('/api/v1/policies', policiesRouter)
  app.use('/api/v1/schemes', schemesRouter)
  app.use('/api/v1/ngos', ngosRouter)
  app.use('/api/ngos', ngosRouter)
  app.use('/api/v1/field-worker', fieldWorkerRouter)
  app.use('/api/v1/admin', adminAssignmentRouter)
  app.use('/api/v1/individuals', individualAssignmentRouter)
  app.use('/api/v1/individuals', individualConsentRouter)
  app.use('/api/v1/claim-preparations', claimsRouter)
  app.use('/api/v1/claim-assistance-requests', assistanceRouter)
  app.use('/api/v1/renewal-reminders', renewalRemindersRouter)
  app.use('/api/v1/notifications', notificationsRouter)

  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error instanceof AppError) {
      res.status(error.status).json({ code: error.code, message: error.message })
      return
    }
    if (error instanceof ZodError) {
      res.status(400).json({ code: 'invalid-request', message: error.issues[0]?.message ?? 'Invalid request' })
      return
    }
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          code: 'invalid-file-size',
          message: `File must be ${Math.floor(env.POLICY_MAX_BYTES / (1024 * 1024))} MB or smaller.`,
        })
        return
      }
      res.status(400).json({ code: 'invalid-upload', message: error.message })
      return
    }
    console.error(error)
    res.status(500).json({ code: 'server-error', message: 'Something went wrong.' })
  })

  return app
}
