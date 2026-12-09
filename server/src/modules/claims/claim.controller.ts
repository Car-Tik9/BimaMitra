import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../../lib/errors.js'
import * as claimService from './claim.service.js'
import {
  checklistUpdateSchema,
  claimCreateSchema,
  claimUpdateSchema,
  suggestPoliciesSchema,
} from './claim.schemas.js'

function requireUser(req: Request) {
  if (!req.user) throw new AppError('unauthorized', 'Please sign in again.', 401)
  return req.user
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = claimCreateSchema.parse(req.body)
    const individualId = user.role === 'INDIVIDUAL' ? user.id : body.individualId
    if (!individualId) throw new AppError('invalid-request', 'individualId is required.', 400)
    const claim = await claimService.createClaimPreparation({
      actorUserId: user.id,
      actorRole: user.role,
      individualId,
      assistanceSessionId: body.assistanceSessionId,
      incidentType: body.incidentType,
      incidentDate: body.incidentDate,
      incidentLocation: body.incidentLocation,
      affectedPersonOrProperty: body.affectedPersonOrProperty,
      incidentDescription: body.incidentDescription,
      policyId: body.policyId,
      clientRequestId: body.clientRequestId,
    })
    res.status(201).json(claim)
  } catch (error) {
    next(error)
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json({
      items: await claimService.listClaimPreparations({ userId: user.id, role: user.role }),
    })
  } catch (error) {
    next(error)
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json(
      await claimService.getClaimPreparation({
        claimId: String(req.params.id),
        userId: user.id,
        role: user.role,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function healthCheck(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json(
      await claimService.getClaimHealthCheck({
        claimId: String(req.params.id),
        userId: user.id,
        role: user.role,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = claimUpdateSchema.parse(req.body)
    res.json(
      await claimService.updateClaimPreparation({
        claimId: String(req.params.id),
        userId: user.id,
        role: user.role,
        policyId: body.policyId,
        incidentType: body.incidentType,
        incidentDate: body.incidentDate,
        incidentLocation: body.incidentLocation,
        affectedPersonOrProperty: body.affectedPersonOrProperty,
        incidentDescription: body.incidentDescription,
        preparationStatus: body.preparationStatus,
        individualConfirmed: body.individualConfirmed,
        expectedUpdatedAt: body.expectedUpdatedAt,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function updateChecklist(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = checklistUpdateSchema.parse(req.body)
    res.json(
      await claimService.updateChecklistItem({
        claimId: String(req.params.id),
        checklistItemId: String(req.params.checklistItemId),
        userId: user.id,
        role: user.role,
        status: body.status,
        notes: body.notes,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function uploadDocument(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (!req.file) throw new AppError('missing-file', 'Choose a document to upload.', 400)
    const doc = await claimService.uploadClaimDocument({
      claimId: String(req.params.id),
      checklistItemId: typeof req.body.checklistItemId === 'string' ? req.body.checklistItemId : null,
      userId: user.id,
      role: user.role,
      file: req.file,
    })
    res.status(201).json(doc)
  } catch (error) {
    next(error)
  }
}

export async function suggestPolicies(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = suggestPoliciesSchema.parse(req.body)
    const individualId = user.role === 'INDIVIDUAL' ? user.id : body.individualId
    if (!individualId) throw new AppError('invalid-request', 'individualId is required.', 400)
    res.json(
      await claimService.suggestPoliciesForIncident({
        individualId,
        userId: user.id,
        role: user.role,
        incidentType: body.incidentType,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function getDocumentFile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const { doc, stream, contentType } = await claimService.getClaimDocumentFile({
      claimId: String(req.params.id),
      documentId: String(req.params.documentId),
      userId: user.id,
      role: user.role,
    })
    res.setHeader('Content-Type', contentType)
    res.setHeader('Content-Length', String(doc.fileSize))
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${doc.originalFilename.replace(/"/g, '')}"`,
    )
    res.setHeader('Cache-Control', 'private, no-store')
    stream.pipe(res)
  } catch (error) {
    next(error)
  }
}
