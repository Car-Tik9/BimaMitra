import type { OtpPurpose } from '@prisma/client'

export type IssuedOtp = {
  code: string
  mockDelivery: boolean
}

export interface OtpProvider {
  issue(mobile: string, purpose: OtpPurpose): Promise<IssuedOtp>
}
