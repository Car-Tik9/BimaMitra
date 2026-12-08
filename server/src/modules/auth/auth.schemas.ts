import { z } from 'zod'

export const indianMobileSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid Indian mobile number')

export const familyRegistrationDraftSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().min(2).max(80),
  preferredLanguage: z.enum(['EN', 'TE', 'HI']),
})

export const otpRequestSchema = z.object({
  mobile: indianMobileSchema,
  role: z.enum(['FAMILY', 'FIELD_WORKER']),
  workerId: z.string().trim().max(16).optional(),
  registration: familyRegistrationDraftSchema.optional(),
})

export const otpVerifySchema = z.object({
  challengeId: z.string().uuid(),
  otp: z.string().regex(/^\d{6}$/),
})

export const familyRegisterSchema = z.object({
  registrationToken: z.string().min(1),
  fullName: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().min(2).max(80),
  preferredLanguage: z.enum(['EN', 'TE', 'HI']),
})

export const familyLoginSchema = z.object({
  mobile: indianMobileSchema,
})

export const fieldWorkerLoginSchema = z.object({
  mobile: indianMobileSchema,
  workerId: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase().replace(/\s+/g, ''))
    .refine((value) => /^BM-\d{4}$/.test(value), 'Enter a worker ID like BM-1001'),
})
