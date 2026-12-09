import { Link } from 'react-router-dom'
import { ArrowRight, Pencil, Trash2 } from 'lucide-react'
import { CoverageStatusBadge } from '@/components/coverage/CoverageStatusBadge'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import { getCoverageStatus, maskPolicyNumber } from '@/coverage/coverageStatus'
import { pickLocalized } from '@/coverage/SchemeService'
import type { Scheme } from '@/coverage/types'
import { getInsuranceTypeVisual } from '@/policies/insuranceTypeVisuals'
import { formatUploadDate } from '@/policies/PolicyService'
import type { PolicyDocument } from '@/policies/types'

type CoverageCardProps = {
  policy: PolicyDocument
  scheme: Scheme | null
  busy?: boolean
  onDelete?: () => void
}

export function CoverageCard({ policy, scheme, busy = false, onDelete }: CoverageCardProps) {
  const { messages, locale } = useLanguage()
  const copy = messages.coverage
  const form = messages.policyForm
  const visual = getInsuranceTypeVisual(policy.insuranceType)
  const Icon = visual.icon
  const status = getCoverageStatus(policy)
  const schemeName = scheme
    ? pickLocalized(scheme.name, locale)
    : messages.policyUpload.types[policy.insuranceType]
  const category = messages.policyUpload.types[policy.insuranceType]
  // "Health Insurance / Health Insurance": when the name is just the type, the insurer says more.
  const subtitle = schemeName === category ? policy.insurerName : category

  return (
    <article className="overflow-hidden rounded-[1.35rem] border border-line bg-white shadow-[0_14px_32px_-24px_rgb(21_35_30_/_0.55)]">
      <div className={cn('px-5 py-5 sm:px-6', visual.backgroundClass)}>
        <div className="flex items-start gap-4">
          <span
            className={cn(
              'grid h-16 w-16 shrink-0 place-items-center rounded-[1.1rem] bg-white/90 shadow-soft',
              visual.foregroundClass,
            )}
            aria-hidden
          >
            <Icon className="h-8 w-8" strokeWidth={2.1} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-bold text-ink">{schemeName}</h3>
            {subtitle ? <p className="mt-1 text-base font-semibold text-muted">{subtitle}</p> : null}
            <div className="mt-3">
              <CoverageStatusBadge status={status} />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap justify-between gap-2 text-base">
          <span className="font-semibold text-muted">{copy.policyNumber}</span>
          <span className="font-bold text-ink">{maskPolicyNumber(policy.policyNumber)}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-base">
          <span className="font-semibold text-muted">{copy.expiryDate}</span>
          <span className="font-bold text-ink">
            {policy.expiryDate ? formatUploadDate(policy.expiryDate, locale) : '—'}
          </span>
        </div>
        <Link
          to={`/individual/coverage/${policy.id}`}
          className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-forest px-4 text-base font-bold text-white"
        >
          {copy.viewCoverage}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/individual/policies/${policy.id}/edit`}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-control border border-line bg-ivory px-3 text-sm font-bold text-forest"
          >
            <Pencil className="h-4 w-4" aria-hidden />
            {form.edit}
          </Link>
          {onDelete ? (
            <button
              type="button"
              disabled={busy}
              onClick={onDelete}
              className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-line bg-white px-3 text-sm font-bold text-ink disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {messages.dashboard.deletePolicy}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  )
}
