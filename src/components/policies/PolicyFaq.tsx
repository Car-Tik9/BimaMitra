import { useEffect, useState, type FormEvent } from 'react'
import { answerPolicyQuestion, FAQ_SUGGESTIONS } from '@/ai/policyFaq'
import { schemeService } from '@/coverage/SchemeService'
import type { Scheme } from '@/coverage/types'
import { useLanguage } from '@/i18n/LanguageProvider'
import type { PolicyDocument } from '@/policies/types'

export function PolicyFaq({ policy }: { policy: PolicyDocument }) {
  const { locale } = useLanguage()
  const lang = locale === 'te' ? 'te' : 'en'
  const [scheme, setScheme] = useState<Scheme | null>(null)
  const [question, setQuestion] = useState('')
  const [asked, setAsked] = useState('')

  useEffect(() => {
    let active = true
    void schemeService.getByType(policy.insuranceType).then((result) => {
      if (active && result.ok) setScheme(result.value)
    })
    return () => {
      active = false
    }
  }, [policy.insuranceType])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setAsked(question.trim())
  }

  return (
    <div className="rounded-control border border-line bg-white p-5">
      <h2 className="text-lg font-bold text-ink">
        {lang === 'te' ? 'ఈ పాలసీ గురించి అడగండి' : 'Ask about this policy'}
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {FAQ_SUGGESTIONS[lang].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setQuestion(item)
              setAsked(item)
            }}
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
          aria-label={lang === 'te' ? 'మీ ప్రశ్న' : 'Your question'}
          placeholder={lang === 'te' ? 'మీ ప్రశ్న' : 'Your question'}
          className="min-h-12 min-w-0 flex-1 rounded-control border border-line px-3 text-base"
        />
        <button type="submit" className="min-h-12 rounded-control bg-forest px-4 text-base font-bold text-white">
          {lang === 'te' ? 'అడగండి' : 'Ask'}
        </button>
      </form>
      {asked ? (
        <p aria-live="polite" className="mt-4 whitespace-pre-line text-base text-ink">
          {answerPolicyQuestion(asked, policy, scheme, lang)}
        </p>
      ) : null}
    </div>
  )
}
