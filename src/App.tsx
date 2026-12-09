import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthProvider'
import { AppShell } from '@/components/AppShell'
import { LanguageProvider } from '@/i18n/LanguageProvider'
import { HomePage } from '@/pages/HomePage'
import { LifePlanPage } from '@/pages/plan/LifePlanPage'
import { VoiceProvider } from '@/voice/VoiceProvider'

// Pages other than Home and Life Plan load on demand, so low-cost phones download less up front.
const AssistantPage = lazy(() => import('@/pages/individual/AssistantPage').then((m) => ({ default: m.AssistantPage })))
const CoverageDetailsPage = lazy(() => import('@/pages/individual/CoverageDetailsPage').then((m) => ({ default: m.CoverageDetailsPage })))
const IndividualHomePage = lazy(() => import('@/pages/individual/IndividualDashboardPage').then((m) => ({ default: m.IndividualHomePage })))
const NotificationsPage = lazy(() => import('@/pages/individual/NotificationsPage').then((m) => ({ default: m.NotificationsPage })))
const RenewalRemindersPage = lazy(() => import('@/pages/individual/RenewalRemindersPage').then((m) => ({ default: m.RenewalRemindersPage })))
const PolicyDetailPage = lazy(() => import('@/pages/individual/PolicyDetailPage').then((m) => ({ default: m.PolicyDetailPage })))
const PolicyEditPage = lazy(() => import('@/pages/individual/PolicyEditPage').then((m) => ({ default: m.PolicyEditPage })))
const PolicyEntryPage = lazy(() => import('@/pages/individual/PolicyEntryPage').then((m) => ({ default: m.PolicyEntryPage })))
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })))
const AssistanceListPage = lazy(() => import('@/pages/field-worker/AssistanceListPage').then((m) => ({ default: m.AssistanceListPage })))
const IndividualAssistPage = lazy(() => import('@/pages/field-worker/IndividualAssistPage').then((m) => ({ default: m.IndividualAssistPage })))
const FieldWorkerDashboardPage = lazy(() => import('@/pages/field-worker/FieldWorkerDashboardPage').then((m) => ({ default: m.FieldWorkerDashboardPage })))
const FindIndividualPage = lazy(() => import('@/pages/field-worker/FindIndividualPage').then((m) => ({ default: m.FindIndividualPage })))
const RegisterIndividualPage = lazy(() => import('@/pages/field-worker/RegisterIndividualPage').then((m) => ({ default: m.RegisterIndividualPage })))
const InfoPage = lazy(() => import('@/pages/InfoPage').then((m) => ({ default: m.InfoPage })))
const IndividualClaimPreparationPage = lazy(() => import('@/pages/shared/ClaimPreparationPage').then((m) => ({ default: m.IndividualClaimPreparationPage })))
const WorkerClaimPreparationPage = lazy(() => import('@/pages/shared/ClaimPreparationPage').then((m) => ({ default: m.WorkerClaimPreparationPage })))

const ClaimsListPage = lazy(() => import('@/pages/individual/ClaimsListPage').then((m) => ({ default: m.ClaimsListPage })))
const AssistanceRequestDetailPage = lazy(() => import('@/pages/shared/AssistanceRequestDetailPage').then((m) => ({ default: m.AssistanceRequestDetailPage })))

const page = (element: ReactNode) => <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>{element}</Suspense>

/** Redirects legacy /family/... URLs to /individual/... keeping the rest of the path and query. */
function LegacyFamilyRedirect() {
  const params = useParams()
  const { search } = useLocation()
  const rest = params['*'] ? `/${params['*']}` : '/dashboard'
  return <Navigate to={`/individual${rest}${search}`} replace />
}

function LegacyFieldWorkerFamiliesRedirect() {
  const params = useParams()
  const { search } = useLocation()
  const rest = params['*'] ? `/${params['*']}` : ''
  return <Navigate to={`/field-worker/individuals${rest}${search}`} replace />
}

export default function App() {
  return (
    <LanguageProvider>
      <VoiceProvider>
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route element={<AppShell />}>
                <Route index element={<HomePage />} />
                <Route path="plan" element={<LifePlanPage />} />
                <Route path="about" element={page(<InfoPage page="about" />)} />
                <Route path="privacy" element={page(<InfoPage page="privacy" />)} />
                <Route path="contact" element={page(<InfoPage page="contact" />)} />

                <Route path="individual/login" element={<Navigate to="/" replace />} />
                <Route path="individual/register" element={<Navigate to="/" replace />} />
                <Route path="individual" element={<Navigate to="/individual/dashboard" replace />} />
                <Route path="individual/dashboard" element={page(<IndividualHomePage />)} />
                <Route
                  path="individual/coverage"
                  element={<Navigate to="/individual/dashboard?section=policies" replace />}
                />
                <Route path="individual/coverage/:policyId" element={page(<CoverageDetailsPage />)} />
                <Route path="individual/policies/new" element={page(<PolicyEntryPage />)} />
                <Route path="individual/policies/:id/edit" element={page(<PolicyEditPage />)} />
                <Route path="individual/policies/:id" element={page(<PolicyDetailPage />)} />
                <Route path="individual/claims" element={page(<ClaimsListPage />)} />
                <Route path="individual/claims/new" element={page(<IndividualClaimPreparationPage />)} />
                <Route path="individual/claims/:id" element={page(<IndividualClaimPreparationPage />)} />
                <Route path="individual/assistance/:id" element={page(<AssistanceRequestDetailPage role="individual" />)} />
                <Route path="individual/assistant" element={page(<AssistantPage />)} />
                <Route path="individual/renewal-reminders" element={page(<RenewalRemindersPage />)} />
                <Route path="individual/notifications" element={page(<NotificationsPage />)} />

                {/* Legacy family URLs */}
                <Route path="family/login" element={<Navigate to="/" replace />} />
                <Route path="family/register" element={<Navigate to="/" replace />} />
                <Route path="family/*" element={<LegacyFamilyRedirect />} />
                <Route path="family" element={<Navigate to="/individual/dashboard" replace />} />

                <Route path="field-worker/login" element={<Navigate to="/" replace />} />
                <Route path="field-worker/register" element={<Navigate to="/" replace />} />
                <Route path="field-worker" element={<Navigate to="/field-worker/dashboard" replace />} />
                <Route path="field-worker/dashboard" element={page(<FieldWorkerDashboardPage />)} />
                <Route path="field-worker/individuals" element={page(<FindIndividualPage />)} />
                <Route path="field-worker/individuals/new" element={page(<RegisterIndividualPage />)} />
                <Route path="field-worker/individuals/:individualId" element={page(<IndividualAssistPage />)} />
                <Route path="field-worker/families/*" element={<LegacyFieldWorkerFamiliesRedirect />} />
                <Route path="field-worker/assistance" element={page(<AssistanceListPage />)} />
                <Route path="field-worker/assistance/:id" element={page(<AssistanceRequestDetailPage role="field-worker" />)} />
                <Route path="field-worker/claims/new" element={page(<WorkerClaimPreparationPage />)} />
                <Route path="field-worker/claims/:id" element={page(<WorkerClaimPreparationPage />)} />

                <Route path="admin/login" element={<Navigate to="/" replace />} />
                <Route path="admin" element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="admin/dashboard" element={page(<AdminDashboardPage />)} />
              </Route>
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </VoiceProvider>
    </LanguageProvider>
  )
}
