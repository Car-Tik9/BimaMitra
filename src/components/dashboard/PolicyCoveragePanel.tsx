import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import { CoverageCard } from '@/components/coverage/CoverageCard'
import { SomethingHappenedCta } from '@/components/coverage/SomethingHappenedCta'
import { EmptyPoliciesState } from '@/components/dashboard/EmptyPoliciesState'
import { PolicyInsuranceType } from '@/components/policies'
import { schemeService } from '@/coverage/SchemeService'
import type { Scheme } from '@/coverage/types'
import { fill } from '@/auth/text'
import { useLanguage } from '@/i18n/LanguageProvider'
import { formatUploadDate, policyService } from '@/policies/PolicyService'
import type { InsuranceType, PolicyDocument } from '@/policies/types'

type PolicyCoveragePanelProps = {
  policies: PolicyDocument[]
  loading: boolean
  error: string | null
  onAdd: () => void
  onDeleted: (id: string) => void
}

export function PolicyCoveragePanel({
  policies,
  loading,
  error,
  onAdd,
  onDeleted,
}: PolicyCoveragePanelProps) {
  const { messages, locale } = useLanguage()
  const dash = messages.dashboard
  const copy = messages.coverage
  const form = messages.policyForm
  const [schemesByType, setSchemesByType] = useState<Partial<Record<InsuranceType, Scheme>>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const confirmed = useMemo(
    () => policies.filter((policy) => policy.status === 'CONFIRMED'),
    [policies],
  )
  const drafts = useMemo(
    () => policies.filter((policy) => policy.status === 'DRAFT'),
    [policies],
  )

  useEffect(() => {
    let active = true
    void schemeService.list().then((result) => {
      if (!active || !result.ok) return
      const map: Partial<Record<InsuranceType, Scheme>> = {}
      for (const scheme of result.value) map[scheme.insuranceType] = scheme
      setSchemesByType(map)
    })
    return () => {
      active = false
    }
  }, [])

  async function onDelete(policy: PolicyDocument) {
    if (!window.confirm(dash.deleteConfirm)) return
    setActionError(null)
    setBusyId(policy.id)
    const result = await policyService.remove(policy.id)
    setBusyId(null)
    if (!result.ok) {
      setActionError(dash.loadError)
      return
    }
    onDeleted(policy.id)
  }

  if (loading) return <p className="text-base text-muted">{dash.loading}</p>
  if (error) {
    return (
      <p role="alert" className="text-base font-semibold text-saffron">
        {error}
      </p>
    )
  }
  if (!policies.length) {
    return (
      <EmptyPoliciesState
        title={dash.emptyTitle}
        body={dash.emptyBody}
        actionLabel={dash.addFirstPolicy}
        onAdd={onAdd}
      />
    )
  }

  return (
    <div className="space-y-5">
      <p className="text-base leading-relaxed text-muted">{copy.help}</p>
      <SomethingHappenedCta />
      {actionError ? (
        <p role="alert" className="text-base font-semibold text-saffron">
          {actionError}
        </p>
      ) : null}

      {confirmed.length ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {confirmed.map((policy) => (
            <li key={policy.id}>
              <CoverageCard
                policy={policy}
                scheme={schemesByType[policy.insuranceType] ?? null}
                busy={busyId === policy.id}
                onDelete={() => void onDelete(policy)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-control border border-dashed border-line bg-indigo-light/70 px-4 py-5 text-base text-muted">
          {copy.emptyBody}
        </p>
      )}

      {drafts.length ? (
        <div className="space-y-3">
          <h3 className="text-lg font-bold text-ink">{copy.draftsTitle}</h3>
          <ul className="grid gap-3">
            {drafts.map((policy) => {
              const busy = busyId === policy.id
              const title =
                policy.policyNumber ||
                policy.insurerName ||
                policy.originalFilename ||
                form.untitled
              return (
                <li
                  key={policy.id}
                  className="rounded-control border border-line bg-white px-4 py-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <PolicyInsuranceType type={policy.insuranceType} context="card" size="sm" />
                      <p className="truncate text-base font-bold text-ink">{title}</p>
                      <p className="text-sm font-semibold text-saffron">{form.statusDraft}</p>
                      <p className="text-sm text-muted">
                        {fill(dash.uploadedOn, {
                          date: formatUploadDate(policy.updatedAt || policy.createdAt, locale),
                        })}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/individual/policies/${policy.id}/edit`}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-control border border-line bg-indigo-light px-3 text-sm font-bold text-indigo"
                      >
                        <Pencil className="h-4 w-4" aria-hidden />
                        {form.edit}
                      </Link>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onDelete(policy)}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-white px-3 text-sm font-bold text-ink disabled:opacity-60"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                        {dash.deletePolicy}
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
