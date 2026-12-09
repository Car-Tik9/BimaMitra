import { cn } from '@/lib/cn'
import type { RenewalDisplayStatus } from '@/renewals/types'
import { useLanguage } from '@/i18n/LanguageProvider'

const styles: Record<RenewalDisplayStatus, string> = {
  ACTIVE: 'bg-success/10 text-success border-success/25',
  RENEWAL_APPROACHING: 'bg-[#FFF1D6] text-[#9A6700] border-[#F5D48A]',
  EXPIRING_TODAY: 'bg-[#FFF1D6] text-[#9A6700] border-[#F5D48A]',
  EXPIRED: 'bg-[#FDECEC] text-[#B42318] border-[#F3B4B0]',
  UNKNOWN: 'bg-white text-muted border-line',
  INACTIVE: 'bg-white text-muted border-line',
  NON_RENEWABLE: 'bg-white text-muted border-line',
}

export function RenewalStatusChip({ status }: { status: RenewalDisplayStatus }) {
  const { messages } = useLanguage()
  const labels = messages.renewals.status
  return (
    <span className={cn('inline-flex min-h-8 items-center rounded-full border px-3 text-sm font-bold', styles[status])}>
      {labels[status]}
    </span>
  )
}
