import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { InsuranceTypePicker } from '@/components/policies'
import { PolicyForm } from '@/components/policies/PolicyForm'
import { PageContainer } from '@/components/PageContainer'
import { WorkerRenewalsPanel } from '@/components/renewals/WorkerRenewalsPanel'
import { getInsuranceTypeVisual } from '@/policies/insuranceTypeVisuals'
import { changePolicyType, createEmptyPolicyForm, validatePolicyForm, type PolicyFormErrors, type PolicyFormValues } from '@/policies/form'
import { fieldWorkerService } from '@/fieldWorker/FieldWorkerService'
import type { IndividualProfile } from '@/fieldWorker/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import type { InsuranceType } from '@/policies/types'

export function IndividualAssistPage() {
  return (
    <RoleGuard role="field-worker">
      <IndividualAssist />
    </RoleGuard>
  )
}

function IndividualAssist() {
  const { individualId = '' } = useParams()
  const { messages } = useLanguage()
  const fw = messages.fieldWorker
  const navigate = useNavigate()
  const [profile, setProfile] = useState<IndividualProfile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'overview' | 'policy'>('overview')
  const [values, setValues] = useState<PolicyFormValues>(createEmptyPolicyForm('HEALTH'))
  const [formErrors, setFormErrors] = useState<PolicyFormErrors>({})
  const [busy, setBusy] = useState(false)
  const [followUpText, setFollowUpText] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')

  useEffect(() => {
    let active = true
    void fieldWorkerService.getIndividual(individualId).then((result) => {
      if (!active) return
      if (!result.ok) {
        setError(result.message || fw.consentNeeded)
        return
      }
      setProfile(result.value)
    })
    return () => {
      active = false
    }
  }, [individualId, fw.consentNeeded])

  async function startSession(type: string) {
    const result = await fieldWorkerService.startAssistance(individualId, type)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return null
    }
    return result.value as { id: string }
  }

  async function savePolicy(status: 'DRAFT' | 'CONFIRMED') {
    const nextErrors = validatePolicyForm(values, status, messages.policyForm)
    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setBusy(true)
    await startSession('POLICY_MANAGEMENT')
    const result = await fieldWorkerService.createAssistedPolicy(individualId, values, status)
    setBusy(false)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    setMode('overview')
    const refreshed = await fieldWorkerService.getIndividual(individualId)
    if (refreshed.ok) setProfile(refreshed.value)
  }

  async function addFollowUp() {
    if (!followUpText.trim() || !followUpDate) return
    const session = await startSession('FOLLOW_UP')
    const result = await fieldWorkerService.createFollowUp({
      individualId,
      assistanceSessionId: session?.id,
      description: followUpText.trim(),
      dueDate: followUpDate,
      priority: 'MEDIUM',
    })
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    setFollowUpText('')
    const refreshed = await fieldWorkerService.getIndividual(individualId)
    if (refreshed.ok) setProfile(refreshed.value)
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <p className="text-lg font-semibold text-forest">{messages.appName}</p>
        <h1 className="mt-2 text-3xl font-bold text-ink">{fw.assistFamily}</h1>

        {error ? (
          <p role="alert" className="mt-4 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        {profile ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
              <p className="text-2xl font-bold text-ink">{profile.individual.fullName}</p>
              <p className="mt-1 text-base text-muted">{profile.individual.mobileMasked}</p>
              <p className="mt-1 text-base text-muted">
                {[profile.individual.village, profile.individual.district, profile.individual.stateName]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p className="mt-2 text-sm font-semibold text-forest">
                {fw.language}: {profile.individual.preferredLanguage}
              </p>
            </div>

            {mode === 'overview' ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setMode('policy')}
                    className="min-h-14 rounded-control bg-forest px-4 text-base font-bold text-white"
                  >
                    {fw.addPolicyAssist}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/field-worker/claims/new?individualId=${individualId}`)}
                    className="min-h-14 rounded-control border border-forest px-4 text-base font-bold text-forest"
                  >
                    {fw.prepareClaim}
                  </button>
                </div>

                <section className="rounded-[1.25rem] border border-line bg-white p-5">
                  <h2 className="text-xl font-bold text-ink">{fw.renewalsTitle}</h2>
                  <div className="mt-3">
                    <WorkerRenewalsPanel individualId={individualId} />
                  </div>
                </section>

                <section className="rounded-[1.25rem] border border-line bg-white p-5">
                  <h2 className="text-xl font-bold text-ink">{messages.dashboard.policiesTitle}</h2>
                  <ul className="mt-3 space-y-3">
                    {profile.policies.map((policy) => {
                      const visual = getInsuranceTypeVisual(policy.insuranceType as InsuranceType)
                      const Icon = visual.icon
                      return (
                        <li key={policy.id} className={cn('rounded-control border border-line p-3', visual.backgroundClass)}>
                          <div className="flex items-start gap-3">
                            <span className={cn('grid h-11 w-11 place-items-center rounded-2xl bg-white', visual.foregroundClass)}>
                              <Icon className="h-5 w-5" aria-hidden />
                            </span>
                            <div>
                              <p className="font-bold text-ink">
                                {messages.policyUpload.types[policy.insuranceType as InsuranceType]}
                              </p>
                              <p className="text-sm text-muted">{policy.policyNumberMasked || '—'}</p>
                              <p className="text-sm font-semibold text-ink">{policy.status}</p>
                              {policy.pendingIndividualConfirm ? (
                                <p className="text-sm font-semibold text-saffron">{fw.pendingConfirm}</p>
                              ) : null}
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>

                <section className="rounded-[1.25rem] border border-line bg-white p-5">
                  <h2 className="text-xl font-bold text-ink">{messages.dashboard.claimsTitle}</h2>
                  <ul className="mt-3 space-y-2">
                    {profile.claimPreparations.length === 0 ? (
                      <li className="text-base text-muted">{messages.dashboard.claimsEmpty}</li>
                    ) : (
                      profile.claimPreparations.map((item) => (
                        <li key={item.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-semibold text-ink">{item.incidentType.replaceAll('_', ' ')}</p>
                            <p className="text-sm text-muted">{item.preparationStatus.replaceAll('_', ' ')}</p>
                          </div>
                          <Link
                            to={`/field-worker/claims/${item.id}?individualId=${individualId}`}
                            className="inline-flex min-h-10 items-center justify-center rounded-control border border-forest px-3 text-sm font-bold text-forest"
                          >
                            {fw.continue}
                          </Link>
                        </li>
                      ))
                    )}
                  </ul>
                </section>

                <section className="rounded-[1.25rem] border border-line bg-white p-5">
                  <h2 className="text-xl font-bold text-ink">{fw.followUps}</h2>
                  <ul className="mt-3 space-y-2">
                    {profile.followUps.map((item) => (
                      <li key={item.id} className="text-base text-ink">
                        <span className="font-semibold">{item.status}</span>: {item.description} ({item.dueDate})
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 space-y-2">
                    <input
                      value={followUpText}
                      onChange={(event) => setFollowUpText(event.target.value)}
                      placeholder={fw.followUpDescription}
                      className="w-full min-h-12 rounded-control border border-line px-3"
                    />
                    <input
                      type="date"
                      value={followUpDate}
                      onChange={(event) => setFollowUpDate(event.target.value)}
                      className="w-full min-h-12 rounded-control border border-line px-3"
                    />
                    <button
                      type="button"
                      onClick={() => void addFollowUp()}
                      className="min-h-11 rounded-control bg-saffron px-4 text-sm font-bold text-ink"
                    >
                      {fw.addFollowUp}
                    </button>
                  </div>
                </section>
              </>
            ) : (
              <div className="space-y-5">
              <div>
                <p id="assist-policy-type" className="mb-2 text-base font-semibold text-ink">
                  {messages.policyUpload.insuranceType}
                </p>
                <InsuranceTypePicker
                  value={values.insuranceType}
                  labelledBy="assist-policy-type"
                  disabled={busy}
                  onChange={(type) => {
                    setValues((current) => changePolicyType(current, type))
                    setFormErrors({})
                  }}
                />
              </div>
              <PolicyForm
                values={values}
                errors={formErrors}
                busy={busy}
                onChange={setValues}
                onSaveDraft={() => void savePolicy('DRAFT')}
                onSaveConfirm={() => void savePolicy('CONFIRMED')}
                onCancel={() => setMode('overview')}
              />
              </div>
            )}
          </div>
        ) : !error ? (
          <p className="mt-6 text-base text-muted">{messages.dashboard.loading}</p>
        ) : null}

        <p className="mt-8">
          <Link to="/field-worker/individuals" className="text-lg font-semibold text-forest underline">
            {fw.backFamilies}
          </Link>
        </p>
      </PageContainer>
    </section>
  )
}
