import { FileWarning, HandHelping } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ClaimTypeIcon } from '@/components/claims/ClaimTypeIcon'
import { claimPrimaryAction } from '@/claims/sortClaimPreparations'
import { claimLabels } from '@/claims/labels'
import type { ClaimPreparation } from '@/fieldWorker/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { formatUploadDate } from '@/policies/PolicyService'
import { cn } from '@/lib/cn'

type ClaimPreparationCardProps = {
  claim: ClaimPreparation
  to: string
}

export function ClaimPreparationCard({ claim, to }: ClaimPreparationCardProps) {
  const { messages, locale } = useLanguage()
  const copy = messages.assistance
  const action = claimPrimaryAction(claim)
  const actionLabel =
    action === 'continue'
      ? copy.continuePreparation
      : action === 'summary'
        ? copy.viewSummary
        : copy.viewClaimDetails

  const policyLabel = claim.policy
    ? [claim.policy.insurerName, claim.policy.policyNumberMasked].filter(Boolean).join(' · ')
    : copy.noPolicyLinked

  const workerLabel = claim.fieldWorker?.fullName || copy.notAssigned
  const incidentDate = claim.incidentDate
    ? formatUploadDate(claim.incidentDate, locale)
    : copy.incidentDateMissing

  return (
    <article className="rounded-[1.15rem] border border-indigo-secondary/20 bg-white p-4 shadow-card transition hover:border-indigo-secondary/40">
      <div className="flex items-start gap-3">
        <ClaimTypeIcon type={claim.incidentType} className="h-10 w-10 rounded-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-ink">
              {claimLabels.incident(claim.incidentType, locale)}
            </h3>
            <StatusBadge status={claim.preparationStatus} label={claimLabels.preparation(claim.preparationStatus, locale)} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted">
            <span className="font-semibold text-indigo">{claim.claimReference}</span>
            <span aria-hidden className="text-line">
              ·
            </span>
            <span>{incidentDate}</span>
          </p>
        </div>
      </div>

      <dl className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{copy.policyLabel}</dt>
          <dd className="truncate font-medium text-ink">{policyLabel}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{copy.fieldWorkerLabel}</dt>
          <dd className="truncate font-medium text-ink">{workerLabel}</dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-light px-2.5 py-1 text-xs font-semibold text-indigo">
          <FileWarning className="h-3.5 w-3.5" aria-hidden />
          {copy.pendingDocumentsCount.replace('{count}', String(claim.pendingDocumentCount))}
        </span>
        {claim.pendingAssistanceCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-light px-2.5 py-1 text-xs font-semibold text-ink">
            <HandHelping className="h-3.5 w-3.5" aria-hidden />
            {copy.pendingAssistanceCount.replace('{count}', String(claim.pendingAssistanceCount))}
          </span>
        ) : null}
      </div>

      <div className="mt-4">
        <Link
          to={to}
          className={cn(
            'inline-flex min-h-10 items-center justify-center rounded-control px-4 text-sm font-bold transition',
            action === 'continue'
              ? 'bg-amber text-ink hover:bg-amber/90'
              : 'bg-indigo text-white hover:bg-indigo/95',
          )}
        >
          {actionLabel}
        </Link>
      </div>
    </article>
  )
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold',
        status === 'DRAFT' && 'bg-line/70 text-muted',
        (status === 'IN_PROGRESS' || status === 'DOCUMENTS_PENDING') && 'bg-indigo-light text-indigo',
        status === 'READY_FOR_INDIVIDUAL_REVIEW' && 'bg-amber-light text-ink',
        status === 'READY_FOR_EXTERNAL_SUBMISSION' && 'bg-success/15 text-success',
        status === 'CLOSED' && 'bg-line/60 text-muted',
        ![
          'DRAFT',
          'IN_PROGRESS',
          'DOCUMENTS_PENDING',
          'READY_FOR_INDIVIDUAL_REVIEW',
          'READY_FOR_EXTERNAL_SUBMISSION',
          'CLOSED',
        ].includes(status) && 'bg-indigo-light text-indigo',
      )}
    >
      {label}
    </span>
  )
}
