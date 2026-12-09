import { useEffect, useMemo, useState } from 'react'
import { FileText, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ClaimPreparationCard } from '@/components/claims/ClaimPreparationCard'
import { claimService } from '@/claims/ClaimService'
import { sortClaimPreparations } from '@/claims/sortClaimPreparations'
import { assistanceService, type AssistanceRequest } from '@/claims/AssistanceService'
import { claimLabels } from '@/claims/labels'
import type { ClaimPreparation } from '@/fieldWorker/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { fill } from '@/auth/text'

const DASHBOARD_LIMIT = 3

export function IndividualClaimsPanel() {
  const { messages, locale } = useLanguage()
  const fw = messages.fieldWorker
  const dash = messages.dashboard
  const copy = messages.assistance
  const [items, setItems] = useState<ClaimPreparation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState<AssistanceRequest[]>([])

  useEffect(() => {
    let active = true
    void Promise.all([claimService.list(), assistanceService.list()]).then(([result, assistance]) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) {
        setError(('message' in result && result.message) || fw.loadError)
        return
      }
      setItems(result.value.items)
      if (assistance.ok) setRequests(assistance.value.items)
    })
    return () => {
      active = false
    }
  }, [fw.loadError])

  const sorted = useMemo(() => sortClaimPreparations(items), [items])
  const preview = sorted.slice(0, DASHBOARD_LIMIT)

  if (loading) {
    return (
      <section className="rounded-[1.25rem] border border-line bg-white p-5 shadow-card sm:p-6">
        <p className="text-base text-muted">{dash.loading}</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="rounded-[1.25rem] border border-line bg-white p-5 shadow-card sm:p-6">
        <p role="alert" className="text-base font-semibold text-saffron">
          {error}
        </p>
      </section>
    )
  }

  return (
    <section className="rounded-[1.25rem] border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-light text-indigo">
            <FileText className="h-5 w-5" aria-hidden strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-ink sm:text-2xl">{copy.myClaimAssistance}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted sm:text-base">{copy.claimsSubtitle}</p>
            <p className="mt-2 text-sm font-semibold text-indigo">
              {items.length === 1 ? copy.claimsTotalOne : fill(copy.claimsTotal, { count: String(items.length) })}
            </p>
          </div>
        </div>
        <Link
          to="/individual/claims/new"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-control bg-amber px-4 text-sm font-bold text-ink shadow-soft transition hover:bg-amber/90"
        >
          <Plus className="h-4 w-4" aria-hidden />
          {fw.prepareClaim}
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="mt-5 text-base leading-relaxed text-muted">{dash.claimsEmpty}</p>
      ) : (
        <>
          <ul className="mt-5 grid gap-3">
            {preview.map((item) => (
              <li key={item.id}>
                <ClaimPreparationCard claim={item} to={`/individual/claims/${item.id}`} />
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Link
              to="/individual/claims"
              className="inline-flex min-h-11 items-center font-bold text-indigo underline decoration-indigo/40 underline-offset-4 transition hover:decoration-indigo"
            >
              {fill(copy.viewAllClaims, { count: String(items.length) })}
            </Link>
          </div>
        </>
      )}

      <section className="mt-6 rounded-[1.1rem] border border-indigo-secondary/15 bg-indigo-light/40 p-4">
        <h3 className="text-base font-bold text-indigo">{copy.linkedRequests}</h3>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold sm:text-sm">
          <span className="rounded-full bg-white px-3 py-1 text-indigo">
            {copy.sent} {requests.filter((item) => item.direction === 'SENT').length}
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-indigo">
            {copy.received} {requests.filter((item) => item.direction === 'RECEIVED').length}
          </span>
          <span className="rounded-full bg-amber-light px-3 py-1 text-ink">
            {copy.pending}{' '}
            {requests.filter((item) => !['COMPLETED', 'CANCELLED'].includes(item.status)).length}
          </span>
          <span className="rounded-full bg-amber-light px-3 py-1 text-ink">
            {copy.unread} {requests.filter((item) => item.pendingAction).length}
          </span>
          <span className="rounded-full bg-success/10 px-3 py-1 text-success">
            {copy.completed} {requests.filter((item) => item.status === 'COMPLETED').length}
          </span>
        </div>
        {requests.length > 0 ? (
          <ul className="mt-3 divide-y divide-line/80">
            {requests.slice(0, 3).map((request) => (
              <li key={request.id} className="py-2.5">
                <Link to={`/individual/assistance/${request.id}`} className="block">
                  <p className="font-semibold text-ink">{request.title}</p>
                  <p className="text-sm text-muted">
                    {request.claimReference} · {claimLabels.assistanceStatus(request.status, locale)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </section>
  )
}
