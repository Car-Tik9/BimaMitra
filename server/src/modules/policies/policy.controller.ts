import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../../lib/errors.js'
import * as policyService from './policy.service.js'

function requireUser(req: Request) {
  if (!req.user) {
    throw new AppError('unauthorized', 'Please sign in again.', 401)
  }
  return req.user
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const policy = await policyService.createPolicy({
      userId: user.id,
      body: req.body,
      file: req.file,
    })
    res.status(201).json(policy)
  } catch (error) {
    next(error)
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const policy = await policyService.updatePolicy({
      userId: user.id,
      policyId: String(req.params.id),
      body: req.body,
      file: req.file,
    })
    res.json(policy)
  } catch (error) {
    next(error)
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json({ items: await policyService.listPolicies(user.id) })
  } catch (error) {
    next(error)
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const policy = await policyService.getPolicy(user.id, String(req.params.id))
    res.json(policy)
  } catch (error) {
    next(error)
  }
}

export async function getFile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    const { policy, stream, contentType } = await policyService.getPolicyFile(
      user.id,
      String(req.params.id),
    )
    res.setHeader('Content-Type', contentType)
    res.setHeader('Content-Length', String(policy.fileSize ?? 0))
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${(policy.originalFilename ?? 'policy-document').replace(/"/g, '')}"`,
    )
    res.setHeader('Cache-Control', 'private, no-store')
    stream.pipe(res)
  } catch (error) {
    next(error)
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const user = requireUser(req)
    res.json(await policyService.deletePolicy(user.id, String(req.params.id)))
  } catch (error) {
    next(error)
  }
}
