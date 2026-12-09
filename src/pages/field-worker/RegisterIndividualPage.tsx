import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { INDIAN_STATES } from '@/auth/states'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { fieldBorder, fieldInputClass } from '@/components/auth/Field'
import { PageContainer } from '@/components/PageContainer'
import { fieldWorkerService } from '@/fieldWorker/FieldWorkerService'
import { useLanguage } from '@/i18n/LanguageProvider'

type Stage = 'form' | 'otp' | 'existing' | 'existing-otp'

export function RegisterIndividualPage() {
  return (
    <RoleGuard role="field-worker">
      <RegisterIndividual />
    </RoleGuard>
  )
}

function RegisterIndividual() {
  const { messages, locale } = useLanguage()
  const fw = messages.fieldWorker
  const auth = messages.auth
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [mobile, setMobile] = useState('')
  const [state, setState] = useState('Telangana')
  const [district, setDistrict] = useState('')
  const [village, setVillage] = useState('')
  const [preferredLanguage, setPreferredLanguage] = useState<'EN' | 'TE' | 'HI'>('EN')
  const [registrationConsent, setRegistrationConsent] = useState(false)
  const [requestOngoingAssistance, setRequestOngoingAssistance] = useState(true)
  const [otp, setOtp] = useState('')
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [mobileMasked, setMobileMasked] = useState('')
  const [stage, setStage] = useState<Stage>('form')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onCheckAndContinue(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    if (!registrationConsent) {
      setError(fw.registerConsentRequired)
      return
    }
    if (!fullName.trim() || !district.trim() || !village.trim() || mobile.length !== 10) {
      setError(auth.errors.required)
      return
    }
    setBusy(true)
    const check = await fieldWorkerService.checkIndividualMobile(mobile)
    if (!check.ok) {
      setBusy(false)
      setError(check.message || fw.loadError)
      return
    }
    if (check.value.status === 'already_registered') {
      setBusy(false)
      setMobileMasked(check.value.mobileMasked)
      setStage('existing')
      return
    }

    const started = await fieldWorkerService.startAssistedRegistration({
      fullName: fullName.trim(),
      mobile,
      state,
      district: district.trim(),
      village: village.trim(),
      preferredLanguage,
      registrationConsent: true,
      requestOngoingAssistance,
    })
    setBusy(false)
    if (!started.ok) {
      setError(started.message || fw.loadError)
      return
    }
    setChallengeId(started.value.challengeId)
    setMobileMasked(started.value.mobileMasked)
    setStage('otp')
  }

  async function onVerifyRegister(event: React.FormEvent) {
    event.preventDefault()
    if (!challengeId) return
    setBusy(true)
    setError(null)
    const result = await fieldWorkerService.verifyAssistedRegistration(challengeId, otp)
    setBusy(false)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    if (result.value.canOpenProfile) {
      navigate(`/field-worker/individuals/${result.value.individual.id}`, { replace: true })
      return
    }
    navigate('/field-worker/individuals', { replace: true, state: { notice: result.value.message } })
  }

  async function onStartExistingAccess() {
    setBusy(true)
    setError(null)
    const started = await fieldWorkerService.startAssistedAccess(mobile)
    setBusy(false)
    if (!started.ok) {
      setError(started.message || fw.loadError)
      return
    }
    setChallengeId(started.value.challengeId)
    setMobileMasked(started.value.mobileMasked)
    setOtp('')
    setStage('existing-otp')
  }

  async function onVerifyExisting(event: React.FormEvent) {
    event.preventDefault()
    if (!challengeId) return
    setBusy(true)
    setError(null)
    const result = await fieldWorkerService.verifyAssistedAccess(challengeId, otp)
    setBusy(false)
    if (!result.ok) {
      setError(result.message || fw.loadError)
      return
    }
    navigate(`/field-worker/individuals/${result.value.individual.id}`, { replace: true })
  }

  return (
    <section className="py-10 sm:py-14">
      <PageContainer width="narrow">
        <p className="text-lg font-semibold text-forest">{messages.appName}</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest/10 text-forest">
            <UserPlus className="h-5 w-5" aria-hidden />
          </span>
          <h1 className="text-3xl font-bold text-ink">{fw.addNewFamily}</h1>
        </div>
        <p className="mt-3 text-base text-muted">{fw.addNewFamilyHelp}</p>

        {error ? (
          <p role="alert" className="mt-4 text-base font-semibold text-saffron">
            {error}
          </p>
        ) : null}

        {stage === 'form' ? (
          <form className="mt-6 space-y-4" onSubmit={(event) => void onCheckAndContinue(event)}>
            <div>
              <label className="mb-2 block text-base font-semibold text-ink" htmlFor="reg-name">
                {auth.nameLabel}
              </label>
              <input
                id="reg-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className={`${fieldInputClass} ${fieldBorder(false)}`}
                autoComplete="name"
              />
            </div>
            <div>
              <label className="mb-2 block text-base font-semibold text-ink" htmlFor="reg-mobile">
                {auth.mobileLabel}
              </label>
              <input
                id="reg-mobile"
                value={mobile}
                onChange={(event) => setMobile(event.target.value.replace(/\D/g, '').slice(0, 10))}
                inputMode="numeric"
                className={`${fieldInputClass} ${fieldBorder(false)}`}
                placeholder={messages.home.mobilePlaceholder}
              />
              <p className="mt-1 text-sm text-muted">{fw.familyMobileOnly}</p>
            </div>
            <div>
              <label className="mb-2 block text-base font-semibold text-ink" htmlFor="reg-state">
                {auth.stateLabel}
              </label>
              <select
                id="reg-state"
                value={state}
                onChange={(event) => setState(event.target.value)}
                className={`${fieldInputClass} ${fieldBorder(false)}`}
              >
                {INDIAN_STATES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {locale === 'te' ? item.te : item.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-2 block text-base font-semibold text-ink" htmlFor="reg-district">
                {auth.districtLabel}
              </label>
              <input
                id="reg-district"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                className={`${fieldInputClass} ${fieldBorder(false)}`}
              />
            </div>
            <div>
              <label className="mb-2 block text-base font-semibold text-ink" htmlFor="reg-village">
                {auth.villageLabel}
              </label>
              <input
                id="reg-village"
                value={village}
                onChange={(event) => setVillage(event.target.value)}
                className={`${fieldInputClass} ${fieldBorder(false)}`}
              />
            </div>
            <div>
              <label className="mb-2 block text-base font-semibold text-ink" htmlFor="reg-lang">
                {auth.preferredLanguage}
              </label>
              <select
                id="reg-lang"
                value={preferredLanguage}
                onChange={(event) => setPreferredLanguage(event.target.value as 'EN' | 'TE' | 'HI')}
                className={`${fieldInputClass} ${fieldBorder(false)}`}
              >
                <option value="EN">{fw.langEnglish}</option>
                <option value="TE">{fw.langTelugu}</option>
                <option value="HI">{fw.langHindi}</option>
              </select>
            </div>

            <label className="flex items-start gap-3 rounded-control border border-line bg-white p-3 text-base text-ink">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5"
                checked={registrationConsent}
                onChange={(event) => setRegistrationConsent(event.target.checked)}
              />
              <span>{fw.registrationConsentText}</span>
            </label>

            <label className="flex items-start gap-3 rounded-control border border-line bg-white p-3 text-base text-ink">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5"
                checked={requestOngoingAssistance}
                onChange={(event) => setRequestOngoingAssistance(event.target.checked)}
              />
              <span>{fw.ongoingAssistanceText}</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="min-h-12 w-full rounded-control bg-forest text-base font-bold text-white disabled:opacity-60"
            >
              {fw.sendFamilyOtp}
            </button>
          </form>
        ) : null}

        {stage === 'otp' ? (
          <form className="mt-6 space-y-4" onSubmit={(event) => void onVerifyRegister(event)}>
            <p className="text-base text-muted">
              {fw.otpSentTo.replace('{mobile}', mobileMasked)}
            </p>
            <input
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              className={`${fieldInputClass} ${fieldBorder(false)}`}
              placeholder={auth.otpTitle}
              autoComplete="one-time-code"
            />
            <button
              type="submit"
              disabled={busy || otp.length !== 6}
              className="min-h-12 w-full rounded-control bg-forest text-base font-bold text-white disabled:opacity-60"
            >
              {auth.verify}
            </button>
            <button
              type="button"
              onClick={() => {
                setStage('form')
                setOtp('')
                setChallengeId(null)
              }}
              className="min-h-11 w-full rounded-control border border-line text-base font-bold text-ink"
            >
              {auth.back}
            </button>
          </form>
        ) : null}

        {stage === 'existing' ? (
          <div className="mt-6 space-y-4 rounded-[1.25rem] border border-line bg-white p-5">
            <p className="text-lg font-bold text-ink">{fw.existingFamilyTitle}</p>
            <p className="text-base text-muted">
              {fw.existingFamilyBody.replace('{mobile}', mobileMasked)}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onStartExistingAccess()}
              className="min-h-12 w-full rounded-control bg-forest text-base font-bold text-white"
            >
              {fw.requestExistingAccess}
            </button>
            <button
              type="button"
              onClick={() => setStage('form')}
              className="min-h-11 w-full rounded-control border border-line text-base font-bold text-ink"
            >
              {auth.back}
            </button>
          </div>
        ) : null}

        {stage === 'existing-otp' ? (
          <form className="mt-6 space-y-4" onSubmit={(event) => void onVerifyExisting(event)}>
            <p className="text-base text-muted">
              {fw.existingOtpHelp.replace('{mobile}', mobileMasked)}
            </p>
            <input
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              className={`${fieldInputClass} ${fieldBorder(false)}`}
              placeholder={auth.otpTitle}
              autoComplete="one-time-code"
            />
            <button
              type="submit"
              disabled={busy || otp.length !== 6}
              className="min-h-12 w-full rounded-control bg-forest text-base font-bold text-white disabled:opacity-60"
            >
              {auth.verify}
            </button>
          </form>
        ) : null}

        <p className="mt-8">
          <Link to="/field-worker/dashboard" className="text-lg font-semibold text-forest underline">
            {fw.backDashboard}
          </Link>
        </p>
      </PageContainer>
    </section>
  )
}
