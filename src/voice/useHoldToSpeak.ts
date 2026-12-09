/**
 * Hold to speak: record while the button is held, send the audio to the local Whisper service
 * (ai-service, proxied at /voice), and hand back the text for the person to check before sending.
 * Used by the Life Plan chat and the Ask AI chat.
 */
import { useEffect, useRef, useState } from 'react'

/** Shorter than this is a tap, not speech. */
const MIN_HOLD_MS = 500

/** Languages Whisper is asked to hear. English is the default; "auto" lets Whisper detect it. */
export const SPEECH_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు (Telugu)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
  { code: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
  { code: 'mr', label: 'मराठी (Marathi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'auto', label: 'Auto-detect' },
] as const
export type SpeechLanguage = (typeof SPEECH_LANGUAGES)[number]['code']

const LANGUAGE_KEY = 'bimamitra.speechLanguage'

function savedLanguage(): SpeechLanguage {
  try {
    const value = localStorage.getItem(LANGUAGE_KEY)
    return SPEECH_LANGUAGES.some((l) => l.code === value) ? (value as SpeechLanguage) : 'en'
  } catch {
    return 'en'
  }
}

export type HoldToSpeak = {
  /** The language Whisper listens for (remembered on this phone, shared by both chats). */
  language: SpeechLanguage
  setLanguage: (language: SpeechLanguage) => void
  recording: boolean
  transcribing: boolean
  /** 'too-short' | 'failed' | a browser message, or '' */
  error: string
  start: () => Promise<void>
  stop: () => void
}

/**
 * @param fixedLanguage listen for this language instead of the saved chat choice (the login screen
 *   follows the app language, and has no language dropdown).
 */
export function useHoldToSpeak(
  onHeard: (text: string) => void,
  disabled = false,
  fixedLanguage?: SpeechLanguage,
): HoldToSpeak {
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [error, setError] = useState('')
  const [language, setLanguageState] = useState<SpeechLanguage>(savedLanguage)
  const languageRef = useRef(language)

  function setLanguage(next: SpeechLanguage) {
    languageRef.current = next
    setLanguageState(next)
    try {
      localStorage.setItem(LANGUAGE_KEY, next)
    } catch {
      // storage blocked: the choice still applies for this visit
    }
  }
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  /** True while the button is held; the release may come before the microphone is ready. */
  const holdingRef = useRef(false)
  const startedAtRef = useRef(0)
  const onHeardRef = useRef(onHeard)
  useEffect(() => {
    onHeardRef.current = onHeard
  }, [onHeard])
  const fixedRef = useRef(fixedLanguage)
  useEffect(() => {
    fixedRef.current = fixedLanguage
  }, [fixedLanguage])

  // Release the microphone if the chat closes while recording.
  useEffect(
    () => () => {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      streamRef.current?.getTracks().forEach((track) => track.stop())
    },
    [],
  )

  function release(stream: MediaStream) {
    stream.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    recorderRef.current = null
  }

  function stop() {
    holdingRef.current = false
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  async function start() {
    if (disabled || transcribing || recorderRef.current) return
    holdingRef.current = true
    setError('')
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error('Audio recording is not supported in this browser.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : ''
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      const chunks: BlobPart[] = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onerror = () => setError('failed')
      recorder.onstop = async () => {
        setRecording(false)
        if (performance.now() - startedAtRef.current < MIN_HOLD_MS) {
          setError('too-short')
          release(stream)
          return
        }
        setTranscribing(true)
        try {
          const audio = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
          if (!audio.size) throw new Error('No audio was recorded.')
          const form = new FormData()
          form.append('audio', audio, 'recording.webm')
          form.append('language', fixedRef.current ?? languageRef.current)
          const response = await fetch('/voice/transcribe', { method: 'POST', body: form })
          if (!response.ok) throw new Error('Whisper transcription failed.')
          const data = (await response.json()) as { text?: string }
          const text = data.text?.trim()
          if (!text) throw new Error('No speech was detected.')
          // Not sent yet: speech recognition can mishear ("ill" → "still"), so the person checks it first.
          onHeardRef.current(text)
        } catch {
          setError('failed')
        } finally {
          setTranscribing(false)
          release(stream)
        }
      }
      recorder.start()
      startedAtRef.current = performance.now()
      setRecording(true)
      if (!holdingRef.current) recorder.stop() // released while the mic was starting
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'failed')
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      recorderRef.current = null
    }
  }

  return { language, setLanguage, recording, transcribing, error, start, stop }
}
