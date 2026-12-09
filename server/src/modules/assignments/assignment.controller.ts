import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../../lib/errors.js'
import * as service from './assignment.service.js'
import {
  assignIndividualSchema,
  assignmentListQuerySchema,
  individualSearchQuerySchema,
  reassignIndividualSchema,
  reassignmentRequestSchema,
  serviceAreaSchema,
} from './assignment.schemas.js'

function requireUser(req: Request) {
  if (!req.user) throw new AppError('unauthorized', 'Please sign in again.', 401)
  return req.user
}

export async function assignFamily(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = assignIndividualSchema.parse(req.body)
    const assignment = await service.createAssignment({
      individualId: body.individualId,
      fieldWorkerId: body.fieldWorkerId,
      assignedBy: user.id,
      assignmentType: body.assignmentType,
      grantConsent: body.grantConsent,
      consentPurpose: body.consentPurpose,
    })
    res.status(201).json({
      id: assignment.id,
      individualId: assignment.individualId,
      fieldWorkerId: assignment.fieldWorkerId,
      assignmentType: assignment.assignmentType,
      status: assignment.status,
      assignedAt: assignment.assignedAt.toISOString(),
    })
  } catch (error) {
    next(error)
  }
}

export async function reassignFamily(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = reassignIndividualSchema.parse(req.body)
    const assignment = await service.reassignFamily({
      individualId: body.individualId,
      fieldWorkerId: body.fieldWorkerId,
      assignedBy: user.id,
      grantConsent: body.grantConsent,
    })
    res.status(201).json({
      id: assignment.id,
      individualId: assignment.individualId,
      fieldWorkerId: assignment.fieldWorkerId,
      assignmentType: assignment.assignmentType,
      status: assignment.status,
      assignedAt: assignment.assignedAt.toISOString(),
    })
  } catch (error) {
    next(error)
  }
}

export async function listAssignments(req: Request, res: Response, next: NextFunction) {
  try {
    requireUser(req)
    const query = assignmentListQuerySchema.parse(req.query)
    res.json({ items: await service.listAssignments(query) })
  } catch (error) {
    next(error)
  }
}

export async function searchFamilies(req: Request, res: Response, next: NextFunction) {
  try {
    requireUser(req)
    const query = individualSearchQuerySchema.parse(req.query)
    res.json({ items: await service.searchIndividualsForAdmin(query) })
  } catch (error) {
    next(error)
  }
}

export async function listWorkers(req: Request, res: Response, next: NextFunction) {
  try {
    requireUser(req)
    res.json({ items: await service.listFieldWorkersForAdmin() })
  } catch (error) {
    next(error)
  }
}

export async function suggestWorkers(req: Request, res: Response, next: NextFunction) {
  try {
    requireUser(req)
    const individualId = String(req.params.individualId)
    res.json(await service.suggestWorkersForIndividual(individualId))
  } catch (error) {
    next(error)
  }
}

export async function listServiceAreas(req: Request, res: Response, next: NextFunction) {
  try {
    requireUser(req)
    const fieldWorkerId = String(req.params.fieldWorkerId)
    res.json({ items: await service.listServiceAreas(fieldWorkerId) })
  } catch (error) {
    next(error)
  }
}

export async function createServiceArea(req: Request, res: Response, next: NextFunction) {
  try {
    requireUser(req)
    const body = serviceAreaSchema.parse(req.body)
    res.status(201).json(await service.upsertServiceArea(body))
  } catch (error) {
    next(error)
  }
}

export async function removeServiceArea(req: Request, res: Response, next: NextFunction) {
  try {
    requireUser(req)
    res.json(await service.deleteServiceArea(String(req.params.areaId)))
  } catch (error) {
    next(error)
  }
}

export async function myFieldWorker(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const individualId = String(req.params.individualId)
    if (user.id !== individualId) {
      throw new AppError('forbidden', 'You can only view your own field worker assignment.', 403)
    }
    res.json(await service.getIndividualFieldWorkerView(individualId))
  } catch (error) {
    next(error)
  }
}

export async function requestAssistance(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const individualId = String(req.params.individualId)
    if (user.id !== individualId) {
      throw new AppError('forbidden', 'You can only request assistance for your own family.', 403)
    }
    res.status(201).json(await service.requestAssistance(individualId))
  } catch (error) {
    next(error)
  }
}

export async function requestReassignment(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const individualId = String(req.params.individualId)
    if (user.id !== individualId) {
      throw new AppError('forbidden', 'You can only request reassignment for your own family.', 403)
    }
    const body = reassignmentRequestSchema.parse(req.body ?? {})
    res.status(201).json(await service.requestReassignment(individualId, body.reason))
  } catch (error) {
    next(error)
  }
}
