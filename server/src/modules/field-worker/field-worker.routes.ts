import { Router } from 'express'
import multer from 'multer'
import { env } from '../../config/env.js'
import { AppError } from '../../lib/errors.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireRole } from '../../middleware/requireRole.js'
import { ALLOWED_POLICY_MIME_TYPES } from '../policies/policy.constants.js'
import * as policyService from '../policies/policy.service.js'
import { assertWorkerCanAccessFamily, writeAudit } from './access.service.js'
import * as controller from './field-worker.controller.js'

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

export const fieldWorkerRouter = Router()

fieldWorkerRouter.use(authenticate, requireRole('FIELD_WORKER'))

fieldWorkerRouter.get('/dashboard', controller.dashboard)
fieldWorkerRouter.get('/families', controller.families)
fieldWorkerRouter.post('/families/check-mobile', controller.checkFamilyMobile)
fieldWorkerRouter.post('/families/register/start', controller.startAssistedRegistration)
fieldWorkerRouter.post('/families/register/verify', controller.verifyAssistedRegistration)
fieldWorkerRouter.post('/families/access-request/start', controller.startAssistedAccess)
fieldWorkerRouter.post('/families/access-request/verify', controller.verifyAssistedAccess)
fieldWorkerRouter.get('/families/:familyId', controller.familyProfile)
fieldWorkerRouter.post(
  '/families/:familyId/policies',
  upload.single('document'),
  async (req, res, next) => {
    try {
      if (!req.user) throw new AppError('unauthorized', 'Please sign in again.', 401)
      const familyId = String(req.params.familyId)
      await assertWorkerCanAccessFamily(req.user.id, familyId)
      const policy = await policyService.createPolicy({
        userId: familyId,
        body: req.body,
        file: req.file,
        assistedByWorkerId: req.user.id,
        fieldSource: 'FIELD_WORKER',
      })
      await writeAudit({
        familyId,
        fieldWorkerId: req.user.id,
        actionType: 'POLICY_ASSISTED_CREATE',
        entityType: 'PolicyDocument',
        entityId: policy.id,
      })
      res.status(201).json(policy)
    } catch (error) {
      next(error)
    }
  },
)
fieldWorkerRouter.post('/assistance-sessions', controller.createAssistance)
fieldWorkerRouter.get('/assistance-sessions', controller.listAssistance)
fieldWorkerRouter.get('/assistance-sessions/:id', controller.getAssistance)
fieldWorkerRouter.put('/assistance-sessions/:id', controller.updateAssistance)
fieldWorkerRouter.post('/follow-ups', controller.createFollowUp)
fieldWorkerRouter.get('/follow-ups', controller.listFollowUps)
fieldWorkerRouter.put('/follow-ups/:id', controller.updateFollowUp)

export const familyConsentRouter = Router()

familyConsentRouter.use(authenticate, requireRole('FAMILY'))
familyConsentRouter.get('/:familyId/access-consent', controller.listConsents)
familyConsentRouter.post('/:familyId/access-consent', controller.grantFamilyConsent)
familyConsentRouter.post('/:familyId/access-consent/:consentId/revoke', controller.revokeFamilyConsent)
