import { useEffect, useId, useState, type FormEvent } from 'react'
import { formatMobile } from '@/auth/AuthenticationService'
import { AuthButton, FieldError, fieldBorder, fieldInputClass } from '@/components/auth/Field'
import { VoiceDigits } from '@/components/auth/VoiceDigits'
import { fill } from '@/auth/text'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

const RESEND_SECONDS = 30

type OtpVerificationProps = {
  mobile: string
  error: string | null
  submitting: boolean
  tone: 'forest' | 'saffron'
  onVerify: (otp: string) => void
  onResend: () => void
  onChangeNumber: () => void
}

export function OtpVerification({
  mobile,
  error,
  submitting,
  tone,
  onVerify,
  onResend,
  onChangeNumber,
}: OtpVerificationProps) {
  const { messages } = useLanguage()
  const auth = messages.auth
  const inputId = useId()
  const errorId = `${inputId}-error`
  const [otp, setOtp] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const [seconds, setSeconds] = useState(RESEND_SECONDS)
  const shownError = localError ?? error

  useEffect(() => {
    if (seconds <= 0) return
    const id = window.setTimeout(() => setSeconds((current) => current - 1), 1000)
    return () => window.clearTimeout(id)
  }, [seconds])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!/^\d{6}$/.test(otp)) {
      setLocalError(auth.errors.otp)
      return
    }
    setLocalError(null)
    // OTP is verified only by the Express backend.
    onVerify(otp)
  }

  function resend() {
    setSeconds(RESEND_SECONDS)
    setOtp('')
    setLocalError(null)
    onResend()
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <p className="text-lg text-ink">{formatMobile(mobile)}</p>
      <div>
        <label htmlFor={inputId} className="text-lg font-semibold text-ink">
          {auth.otpTitle}
        </label>
        <p className="mt-1 text-base text-muted">{auth.otpHelp}</p>
        <input
          id={inputId}
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={otp}
          onChange={(event) => {
            setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
            setLocalError(null)
          }}
          aria-invalid={Boolean(shownError)}
          aria-describedby={shownError ? errorId : undefined}
          className={cn(fieldInputClass, 'mt-2 tracking-[0.3em]', fieldBorder(Boolean(shownError)))}
        />
        {shownError ? <FieldError id={errorId}>{shownError}</FieldError> : null}
      </div>
      {/* The code screen opens after a tap on Continue, so the browser allows reading the prompt aloud. */}
      <VoiceDigits
        kind="otp"
        length={6}
        autoSpeak
        disabled={submitting}
        onDigits={(digits) => {
          setOtp(digits)
          setLocalError(null)
        }}
      />
      <AuthButton type="submit" tone={tone} disabled={submitting}>
        {submitting ? auth.waiting : auth.verify}
      </AuthButton>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={resend}
          disabled={seconds > 0 || submitting}
          className="min-h-12 text-left text-lg font-semibold text-forest disabled:text-muted"
        >
          {seconds > 0 ? fill(auth.resendIn, { seconds: String(seconds) }) : auth.resend}
        </button>
        <button type="button" onClick={onChangeNumber} className="min-h-12 text-left text-lg font-semibold text-ink">
          {auth.changeNumber}
        </button>
      </div>
    </form>
  )
}
