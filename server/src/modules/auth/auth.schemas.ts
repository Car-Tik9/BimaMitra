import { z } from 'zod'

export const indianMobileSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid Indian mobile number')

export const individualRegistrationDraftSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().min(2).max(80),
  preferredLanguage: z.enum(['EN', 'TE', 'HI']),
})

/** Unified login: role is never accepted from the client. */
export const otpRequestSchema = z.object({
  mobile: indianMobileSchema,
  registration: individualRegistrationDraftSchema.optional(),
})

export const otpVerifySchema = z.object({
  challengeId: z.string().uuid(),
  otp: z.string().regex(/^\d{6}$/),
})

export const individualRegisterSchema = z.object({
  registrationToken: z.string().min(1),
  fullName: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().min(2).max(80),
  preferredLanguage: z.enum(['EN', 'TE', 'HI']),
})
