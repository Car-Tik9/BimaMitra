import { useEffect, useState, type FormEvent } from 'react'
import { FAQ_SUGGESTIONS, keywordAnswer, unknownAnswer } from '@/ai/policyFaq'
import { preparePolicySearch, searchPolicy } from '@/ai/policySearch'
import type { Match } from '@/ai/rag'
import { schemeService } from '@/coverage/SchemeService'
import type { Scheme } from '@/coverage/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import type { PolicyDocument } from '@/policies/types'

const TELUGU = /[ఀ-౿]/

export function PolicyFaq({ policy }: { policy: PolicyDocument }) {
  const { locale } = useLanguage()
  const lang = locale === 'te' ? 'te' : 'en'
  const t = (en: string, te: string) => (lang === 'te' ? te : en)
  const [scheme, setScheme] = useState<Scheme | null>(null)
  const [schemeLoaded, setSchemeLoaded] = useState(false)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const [matches, setMatches] = useState<Match[]>([])
  const [searching, setSearching] = useState(false)
  const [searchFailed, setSearchFailed] = useState(false)

  useEffect(() => {
    let active = true
    void schemeService.getByType(policy.insuranceType).then((result) => {
      if (!active) return
      if (result.ok) setScheme(result.value)
      setSchemeLoaded(true)
    })
    return () => {
      active = false
    }
  }, [policy.insuranceType])

  useEffect(() => {
    if (schemeLoaded) preparePolicySearch(policy, scheme)
  }, [schemeLoaded, policy, scheme])

  async function ask(text: string) {
    const q = text.trim()
    if (!q) return
    setQuestion(q)
    setMatches([])
    setSearchFailed(false)

    if (/approv|reject|will i get|ఆమోద/i.test(q)) {
      setAnswer(t('Only the insurer can decide a claim.', 'క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే.'))
      return
    }
    const direct = keywordAnswer(q, policy, scheme, lang)
    setAnswer(direct)

    if (TELUGU.test(q)) {
      if (!direct) setAnswer(unknownAnswer(lang)) // the local model is English-only
      return
    }
    setSearching(true)
    try {
      const found = await searchPolicy(q, policy, scheme)
      setMatches(found)
      if (!direct && !found.length) setAnswer(unknownAnswer(lang))
    } catch {
      setSearchFailed(true)
      if (!direct) setAnswer(unknownAnswer(lang))
    } finally {
      setSearching(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void ask(question)
  }

  return (
    <div className="rounded-control border border-line bg-white p-5">
      <h2 className="text-lg font-bold text-ink">{t('Ask about this policy', 'ఈ పాలసీ గురించి అడగండి')}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {FAQ_SUGGESTIONS[lang].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => void ask(item)}
            className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold text-forest"
          >
            {item}
          </button>
        ))}
      </div>
      <form onSubmit={onSubmit} className="mt-3 flex gap-2">
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          aria-label={t('Your question', 'మీ ప్రశ్న')}
          placeholder={t('e.g. Who gets the money if I die?', 'మీ ప్రశ్న')}
          className="min-h-12 min-w-0 flex-1 rounded-control border border-line px-3 text-base"
        />
        <button type="submit" className="min-h-12 rounded-control bg-forest px-4 text-base font-bold text-white">
          {t('Ask', 'అడగండి')}
        </button>
      </form>

      <div aria-live="polite" className="mt-4 space-y-3">
        {answer ? <p className="whitespace-pre-line text-base text-ink">{answer}</p> : null}
        {searching ? (
          <p className="text-sm font-semibold text-muted">
            {t('Searching your policy…', 'మీ పాలసీలో వెతుకుతున్నాం…')}
          </p>
        ) : null}
        {matches.length ? (
          <div>
            <p className="text-sm font-bold text-ink">{t('Found in your policy', 'మీ పాలసీలో దొరికింది')}</p>
            <ul className="mt-2 space-y-2">
              {matches.map((match) => (
                <li key={`${match.source}:${match.text}`} className="rounded-control bg-ivory/60 p-3">
                  <p className="text-base text-ink">{match.text}</p>
                  <p className="mt-1 text-xs font-semibold text-muted">
                    {t('Source', 'మూలం')}: {match.source} · {Math.round(match.score * 100)}%
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {searchFailed ? (
          <p className="text-sm text-muted">
            {t('Smart search is unavailable right now, so only basic answers are shown.', 'స్మార్ట్ సెర్చ్ ఇప్పుడు అందుబాటులో లేదు.')}
          </p>
        ) : null}
      </div>
    </div>
  )
}
