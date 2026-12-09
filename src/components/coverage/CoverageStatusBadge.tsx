import { fill } from '@/auth/text'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import type { CoverageStatus } from '@/coverage/types'

const TONE: Record<CoverageStatus['kind'], string> = {
  active: 'bg-success/10 text-success border-success/25',
  endingSoon: 'bg-[#FFF1D6] text-[#9A6700] border-[#F5D48A]',
  expired: 'bg-[#FDE8E8] text-[#B42318] border-[#F3B4B4]',
  unknown: 'bg-[#EEF1EE] text-muted border-line',
  inactive: 'bg-[#EEF1EE] text-muted border-line',
}

export function CoverageStatusBadge({ status, className }: { status: CoverageStatus; className?: string }) {
  const { messages } = useLanguage()
  const copy = messages.coverage.status

  let label = copy.unknown
  if (status.kind === 'active') label = copy.active
  else if (status.kind === 'expired') label = copy.expired
  else if (status.kind === 'inactive') label = copy.inactive
  else if (status.kind === 'endingSoon') {
    label =
      status.daysRemaining == null
        ? copy.endingSoon
        : status.daysRemaining === 0
          ? copy.endsToday
          : fill(copy.endsInDays, { days: String(status.daysRemaining) })
  }

  return (
    <span
      className={cn(
        'inline-flex min-h-8 items-center rounded-full border px-3 text-sm font-bold',
        TONE[status.kind],
        className,
      )}
    >
      {label}
    </span>
  )
}
