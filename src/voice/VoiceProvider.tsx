import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { messages as catalog, type Locale } from '@/i18n/messages'
import { useLanguage } from '@/i18n/LanguageProvider'
import { detectLanguageCommand } from '@/voice/commands'
import {
  getRecognitionConstructor,
  getVoiceSupport,
  queryMicrophonePermission,
  recognitionLanguage,
  speakText,
  stopSpeaking,
  transcriptsFrom,
  type BrowserRecognition,
} from '@/voice/speech'

const LOG = '[Suraksha Saathi voice]'

export type VoicePhase = 'idle' | 'listening' | 'processing' | 'success' | 'speaking' | 'error'

export type VoiceNotice =
  | 'unsupported'
  | 'denied'
  | 'no-speech'
  | 'network'
  | 'failed'
  | 'no-output'
  | null

type VoiceContextValue = {
  phase: VoicePhase
  recognitionSupported: boolean
  synthesisSupported: boolean
  notice: VoiceNotice
  transcript: string
  reply: string
  teluguVoiceMissing: boolean
  toggle: () => void
}

const VoiceContext = createContext<VoiceContextValue | null>(null)

function noticeFor(error: string): VoiceNotice {
  if (error === 'no-speech') return 'no-speech'
  if (error === 'not-allowed' || error === 'service-not-allowed' || error === 'audio-capture') {
    return 'denied'
  }
  if (error === 'network') return 'network'
  return 'failed'
}

