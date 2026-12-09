import { useEffect, useId, useMemo, useState } from 'react'
import { ArrowRight, Building2, ExternalLink, HeartHandshake, Info, Mail, MapPin, Phone, Search, Users, X } from 'lucide-react'
import { ngoService } from '@/ngos/NgoService'
import type { NgoRecommendation, NgoRecommendationsResponse, NgoVerificationStatus } from '@/ngos/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

type PanelMode = 'ngos' | 'schemes' | null
type VerificationFilter = 'ALL' | NgoVerificationStatus

function verificationClass(status: NgoVerificationStatus) {
  if (status === 'VERIFIED') return 'border-success/25 bg-success/10 text-success'
  if (status === 'PARTIALLY_VERIFIED') return 'border-warning/30 bg-warning/10 text-warning'
  return 'border-line bg-white text-muted'
}

function DetailCard({
  item,
  mode,
  labels,
}: {
  item: NgoRecommendation
  mode: 'ngos' | 'schemes'
  labels: {
    verification: Record<NgoVerificationStatus, string>
    location: string
    whyRecommended: string
    eligibility: string
    officialSource: string
    confirmEligibility: string
    call: string
    email: string
    website: string
  }
}) {
  return (
    <li className="rounded-[1.1rem] border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-base font-bold text-ink">{item.name}</p>
        {mode === 'ngos' ? (
          <span
            className={cn(
              'inline-flex min-h-8 shrink-0 items-center rounded-full border px-3 text-xs font-bold',
              verificationClass(item.verificationStatus),
            )}
          >
            {labels.verification[item.verificationStatus]}
          </span>
        ) : null}
      </div>

      {item.shortDescription ? <p className="mt-2 text-sm leading-relaxed text-muted">{item.shortDescription}</p> : null}

      {item.serviceTags.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {item.serviceTags.map((tag) => (
            <span
              key={tag}
              className={cn(
                'inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-semibold',
                mode === 'ngos'
                  ? 'border-indigo-secondary/25 bg-indigo-light text-indigo'
                  : 'border-amber/40 bg-amber/15 text-warning',
              )}
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      {mode === 'ngos' && item.locationLabel ? (
        <p className="mt-3 text-sm text-muted">
          <span className="font-semibold text-ink">{labels.location}: </span>
          {item.locationLabel}
        </p>
      ) : null}

      {mode === 'ngos' && item.whyRecommended ? (
        <p className="mt-1 text-sm text-muted">
          <span className="font-semibold text-ink">{labels.whyRecommended}: </span>
          {item.whyRecommended}
        </p>
      ) : null}

      {mode === 'schemes' && item.whoCanUse ? (
        <p className="mt-3 text-sm text-muted">
          <span className="font-semibold text-ink">{labels.eligibility}: </span>
          {item.whoCanUse}
        </p>
      ) : null}

      {mode === 'schemes' ? (
        <p className="mt-2 text-sm font-semibold text-warning">{labels.confirmEligibility}</p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {item.mobile ? (
          <a
            href={`tel:${item.mobile}`}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-control px-4 text-sm font-bold',
              mode === 'ngos' ? 'bg-indigo text-white' : 'bg-amber text-ink',
            )}
          >
            <Phone className="h-4 w-4" aria-hidden />
            {labels.call}
          </a>
        ) : null}
        {item.email ? (
          <a
            href={`mailto:${item.email}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-white px-4 text-sm font-bold text-ink"
          >
            <Mail className="h-4 w-4" aria-hidden />
            {labels.email}
          </a>
        ) : null}
        {item.website || item.applicationUrl || item.sourceUrl ? (
          <a
            href={item.website || item.applicationUrl || item.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-white px-4 text-sm font-bold text-ink"
          >
            <ExternalLink className="h-4 w-4" aria-hidden />
            {mode === 'schemes' ? labels.officialSource : labels.website}
          </a>
        ) : null}
      </div>
    </li>
  )
}

function SupportDrawer({
  open,
  mode,
  title,
  subtitle,
  items,
  onClose,
  labels,
  searchPlaceholder,
  filterAll,
  empty,
}: {
  open: boolean
  mode: 'ngos' | 'schemes'
  title: string
  subtitle: string
  items: NgoRecommendation[]
  onClose: () => void
  labels: {
    verification: Record<NgoVerificationStatus, string>
    location: string
    whyRecommended: string
    eligibility: string
    officialSource: string
    confirmEligibility: string
    call: string
    email: string
    website: string
    close: string
  }
  searchPlaceholder: string
  filterAll: string
  empty: string
}) {
  const titleId = useId()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<VerificationFilter>('ALL')

  useEffect(() => {
    if (!open) {
      setQuery('')
      setFilter('ALL')
      return
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      if (mode === 'ngos' && filter !== 'ALL' && item.verificationStatus !== filter) return false
      if (!needle) return true
      const haystack = [
        item.name,
        item.shortDescription,
        item.description,
        item.category,
        item.locationLabel,
        ...item.services,
        ...item.serviceTags,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [filter, items, mode, query])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end" role="presentation">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label={labels.close} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[92vh] w-full flex-col rounded-t-[1.5rem] bg-background shadow-soft sm:ml-auto sm:h-full sm:max-h-none sm:w-full sm:max-w-xl sm:rounded-none"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
          <div>
            <h3 id={titleId} className="text-xl font-bold text-ink">
              {title}
            </h3>
            <p className="mt-1 text-sm text-muted">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-line bg-white text-ink"
            aria-label={labels.close}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="space-y-3 border-b border-line px-4 py-3 sm:px-5">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="min-h-11 w-full rounded-control border border-line bg-white pl-10 pr-3 text-sm text-ink"
            />
          </label>
          {mode === 'ngos' ? (
            <div className="flex flex-wrap gap-2">
              {(['ALL', 'VERIFIED', 'PARTIALLY_VERIFIED', 'UNVERIFIED'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFilter(option)}
                  className={cn(
                    'min-h-10 rounded-full border px-3 text-xs font-bold',
                    filter === option ? 'border-indigo bg-indigo text-white' : 'border-line bg-white text-ink',
                  )}
                >
                  {option === 'ALL' ? filterAll : labels.verification[option]}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {filtered.length === 0 ? (
            <p className="text-base text-muted">{empty}</p>
          ) : (
            <ul className="space-y-3">
              {filtered.map((item) => (
                <DetailCard key={item.id} item={item} mode={mode} labels={labels} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function PreviewChip({
  item,
  verification,
  showLocation,
}: {
  item: NgoRecommendation
  verification: Record<NgoVerificationStatus, string>
  showLocation?: boolean
}) {
  return (
    <div className="mt-4 rounded-[1rem] border border-white/70 bg-white/90 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm font-bold text-ink">{item.name}</p>
        {item.type === 'NGO' ? (
          <span
            className={cn(
              'inline-flex min-h-7 items-center rounded-full border px-2.5 text-[11px] font-bold',
              verificationClass(item.verificationStatus),
            )}
          >
            {verification[item.verificationStatus]}
          </span>
        ) : null}
      </div>
      {item.shortDescription ? <p className="mt-1 line-clamp-2 text-sm text-muted">{item.shortDescription}</p> : null}
      {item.serviceTags.length ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {item.serviceTags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className={cn(
                'inline-flex min-h-7 items-center rounded-full border px-2.5 text-[11px] font-semibold',
                item.type === 'NGO'
                  ? 'border-indigo-secondary/25 bg-indigo-light text-indigo'
                  : 'border-amber/40 bg-amber/15 text-warning',
              )}
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}
      {showLocation && item.locationLabel ? (
        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo" aria-hidden />
          {item.locationLabel}
        </p>
      ) : null}
    </div>
  )
}

export function NgoRecommendationsPanel({
  claimType,
  individualId,
}: {
  claimType: string
  individualId?: string
}) {
  const { messages } = useLanguage()
  const copy = messages.ngos
  const [data, setData] = useState<NgoRecommendationsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [panel, setPanel] = useState<PanelMode>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    void ngoService.recommendations(claimType, individualId).then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) {
        setError(result.message || copy.loadError)
        setData(null)
        return
      }
      setData(result.value)
    })
    return () => {
      active = false
    }
  }, [claimType, individualId, copy.loadError])

  const ngos = data?.ngos ?? data?.recommendations ?? []
  const schemes = data?.governmentSchemes ?? []
  const topNgo = ngos[0] ?? null
  const topScheme = schemes[0] ?? null

  const drawerLabels = useMemo(
    () => ({
      verification: copy.verification,
      location: copy.location,
      whyRecommended: copy.whyRecommended,
      eligibility: copy.eligibility,
      officialSource: copy.officialSource,
      confirmEligibility: copy.confirmEligibility,
      call: copy.call,
      email: copy.email,
      website: copy.website,
      close: copy.close,
    }),
    [copy],
  )

  return (
    <section className="min-w-0 rounded-[1.25rem] border border-line bg-white p-4 shadow-soft sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-indigo-light text-indigo">
          <HeartHandshake className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-ink">{copy.sectionTitle}</h2>
          <p className="mt-1 text-sm text-muted">{copy.sectionSubtitle}</p>
        </div>
      </div>

      {loading ? <p className="mt-4 text-base text-muted">{copy.loading}</p> : null}
      {error ? (
        <p role="alert" className="mt-4 text-base font-semibold text-error">
          {error}
        </p>
      ) : null}

      {!loading && !error ? (
        <div className="mt-4 grid grid-cols-1 gap-4 max-[899px]:min-[640px]:grid-cols-2">
          <article className="flex min-w-0 flex-col rounded-[1.25rem] border border-indigo-secondary/25 bg-indigo-light p-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-indigo">
                <Users className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-ink">{copy.ngoCardTitle}</h3>
                  <span className="inline-flex min-h-7 items-center rounded-full bg-white px-2.5 text-xs font-bold text-indigo">
                    {copy.countLabel.replace('{count}', String(ngos.length))}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{copy.ngoCardBody}</p>
              </div>
            </div>

            {topNgo ? (
              <PreviewChip item={topNgo} verification={copy.verification} showLocation />
            ) : (
              <p className="mt-4 text-sm text-muted">{copy.ngoEmpty}</p>
            )}

            <button
              type="button"
              disabled={ngos.length === 0}
              onClick={() => setPanel('ngos')}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-indigo px-4 text-sm font-bold text-white disabled:opacity-50"
            >
              {copy.viewNgos}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </article>

          <article className="flex min-w-0 flex-col rounded-[1.25rem] border border-amber/40 bg-amber/15 p-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-amber">
                <Building2 className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-ink">{copy.schemesCardTitle}</h3>
                  <span className="inline-flex min-h-7 items-center rounded-full bg-white px-2.5 text-xs font-bold text-warning">
                    {copy.countLabel.replace('{count}', String(schemes.length))}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{copy.schemesCardBody}</p>
              </div>
            </div>

            {topScheme ? <PreviewChip item={topScheme} verification={copy.verification} /> : (
              <p className="mt-4 text-sm text-muted">{copy.schemesEmpty}</p>
            )}

            <button
              type="button"
              disabled={schemes.length === 0}
              onClick={() => setPanel('schemes')}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border border-amber bg-white px-4 text-sm font-bold text-warning disabled:opacity-50"
            >
              {copy.exploreSchemes}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </article>
        </div>
      ) : null}

      <p className="mt-4 flex items-start gap-2 rounded-[1rem] border border-indigo-secondary/25 bg-indigo-light px-3 py-2 text-sm font-semibold text-ink">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo" aria-hidden />
        <span>{copy.disclaimer}</span>
      </p>

      <SupportDrawer
        open={panel === 'ngos'}
        mode="ngos"
        title={copy.ngoPanelTitle}
        subtitle={copy.ngoPanelSubtitle}
        items={ngos}
        onClose={() => setPanel(null)}
        labels={drawerLabels}
        searchPlaceholder={copy.searchNgos}
        filterAll={copy.filterAll}
        empty={copy.ngoEmpty}
      />
      <SupportDrawer
        open={panel === 'schemes'}
        mode="schemes"
        title={copy.schemesPanelTitle}
        subtitle={copy.schemesPanelSubtitle}
        items={schemes}
        onClose={() => setPanel(null)}
        labels={drawerLabels}
        searchPlaceholder={copy.searchSchemes}
        filterAll={copy.filterAll}
        empty={copy.schemesEmpty}
      />
    </section>
  )
}
