import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthProvider'
import { AppShell } from '@/components/AppShell'
import { LanguageProvider } from '@/i18n/LanguageProvider'
import { HomePage } from '@/pages/HomePage'
import { LifePlanPage } from '@/pages/plan/LifePlanPage'
import { VoiceProvider } from '@/voice/VoiceProvider'

// Pages other than Home and Life Plan load on demand, so low-cost phones download less up front.
const AssistantPage = lazy(() => import('@/pages/family/AssistantPage').then((m) => ({ default: m.AssistantPage })))
const CoverageDetailsPage = lazy(() => import('@/pages/family/CoverageDetailsPage').then((m) => ({ default: m.CoverageDetailsPage })))
const FamilyHomePage = lazy(() => import('@/pages/family/FamilyDashboardPage').then((m) => ({ default: m.FamilyHomePage })))
const NotificationsPage = lazy(() => import('@/pages/family/NotificationsPage').then((m) => ({ default: m.NotificationsPage })))
const RenewalRemindersPage = lazy(() => import('@/pages/family/RenewalRemindersPage').then((m) => ({ default: m.RenewalRemindersPage })))
const PolicyDetailPage = lazy(() => import('@/pages/family/PolicyDetailPage').then((m) => ({ default: m.PolicyDetailPage })))
const PolicyEditPage = lazy(() => import('@/pages/family/PolicyEditPage').then((m) => ({ default: m.PolicyEditPage })))
const PolicyEntryPage = lazy(() => import('@/pages/family/PolicyEntryPage').then((m) => ({ default: m.PolicyEntryPage })))
const AssistanceListPage = lazy(() => import('@/pages/field-worker/AssistanceListPage').then((m) => ({ default: m.AssistanceListPage })))
const FamilyAssistPage = lazy(() => import('@/pages/field-worker/FamilyAssistPage').then((m) => ({ default: m.FamilyAssistPage })))
const FieldWorkerDashboardPage = lazy(() => import('@/pages/field-worker/FieldWorkerDashboardPage').then((m) => ({ default: m.FieldWorkerDashboardPage })))
const FindFamilyPage = lazy(() => import('@/pages/field-worker/FindFamilyPage').then((m) => ({ default: m.FindFamilyPage })))
const RegisterFamilyPage = lazy(() => import('@/pages/field-worker/RegisterFamilyPage').then((m) => ({ default: m.RegisterFamilyPage })))
const InfoPage = lazy(() => import('@/pages/InfoPage').then((m) => ({ default: m.InfoPage })))
const FamilyClaimPreparationPage = lazy(() => import('@/pages/shared/ClaimPreparationPage').then((m) => ({ default: m.FamilyClaimPreparationPage })))
const WorkerClaimPreparationPage = lazy(() => import('@/pages/shared/ClaimPreparationPage').then((m) => ({ default: m.WorkerClaimPreparationPage })))

const page = (element: ReactNode) => <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>{element}</Suspense>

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
                <Route path="family/login" element={<Navigate to="/" replace />} />
                <Route path="family/register" element={<Navigate to="/" replace />} />
                <Route path="family" element={page(<FamilyHomePage />)} />
                <Route path="family/coverage" element={<Navigate to="/family?section=policies" replace />} />
                <Route path="family/coverage/:policyId" element={page(<CoverageDetailsPage />)} />
                <Route path="family/policies/new" element={page(<PolicyEntryPage />)} />
                <Route path="family/policies/:id/edit" element={page(<PolicyEditPage />)} />
                <Route path="family/policies/:id" element={page(<PolicyDetailPage />)} />
                <Route path="family/claims/new" element={page(<FamilyClaimPreparationPage />)} />
                <Route path="family/claims/:id" element={page(<FamilyClaimPreparationPage />)} />
                <Route path="family/assistant" element={page(<AssistantPage />)} />
                <Route path="family/renewal-reminders" element={page(<RenewalRemindersPage />)} />
                <Route path="family/notifications" element={page(<NotificationsPage />)} />
                <Route path="field-worker/login" element={<Navigate to="/" replace />} />
                <Route path="field-worker/register" element={<Navigate to="/" replace />} />
                <Route path="field-worker" element={<Navigate to="/field-worker/dashboard" replace />} />
                <Route path="field-worker/dashboard" element={page(<FieldWorkerDashboardPage />)} />
                <Route path="field-worker/families" element={page(<FindFamilyPage />)} />
                <Route path="field-worker/families/new" element={page(<RegisterFamilyPage />)} />
                <Route path="field-worker/families/:familyId" element={page(<FamilyAssistPage />)} />
                <Route path="field-worker/assistance" element={page(<AssistanceListPage />)} />
                <Route path="field-worker/claims/new" element={page(<WorkerClaimPreparationPage />)} />
                <Route path="field-worker/claims/:id" element={page(<WorkerClaimPreparationPage />)} />
              </Route>
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </VoiceProvider>
    </LanguageProvider>
  )
}
