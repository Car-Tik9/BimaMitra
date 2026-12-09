import { formatUploadDate } from '@/policies/PolicyService'
import { Pencil } from 'lucide-react'
import { ClaimTypeIcon } from '@/components/claims/ClaimTypeIcon'
import { claimLabels, type ClaimLabelLanguage } from '@/claims/labels'
import type { ClaimPreparation } from '@/fieldWorker/types'

export function ClaimContextCard({
  claim,
  lang,
  onEditIncident,
}: {
  claim: ClaimPreparation
  lang: ClaimLabelLanguage
  onEditIncident?: () => void
}) {
  return (
    <div className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <ClaimTypeIcon type={claim.incidentType} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-bold text-ink">{claimLabels.incident(claim.incidentType, lang)}</p>
              <p className="text-sm font-semibold text-indigo">{claim.claimReference}</p>
            </div>
            {onEditIncident ? (
              <button
                type="button"
                onClick={onEditIncident}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-line px-3 text-sm font-bold text-ink"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden />
                {lang === 'te' ? 'వివరాలు మార్చండి' : lang === 'hi' ? 'विवरण बदलें' : 'Edit details'}
              </button>
            ) : null}
          </div>
          <div className="mt-2 grid gap-1 text-sm text-muted sm:grid-cols-3">
            <span>{claim.incidentDate ? formatUploadDate(claim.incidentDate, lang) : lang === 'te' ? 'తేదీ ఇవ్వలేదు' : lang === 'hi' ? 'तारीख नहीं दी' : 'Date not added'}</span>
            <span>{claim.policy?.insurerName || (lang === 'te' ? 'పాలసీ జోడించలేదు' : lang === 'hi' ? 'कोई पॉलिसी नहीं जुड़ी' : 'No policy linked')}</span>
            <span className="font-semibold text-success">
              {claimLabels.preparation(claim.preparationStatus, lang)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
