import { config as loadEnv } from 'dotenv'
import { z } from 'zod'

loadEnv()

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    JWT_ISSUER: z.string().default('bimamitra'),
    JWT_ACCESS_MINUTES: z.coerce.number().int().positive().default(480),
    JWT_REGISTRATION_MINUTES: z.coerce.number().int().positive().default(15),
    OTP_TTL_SECONDS: z.coerce.number().int().positive().default(300),
    OTP_PROVIDER: z.enum(['mock', 'external']).optional(),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),
    STORAGE_DRIVER: z.enum(['local', 'r2']).optional(),
    LOCAL_STORAGE_DIR: z.string().default('storage'),
    R2_ACCOUNT_ID: z.string().optional(),
    R2_ACCESS_KEY_ID: z.string().optional(),
    R2_SECRET_ACCESS_KEY: z.string().optional(),
    R2_BUCKET_NAME: z.string().optional(),
    R2_ENDPOINT: z.string().url().optional(),
    POLICY_MAX_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
    COVERAGE_ENDING_SOON_DAYS: z.coerce.number().int().positive().default(30),
    INDIVIDUAL_CONSENT_DAYS: z.coerce.number().int().positive().default(7),
  })
  .superRefine((value, ctx) => {
    const provider = value.OTP_PROVIDER ?? (value.NODE_ENV === 'production' ? 'external' : 'mock')
    if (value.NODE_ENV === 'production' && provider === 'mock') {
      ctx.addIssue({
        code: 'custom',
        message: 'Mock OTP is not allowed when NODE_ENV=production',
        path: ['OTP_PROVIDER'],
      })
    }

    const driver = value.STORAGE_DRIVER ?? (value.NODE_ENV === 'production' ? 'r2' : 'local')
    if (driver === 'r2') {
      for (const key of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME'] as const) {
        if (!value[key]) {
          ctx.addIssue({
            code: 'custom',
            message: `${key} is required when STORAGE_DRIVER=r2`,
            path: [key],
          })
        }
      }
    }
  })

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  console.error(parsed.error.flatten().fieldErrors)
  throw new Error('Invalid server environment configuration')
}

const data = parsed.data

export const env = {
  ...data,
  otpProvider: data.OTP_PROVIDER ?? (data.NODE_ENV === 'production' ? 'external' : 'mock'),
  storageDriver: data.STORAGE_DRIVER ?? (data.NODE_ENV === 'production' ? 'r2' : 'local'),
  corsOrigins: data.CORS_ORIGINS.split(',').map((item) => item.trim()).filter(Boolean),
  isDev: data.NODE_ENV === 'development',
  isTest: data.NODE_ENV === 'test',
  isProd: data.NODE_ENV === 'production',
}
