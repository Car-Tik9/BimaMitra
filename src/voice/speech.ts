import type { Locale } from '@/i18n/messages'

const LOG = '[Suraksha Saathi voice]'

export type BrowserRecognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: { error: string }) => void) | null
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type RecognitionConstructor = new () => BrowserRecognition

export type MicPermission = 'granted' | 'denied' | 'prompt' | 'unknown'

export type VoiceSupport = {
  recognition: boolean
  synthesis: boolean
  secure: boolean
}

export function recognitionLanguage(locale: Locale): 'en-IN' | 'te-IN' | 'hi-IN' {
  return locale === 'te' ? 'te-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN'
}

export function getVoiceSupport(): VoiceSupport {
  const host = window as Window & {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return {
    recognition: Boolean(host.SpeechRecognition ?? host.webkitSpeechRecognition),
    synthesis: typeof window.speechSynthesis !== 'undefined',
    secure: window.isSecureContext,
  }
}

export function getRecognitionConstructor(): RecognitionConstructor | null {
  if (!window.isSecureContext) return null
  const host = window as Window & {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null
}

export async function queryMicrophonePermission(): Promise<MicPermission> {
  if (!navigator.permissions?.query) return 'unknown'
  try {
    const status = await navigator.permissions.query({ name: 'microphone' as PermissionName })
    if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
      return status.state
    }
  } catch (error) {
    console.info(LOG, 'microphone permission query is unavailable', error)
  }
  return 'unknown'
}

export function transcriptsFrom(event: SpeechRecognitionEvent) {
  const result = event.results[event.resultIndex] ?? event.results[0]
  if (!result) return []
  const phrases: string[] = []
  for (let index = 0; index < result.length; index += 1) {
    const text = result[index]?.transcript.trim()
    if (text) phrases.push(text)
  }
  return phrases
}

function loadVoices() {
  const synth = window.speechSynthesis
  const existing = synth.getVoices()
  if (existing.length > 0) return Promise.resolve(existing)

  return new Promise<SpeechSynthesisVoice[]>((resolve) => {
    const finish = () => {
      synth.removeEventListener('voiceschanged', finish)
      window.clearTimeout(timer)
      resolve(synth.getVoices())
    }
    const timer = window.setTimeout(finish, 700)
    synth.addEventListener('voiceschanged', finish)
  })
}

export function scoreVoiceLang(lang: string, locale: Locale) {
  const code = lang.toLowerCase().replaceAll('_', '-')
  if (locale === 'te') {
    if (code === 'te-in') return 0
    if (code.startsWith('te')) return 2
    return 100
  }
  if (locale === 'hi') {
    if (code === 'hi-in') return 0
    if (code.startsWith('hi')) return 2
    return 100
  }
  if (code === 'en-in') return 0
  if (code.startsWith('en')) return 3
  return 100
}

export function pickVoice(voices: SpeechSynthesisVoice[], locale: Locale) {
  const ranked = voices
    .map((voice) => ({
      voice,
      score: scoreVoiceLang(voice.lang, locale) + (voice.localService ? 0 : 1),
    }))
    .filter((item) => item.score < 100)
    .sort((a, b) => a.score - b.score)
  return ranked[0]?.voice ?? null
}

let speakToken = 0

export async function speakText(text: string, locale: Locale, onDone: () => void) {
  if (!window.speechSynthesis) {
    console.info(LOG, 'speech synthesis is unavailable')
    return false
  }

  speakToken += 1
  const token = speakToken
  const synth = window.speechSynthesis
  const voices = await loadVoices()
  if (token !== speakToken) return false

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = recognitionLanguage(locale)
  const voice = pickVoice(voices, locale)
  if (voice) {
    utterance.voice = voice
    console.info(LOG, 'synthesis voice', { name: voice.name, lang: voice.lang, locale })
  } else {
    console.warn(LOG, 'no matching synthesis voice', { locale, available: voices.map((item) => item.lang) })
  }
  utterance.rate = 0.95

  const finish = () => {
    if (token !== speakToken) return
    onDone()
  }
  utterance.onend = finish
  utterance.onerror = (event) => {
    console.error(LOG, 'synthesis error', event.error)
    finish()
  }

  synth.cancel()
  synth.speak(utterance)
  return true
}

export function stopSpeaking() {
  speakToken += 1
  window.speechSynthesis?.cancel()
}
