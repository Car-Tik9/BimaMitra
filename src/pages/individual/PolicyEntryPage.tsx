import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { FieldError } from '@/components/auth/Field'
import { InsuranceTypePicker } from '@/components/policies'
import { PolicyForm } from '@/components/policies/PolicyForm'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import { createEmptyPolicyForm, validatePolicyForm, type PolicyFormErrors, type PolicyFormValues } from '@/policies/form'
import { policyService } from '@/policies/PolicyService'
import type { InsuranceType, PolicyStatus } from '@/policies/types'

export function PolicyEntryPage() {
  return (
    <RoleGuard role="individual">
      <PolicyEntry />
    </RoleGuard>
  )
}

function PolicyEntry() {
  const { messages } = useLanguage()
  const copy = messages.policyForm
  const navigate = useNavigate()
  const [step, setStep] = useState<'type' | 'form'>('type')
  const [typeError, setTypeError] = useState<string | null>(null)
  const [selectedType, setSelectedType] = useState<InsuranceType | ''>('')
  const [values, setValues] = useState<PolicyFormValues | null>(null)
  const [errors, setErrors] = useState<PolicyFormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)

  function continueWithType() {
    if (!selectedType) {
      setTypeError(messages.policyUpload.errors.typeRequired)
      return
    }
    setTypeError(null)
    setValues(createEmptyPolicyForm(selectedType))
    setStep('form')
  }

  async function save(status: PolicyStatus) {
    if (!values) return
    const nextErrors = validatePolicyForm(values, status, copy)
    setErrors(nextErrors)
    setFormError(null)
    if (Object.keys(nextErrors).length) return

    setBusy(true)
    setProgress(values.document ? 0 : null)
    const result = await policyService.create(values, status, setProgress)
    setBusy(false)
    setProgress(null)

    if (!result.ok) {
      setFormError(result.message || copy.errors.saveFailed)
      return
    }

    navigate(`/individual/policies/${result.value.id}`, {
      replace: true,
      state: { policiesRefresh: Date.now() },
    })
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <div className="mx-auto max-w-xl">
          <p className="text-lg font-semibold text-forest">{messages.appName}</p>
          <h1 className="mt-2 text-3xl font-bold text-ink sm:text-4xl">{copy.title}</h1>
          <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">{copy.help}</p>

          {step === 'type' ? (
            <div className="mt-6 space-y-5">
              <p id="policy-type-label" className="text-base font-semibold text-ink">
                {messages.policyUpload.insuranceType}
              </p>
              <InsuranceTypePicker
                value={selectedType}
                labelledBy="policy-type-label"
                invalid={Boolean(typeError)}
                onChange={(type) => {
                  setSelectedType(type)
                  setTypeError(null)
                }}
              />
              {typeError ? <FieldError id="policy-type-error">{typeError}</FieldError> : null}
              <button
                type="button"
                onClick={continueWithType}
                className="inline-flex min-h-14 w-full items-center justify-center rounded-control bg-forest px-5 text-lg font-semibold text-white"
              >
                {copy.continue}
              </button>
              <Link
                to="/individual/dashboard"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-control border border-line bg-white px-5 text-base font-semibold text-ink"
              >
                {copy.cancel}
              </Link>
            </div>
          ) : values ? (
            <div className="mt-6">
              <PolicyForm
                values={values}
                errors={errors}
                formError={formError}
                busy={busy}
                progress={progress}
                onChange={setValues}
                onSaveDraft={() => void save('DRAFT')}
                onSaveConfirm={() => void save('CONFIRMED')}
                onCancel={() => navigate('/individual/dashboard')}
              />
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