export function VoiceProvider({ children }: { children: ReactNode }) {
  const { locale, setLocale } = useLanguage()
  const localeRef = useRef(locale)
  const setLocaleRef = useRef(setLocale)
  const skipLocaleRestart = useRef(false)
  localeRef.current = locale
  setLocaleRef.current = setLocale

  const [phase, setPhase] = useState<VoicePhase>('idle')
  const phaseRef = useRef<VoicePhase>('idle')
  phaseRef.current = phase
  const [notice, setNotice] = useState<VoiceNotice>(null)
  const [transcript, setTranscript] = useState('')
  const [reply, setReply] = useState('')
  const [teluguVoiceMissing, setTeluguVoiceMissing] = useState(false)
  const [support] = useState(() => getVoiceSupport())

  const recognitionRef = useRef<BrowserRecognition | null>(null)
  const sessionRef = useRef(0)
  const heardRef = useRef(false)
  const sessionOpenRef = useRef(false)
  const resumeAfterSpeech = useRef(false)

  useEffect(() => {
    if (!support.synthesis) return
    const update = () => {
      const voices = window.speechSynthesis.getVoices()
      if (voices.length === 0) return
      const missing = !voices.some((voice) => voice.lang.toLowerCase().replace('_', '-').startsWith('te'))
      setTeluguVoiceMissing(missing)
      console.info(LOG, 'synthesis voices', voices.map((voice) => `${voice.name} (${voice.lang})`))
    }
    update()
    window.speechSynthesis.addEventListener('voiceschanged', update)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [support.synthesis])

  const fail = useCallback((nextNotice: VoiceNotice) => {
    sessionOpenRef.current = false
    resumeAfterSpeech.current = false
    setNotice(nextNotice)
    setPhase('error')
    console.error(LOG, 'error', nextNotice)
  }, [])

  const begin = useCallback(async () => {
    const Recognition = getRecognitionConstructor()
    if (!support.secure || !Recognition) {
      console.error(LOG, 'speech recognition is unavailable', support)
      fail('unsupported')
      return
    }

    sessionRef.current += 1
    const session = sessionRef.current
    sessionOpenRef.current = true
    stopSpeaking()
    recognitionRef.current?.abort()

    const permission = await queryMicrophonePermission()
    console.info(LOG, 'microphone permission', permission)
    if (sessionRef.current !== session) return
    if (permission === 'denied') {
      fail('denied')
      return
    }

    const recognition = new Recognition()
    recognitionRef.current = recognition
    recognition.lang = recognitionLanguage(localeRef.current)
    recognition.interimResults = false
    recognition.continuous = false
    recognition.maxAlternatives = 3
    heardRef.current = false
    sessionOpenRef.current = true
    setNotice(null)
    setTranscript('')
    setReply('')
    setPhase('listening')
    console.info(LOG, 'starting recognition', { lang: recognition.lang, locale: localeRef.current })

    recognition.onstart = () => {
      if (sessionRef.current !== session) return
      console.info(LOG, 'recognition started', { lang: recognition.lang })
      setPhase('listening')
    }

    recognition.onresult = (event) => {
      if (sessionRef.current !== session) return
      const phrases = transcriptsFrom(event)
      const said = phrases[0] ?? ''
      console.info(LOG, 'recognised text', { text: said, alternatives: phrases, lang: recognition.lang })
      if (!said) return
      heardRef.current = true
      setTranscript(said)
      setPhase('processing')

      window.setTimeout(() => {
        if (sessionRef.current !== session) return
        const command =
          phrases
            .map((phrase) => detectLanguageCommand(phrase))
            .find((item): item is Locale => item !== null) ?? null
        console.info(LOG, 'language command', command)
        if (!command) {
          const active = localeRef.current
          setReply(catalog[active].voice.helpReply)
          setPhase('speaking')
          void speakText(catalog[active].voice.helpReply, active, () => {
            if (sessionRef.current !== session) return
            sessionOpenRef.current = false
            setPhase('idle')
          }).then((spoken) => {
            if (!spoken && sessionRef.current === session) {
              sessionOpenRef.current = false
              setNotice('no-output')
              setPhase('error')
            }
          })
          return
        }

        if (command !== localeRef.current) {
          skipLocaleRestart.current = true
          localeRef.current = command
          setLocaleRef.current(command)
        }
        resumeAfterSpeech.current = true
        setReply(catalog[command].voice.switched)
        setPhase('success')
        console.info(LOG, 'switching language', { from: recognition.lang, to: recognitionLanguage(command) })
        void speakText(catalog[command].voice.switched, command, () => {
          if (sessionRef.current !== session || !resumeAfterSpeech.current) return
          resumeAfterSpeech.current = false
          void begin()
        }).then((spoken) => {
          if (spoken || sessionRef.current !== session || !resumeAfterSpeech.current) return
          resumeAfterSpeech.current = false
          setNotice('no-output')
          void begin()
        })
      }, 180)
    }

    recognition.onerror = (event) => {
      console.error(LOG, 'recognition error', { error: event.error, lang: recognition.lang })
      if (sessionRef.current !== session || event.error === 'aborted') return
      heardRef.current = true
      fail(noticeFor(event.error))
    }

    recognition.onend = () => {
      console.info(LOG, 'recognition ended', { lang: recognition.lang, heard: heardRef.current })
      if (sessionRef.current !== session || heardRef.current || resumeAfterSpeech.current) return
      if (phaseRef.current === 'processing' || phaseRef.current === 'success' || phaseRef.current === 'speaking') {
        return
      }
      fail('no-speech')
    }

    try {
      recognition.start()
    } catch (error) {
      console.error(LOG, 'recognition start failed', error)
      fail('failed')
    }
  }, [fail, support])

  useEffect(() => {
    if (skipLocaleRestart.current) {
      skipLocaleRestart.current = false
      localeRef.current = locale
      return
    }
    localeRef.current = locale
    if (!sessionOpenRef.current) return
    if (recognitionRef.current?.lang === recognitionLanguage(locale)) return
    console.info(LOG, 'language changed while voice is active, restarting recognition', {
      lang: recognitionLanguage(locale),
    })
    void begin()
  }, [begin, locale])

  const stop = useCallback(() => {
    sessionOpenRef.current = false
    resumeAfterSpeech.current = false
    heardRef.current = true
    sessionRef.current += 1
    recognitionRef.current?.stop()
    stopSpeaking()
    setPhase('idle')
  }, [])

  const toggle = useCallback(() => {
    if (!support.recognition || !support.secure) {
      fail('unsupported')
      return
    }
    if (phaseRef.current === 'listening' || phaseRef.current === 'processing') {
      stop()
      return
    }
    void begin()
  }, [begin, fail, stop, support.recognition, support.secure])

  useEffect(() => {
    return () => {
      sessionRef.current += 1
      sessionOpenRef.current = false
      recognitionRef.current?.abort()
      stopSpeaking()
    }
  }, [])

  const value = useMemo<VoiceContextValue>(
    () => ({
      phase,
      recognitionSupported: support.recognition && support.secure,
      synthesisSupported: support.synthesis,
      notice,
      transcript,
      reply,
      teluguVoiceMissing,
      toggle,
    }),
    [phase, support, notice, transcript, reply, teluguVoiceMissing, toggle],
  )

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>
}

export function useVoice() {
  const value = useContext(VoiceContext)
  if (!value) throw new Error('useVoice must be used within VoiceProvider')
  return value
}
