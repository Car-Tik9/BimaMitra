import type { OtpPurpose } from '@prisma/client'
import type { IssuedOtp, OtpProvider } from './otp.provider.js'

/** Development/test only. Fixed OTP for local verification. Not exposed in the UI. */
export const FIXED_OTP_CODE = '123456'

export class MockOtpProvider implements OtpProvider {
  async issue(mobile: string, purpose: OtpPurpose): Promise<IssuedOtp> {
    console.info(`[otp] issued for ${mobile} purpose=${purpose}`)
    return { code: FIXED_OTP_CODE, mockDelivery: true }
  }
}
