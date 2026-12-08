import type { NextFunction, Request, Response } from 'express'
import * as authService from './auth.service.js'

export async function requestOtp(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await authService.requestOtp(req.body))
  } catch (error) {
    next(error)
  }
}

export async function verifyOtp(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await authService.verifyOtp(req.body))
  } catch (error) {
    next(error)
  }
}

export async function registerFamily(req: Request, res: Response, next: NextFunction) {
  try {
    res.status(201).json(await authService.registerFamily(req.body))
  } catch (error) {
    next(error)
  }
}

export async function familyLogin(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await authService.familyLogin(req.body))
  } catch (error) {
    next(error)
  }
}

export async function fieldWorkerLogin(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await authService.fieldWorkerLogin(req.body))
  } catch (error) {
    next(error)
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await authService.logout(req.user!))
  } catch (error) {
    next(error)
  }
}
