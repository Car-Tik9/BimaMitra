import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  CircleHelp,
  FileText,
  HandHelping,
  LayoutDashboard,
  MessageCircle,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { authenticationService, formatMobile } from '@/auth/AuthenticationService'
import { useAuth } from '@/auth/AuthProvider'
import { fill } from '@/auth/text'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { DashboardNav, type DashboardNavItem, type DashboardSectionId } from '@/components/dashboard/DashboardNav'
import { DashboardSectionCard } from '@/components/dashboard/DashboardSectionCard'
import { PolicyCoveragePanel } from '@/components/dashboard/PolicyCoveragePanel'
import { FamilyClaimsPanel } from '@/components/family/FamilyClaimsPanel'
import { FamilyConsentPanel } from '@/components/family/FamilyConsentPanel'
import { FamilyRenewalsPanel } from '@/components/renewals/FamilyRenewalsPanel'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import { policyService } from '@/policies/PolicyService'
import type { PolicyDocument } from '@/policies/types'

export function FamilyHomePage() {
  return (
    <RoleGuard role="family">
      <FamilyDashboard />
    </RoleGuard>
  )
}

function FamilyDashboard() {
  const { messages, locale } = useLanguage()
  const { session, setSession, ready } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const dash = messages.dashboard
  const [section, setSection] = useState<DashboardSectionId>('overview')
  const [policies, setPolicies] = useState<PolicyDocument[]>([])
  const [policiesLoading, setPoliciesLoading] = useState(true)
  const [policiesError, setPoliciesError] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const requested = params.get('section')
    if (
      requested === 'overview' ||
      requested === 'policies' ||
      requested === 'renewals' ||
      requested === 'claims' ||
      requested === 'help'
    ) {
      setSection(requested)
    }
  }, [location.search])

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
    if (!ready || !session || session.role !== 'family') return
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

  if (!session || session.role !== 'family') return null

  const navItems: DashboardNavItem[] = [
    { id: 'overview', label: dash.overview, icon: LayoutDashboard },
    { id: 'policies', label: dash.policies, icon: ShieldCheck },
    { id: 'renewals', label: dash.renewals, icon: CalendarClock },
    { id: 'claims', label: dash.claims, icon: FileText },
    { id: 'help', label: dash.help, icon: CircleHelp },
  ]

  function goToUpload() {
    navigate('/family/policies/new')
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

  return (
    <section className="pb-14 sm:pb-20">
      <div className="border-b border-line/80 bg-[linear-gradient(105deg,rgb(255_249_238)_0%,rgb(232_247_239)_100%)]">
        <PageContainer>
          <div className="flex flex-col gap-5 py-8 sm:flex-row sm:items-end sm:justify-between sm:py-10">
            <div className="max-w-2xl">
              <p className="text-base font-semibold text-forest">{messages.appName}</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                {fill(dash.welcome, { name: session.name })}
              </h1>
              <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">{dash.welcomeBody}</p>
              <p className="mt-2 text-base text-muted">{formatMobile(session.mobile)}</p>
            </div>
            <button
              type="button"
              onClick={goToUpload}
              className="inline-flex min-h-12 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-forest px-5 text-base font-bold text-white shadow-soft transition hover:bg-forest/95 sm:w-auto"
            >
              <Plus className="h-5 w-5" aria-hidden />
              {dash.addPolicy}
            </button>
          </div>
        </PageContainer>
      </div>

      <PageContainer className="pt-6 sm:pt-8">
        <DashboardNav label={dash.navLabel} items={navItems} active={section} onChange={setSection} />

        <div className="mt-6 grid gap-4 sm:mt-8 sm:gap-5">
          {section === 'overview' ? (
            <>
              <DashboardSectionCard icon={MessageCircle} title={locale === 'te' ? 'బీమా మిత్రను అడగండి' : 'Ask Bima Mitra'}>
                <p className="text-base leading-relaxed text-muted">
                  {locale === 'te'
                    ? 'పాలసీ ప్రశ్నలు, బీమా లేకపోతే ప్రభుత్వ ఆరోగ్య పథకాలు, లేదా సహాయం కోసం ఇక్కడ అడగండి.'
                    : 'Ask about your policy, find government health schemes if you have no insurance, or get help.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/family/assistant')}
                  className="mt-4 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-control bg-forest px-5 text-base font-bold text-white shadow-soft"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden />
                  {locale === 'te' ? 'చాట్ తెరువు' : 'Open chat'}
                </button>
              </DashboardSectionCard>
              <DashboardSectionCard icon={ShieldCheck} title={dash.policiesTitle}>
                {policiesContent()}
              </DashboardSectionCard>

              <div className="grid gap-4 lg:grid-cols-2">
                <DashboardSectionCard icon={CalendarClock} title={dash.renewalsTitle}>
                  <FamilyRenewalsPanel limit={3} />
                </DashboardSectionCard>
                <DashboardSectionCard icon={FileText} title={dash.claimsTitle}>
                  <FamilyClaimsPanel />
                </DashboardSectionCard>
              </div>
            </>
          ) : null}

          {section === 'policies' ? (
            <DashboardSectionCard
              icon={ShieldCheck}
              title={dash.policiesTitle}
              action={
                <button
                  type="button"
                  onClick={goToUpload}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-ivory px-3 text-sm font-bold text-forest"
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  {dash.addPolicy}
                </button>
              }
            >
              {policiesContent()}
            </DashboardSectionCard>
          ) : null}

          {section === 'renewals' ? (
            <DashboardSectionCard icon={CalendarClock} title={dash.renewalsTitle}>
              <FamilyRenewalsPanel />
            </DashboardSectionCard>
          ) : null}

          {section === 'claims' ? (
            <DashboardSectionCard icon={FileText} title={dash.claimsTitle}>
              <FamilyClaimsPanel />
            </DashboardSectionCard>
          ) : null}

          {section === 'help' ? (
            <>
              <DashboardSectionCard icon={CircleHelp} title={dash.helpTitle}>
                <p className="text-base leading-relaxed text-muted">{dash.helpBody}</p>
              </DashboardSectionCard>
              {session.userId ? (
                <DashboardSectionCard icon={HandHelping} title={messages.fieldWorker.workerAccess}>
                  <FamilyConsentPanel familyId={session.userId} />
                </DashboardSectionCard>
              ) : null}
            </>
          ) : null}
        </div>
      </PageContainer>
    </section>
  )
}
