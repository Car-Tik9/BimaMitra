import { env } from '../../../config/env.js'
import { AppError } from '../../../lib/errors.js'
import { MockOtpProvider } from './mock-otp.provider.js'
import type { OtpProvider } from './otp.provider.js'

export function createOtpProvider(): OtpProvider {
  if (env.otpProvider === 'mock') {
    if (env.isProd) {
      throw new AppError('otp-misconfigured', 'Mock OTP cannot run in production', 500)
    }
    return new MockOtpProvider()
  }

  throw new AppError(
    'otp-misconfigured',
    'No production OTP provider is configured. Set OTP_PROVIDER=mock only in development.',
    500,
  )
}
