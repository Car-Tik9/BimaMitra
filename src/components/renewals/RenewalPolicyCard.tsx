import { Link } from 'react-router-dom'
import { getInsuranceTypeVisual } from '@/policies/insuranceTypeVisuals'
import type { InsuranceType } from '@/policies/types'
import { RenewalStatusChip } from '@/components/renewals/RenewalStatusChip'
import type { RenewalCard } from '@/renewals/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import { fill } from '@/auth/text'

export function RenewalPolicyCard({
  item,
  policyLinkPrefix = '/individual/policies',
  showPolicyLink = true,
}: {
  item: RenewalCard
  policyLinkPrefix?: string
  showPolicyLink?: boolean
}) {
  const { messages } = useLanguage()
  const copy = messages.renewals
  const type = item.insuranceType as InsuranceType
  const visual = getInsuranceTypeVisual(type)
  const Icon = visual.icon

  return (
    <li className={cn('rounded-[1.25rem] border border-line p-4 shadow-soft', visual.backgroundClass)}>
      <div className="flex items-start gap-3">
        <span className={cn('grid h-11 w-11 place-items-center rounded-2xl bg-white', visual.foregroundClass)}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-ink">{messages.policyUpload.types[type] ?? item.insuranceType}</p>
          <p className="text-sm text-muted">{item.insurerName || '—'}</p>
          <p className="text-sm text-muted">{item.policyNumberMasked || '—'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RenewalStatusChip status={item.renewalStatus} />
            {item.expiryDate ? (
              <span className="text-sm font-semibold text-ink">
                {copy.expiresOn.replace('{date}', item.expiryDate)}
              </span>
            ) : null}
            {item.daysRemaining != null ? (
              <span className="text-sm text-muted">
                {item.daysRemaining === 0
                  ? copy.expiresToday
                  : fill(copy.daysLeft, { days: String(item.daysRemaining) })}
              </span>
            ) : null}
          </div>
          {showPolicyLink ? (
            <Link
              to={`${policyLinkPrefix}/${item.policyId}`}
              className="mt-3 inline-flex min-h-10 items-center justify-center rounded-control bg-forest px-4 text-sm font-bold text-white"
            >
              {copy.viewPolicy}
            </Link>
          ) : null}
        </div>
      </div>
    </li>
  )
}
