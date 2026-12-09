import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PolicyForm } from '@/components/policies/PolicyForm'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import {
  policyToFormValues,
  validatePolicyForm,
  type PolicyFormErrors,
  type PolicyFormValues,
} from '@/policies/form'
import { policyService } from '@/policies/PolicyService'
import type { PolicyStatus } from '@/policies/types'

export function PolicyEditPage() {
  return (
    <RoleGuard role="individual">
      <PolicyEdit />
    </RoleGuard>
  )
}

function PolicyEdit() {
  const { id = '' } = useParams()
  const { messages } = useLanguage()
  const copy = messages.policyForm
  const navigate = useNavigate()
  const [values, setValues] = useState<PolicyFormValues | null>(null)
  const [existingFilename, setExistingFilename] = useState<string | null>(null)
  const [errors, setErrors] = useState<PolicyFormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void policyService.get(id).then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) {
        setFormError(result.message || copy.errors.loadFailed)
        return
      }
      setValues(policyToFormValues(result.value))
      setExistingFilename(result.value.originalFilename)
    })
    return () => {
      active = false
    }
  }, [id, copy.errors.loadFailed])

  async function save(status: PolicyStatus) {
    if (!values) return
    const nextErrors = validatePolicyForm(values, status, copy)
    setErrors(nextErrors)
    setFormError(null)
    if (Object.keys(nextErrors).length) return

    setBusy(true)
    setProgress(values.document ? 0 : null)
    const result = await policyService.update(id, values, status, setProgress)
    setBusy(false)
    setProgress(null)

    if (!result.ok) {
      setFormError(result.message || copy.errors.saveFailed)
      return
    }

    navigate(`/individual/policies/${id}`, {
      replace: true,
      state: { policiesRefresh: Date.now() },
    })
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <div className="mx-auto max-w-xl">
          <p className="text-lg font-semibold text-forest">{messages.appName}</p>
          <h1 className="mt-2 text-3xl font-bold text-ink sm:text-4xl">{copy.editTitle}</h1>
          <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">{copy.editHelp}</p>

          <div className="mt-6">
            {loading ? (
              <p className="text-base text-muted">{messages.dashboard.loading}</p>
            ) : values ? (
              <PolicyForm
                values={values}
                errors={errors}
                formError={formError}
                busy={busy}
                progress={progress}
                existingFilename={existingFilename}
                onChange={setValues}
                onSaveDraft={() => void save('DRAFT')}
                onSaveConfirm={() => void save('CONFIRMED')}
                onCancel={() => navigate(`/individual/policies/${id}`)}
              />
            ) : formError ? (
              <p role="alert" className="text-base font-semibold text-saffron">
                {formError}
              </p>
            ) : null}
          </div>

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
