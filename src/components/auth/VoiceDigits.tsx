/**
 * Voice help on the sign-in screens, for people who find typing hard:
 * - "Listen" reads the step aloud ("Please say your 10 digit mobile number").
 * - Hold the mic and say the number: Whisper hears it, the digits go into the box,
 *   and the app reads them back so the person can check before pressing the button.
 * Nothing is submitted by voice; the person still presses Continue / Verify.
 */
import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { fill } from '@/auth/text'
import { HoldToSpeakButton, VoiceStatus } from '@/components/voice/HoldToSpeak'
import { useLanguage } from '@/i18n/LanguageProvider'
import { digitsForSpeech, spokenDigits } from '@/voice/digits'
import { speakText, stopSpeaking } from '@/voice/speech'
import { useHoldToSpeak } from '@/voice/useHoldToSpeak'

type VoiceDigitsProps = {
  kind: 'mobile' | 'otp'
  /** 10 for a mobile number, 6 for an OTP */
  length: number
  onDigits: (digits: string) => void
  /** Read the prompt as soon as this appears (only after a tap, or the browser blocks it). */
  autoSpeak?: boolean
  disabled?: boolean
}

/** "+91 98480 12345" or "098480 12345" said aloud: keep the 10-digit number. */
function trimMobile(digits: string) {
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1)
  return digits
}

export function VoiceDigits({ kind, length, onDigits, autoSpeak = false, disabled = false }: VoiceDigitsProps) {
  const { locale, messages } = useLanguage()
  const copy = messages.auth.voice
  const prompt = kind === 'mobile' ? copy.sayMobile : copy.sayOtp
  const [feedback, setFeedback] = useState('')

  const say = (text: string) => void speakText(text, locale, () => {})

  const voice = useHoldToSpeak(
    (text) => {
      const heard = spokenDigits(text)
      const digits = (kind === 'mobile' ? trimMobile(heard) : heard).slice(0, length)
      let reply: string
      if (!digits) reply = copy.noDigits
      else {
        onDigits(digits)
        reply =
          digits.length < length
            ? fill(copy.heardShort, { count: String(digits.length), needed: String(length) })
            : fill(copy.heard, {
                digits: digitsForSpeech(digits),
                button: kind === 'mobile' ? messages.continue : messages.auth.verify,
              })
      }
      setFeedback(reply)
      say(reply)
    },
    disabled,
    // Whisper listens in the app's language; numbers come back as digits in all three.
    locale,
  )
  // Stop any voice playing before the mic opens, so it is not recorded.
  const mic = {
    ...voice,
    start: async () => {
      stopSpeaking()
      setFeedback('')
      await voice.start()
    },
  }

  useEffect(() => {
    if (autoSpeak) say(prompt)
    return () => stopSpeaking()
    // Only when this step first appears, or the language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSpeak, locale])

  const buttonLang = locale === 'te' ? 'te' : 'en'
  return (
    <div>
      <div className="flex items-center gap-3 rounded-control bg-saffron/10 px-3 py-2">
        <HoldToSpeakButton voice={mic} lang={buttonLang} disabled={disabled} />
        <p className="min-w-0 flex-1 text-base font-semibold leading-snug text-ink">
          {kind === 'mobile' ? copy.holdMobile : copy.holdOtp}
        </p>
        <button
          type="button"
          onClick={() => say(prompt)}
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-control border border-line bg-white px-3 text-base font-semibold text-forest"
        >
          <Volume2 className="h-5 w-5" aria-hidden />
          {copy.listen}
        </button>
      </div>
      <VoiceStatus voice={voice} lang={buttonLang} />
      {feedback && !voice.recording && !voice.transcribing ? (
        <p className="px-1 pt-2 text-base text-ink" aria-live="polite">
          {feedback}
        </p>
      ) : null}
    </div>
  )
}
