import type { NotificationType, ReminderType } from '@prisma/client'

export const REMINDER_OFFSETS: Array<{ type: ReminderType; daysBefore: number; notificationType: NotificationType }> =
  [
    { type: 'THIRTY_DAYS', daysBefore: 30, notificationType: 'RENEWAL_30' },
    { type: 'FIFTEEN_DAYS', daysBefore: 15, notificationType: 'RENEWAL_15' },
    { type: 'SEVEN_DAYS', daysBefore: 7, notificationType: 'RENEWAL_7' },
    { type: 'EXPIRY_DAY', daysBefore: 0, notificationType: 'RENEWAL_EXPIRY' },
  ]

export type RenewalDisplayStatus =
  | 'ACTIVE'
  | 'RENEWAL_APPROACHING'
  | 'EXPIRING_TODAY'
  | 'EXPIRED'
  | 'UNKNOWN'
  | 'INACTIVE'
  | 'NON_RENEWABLE'
