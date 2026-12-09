import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  HandHelping,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { authenticationService, formatMobile } from '@/auth/AuthenticationService'
import { useAuth } from '@/auth/AuthProvider'
import { fill } from '@/auth/text'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { DashboardSectionCard } from '@/components/dashboard/DashboardSectionCard'
import { PolicyCoveragePanel } from '@/components/dashboard/PolicyCoveragePanel'
import { IndividualClaimsPanel } from '@/components/individual/IndividualClaimsPanel'
import { IndividualConsentPanel } from '@/components/individual/IndividualConsentPanel'
import { MyFieldWorkerPanel } from '@/components/individual/MyFieldWorkerPanel'
import { IndividualRenewalsPanel } from '@/components/renewals/IndividualRenewalsPanel'
import { PageContainer } from '@/components/PageContainer'
import { PageTitle } from '@/components/ui/PageTitle'
import { useLanguage } from '@/i18n/LanguageProvider'
import { policyService } from '@/policies/PolicyService'
import type { PolicyDocument } from '@/policies/types'

export function IndividualHomePage() {
  return (
    <RoleGuard role="individual">
      <IndividualDashboard />
    </RoleGuard>
  )
}

function IndividualDashboard() {
  const { messages } = useLanguage()
  const { session, setSession, ready } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const dash = messages.dashboard
  const [section, setSection] = useState<'overview' | 'policies' | 'help'>('overview')
  const [policies, setPolicies] = useState<PolicyDocument[]>([])
  const [policiesLoading, setPoliciesLoading] = useState(true)
  const [policiesError, setPoliciesError] = useState<string | null>(null)

  useEffect(() => {
    const requested = new URLSearchParams(location.search).get('section')
    // Claims and renewal reminders each have one page of their own (they used to exist twice).
    if (requested === 'claims') return void navigate('/individual/claims', { replace: true })
    if (requested === 'renewals') return void navigate('/individual/renewal-reminders', { replace: true })
    setSection(requested === 'policies' || requested === 'help' ? requested : 'overview')
  }, [location.search, navigate])

  const loadPolicies = useCallback(async () => {
    setPoliciesLoading(true)
    setPoliciesError(null)
    const result = await policyService.list()
    setPoliciesLoading(false)
    if (!result.ok) {
      setPolicies([])
      setPoliciesError(dash.loadError)
      return
    }
    setPolicies(result.value)
  }, [dash.loadError])

  useEffect(() => {
    let active = true
    void authenticationService.restoreSession().then((restored) => {
      if (!active || !restored) return
      setSession(restored)
      // The language the person picked in the header stays. The account's saved language is applied only at sign-in.
    })
    return () => {
      active = false
    }
    // Refresh authenticated profile once when the dashboard mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only user refresh
  }, [])

  useEffect(() => {
    if (!ready || !session || session.role !== 'individual') return
    void loadPolicies()
  }, [ready, session, loadPolicies, location.state])

  if (!ready) {
    return (
      <section className="py-12 sm:py-16">
        <PageContainer>
          <p className="text-lg font-semibold text-muted">{dash.loading}</p>
        </PageContainer>
      </section>
    )
  }

  if (!session || session.role !== 'individual') return null

  function goToUpload() {
    navigate('/individual/policies/new')
  }

  function policiesContent() {
    return (
      <PolicyCoveragePanel
        policies={policies}
        loading={policiesLoading}
        error={policiesError}
        onAdd={goToUpload}
        onDeleted={(id) => setPolicies((current) => current.filter((item) => item.id !== id))}
      />
    )
  }

  const addPolicyButton = (
    <button
      type="button"
      onClick={goToUpload}
      className="inline-flex min-h-12 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-indigo px-5 text-base font-bold text-white shadow-soft transition hover:bg-indigo/95 sm:w-auto"
    >
      <Plus className="h-5 w-5" aria-hidden />
      {dash.addPolicy}
    </button>
  )

  return (
    <section className="pb-14 sm:pb-20">
      {/* The welcome banner is for the home screen only; other sections get a plain title so content starts higher. */}
      {section === 'overview' ? (
        <div className="bm-banner border-b border-line/80">
          <PageContainer>
            <div className="flex flex-col gap-5 py-8 sm:flex-row sm:items-end sm:justify-between sm:py-10">
              <div className="max-w-2xl">
                <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                  {fill(dash.welcome, { name: session.name })}
                </h1>
                <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">{dash.welcomeBody}</p>
                <p className="mt-2 text-base text-muted">{formatMobile(session.mobile)}</p>
              </div>
              {addPolicyButton}
            </div>
          </PageContainer>
        </div>
      ) : null}

      <PageContainer>
        {section === 'policies' ? <PageTitle title={dash.policiesTitle} action={addPolicyButton} /> : null}
        {section === 'help' ? <PageTitle title={dash.helpTitle} body={dash.helpBody} /> : null}

        <div className="mt-6 grid gap-4 sm:gap-5">
          {section === 'overview' ? (
            <>
              <DashboardSectionCard icon={ShieldCheck} title={dash.policiesTitle}>
                {policiesContent()}
              </DashboardSectionCard>

              <DashboardSectionCard icon={CalendarClock} title={dash.renewalsTitle}>
                <IndividualRenewalsPanel limit={3} />
              </DashboardSectionCard>

              <IndividualClaimsPanel />

              {session.userId ? (
                <DashboardSectionCard icon={HandHelping} title={messages.myFieldWorker.title}>
                  <MyFieldWorkerPanel individualId={session.userId} />
                </DashboardSectionCard>
              ) : null}
            </>
          ) : null}

          {section === 'policies' ? policiesContent() : null}

          {section === 'help' ? (
            <>
              {session.userId ? (
                <DashboardSectionCard icon={HandHelping} title={messages.myFieldWorker.title}>
                  <MyFieldWorkerPanel individualId={session.userId} />
                </DashboardSectionCard>
              ) : null}
              {session.userId ? (
                <DashboardSectionCard icon={HandHelping} title={messages.fieldWorker.workerAccess}>
                  <IndividualConsentPanel individualId={session.userId} />
                </DashboardSectionCard>
              ) : null}
            </>
          ) : null}
        </div>
      </PageContainer>
    </section>
  )
}
