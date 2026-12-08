import { useId, useState, type FormEvent } from 'react'
import { ArrowLeft, HardHat, ShieldAlert, ShieldCheck, Users } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  authenticationService,
  homePath,
  isAuthSession,
} from '@/auth/AuthenticationService'
import { useAuth } from '@/auth/AuthProvider'
import { authErrorMessage } from '@/auth/text'
import type { FamilyRegistration, OtpChallenge, OtpPurpose, RegistrationPending } from '@/auth/types'
import { isIndianMobile, normalizeMobile } from '@/auth/validation'
import { AuthButton, FormAlert } from '@/components/auth/Field'
import { MobileNumberInput } from '@/components/auth/MobileNumberInput'
import { OtpVerification } from '@/components/auth/OtpVerification'
import { RegistrationForm } from '@/components/auth/RegistrationForm'
import { FamilyProtectionIllustration } from '@/components/FamilyProtectionIllustration'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

type UiRole = 'family' | 'worker'
type Stage = 'mobile' | 'otp' | 'register' | 'denied'

export function HomeAuthCard() {
  const { messages, setLocale } = useLanguage()
  const { session, setSession } = useAuth()
  const navigate = useNavigate()
  const home = messages.home
  const auth = messages.auth
  const progressId = useId()

  const [role, setRole] = useState<UiRole>('family')
  const [stage, setStage] = useState<Stage>('mobile')
  const [mobile, setMobile] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [otpError, setOtpError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null)
  const [pending, setPending] = useState<RegistrationPending | null>(null)

  if (session) return <Navigate to={homePath(session.role)} replace />

  const purpose: OtpPurpose = role === 'family' ? 'family-login' : 'worker-login'
  const label = role === 'family' ? home.familyLoginLabel : home.workerLoginLabel
  const hint = role === 'family' ? home.familyLoginHint : home.workerLoginHint
  const showIllustration = stage === 'mobile' || stage === 'denied'

  function resetToMobile(nextMobile = '') {
    authenticationService.clearChallenge()
    setChallenge(null)
    setPending(null)
    setOtpError(null)
    setFormError(null)
    setFieldError(null)
    setSubmitting(false)
    setMobile(nextMobile)
    setStage('mobile')
  }

  function onRoleChange(next: UiRole) {
    if (next === role && stage === 'mobile') return
    setRole(next)
    resetToMobile(mobile)
  }

  async function onContinue(event: FormEvent) {
    event.preventDefault()
    const next = normalizeMobile(mobile)
    if (!isIndianMobile(next)) {
      setFieldError(auth.errors.mobile)
      return
    }
    setFieldError(null)
    setFormError(null)
    setSubmitting(true)

    const result =
      role === 'family'
        ? await authenticationService.requestFamilyOtp(next)
        : await authenticationService.requestWorkerOtp(next)

    setSubmitting(false)

    if (!result.ok) {
      if (result.error === 'worker-not-authorised') {
        setStage('denied')
        return
      }
      setFormError(authErrorMessage(result.error, auth, result.message))
      return
    }

    setChallenge(result.value)
    setOtpError(null)
    setStage('otp')
  }

  async function onVerify(otp: string) {
    if (!challenge) return
    setSubmitting(true)
    setOtpError(null)
    const result = await authenticationService.verifyOtp(purpose, otp)
    setSubmitting(false)

    if (!result.ok) {
      setOtpError(authErrorMessage(result.error, auth, result.message))
      return
    }

    if (isAuthSession(result.value)) {
      if (result.value.preferredLanguage) setLocale(result.value.preferredLanguage)
      setSession(result.value)
      navigate(homePath(result.value.role), { replace: true })
      return
    }

    setPending(result.value)
    setStage('register')
  }

  async function onResend() {
    setSubmitting(true)
    setOtpError(null)
    const result = await authenticationService.resendOtp(purpose)
    setSubmitting(false)
    if (!result.ok) {
      if (result.error === 'worker-not-authorised') {
        setStage('denied')
        return
      }
      setOtpError(authErrorMessage(result.error, auth, result.message))
      return
    }
    setChallenge(result.value)
  }

  async function onRegister(value: FamilyRegistration) {
    if (!pending) return
    setSubmitting(true)
    setFormError(null)
    const result = await authenticationService.completeFamilyRegistration(pending.registrationToken, {
      name: value.name,
      state: value.state,
      district: value.district,
      village: value.village,
      preferredLanguage: value.preferredLanguage,
    })
    setSubmitting(false)
    if (!result.ok) {
      setFormError(authErrorMessage(result.error, auth, result.message))
      return
    }
    setLocale(value.preferredLanguage)
    setSession(result.value)
    navigate(homePath(result.value.role), { replace: true })
  }

  const heading =
    stage === 'otp'
      ? auth.otpTitle
      : stage === 'register'
        ? auth.registerTitle
        : stage === 'denied'
          ? auth.accessTitle
          : home.welcome

  const subtitle =
    stage === 'otp'
      ? auth.otpHelp
      : stage === 'register'
        ? auth.registerHelp
        : stage === 'denied'
          ? auth.accessBody
          : home.chooseContinue

  return (
    <section
      className="home-auth-card relative overflow-hidden rounded-[1.375rem] border border-line/80 bg-white shadow-[0_22px_55px_-28px_rgb(7_92_67_/_0.42)]"
      aria-labelledby="home-auth-heading"
    >
      <div
        className={cn(
          'grid min-h-0 gap-5 p-5 sm:p-6 lg:items-stretch lg:gap-6 lg:p-7',
          showIllustration ? 'lg:grid-cols-[0.65fr_0.35fr]' : 'lg:grid-cols-1',
        )}
      >
        <div className="flex min-w-0 flex-col">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-forest text-white shadow-soft">
              {stage === 'denied' ? (
                <ShieldAlert className="h-5 w-5" aria-hidden strokeWidth={2.25} />
              ) : (
                <ShieldCheck className="h-5 w-5" aria-hidden strokeWidth={2.25} />
              )}
            </span>
            <div className="min-w-0">
              <h2 id="home-auth-heading" className="text-[1.375rem] font-bold text-ink sm:text-2xl">
                {heading}
              </h2>
              <p className="mt-1 text-base text-muted">{subtitle}</p>
            </div>
          </div>

          {stage !== 'denied' ? (
            <AuthProgress
              id={progressId}
              stage={stage}
              includeRegister={role === 'family'}
              labels={{
                mobile: home.stepMobile,
                verify: home.stepVerify,
                register: home.stepRegister,
              }}
            />
          ) : null}

          {stage === 'mobile' || stage === 'otp' ? (
            <div
              role="group"
              aria-label={home.chooseContinue}
              className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-ivory p-1.5"
            >
              <RoleButton
                active={role === 'family'}
                icon={Users}
                label={home.familyRole}
                disabled={stage === 'otp' || submitting}
                onClick={() => onRoleChange('family')}
              />
              <RoleButton
                active={role === 'worker'}
                icon={HardHat}
                label={home.workerRole}
                disabled={stage === 'otp' || submitting}
                onClick={() => onRoleChange('worker')}
              />
            </div>
          ) : null}

          <div className="mt-5 flex-1">
            {stage === 'mobile' ? (
              <form className="flex flex-col gap-4" onSubmit={onContinue} noValidate>
                {formError ? <FormAlert>{formError}</FormAlert> : null}
                <MobileNumberInput
                  label={label}
                  value={mobile}
                  onChange={(value) => {
                    setMobile(value)
                    if (fieldError) setFieldError(null)
                  }}
                  error={fieldError}
                />
                <p className="-mt-2 text-base leading-snug text-muted">{hint}</p>
                <AuthButton type="submit" disabled={submitting}>
                  {submitting ? auth.waiting : `${messages.continue} →`}
                </AuthButton>
                {role === 'family' ? (
                  <>
                    <div className="flex items-center gap-3" aria-hidden>
                      <div className="h-px flex-1 bg-line" />
                      <span className="text-base font-semibold text-muted">{home.or}</span>
                      <div className="h-px flex-1 bg-line" />
                    </div>
                    <p className="text-base leading-snug text-muted">{home.newUserNote}</p>
                  </>
                ) : null}
              </form>
            ) : null}

            {stage === 'otp' && challenge ? (
              <OtpVerification
                mobile={challenge.mobile}
                error={otpError}
                submitting={submitting}
                tone={role === 'worker' ? 'saffron' : 'forest'}
                onVerify={onVerify}
                onResend={() => void onResend()}
                onChangeNumber={() => resetToMobile(challenge.mobile)}
              />
            ) : null}

            {stage === 'register' && pending ? (
              <div className="grid gap-4">
                <button
                  type="button"
                  onClick={() => resetToMobile(pending.mobile)}
                  className="inline-flex min-h-11 w-fit items-center gap-2 text-base font-semibold text-forest"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  {auth.changeNumber}
                </button>
                <RegistrationForm
                  submitting={submitting}
                  serverError={formError}
                  lockedMobile={pending.mobile}
                  onSubmit={(value) => void onRegister(value)}
                />
              </div>
            ) : null}

            {stage === 'denied' ? (
              <div className="grid gap-4">
                <FormAlert>{auth.accessBody}</FormAlert>
                <AuthButton type="button" onClick={() => resetToMobile(mobile)}>
                  {auth.changeNumber}
                </AuthButton>
                <button
                  type="button"
                  onClick={() => {
                    setRole('family')
                    resetToMobile('')
                  }}
                  className="min-h-11 text-left text-base font-semibold text-forest"
                >
                  {auth.back}
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {showIllustration ? (
          <div className="relative flex items-center justify-center rounded-[1.25rem] bg-[linear-gradient(160deg,rgb(232_247_239)_0%,rgb(255_249_238)_100%)] px-3 py-4 sm:py-5 lg:px-4 lg:py-3">
            <FamilyProtectionIllustration alt={home.protectAlt} className="w-full max-w-[14.5rem] sm:max-w-[15.5rem]" />
          </div>
        ) : null}
      </div>
    </section>
  )
}

function AuthProgress({
  id,
  stage,
  includeRegister,
  labels,
}: {
  id: string
  stage: Stage
  includeRegister: boolean
  labels: { mobile: string; verify: string; register: string }
}) {
  const steps = includeRegister
    ? ([
        { id: 'mobile', label: labels.mobile },
        { id: 'otp', label: labels.verify },
        { id: 'register', label: labels.register },
      ] as const)
    : ([
        { id: 'mobile', label: labels.mobile },
        { id: 'otp', label: labels.verify },
      ] as const)

  const activeIndex = stage === 'mobile' ? 0 : stage === 'otp' ? 1 : stage === 'register' ? 2 : 0

  return (
    <ol id={id} className="mt-4 flex flex-wrap items-center gap-2" aria-label="Progress">
      {steps.map((step, index) => {
        const active = index === activeIndex
        const done = index < activeIndex
        return (
          <li key={step.id} className="flex items-center gap-2">
            {index > 0 ? <span className="h-px w-4 bg-line sm:w-6" aria-hidden /> : null}
            <span
              className={cn(
                'inline-flex min-h-8 items-center rounded-full px-3 text-sm font-semibold',
                active && 'bg-forest text-white',
                done && 'bg-leaf/15 text-forest',
                !active && !done && 'bg-ivory text-muted',
              )}
              aria-current={active ? 'step' : undefined}
            >
              {index + 1}. {step.label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function RoleButton({
  active,
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  active: boolean
  icon: typeof Users
  label: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-base font-bold transition sm:text-lg disabled:cursor-not-allowed disabled:opacity-70',
        active ? 'bg-forest text-white shadow-soft' : 'bg-transparent text-ink hover:bg-white/80',
      )}
    >
      <Icon className="h-5 w-5" aria-hidden strokeWidth={2.25} />
      <span className="truncate">{label}</span>
    </button>
  )
}
