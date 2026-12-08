import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../../lib/errors.js'
import { grantConsent, revokeConsent } from './access.service.js'
import * as assisted from './assisted-registration.service.js'
import * as service from './field-worker.service.js'
import {
  assistedAccessStartSchema,
  assistedAccessVerifySchema,
  assistedRegisterStartSchema,
  assistedRegisterVerifySchema,
  assistanceCreateSchema,
  assistanceUpdateSchema,
  checkFamilyMobileSchema,
  consentGrantSchema,
  familiesQuerySchema,
  followUpCreateSchema,
  followUpUpdateSchema,
} from './field-worker.schemas.js'

function requireUser(req: Request) {
  if (!req.user) throw new AppError('unauthorized', 'Please sign in again.', 401)
  return req.user
}

export async function dashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json(await service.getDashboard(user.id))
  } catch (error) {
    next(error)
  }
}

export async function families(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const query = familiesQuerySchema.parse(req.query)
    res.json({ items: await service.listFamilies(user.id, query) })
  } catch (error) {
    next(error)
  }
}

export async function checkFamilyMobile(req: Request, res: Response, next: NextFunction) {
  try {
    requireUser(req)
    const body = checkFamilyMobileSchema.parse(req.body)
    res.json(await assisted.checkFamilyMobile(body.mobile))
  } catch (error) {
    next(error)
  }
}

export async function startAssistedRegistration(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = assistedRegisterStartSchema.parse(req.body)
    res.status(201).json(
      await assisted.startAssistedRegistration({
        fieldWorkerId: user.id,
        ...body,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function verifyAssistedRegistration(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = assistedRegisterVerifySchema.parse(req.body)
    res.status(201).json(
      await assisted.verifyAssistedRegistration({
        fieldWorkerId: user.id,
        challengeId: body.challengeId,
        otp: body.otp,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function startAssistedAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = assistedAccessStartSchema.parse(req.body)
    res.status(201).json(
      await assisted.startAssistedAccessRequest({
        fieldWorkerId: user.id,
        mobile: body.mobile,
        consentPurpose: body.consentPurpose,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function verifyAssistedAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = assistedAccessVerifySchema.parse(req.body)
    res.json(
      await assisted.verifyAssistedAccessRequest({
        fieldWorkerId: user.id,
        challengeId: body.challengeId,
        otp: body.otp,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function familyProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json(await service.getFamilyProfile(user.id, String(req.params.familyId)))
  } catch (error) {
    next(error)
  }
}

export async function createAssistance(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = assistanceCreateSchema.parse(req.body)
    const session = await service.createAssistanceSession({
      fieldWorkerId: user.id,
      familyId: body.familyId,
      assistanceType: body.assistanceType,
      notes: body.notes,
    })
    res.status(201).json(session)
  } catch (error) {
    next(error)
  }
}

export async function listAssistance(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json({ items: await service.listAssistanceSessions(user.id) })
  } catch (error) {
    next(error)
  }
}

export async function getAssistance(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json(await service.getAssistanceSession(user.id, String(req.params.id)))
  } catch (error) {
    next(error)
  }
}

export async function updateAssistance(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = assistanceUpdateSchema.parse(req.body)
    res.json(
      await service.updateAssistanceSession({
        fieldWorkerId: user.id,
        sessionId: String(req.params.id),
        status: body.status,
        notes: body.notes,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function createFollowUp(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = followUpCreateSchema.parse(req.body)
    const item = await service.createFollowUp({
      fieldWorkerId: user.id,
      familyId: body.familyId,
      assistanceSessionId: body.assistanceSessionId,
      description: body.description,
      dueDate: body.dueDate,
      priority: body.priority,
    })
    res.status(201).json(item)
  } catch (error) {
    next(error)
  }
}

export async function listFollowUps(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const status = typeof req.query.status === 'string' ? req.query.status : undefined
    res.json({
      items: await service.listFollowUps(
        user.id,
        status as 'PENDING' | 'COMPLETED' | 'CANCELLED' | undefined,
      ),
    })
  } catch (error) {
    next(error)
  }
}

export async function updateFollowUp(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const body = followUpUpdateSchema.parse(req.body)
    res.json(
      await service.updateFollowUp({
        fieldWorkerId: user.id,
        followUpId: String(req.params.id),
        ...body,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export async function listConsents(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const familyId = String(req.params.familyId)
    if (user.id !== familyId) {
      throw new AppError('forbidden', 'Only the family can view their consent records.', 403)
    }
    res.json({
      items: await service.listFamilyConsents(familyId),
      assignedWorkers: await service.listAssignedWorkersForFamily(familyId),
    })
  } catch (error) {
    next(error)
  }
}

export async function grantFamilyConsent(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const familyId = String(req.params.familyId)
    if (user.id !== familyId || user.role !== 'FAMILY') {
      throw new AppError('forbidden', 'Only the family can grant consent.', 403)
    }
    const body = consentGrantSchema.parse(req.body)
    const consent = await grantConsent({
      familyId,
      fieldWorkerId: body.fieldWorkerId,
      consentPurpose: body.consentPurpose,
    })
    res.status(201).json(consent)
  } catch (error) {
    next(error)
  }
}

export async function revokeFamilyConsent(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const familyId = String(req.params.familyId)
    if (user.id !== familyId || user.role !== 'FAMILY') {
      throw new AppError('forbidden', 'Only the family can revoke consent.', 403)
    }
    res.json(await revokeConsent({ familyId, consentId: String(req.params.consentId) }))
  } catch (error) {
    next(error)
  }
}
