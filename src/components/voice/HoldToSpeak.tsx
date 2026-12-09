import { LoaderCircle, Mic, Square } from 'lucide-react'
import { cn } from '@/lib/cn'
import { SPEECH_LANGUAGES, type HoldToSpeak, type SpeechLanguage } from '@/voice/useHoldToSpeak'

type Lang = 'en' | 'te' | 'hi'
const t = (lang: Lang, en: string, te: string, hi?: string) => (lang === 'te' ? te : lang === 'hi' ? (hi ?? en) : en)

/** The microphone button: hold to speak, release to stop. Mouse, touch and keyboard (hold Space or Enter). */
export function HoldToSpeakButton({ voice, lang, disabled = false }: { voice: HoldToSpeak; lang: Lang; disabled?: boolean }) {
  const label = t(lang, 'Hold to speak', 'నొక్కి పట్టి మాట్లాడండి', 'दबाकर बोलें')
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture?.(e.pointerId)
        void voice.start()
      }}
      onPointerUp={voice.stop}
      onPointerCancel={voice.stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault()
          void voice.start()
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') voice.stop()
      }}
      disabled={disabled || voice.transcribing}
      aria-label={label}
      aria-pressed={voice.recording}
      title={label}
      className={cn(
        'grid min-h-12 w-12 shrink-0 touch-none select-none place-items-center rounded-control disabled:opacity-50',
        voice.recording ? 'animate-pulse bg-red-600 text-white' : 'bg-saffron text-ink',
      )}
    >
      {voice.recording ? <Square className="h-5 w-5" aria-hidden /> : <Mic className="h-5 w-5" aria-hidden />}
    </button>
  )
}

/** "Listening…", "Converting…" and errors, under the input. */
export function VoiceStatus({ voice, lang }: { voice: HoldToSpeak; lang: Lang }) {
  if (voice.recording)
    return (
      <p className="px-1 pt-2 text-sm text-red-600" aria-live="polite">
        {t(lang, 'Listening… keep holding, release when you finish.', 'వింటున్నాను… నొక్కి పట్టుకోండి, మాట్లాడటం అయ్యాక వదలండి.', 'सुन रहे हैं… दबाए रखें, बोलना खत्म हो तो छोड़ दें।')}
      </p>
    )
  if (voice.transcribing)
    return (
      <p className="flex items-center gap-2 px-1 pt-2 text-sm text-muted" aria-live="polite">
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
        {t(lang, 'Converting your voice into text…', 'మీ మాటలను టెక్స్ట్‌గా మారుస్తున్నాము…', 'आपकी आवाज़ को लिखे शब्दों में बदल रहे हैं…')}
      </p>
    )
  if (!voice.error) return null
  const message =
    voice.error === 'too-short'
      ? t(lang, 'Hold the button while you speak, then let go.', 'మాట్లాడుతున్నంత సేపు బటన్ నొక్కి పట్టుకోండి, తర్వాత వదలండి.', 'बोलते समय बटन दबाए रखें, फिर छोड़ दें।')
      : voice.error === 'failed'
        ? t(lang, 'Voice processing failed. Please try again.', 'వాయిస్ ప్రాసెసింగ్ విఫలమైంది. మళ్లీ ప్రయత్నించండి.', 'आवाज़ समझ नहीं आई। कृपया फिर से कोशिश करें।')
        : voice.error
  return (
    <p role="alert" className="px-1 pt-2 text-sm text-red-600">
      {message}
    </p>
  )
}

/** Shown after speaking: the text is in the input box; nothing is sent until the person taps Send. */
export function HeardBar({ lang, onSend, onRetry }: { lang: Lang; onSend: () => void; onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-2 rounded-control bg-saffron/10 px-3 py-2" aria-live="polite">
      <p className="text-sm font-semibold text-ink">
        {t(lang, 'Check what I heard. Fix it if needed, then send.', 'నేను విన్నది సరిచూడండి. అవసరమైతే సరిచేసి పంపండి.', 'मैंने जो सुना उसे जाँचें। ज़रूरत हो तो ठीक करें, फिर भेजें।')}
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={onSend} className="min-h-11 flex-1 rounded-control bg-forest px-4 text-base font-bold text-white">
          {t(lang, 'Send', 'పంపండి', 'भेजें')}
        </button>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 flex-1 rounded-control border border-line bg-white px-4 text-base font-semibold text-ink"
        >
          {t(lang, 'Try again', 'మళ్లీ ప్రయత్నించండి', 'फिर से कोशिश करें')}
        </button>
      </div>
    </div>
  )
}

/** Which language to listen for. English by default. */
export function SpeechLanguageSelect({ voice, lang }: { voice: HoldToSpeak; lang: Lang }) {
  const label = t(lang, 'Speaking language', 'మాట్లాడే భాష', 'बोलने की भाषा')
  return (
    <label className="flex items-center gap-2 px-1 pt-2 text-sm text-muted">
      <span>{label}:</span>
      <select
        value={voice.language}
        onChange={(e) => voice.setLanguage(e.target.value as SpeechLanguage)}
        disabled={voice.recording || voice.transcribing}
        aria-label={label}
        className="min-h-9 rounded-control border border-line bg-white px-2 text-sm font-semibold text-ink"
      >
        {SPEECH_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  )
}
