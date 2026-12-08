import { Router } from 'express'
import multer from 'multer'
import { env } from '../../config/env.js'
import { AppError } from '../../lib/errors.js'
import { authenticate } from '../../middleware/authenticate.js'
import { ALLOWED_POLICY_MIME_TYPES } from '../policies/policy.constants.js'
import * as controller from './claim.controller.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.POLICY_MAX_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_POLICY_MIME_TYPES.includes(file.mimetype as (typeof ALLOWED_POLICY_MIME_TYPES)[number])) {
      cb(new AppError('invalid-file-type', 'Upload a PDF, JPG or PNG document.', 400))
      return
    }
    cb(null, true)
  },
})

export const claimsRouter = Router()

claimsRouter.use(authenticate)

claimsRouter.get('/', controller.list)
claimsRouter.post('/', controller.create)
claimsRouter.post('/suggest-policies', controller.suggestPolicies)
claimsRouter.get('/:id', controller.getOne)
claimsRouter.get('/:id/health-check', controller.healthCheck)
claimsRouter.put('/:id', controller.update)
claimsRouter.put('/:id/checklist/:checklistItemId', controller.updateChecklist)
claimsRouter.post('/:id/documents', upload.single('document'), controller.uploadDocument)
claimsRouter.get('/:id/documents/:documentId/file', controller.getDocumentFile)
