import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fill } from '@/auth/text'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { ClaimPreparationCard } from '@/components/claims/ClaimPreparationCard'
import { PageContainer } from '@/components/PageContainer'
import { claimService } from '@/claims/ClaimService'
import { claimLabels } from '@/claims/labels'
import { sortClaimPreparations } from '@/claims/sortClaimPreparations'
import type { ClaimPreparation } from '@/fieldWorker/types'
import { useLanguage } from '@/i18n/LanguageProvider'

const STATUS_FILTERS = [
  'DRAFT',
  'IN_PROGRESS',
  'DOCUMENTS_PENDING',
  'READY_FOR_INDIVIDUAL_REVIEW',
  'READY_FOR_EXTERNAL_SUBMISSION',
  'CLOSED',
] as const

export function ClaimsListPage() {
  return (
    <RoleGuard role="individual">
      <ClaimsList />
    </RoleGuard>
  )
}

function ClaimsList() {
  const { messages, locale } = useLanguage()
  const copy = messages.assistance
  const fw = messages.fieldWorker
  const [items, setItems] = useState<ClaimPreparation[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let active = true
    void claimService.list().then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) {
        setError(('message' in result && result.message) || fw.loadError)
        return
      }
      setItems(result.value.items)
    })
    return () => {
      active = false
    }
  }, [fw.loadError])

  const filtered = useMemo(() => {
    const sorted = sortClaimPreparations(items)
    const needle = query.trim().toLowerCase()
    return sorted.filter((item) => {
      if (status && item.preparationStatus !== status) return false
      if (!needle) return true
      const haystack = [
        item.claimReference,
        claimLabels.incident(item.incidentType, locale),
        item.policy?.insurerName,
        item.policy?.policyNumberMasked,
        item.fieldWorker?.fullName,
        claimLabels.preparation(item.preparationStatus, locale),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [items, locale, query, status])

  return (
    <section className="pb-14 sm:pb-20">
      <div className="bm-banner border-b border-line/80">
        <PageContainer>
          <div className="flex flex-col gap-5 py-8 sm:flex-row sm:items-end sm:justify-between sm:py-10">
            <div className="max-w-2xl">
              <Link
                to="/individual/dashboard?section=claims"
                className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-indigo transition hover:text-indigo-secondary"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
                {copy.backToDashboard}
              </Link>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                {copy.claimsListTitle}
              </h1>
              <p className="mt-2 text-base text-muted">{copy.claimsSubtitle}</p>
              <p className="mt-2 text-sm font-semibold text-indigo">
                {fill(copy.claimsTotal, { count: String(items.length) })}
              </p>
            </div>
            <Link
              to="/individual/claims/new"
              className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-control bg-amber px-5 text-base font-bold text-ink shadow-soft transition hover:bg-amber/90 sm:w-auto"
            >
              <Plus className="h-5 w-5" aria-hidden />
              {fw.prepareClaim}
            </Link>
          </div>
        </PageContainer>
      </div>

      <PageContainer className="pt-6 sm:pt-8">
        <div className="flex flex-col gap-3 rounded-[1.25rem] border border-line bg-white p-4 shadow-card sm:flex-row sm:items-end sm:p-5">
          <label className="min-w-0 flex-1">
            <span className="mb-1.5 block text-sm font-semibold text-ink">{copy.searchClaims}</span>
            <span className="relative block">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={copy.searchClaims}
                className="min-h-11 w-full rounded-control border border-line bg-white py-2 pr-3 pl-10 text-base text-ink outline-none transition focus:border-indigo-secondary"
              />
            </span>
          </label>
          <label className="sm:w-56">
            <span className="mb-1.5 block text-sm font-semibold text-ink">{copy.filterStatus}</span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="min-h-11 w-full rounded-control border border-line bg-white px-3 text-base text-ink outline-none transition focus:border-indigo-secondary"
            >
              <option value="">{copy.filterAllStatuses}</option>
              {STATUS_FILTERS.map((code) => (
                <option key={code} value={code}>
                  {claimLabels.preparation(code, locale)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loading ? <p className="mt-6 text-base text-muted">{messages.dashboard.loading}</p> : null}
        {error ? (
          <p role="alert" className="mt-6 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        {!loading && !error && filtered.length === 0 ? (
          <p className="mt-6 text-base text-muted">
            {items.length === 0 ? messages.dashboard.claimsEmpty : copy.claimsListEmpty}
          </p>
        ) : null}

        {!loading && !error && filtered.length > 0 ? (
          <ul className="mt-6 grid gap-3 lg:grid-cols-2">
            {filtered.map((item) => (
              <li key={item.id}>
                <ClaimPreparationCard claim={item} to={`/individual/claims/${item.id}`} />
              </li>
            ))}
          </ul>
        ) : null}
      </PageContainer>
    </section>
  )
}
