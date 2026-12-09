import { useId } from 'react'
import { Headset, Mic } from 'lucide-react'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import { useVoice, type VoiceNotice } from '@/voice/VoiceProvider'

const ICON = 'h-[1.125rem] w-[1.125rem]'

type VoiceAssistantProps = {
  compact?: boolean
}

export function VoiceAssistant({ compact = false }: VoiceAssistantProps) {
  const statusId = useId()
  const { messages, locale } = useLanguage()
  const voice = useVoice()
  const voiceCopy = messages.voice
  const statusLine = statusText(voice.phase, voice.recognitionSupported, voice.notice, voiceCopy)
  const showTeluguNote = locale === 'te' && voice.synthesisSupported && voice.teluguVoiceMissing
  const state = voiceState(voice.phase, voice.recognitionSupported, voice.notice)

  if (compact) {
    const listening = voice.phase === 'listening'
    const VoiceIcon = listening ? Mic : Headset
    return (
      <div className="relative">
        <span id={statusId} className="sr-only" aria-live="polite">
          {state === 'idle' ? voiceCopy.hint : statusLine}
          {voice.transcript ? ` ${voiceCopy.heard}: ${voice.transcript}` : ''}
          {voice.reply ? ` ${voice.reply}` : ''}
        </span>
        <button
          type="button"
          onClick={voice.toggle}
          aria-label={voiceCopy.voiceHelp}
          aria-describedby={statusId}
          aria-pressed={listening}
          aria-busy={voice.phase === 'processing'}
          title={state === 'idle' ? voiceCopy.hint : statusLine}
          className={cn(
            'relative inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-amber px-3 text-sm font-bold text-ink shadow-soft transition hover:bg-amber/90 sm:px-4 sm:text-base',
            state === 'error' && 'bg-white text-ink ring-2 ring-ink/20',
            (state === 'success' || state === 'processing' || state === 'speaking') &&
              'bg-indigo text-white hover:bg-indigo/95',
            listening && 'ring-2 ring-amber ring-offset-2 ring-offset-white',
          )}
        >
          {listening ? (
            <span
              className="mic-ring pointer-events-none absolute inset-0 rounded-full border-2 border-amber"
              data-active="true"
              aria-hidden="true"
            />
          ) : null}
          <VoiceIcon className={cn('relative shrink-0', ICON)} aria-hidden="true" strokeWidth={2.35} />
          <span className="relative hidden sm:inline">
            {listening ? voiceCopy.listening : voiceCopy.voiceHelp}
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1 sm:max-w-xs sm:text-right">
        <div id={statusId} aria-live="polite" data-voice-state={state}>
          {state === 'idle' ? (
            <p className="text-base leading-snug font-semibold text-ink">{voiceCopy.hint}</p>
          ) : (
            <p className="text-base leading-snug font-semibold text-ink">
              <span
                className={cn(
                  'inline-flex min-h-8 items-center rounded-full border px-3 font-bold',
                  state === 'listening' && 'border-saffron bg-white text-ink',
                  state === 'processing' && 'border-forest bg-white text-forest',
                  state === 'success' && 'border-forest bg-forest text-white',
                  state === 'speaking' && 'border-forest bg-white text-ink',
                  state === 'error' && 'border-ink bg-white text-ink',
                )}
              >
                {stateLabel(state, voiceCopy)}
              </span>
            </p>
          )}
          {state === 'error' ? <p className="mt-1 text-base leading-snug text-ink">{statusLine}</p> : null}
        </div>
        {voice.transcript ? (
          <p className="mt-1 text-base leading-snug text-muted">
            {voiceCopy.heard}: {voice.transcript}
          </p>
        ) : null}
        {voice.reply ? <p className="mt-1 text-base leading-snug text-ink">{voice.reply}</p> : null}
        {showTeluguNote ? (
          <p className="mt-1 text-base leading-snug text-muted">{voiceCopy.noTeluguVoice}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={voice.toggle}
        aria-label={voiceCopy.micLabel}
        aria-describedby={statusId}
        aria-pressed={voice.phase === 'listening'}
        aria-busy={voice.phase === 'processing'}
        title={state === 'idle' ? voiceCopy.hint : statusLine}
        className="relative grid h-16 w-16 shrink-0 cursor-pointer place-items-center rounded-full"
      >
        {voice.recognitionSupported ? (
          <span
            className="mic-ring pointer-events-none absolute inset-0 rounded-full border-2 border-saffron"
            data-active={voice.phase === 'listening' ? 'true' : 'false'}
            aria-hidden="true"
          />
        ) : (
          <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-line" aria-hidden="true" />
        )}
        <span
          className={cn(
            'relative grid h-16 w-16 place-items-center rounded-full',
            state === 'error' && 'border-2 border-ink bg-white text-ink',
            state === 'success' && 'bg-forest text-white',
            state === 'processing' && 'bg-forest text-white',
            state === 'speaking' && 'bg-forest text-white',
            (state === 'listening' || state === 'idle') && 'bg-saffron text-ink',
          )}
        >
          {voice.phase === 'listening' || voice.phase === 'processing' ? (
            <Mic className="h-8 w-8" aria-hidden="true" strokeWidth={2.25} />
          ) : (
            <Headset className="h-8 w-8" aria-hidden="true" strokeWidth={2.25} />
          )}
        </span>
      </button>
    </div>
  )
}

function stateLabel(state: 'listening' | 'processing' | 'success' | 'speaking' | 'error', voiceCopy: VoiceCopy) {
  if (state === 'listening') return voiceCopy.listening
  if (state === 'processing') return voiceCopy.processing
  if (state === 'success') return voiceCopy.success
  if (state === 'speaking') return voiceCopy.speaking
  return voiceCopy.error
}

function voiceState(
  phase: VoicePhase,
  recognitionSupported: boolean,
  notice: VoiceNotice,
): 'idle' | 'listening' | 'processing' | 'success' | 'speaking' | 'error' {
  if (phase === 'listening' || phase === 'processing' || phase === 'success' || phase === 'speaking') {
    return phase
  }
  if (phase === 'error' || notice || !recognitionSupported) return 'error'
  return 'idle'
}

function statusText(phase: VoicePhase, recognitionSupported: boolean, notice: VoiceNotice, voiceCopy: VoiceCopy) {
  if (phase === 'listening') return voiceCopy.listening
  if (phase === 'processing') return voiceCopy.processing
  if (phase === 'success') return voiceCopy.success
  if (phase === 'speaking') return voiceCopy.speaking
  if (!recognitionSupported || notice === 'unsupported') return voiceCopy.unsupported
  if (notice === 'denied') return voiceCopy.denied
  if (notice === 'no-speech') return voiceCopy.noSpeech
  if (notice === 'network') return voiceCopy.network
  if (notice === 'failed') return voiceCopy.failed
  if (notice === 'no-output') return voiceCopy.noOutput
  if (phase === 'error') return voiceCopy.unsupported
  return voiceCopy.hint
}

type VoicePhase = 'idle' | 'listening' | 'processing' | 'success' | 'speaking' | 'error'
type VoiceCopy = {
  hint: string
  listening: string
  processing: string
  success: string
  error: string
  speaking: string
  unsupported: string
  denied: string
  noSpeech: string
  network: string
  failed: string
  noOutput: string
}
