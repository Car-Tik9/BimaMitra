/**
 * Text in the app's three languages. Most of our helpers were written for English and Telugu; the
 * third (Hindi) argument falls back to English where a Hindi line has not been written yet.
 */
export type Lang3 = 'en' | 'te' | 'hi'

export function asLang3(locale: string): Lang3 {
  return locale === 'te' ? 'te' : locale === 'hi' ? 'hi' : 'en'
}

export function tri(lang: string) {
  return (en: string, te: string, hi?: string) => (lang === 'te' ? te : lang === 'hi' ? (hi ?? en) : en)
}

/** A `{ en, te, hi? }` text in the chosen language; English when there is no Hindi (e.g. text from the server). */
export function inLang(text: { en: string; te: string; hi?: string }, lang: string): string {
  return lang === 'te' ? text.te : lang === 'hi' ? (text.hi ?? text.en) : text.en
}
