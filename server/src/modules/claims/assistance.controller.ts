import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../../lib/errors.js'
import * as assistanceService from './assistance.service.js'
import {
  adminAssignAssistanceSchema,
  assistanceMessageSchema,
  createAssistanceRequestSchema,
  listAssistanceQuerySchema,
  updateAssistanceStatusSchema,
} from './assistance.schemas.js'

function requireUser(req: Request) {
  if (!req.user) throw new AppError('unauthorized', 'Please sign in again.', 401)
  return req.user
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = createAssistanceRequestSchema.parse(req.body)
    const item = await assistanceService.createAssistanceRequest({
      userId: user.id,
      role: user.role,
      claimPreparationId: body.claimPreparationId,
      requestType: body.requestType,
      title: body.title,
      description: body.description,
      dueAt: body.dueAt,
      checklistItemId: body.checklistItemId,
      message: body.message,
    })
    res.status(201).json(item)
  } catch (error) {
    next(error)
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const query = listAssistanceQuerySchema.parse(req.query)
    res.json(
      await assistanceService.listAssistanceRequests({
        userId: user.id,
        role: user.role,
        claimPreparationId: query.claimPreparationId,
        status: query.status,
        direction: query.direction,
        incidentType: query.incidentType,
        from: query.from,
        to: query.to,
        unassigned: query.unassigned === 'true',
        overdue: query.overdue === 'true',
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json(
      await assistanceService.getAssistanceRequest({
        requestId: String(req.params.id),
        userId: user.id,
        role: user.role,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function updateStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = updateAssistanceStatusSchema.parse(req.body)
    res.json(
      await assistanceService.updateAssistanceStatus({
        requestId: String(req.params.id),
        userId: user.id,
        role: user.role,
        status: body.status,
        note: body.note,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function addMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = assistanceMessageSchema.parse(req.body)
    res.status(201).json(
      await assistanceService.addAssistanceMessage({
        requestId: String(req.params.id),
        userId: user.id,
        role: user.role,
        message: body.message,
        attachmentDocumentId: body.attachmentDocumentId,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function adminAssign(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    if (user.role !== 'ADMIN') throw new AppError('forbidden', 'Admin access required.', 403)
    const body = adminAssignAssistanceSchema.parse(req.body)
    res.json(
      await assistanceService.adminAssignAssistanceRequest({
        requestId: String(req.params.id),
        adminUserId: user.id,
        fieldWorkerId: body.fieldWorkerId,
        note: body.note,
      }),
    )
  } catch (error) {
    next(error)
  }
}
