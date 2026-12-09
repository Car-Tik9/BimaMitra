import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthProvider'
import { AppShell } from '@/components/AppShell'
import { LanguageProvider } from '@/i18n/LanguageProvider'
import { AssistantPage } from '@/pages/family/AssistantPage'
import { CoverageDetailsPage } from '@/pages/family/CoverageDetailsPage'
import { FamilyHomePage } from '@/pages/family/FamilyDashboardPage'
import { NotificationsPage } from '@/pages/family/NotificationsPage'
import { RenewalRemindersPage } from '@/pages/family/RenewalRemindersPage'
import { PolicyDetailPage } from '@/pages/family/PolicyDetailPage'
import { PolicyEditPage } from '@/pages/family/PolicyEditPage'
import { PolicyEntryPage } from '@/pages/family/PolicyEntryPage'
import { AssistanceListPage } from '@/pages/field-worker/AssistanceListPage'
import { FamilyAssistPage } from '@/pages/field-worker/FamilyAssistPage'
import { FieldWorkerDashboardPage } from '@/pages/field-worker/FieldWorkerDashboardPage'
import { FindFamilyPage } from '@/pages/field-worker/FindFamilyPage'
import { RegisterFamilyPage } from '@/pages/field-worker/RegisterFamilyPage'
import { HomePage } from '@/pages/HomePage'
import { InfoPage } from '@/pages/InfoPage'
import {
  FamilyClaimPreparationPage,
  WorkerClaimPreparationPage,
} from '@/pages/shared/ClaimPreparationPage'
import { VoiceProvider } from '@/voice/VoiceProvider'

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
                <Route path="family/login" element={<Navigate to="/" replace />} />
                <Route path="family/register" element={<Navigate to="/" replace />} />
                <Route path="family" element={<FamilyHomePage />} />
                <Route path="family/coverage" element={<Navigate to="/family?section=policies" replace />} />
                <Route path="family/coverage/:policyId" element={<CoverageDetailsPage />} />
                <Route path="family/policies/new" element={<PolicyEntryPage />} />
                <Route path="family/policies/:id/edit" element={<PolicyEditPage />} />
                <Route path="family/policies/:id" element={<PolicyDetailPage />} />
                <Route path="family/claims/new" element={<FamilyClaimPreparationPage />} />
                <Route path="family/claims/:id" element={<FamilyClaimPreparationPage />} />
                <Route path="family/assistant" element={<AssistantPage />} />
                <Route path="family/renewal-reminders" element={<RenewalRemindersPage />} />
                <Route path="family/notifications" element={<NotificationsPage />} />
                <Route path="field-worker/login" element={<Navigate to="/" replace />} />
                <Route path="field-worker/register" element={<Navigate to="/" replace />} />
                <Route path="field-worker" element={<Navigate to="/field-worker/dashboard" replace />} />
                <Route path="field-worker/dashboard" element={<FieldWorkerDashboardPage />} />
                <Route path="field-worker/families" element={<FindFamilyPage />} />
                <Route path="field-worker/families/new" element={<RegisterFamilyPage />} />
                <Route path="field-worker/families/:familyId" element={<FamilyAssistPage />} />
                <Route path="field-worker/assistance" element={<AssistanceListPage />} />
                <Route path="field-worker/claims/new" element={<WorkerClaimPreparationPage />} />
                <Route path="field-worker/claims/:id" element={<WorkerClaimPreparationPage />} />
              </Route>
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </VoiceProvider>
    </LanguageProvider>
  )
}
