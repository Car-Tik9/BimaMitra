import { tri } from '@/i18n/pick'
import { useState } from 'react'
import { Check, LoaderCircle, Sparkles, Wand2 } from 'lucide-react'
import type { IntakeField } from '@/ai/claimIntake'
import { readWhatHappened, type IntakeResult } from '@/claims/claimIntakeClient'
import { claimLabels } from '@/claims/labels'
import { HeardBar, HoldToSpeakButton, SpeechLanguageSelect, VoiceStatus } from '@/components/voice/HoldToSpeak'
import { useHoldToSpeak } from '@/voice/useHoldToSpeak'

type Lang = 'en' | 'te' | 'hi'

const FIELD_LABEL: Record<IntakeField, { en: string; te: string; hi: string }> = {
  incidentType: { en: 'What happened', te: 'ఏం జరిగింది', hi: 'क्या हुआ' },
  incidentDate: { en: 'When', te: 'ఎప్పుడు', hi: 'कब' },
  affected: { en: 'Who / what', te: 'ఎవరికి / దేనికి', hi: 'किसे / क्या' },
  location: { en: 'Where', te: 'ఎక్కడ', hi: 'कहाँ' },
}

/**
 * Step 1 of claim preparation: say or type what happened in one sentence. Rules read it first,
 * the local AI fills only what the rules missed, and the person confirms before the form is filled.
 */
export function WhatHappenedCard({ lang, onApply }: { lang: Lang; onApply: (intake: IntakeResult, text: string) => void }) {
  const t = tri(lang)
  const [text, setText] = useState('')
  const [heard, setHeard] = useState('')
  const [reading, setReading] = useState(false)
  const [result, setResult] = useState<IntakeResult | null>(null)
  const [applied, setApplied] = useState(false)
  const voice = useHoldToSpeak((spoken) => {
    setText(spoken)
    setHeard(spoken)
  }, reading)

  async function read(value: string) {
    const sentence = value.trim()
    if (!sentence) return
    setHeard('')
    setApplied(false)
    setReading(true)
    setResult(await readWhatHappened(sentence))
    setReading(false)
  }

  const value = (field: IntakeField) => {
    if (!result) return null
    if (field === 'incidentType') return result.incidentType ? claimLabels.incident(result.incidentType, lang) : null
    return result[field] ?? null
  }
  const fields: IntakeField[] = ['incidentType', 'incidentDate', 'affected', 'location']

  return (
    <section className="rounded-card border-2 border-saffron/50 bg-white p-4">
      <h2 className="text-lg font-bold text-ink">{t('Tell us what happened', 'ఏం జరిగిందో చెప్పండి', 'क्या हुआ, हमें बताएँ')}</h2>
      <p className="mt-1 text-sm text-muted">
        {t(
          'Say or type one sentence, e.g. "My husband fell from the tractor on Monday in Tenali and broke his leg". We fill the form; you check it.',
          'ఒక వాక్యం చెప్పండి లేదా రాయండి, ఉదా. "సోమవారం తెనాలిలో నా భర్త ట్రాక్టర్ నుండి పడి కాలు విరిగింది". మేము ఫారమ్ నింపుతాం; మీరు సరిచూడండి.', 'एक वाक्य बोलें या लिखें, जैसे "सोमवार को तेनाली में मेरे पति ट्रैक्टर से गिरे और उनका पैर टूट गया"। हम फ़ॉर्म भरेंगे; आप जाँच लें।',
        )}
      </p>
      {heard ? (
        <div className="mt-3">
          <HeardBar lang={lang} onSend={() => void read(text)} onRetry={() => (setText(''), setHeard(''))} />
        </div>
      ) : null}
      <div className="mt-3 flex gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={500}
          aria-label={t('What happened', 'ఏం జరిగింది', 'क्या हुआ')}
          placeholder={t('What happened?', 'ఏం జరిగింది?', 'क्या हुआ?')}
          className="min-h-12 min-w-0 flex-1 rounded-control border border-line bg-ivory px-3 py-2 text-base text-ink"
        />
        <HoldToSpeakButton voice={voice} lang={lang} disabled={reading} />
      </div>
      <SpeechLanguageSelect voice={voice} lang={lang} />
      <VoiceStatus voice={voice} lang={lang} />
      <button
        type="button"
        onClick={() => void read(text)}
        disabled={reading || !text.trim()}
        className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-forest px-4 text-base font-bold text-white disabled:opacity-50"
      >
        {reading ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden /> : <Wand2 className="h-5 w-5" aria-hidden />}
        {reading ? t('Reading…', 'చదువుతున్నాను…', 'पढ़ रहे हैं…') : t('Fill in the form for me', 'నా కోసం ఫారమ్ నింపండి', 'मेरे लिए फ़ॉर्म भरें')}
      </button>

      {result && !reading ? (
        <div className="mt-4 rounded-control border border-line p-3" aria-live="polite">
          <p className="text-base font-semibold text-ink">{t('Did I understand correctly?', 'సరిగ్గా అర్థం చేసుకున్నానా?', 'क्या मैंने सही समझा?')}</p>
          <ul className="mt-2 flex flex-col gap-2">
            {fields.map((field) => {
              const shown = value(field)
              const fromAi = result.from[field] === 'ai'
              return (
                <li key={field} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-base">
                  <span className="text-muted">{t(FIELD_LABEL[field].en, FIELD_LABEL[field].te, FIELD_LABEL[field].hi)}</span>
                  {shown ? (
                    <span className="text-right">
                      <span className="font-semibold text-ink">{shown}</span>
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${fromAi ? 'bg-saffron/15 text-[#8a4f00]' : 'bg-forest/10 text-forest'}`}>
                        {fromAi ? t('AI suggestion, check', 'AI సూచన, సరిచూడండి', 'AI सुझाव, जाँच लें') : t('Read from your words', 'మీ మాటల నుండి', 'आपके शब्दों से')}
                      </span>
                      {result.quotes[field] ? <span className="block text-xs text-muted">“{result.quotes[field]}”</span> : null}
                    </span>
                  ) : (
                    <span className="text-sm text-muted">{t('Not clear, fill in below', 'స్పష్టంగా లేదు, కింద నింపండి', 'साफ़ नहीं है, नीचे भरें')}</span>
                  )}
                </li>
              )
            })}
          </ul>
          {result.mode === 'offline' ? (
            <p className="mt-2 text-xs text-muted">{t('Offline: read on this phone with fixed rules.', 'ఇంటర్నెట్ లేదు: ఈ ఫోన్‌లోనే నియమాలతో చదివాం.', 'इंटरनेट नहीं: इसी फ़ोन पर तय नियमों से पढ़ा।')}</p>
          ) : null}
          {applied ? (
            <p className="mt-3 flex items-center gap-2 text-base font-semibold text-forest">
              <Check className="h-5 w-5" aria-hidden />
              {t('Filled in. Check the choices below, then continue.', 'నింపాం. కింది ఎంపికలు సరిచూసి కొనసాగండి.', 'भर दिया। नीचे के विकल्प जाँचें, फिर आगे बढ़ें।')}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => {
                onApply(result, text.trim())
                setApplied(true)
              }}
              className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-forest px-4 text-base font-bold text-white"
            >
              <Sparkles className="h-5 w-5" aria-hidden />
              {t('Yes, use these', 'అవును, వీటిని వాడండి', 'हाँ, इन्हें इस्तेमाल करें')}
            </button>
          )}
        </div>
      ) : null}
    </section>
  )
}
