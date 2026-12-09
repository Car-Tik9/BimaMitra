import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { fieldInputClass, fieldBorder } from '@/components/auth/Field'
import { PageContainer } from '@/components/PageContainer'
import { fieldWorkerService } from '@/fieldWorker/FieldWorkerService'
import type { IndividualSummary } from '@/fieldWorker/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { formatMobile } from '@/auth/AuthenticationService'

export function FindIndividualPage() {
  return (
    <RoleGuard role="field-worker">
      <FindIndividual />
    </RoleGuard>
  )
}

function FindIndividual() {
  const { messages } = useLanguage()
  const fw = messages.fieldWorker
  const notice = (useLocation().state as { notice?: string } | null)?.notice
  const [search, setSearch] = useState('')
  const [mobile, setMobile] = useState('')
  const [village, setVillage] = useState('')
  const [district, setDistrict] = useState('')
  const [items, setItems] = useState<IndividualSummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  async function load(params?: {
    search?: string
    mobile?: string
    village?: string
    district?: string
  }) {
    setLoading(true)
    setError(null)
    const result = await fieldWorkerService.listIndividuals(params)
    setLoading(false)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    setItems(result.value.items)
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <p className="text-lg font-semibold text-forest">{messages.appName}</p>
        <h1 className="mt-2 text-3xl font-bold text-ink">{fw.myAssignedFamilies}</h1>
        <p className="mt-3 text-base text-muted">{fw.findFamilyHelp}</p>
        {notice ? (
          <p
            role="status"
            className="mt-4 rounded-control border border-saffron/50 bg-saffron/10 p-3 text-base font-semibold text-ink"
          >
            {notice}
          </p>
        ) : null}

        <div className="mt-6 space-y-3">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={fw.searchName}
            className={`${fieldInputClass} ${fieldBorder(false)}`}
          />
          <input
            value={mobile}
            onChange={(event) => setMobile(event.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder={fw.searchMobile}
            inputMode="numeric"
            className={`${fieldInputClass} ${fieldBorder(false)}`}
          />
          <input
            value={village}
            onChange={(event) => setVillage(event.target.value)}
            placeholder={fw.filterVillage}
            className={`${fieldInputClass} ${fieldBorder(false)}`}
          />
          <input
            value={district}
            onChange={(event) => setDistrict(event.target.value)}
            placeholder={fw.filterDistrict}
            className={`${fieldInputClass} ${fieldBorder(false)}`}
          />
          <button
            type="button"
            onClick={() =>
              void load({
                search: search || undefined,
                mobile: mobile || undefined,
                village: village || undefined,
                district: district || undefined,
              })
            }
            className="inline-flex min-h-12 w-full items-center justify-center rounded-control bg-forest px-4 text-base font-bold text-white"
          >
            {fw.search}
          </button>
        </div>

        {loading ? <p className="mt-6 text-base text-muted">{messages.dashboard.loading}</p> : null}
        {error ? (
          <p role="alert" className="mt-4 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        <ul className="mt-6 space-y-3">
          {items.map((family) => (
            <li key={family.id} className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft">
              <p className="text-lg font-bold text-ink">{family.fullName}</p>
              <p className="text-base text-muted">
                {family.hasActiveConsent && family.mobile
                  ? formatMobile(family.mobile)
                  : family.mobileMasked}
              </p>
              <p className="text-sm text-muted">
                {[family.village, family.district, family.stateName].filter(Boolean).join(', ') || '—'}
              </p>
              <p className="mt-2 text-sm text-muted">
                {fw.activeClaimsCount}: {family.activeClaimPreparationCount ?? 0} ·{' '}
                {fw.pendingFollowUpsCount}: {family.pendingFollowUpCount ?? 0}
              </p>
              <p className="mt-2 text-sm font-semibold text-forest">
                {family.hasActiveConsent ? fw.consentActive : fw.consentNeeded}
              </p>
              <Link
                to={`/field-worker/individuals/${family.id}`}
                className="mt-3 inline-flex min-h-11 items-center justify-center rounded-control bg-forest px-4 text-sm font-bold text-white"
              >
                {fw.openFamily}
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-8">
          <Link to="/field-worker/dashboard" className="text-lg font-semibold text-forest underline">
            {fw.backDashboard}
          </Link>
        </p>
      </PageContainer>
    </section>
  )
}
