import type { Locale } from '@/i18n/messages'

const ENGLISH_PHRASES = [
  'switch to english',
  'change to english',
  'speak in english',
  'talk in english',
  'ఆంగ్లంలో మాట్లాడండి',
  'ఆంగ్లంలో మాట్లాడు',
  'ఆంగ్లం లో మాట్లాడండి',
  'ఆంగ్లంలోకి మార్చండి',
]

const TELUGU_PHRASES = [
  'switch to telugu',
  'change to telugu',
  'speak in telugu',
  'talk in telugu',
  'తెలుగులో మాట్లాడండి',
  'తెలుగులో మాట్లాడు',
  'తెలుగు లో మాట్లాడండి',
  'తెలుగులోకి మార్చండి',
]

export function normalizeTranscript(transcript: string) {
  return transcript
    .toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[.,!?।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function detectLanguageCommand(transcript: string): Locale | null {
  const folded = normalizeTranscript(transcript)
  if (!folded) return null
  if (ENGLISH_PHRASES.some((phrase) => folded.includes(normalizeTranscript(phrase)))) return 'en'
  if (TELUGU_PHRASES.some((phrase) => folded.includes(normalizeTranscript(phrase)))) return 'te'
  if (folded.includes('ఆంగ్ల') || folded.includes('ఇంగ్లీష') || /\benglish\b/.test(folded)) return 'en'
  if (folded.includes('తెలుగు') || /\btelugu\b/.test(folded)) return 'te'
  return null
}
