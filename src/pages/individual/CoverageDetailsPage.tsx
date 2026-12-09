import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { loadDocumentCoverage } from '@/ai/policyCoverage'
import type { DocumentCoverage } from '@/ai/policySections'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { CoverageStatusBadge } from '@/components/coverage/CoverageStatusBadge'
import { SomethingHappenedCta } from '@/components/coverage/SomethingHappenedCta'
import { PageContainer } from '@/components/PageContainer'
import { getCoverageStatus, maskPolicyNumber } from '@/coverage/coverageStatus'
import { pickLocalized, schemeService } from '@/coverage/SchemeService'
import type { Scheme } from '@/coverage/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import { getInsuranceTypeVisual } from '@/policies/insuranceTypeVisuals'
import { formatMoney, formatUploadDate, policyService } from '@/policies/PolicyService'
import type { PolicyDocument } from '@/policies/types'

export function CoverageDetailsPage() {
  return (
    <RoleGuard role="individual">
      <CoverageDetails />
    </RoleGuard>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[1.25rem] border border-line bg-white p-5 shadow-[0_12px_28px_-24px_rgb(21_35_30_/_0.45)] sm:p-6">
      <h2 className="text-xl font-bold text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line/70 py-3 last:border-b-0 sm:flex-row sm:justify-between sm:gap-4">
      <p className="text-base font-semibold text-muted">{label}</p>
      <p className="text-base font-bold text-ink sm:text-right">{value}</p>
    </div>
  )
}

function SourceNote({ text }: { text: string | null }) {
  return text ? <p className="-mt-2 mb-3 text-sm font-semibold text-muted">{text}</p> : null
}

function BulletList({ items }: { items: string[] }) {
  if (!items.length) return <p className="text-base text-muted">—</p>
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2 text-base leading-relaxed text-ink">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-forest" aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={item} className="flex gap-3 text-base leading-relaxed text-ink">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest/10 text-sm font-bold text-forest">
            {index + 1}
          </span>
          <span className="pt-1">{item}</span>
        </li>
      ))}
    </ol>
  )
}

