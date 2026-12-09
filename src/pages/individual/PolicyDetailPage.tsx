import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Eye, Pencil, Trash2 } from 'lucide-react'
import { fill } from '@/auth/text'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PolicyDetailsInsuranceType } from '@/components/policies'
import { PolicyFaq } from '@/components/policies/PolicyFaq'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import { CATEGORY_FIELDS } from '@/policies/form'
import { formatMoney, formatUploadDate, policyService } from '@/policies/PolicyService'
import type { PolicyDocument } from '@/policies/types'

export function PolicyDetailPage() {
  return (
    <RoleGuard role="individual">
      <PolicyDetail />
    </RoleGuard>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-line/70 py-3 last:border-b-0">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="mt-1 text-base font-bold text-ink">{value}</p>
    </div>
  )
}

function PolicyDetail() {
  const { id = '' } = useParams()
  const { messages, locale } = useLanguage()
  const dash = messages.dashboard
  const copy = messages.policyForm
  const navigate = useNavigate()
  const [policy, setPolicy] = useState<PolicyDocument | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    void policyService.get(id).then((result) => {
      if (!active) return
      if (!result.ok) {
        setError(result.message || copy.errors.loadFailed)
        return
      }
      setPolicy(result.value)
    })
    return () => {
      active = false
    }
  }, [id, copy.errors.loadFailed])

  async function onViewDocument() {
    if (!policy?.hasDocument) return
    setBusy(true)
    const result = await policyService.fetchFileBlob(policy.id)
    setBusy(false)
    if (!result.ok) {
      setError(dash.loadError)
      return
    }
    const url = URL.createObjectURL(result.value)
    window.open(url, '_blank', 'noopener,noreferrer')
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  async function onDelete() {
    if (!policy || !window.confirm(dash.deleteConfirm)) return
    setBusy(true)
    const result = await policyService.remove(policy.id)
    setBusy(false)
    if (!result.ok) {
      setError(dash.loadError)
      return
    }
    navigate('/individual/dashboard', { replace: true, state: { policiesRefresh: Date.now() } })
  }

  function categoryLabel(key: string) {
    if (!policy) return key
    const labels = copy.category[policy.insuranceType] as Record<string, string>
    return labels[key] ?? key
  }

  function categoryValue(key: string, value: unknown) {
    if (value == null || value === '') return '—'
    const options = copy.categoryOptions as Record<string, Record<string, string>>
    if (options[key]?.[String(value)]) return options[key][String(value)]
    return String(value)
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <div className="mx-auto max-w-xl">
          <p className="text-lg font-semibold text-forest">{messages.appName}</p>
          <h1 className="mt-2 text-3xl font-bold text-ink sm:text-4xl">{copy.detailsTitle}</h1>

          {error ? (
            <p role="alert" className="mt-4 text-base font-semibold text-saffron">
              {error}
            </p>
          ) : null}

          {!policy && !error ? (
            <p className="mt-6 text-base text-muted">{dash.loading}</p>
          ) : null}

          {policy ? (
            <div className="mt-6 space-y-5">
              <div className="rounded-control border border-line bg-white p-5 shadow-soft">
                <PolicyDetailsInsuranceType type={policy.insuranceType} />
                <p className="mt-3 text-sm font-semibold text-saffron">
                  {policy.status === 'DRAFT' ? copy.statusDraft : copy.statusConfirmed}
                </p>
                <div className="mt-4">
                  <DetailRow label={copy.insurerName} value={policy.insurerName || '—'} />
                  <DetailRow label={copy.policyNumber} value={policy.policyNumber || '—'} />
                  <DetailRow label={copy.policyholderName} value={policy.policyholderName || '—'} />
                  <DetailRow
                    label={copy.startDate}
                    value={policy.startDate ? formatUploadDate(policy.startDate, locale) : '—'}
                  />
                  <DetailRow
                    label={copy.expiryDate}
                    value={policy.expiryDate ? formatUploadDate(policy.expiryDate, locale) : '—'}
                  />
                  <DetailRow label={copy.sumInsured} value={formatMoney(policy.sumInsured, locale)} />
                  <DetailRow label={copy.premiumAmount} value={formatMoney(policy.premiumAmount, locale)} />
                  <DetailRow
                    label={copy.premiumFrequency}
                    value={
                      policy.premiumFrequency ? copy.frequencies[policy.premiumFrequency] : '—'
                    }
                  />
                  <DetailRow label={copy.nomineeName} value={policy.nomineeName || '—'} />
                </div>
              </div>

              <div className="rounded-control border border-line bg-white p-5">
                <h2 className="text-lg font-bold text-ink">{copy.categoryTitle}</h2>
                <div className="mt-2">
                  {CATEGORY_FIELDS[policy.insuranceType].map((field) => (
                    <DetailRow
                      key={field.key}
                      label={categoryLabel(field.key)}
                      value={categoryValue(field.key, policy.categoryDetails[field.key])}
                    />
                  ))}
                </div>
              </div>

              <PolicyFaq policy={policy} />

              {policy.hasDocument ? (
                <p className="text-base text-muted">
                  {fill(copy.attachedDocument, { name: policy.originalFilename || 'document' })}
                </p>
              ) : (
                <p className="text-base text-muted">{copy.noDocument}</p>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  to={`/individual/policies/${policy.id}/edit`}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control bg-forest px-4 text-base font-bold text-white"
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                  {copy.edit}
                </Link>
                {policy.hasDocument ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onViewDocument()}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control border border-line bg-white px-4 text-base font-bold text-forest disabled:opacity-60"
                  >
                    <Eye className="h-4 w-4" aria-hidden />
                    {dash.viewFile}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onDelete()}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control border border-line bg-white px-4 text-base font-bold text-ink disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  {dash.deletePolicy}
                </button>
              </div>
            </div>
          ) : null}

          <p className="mt-8">
            <Link
              to="/individual/dashboard"
              className="text-lg font-semibold text-forest underline decoration-2 underline-offset-4"
            >
              {copy.backDashboard}
            </Link>
          </p>
        </div>
      </PageContainer>
    </section>
  )
}
