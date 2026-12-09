import { Router } from 'express'
import multer from 'multer'
import { env } from '../../config/env.js'
import { AppError } from '../../lib/errors.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireActiveAccount } from '../../middleware/requireActiveAccount.js'
import { requireRole } from '../../middleware/requireRole.js'
import { ALLOWED_POLICY_MIME_TYPES } from './policy.constants.js'
import * as controller from './policy.controller.js'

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

export const policiesRouter = Router()

policiesRouter.use(authenticate, requireActiveAccount, requireRole('INDIVIDUAL'))

policiesRouter.get('/', controller.list)
policiesRouter.post('/', upload.single('document'), controller.create)
policiesRouter.get('/:id', controller.getOne)
policiesRouter.put('/:id', upload.single('document'), controller.update)
policiesRouter.get('/:id/file', controller.getFile)
policiesRouter.delete('/:id', controller.remove)