function CoverageDetails() {
  const { policyId = '' } = useParams()
  const { messages, locale } = useLanguage()
  const copy = messages.coverage
  const [policy, setPolicy] = useState<PolicyDocument | null>(null)
  const [scheme, setScheme] = useState<Scheme | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  /** undefined = still reading the document, null = nothing usable, otherwise what the document says. */
  const [fromDoc, setFromDoc] = useState<DocumentCoverage | null | undefined>(undefined)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError(null)
      const policyResult = await policyService.get(policyId)
      if (!active) return
      if (!policyResult.ok) {
        setLoading(false)
        setError(copy.loadError)
        return
      }
      if (policyResult.value.status !== 'CONFIRMED') {
        setLoading(false)
        setError(copy.notConfirmed)
        return
      }
      setPolicy(policyResult.value)
      const schemeResult = await schemeService.getByType(policyResult.value.insuranceType)
      if (!active) return
      setLoading(false)
      if (schemeResult.ok) setScheme(schemeResult.value)
    }
    void load()
    return () => {
      active = false
    }
  }, [policyId, copy.loadError, copy.notConfirmed])

  useEffect(() => {
    if (!policy) return
    let active = true
    setFromDoc(undefined)
    void loadDocumentCoverage(policy).then((result) => {
      if (active) setFromDoc(result)
    })
    return () => {
      active = false
    }
  }, [policy])

  const reading = Boolean(policy?.hasDocument) && fromDoc === undefined
  const docSummary = fromDoc?.summary ?? null
  const docCovered = fromDoc && fromDoc.covered.length ? fromDoc.covered : null
  const docNotCovered = fromDoc && fromDoc.notCovered.length ? fromDoc.notCovered : null
  const te = locale === 'te'
  const fromDocNote = te ? 'మీ పాలసీ పత్రం నుండి' : 'From your policy document'
  const generalNote = te
    ? 'సాధారణ సమాచారం. మీ పత్రంలో ఈ భాగం కనబడలేదు.'
    : 'General guidance. We could not find this part in your document.'
  const readingNote = te ? 'మీ పాలసీ పత్రం చదువుతున్నాము…' : 'Reading your policy document…'
  const noteFor = (found: boolean) => (reading ? readingNote : policy?.hasDocument ? (found ? fromDocNote : generalNote) : null)

  const visual = getInsuranceTypeVisual(policy?.insuranceType)
  const Icon = visual.icon
  const status = policy ? getCoverageStatus(policy) : null
  const schemeName = scheme
    ? pickLocalized(scheme.name, locale)
    : policy
      ? messages.policyUpload.types[policy.insuranceType]
      : ''

  return (
    <section className="pb-14 sm:pb-20">
      <div className="border-b border-line/80 bg-[linear-gradient(105deg,rgb(255_249_238)_0%,rgb(232_247_239)_100%)]">
        <PageContainer>
          <div className="py-8 sm:py-10">
            <p className="text-base font-semibold text-forest">{messages.appName}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              {copy.detailsTitle}
            </h1>
          </div>
        </PageContainer>
      </div>

      <PageContainer className="pt-6 sm:pt-8">
        {loading ? <p className="text-base text-muted">{messages.dashboard.loading}</p> : null}
        {error ? (
          <p role="alert" className="text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        {policy && status ? (
          <div className="grid gap-4">
            <section className={cn('rounded-[1.35rem] border border-line p-5 sm:p-6', visual.backgroundClass)}>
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
                <div className="min-w-0">
                  <h2 className="text-2xl font-bold text-ink">{schemeName}</h2>
                  <p className="mt-1 text-base font-semibold text-muted">
                    {messages.policyUpload.types[policy.insuranceType]}
                  </p>
                  <div className="mt-3">
                    <CoverageStatusBadge status={status} />
                  </div>
                </div>
              </div>
              <div className="mt-5 rounded-control border border-white/70 bg-white/80 px-4 py-3">
                <DetailRow label={copy.policyNumber} value={maskPolicyNumber(policy.policyNumber)} />
                <DetailRow label={copy.policyholder} value={policy.policyholderName || '—'} />
                {policy.insurerName ? (
                  <DetailRow label={copy.insurer} value={policy.insurerName} />
                ) : null}
              </div>
            </section>

            <Section title={copy.importantTitle}>
              <DetailRow
                label={copy.startDate}
                value={policy.startDate ? formatUploadDate(policy.startDate, locale) : '—'}
              />
              <DetailRow
                label={copy.expiryDate}
                value={policy.expiryDate ? formatUploadDate(policy.expiryDate, locale) : '—'}
              />
              <DetailRow label={copy.sumInsured} value={formatMoney(policy.sumInsured, locale)} />
              <DetailRow label={copy.premium} value={formatMoney(policy.premiumAmount, locale)} />
              {policy.nomineeName ? <DetailRow label={copy.nominee} value={policy.nomineeName} /> : null}
            </Section>

            {scheme ? (
              <>
                <Section title={copy.summaryTitle}>
                  <SourceNote text={noteFor(Boolean(docSummary))} />
                  <p className="text-base leading-relaxed text-ink">
                    {docSummary ?? pickLocalized(scheme.summary, locale)}
                  </p>
                </Section>
                <Section title={copy.coveredTitle}>
                  <SourceNote text={noteFor(Boolean(docCovered))} />
                  <BulletList
                    items={docCovered ?? scheme.covered.map((item) => pickLocalized(item, locale))}
                  />
                </Section>
                <Section title={copy.notCoveredTitle}>
                  <SourceNote text={noteFor(Boolean(docNotCovered))} />
                  <BulletList
                    items={docNotCovered ?? scheme.notCovered.map((item) => pickLocalized(item, locale))}
                  />
                </Section>
                <Section title={copy.claimStepsTitle}>
                  <NumberedList items={scheme.claimSteps.map((item) => pickLocalized(item, locale))} />
                </Section>
                <Section title={copy.documentsTitle}>
                  <BulletList
                    items={scheme.documentsNeeded.map((item) => pickLocalized(item, locale))}
                  />
                </Section>
                {scheme.importantNotes.length ? (
                  <Section title={copy.notesTitle}>
                    <BulletList
                      items={scheme.importantNotes.map((item) => pickLocalized(item, locale))}
                    />
                  </Section>
                ) : null}
              </>
            ) : null}

            <SomethingHappenedCta />
          </div>
        ) : null}

        <p className="mt-8">
            <Link
              to="/individual/dashboard?section=policies"
              className="text-lg font-semibold text-forest underline decoration-2 underline-offset-4"
            >
              {copy.backCoverage}
            </Link>
        </p>
      </PageContainer>
    </section>
  )
}
