import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthProvider'
import { AppShell } from '@/components/AppShell'
import { LanguageProvider } from '@/i18n/LanguageProvider'
import { AssistantPage } from '@/pages/individual/AssistantPage'
import { CoverageDetailsPage } from '@/pages/individual/CoverageDetailsPage'
import { ClaimsListPage } from '@/pages/individual/ClaimsListPage'
import { IndividualHomePage } from '@/pages/individual/IndividualDashboardPage'
import { NotificationsPage } from '@/pages/individual/NotificationsPage'
import { RenewalRemindersPage } from '@/pages/individual/RenewalRemindersPage'
import { PolicyDetailPage } from '@/pages/individual/PolicyDetailPage'
import { PolicyEditPage } from '@/pages/individual/PolicyEditPage'
import { PolicyEntryPage } from '@/pages/individual/PolicyEntryPage'
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage'
import { AssistanceListPage } from '@/pages/field-worker/AssistanceListPage'
import { IndividualAssistPage } from '@/pages/field-worker/IndividualAssistPage'
import { FieldWorkerDashboardPage } from '@/pages/field-worker/FieldWorkerDashboardPage'
import { FindIndividualPage } from '@/pages/field-worker/FindIndividualPage'
import { RegisterIndividualPage } from '@/pages/field-worker/RegisterIndividualPage'
import { HomePage } from '@/pages/HomePage'
import { InfoPage } from '@/pages/InfoPage'
import {
  IndividualClaimPreparationPage,
  WorkerClaimPreparationPage,
} from '@/pages/shared/ClaimPreparationPage'
import { VoiceProvider } from '@/voice/VoiceProvider'
import { AssistanceRequestDetailPage } from '@/pages/shared/AssistanceRequestDetailPage'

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
                <Route path="about" element={<InfoPage page="about" />} />
                <Route path="privacy" element={<InfoPage page="privacy" />} />
                <Route path="contact" element={<InfoPage page="contact" />} />

                <Route path="individual/login" element={<Navigate to="/" replace />} />
                <Route path="individual/register" element={<Navigate to="/" replace />} />
                <Route path="individual" element={<Navigate to="/individual/dashboard" replace />} />
                <Route path="individual/dashboard" element={<IndividualHomePage />} />
                <Route
                  path="individual/coverage"
                  element={<Navigate to="/individual/dashboard?section=policies" replace />}
                />
                <Route path="individual/coverage/:policyId" element={<CoverageDetailsPage />} />
                <Route path="individual/policies/new" element={<PolicyEntryPage />} />
                <Route path="individual/policies/:id/edit" element={<PolicyEditPage />} />
                <Route path="individual/policies/:id" element={<PolicyDetailPage />} />
                <Route path="individual/assistant" element={<AssistantPage />} />
                <Route path="individual/claims" element={<ClaimsListPage />} />
                <Route path="individual/claims/new" element={<IndividualClaimPreparationPage />} />
                <Route path="individual/claims/:id" element={<IndividualClaimPreparationPage />} />
                <Route path="individual/assistance/:id" element={<AssistanceRequestDetailPage role="individual" />} />
                <Route path="individual/renewal-reminders" element={<RenewalRemindersPage />} />
                <Route path="individual/notifications" element={<NotificationsPage />} />

                {/* Legacy family URLs */}
                <Route path="family/login" element={<Navigate to="/" replace />} />
                <Route path="family/register" element={<Navigate to="/" replace />} />
                <Route path="family/*" element={<LegacyFamilyRedirect />} />
                <Route path="family" element={<Navigate to="/individual/dashboard" replace />} />

                <Route path="field-worker/login" element={<Navigate to="/" replace />} />
                <Route path="field-worker/register" element={<Navigate to="/" replace />} />
                <Route path="field-worker" element={<Navigate to="/field-worker/dashboard" replace />} />
                <Route path="field-worker/dashboard" element={<FieldWorkerDashboardPage />} />
                <Route path="field-worker/individuals" element={<FindIndividualPage />} />
                <Route path="field-worker/individuals/new" element={<RegisterIndividualPage />} />
                <Route path="field-worker/individuals/:individualId" element={<IndividualAssistPage />} />
                <Route path="field-worker/families/*" element={<LegacyFieldWorkerFamiliesRedirect />} />
                <Route path="field-worker/assistance" element={<AssistanceListPage />} />
                <Route path="field-worker/assistance/:id" element={<AssistanceRequestDetailPage role="field-worker" />} />
                <Route path="field-worker/claims/new" element={<WorkerClaimPreparationPage />} />
                <Route path="field-worker/claims/:id" element={<WorkerClaimPreparationPage />} />

                <Route path="admin/login" element={<Navigate to="/" replace />} />
                <Route path="admin" element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="admin/dashboard" element={<AdminDashboardPage />} />
              </Route>
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </VoiceProvider>
    </LanguageProvider>
  )
}
