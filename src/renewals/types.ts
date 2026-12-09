export type RenewalDisplayStatus =
  | 'ACTIVE'
  | 'RENEWAL_APPROACHING'
  | 'EXPIRING_TODAY'
  | 'EXPIRED'
  | 'UNKNOWN'
  | 'INACTIVE'
  | 'NON_RENEWABLE'

export type RenewalCard = {
  policyId: string
  insuranceType: string
  insurerName: string | null
  policyNumberMasked: string | null
  expiryDate: string | null
  daysRemaining: number | null
  renewalStatus: RenewalDisplayStatus
  renewable: boolean
  lifecycleStatus: string
}

export type RenewalListResponse = {
  approachingDays: number
  today: string
  upcoming: RenewalCard[]
  expiringSoon: RenewalCard[]
  expired: RenewalCard[]
  noExpiryInformation: RenewalCard[]
  items: RenewalCard[]
}

export type AppNotification = {
  id: string
  notificationType: string
  title: string
  message: string
  isRead: boolean
  createdAt: string
  readAt: string | null
  policyId: string | null
  claimPreparationId: string | null
  assistanceRequestId: string | null
  policy: {
    id: string
    insuranceType: string
    insurerName: string | null
    policyNumberMasked: string | null
    expiryDate: string | null
  } | null
}
