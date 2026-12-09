import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, MessageCircle, Phone, RotateCcw, Send } from 'lucide-react'
import { RoleGuard } from '@/components/auth/RoleGuard'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import {
  HEALTH_HELPLINE,
  LAST_CHECKED,
  matchSchemes,
  type Lang,
  type SchemeMatch,
  type SchemeProfile,
  type Text,
} from '@/schemes/governmentSchemes'

type Option = { value: string; label: Text }
type Question = { key: keyof SchemeProfile; ask: Text; options: Option[] }

const QUESTIONS: Question[] = [
  {
    key: 'state',
    ask: { en: 'Which state does your family live in?', te: 'మీ కుటుంబం ఏ రాష్ట్రంలో ఉంటుంది?' },
    options: [
      { value: 'TS', label: { en: 'Telangana', te: 'తెలంగాణ' } },
      { value: 'AP', label: { en: 'Andhra Pradesh', te: 'ఆంధ్రప్రదేశ్' } },
      { value: 'other', label: { en: 'Another state', te: 'వేరే రాష్ట్రం' } },
    ],
  },
  {
    key: 'rationCard',
    ask: { en: 'What ration card does your family have?', te: 'మీ కుటుంబానికి ఏ రేషన్ కార్డు ఉంది?' },
    options: [
      { value: 'white', label: { en: 'White / rice card', te: 'తెల్ల / బియ్యం కార్డు' } },
      { value: 'other', label: { en: 'Another colour', te: 'వేరే రంగు కార్డు' } },
      { value: 'unsure', label: { en: 'No card / not sure', te: 'కార్డు లేదు / తెలియదు' } },
    ],
  },
  {
    key: 'senior',
    ask: { en: 'Is anyone in your family 70 years or older?', te: 'మీ కుటుంబంలో ఎవరికైనా 70 ఏళ్లు లేదా అంతకంటే ఎక్కువ ఉన్నాయా?' },
    options: [
      { value: 'yes', label: { en: 'Yes', te: 'అవును' } },
      { value: 'no', label: { en: 'No', te: 'లేదు' } },
    ],
  },
  {
    key: 'adultAge',
    ask: { en: 'How old is the main earning member?', te: 'ఇంటికి సంపాదించే ప్రధాన వ్యక్తి వయస్సు ఎంత?' },
    options: [
      { value: '18-50', label: { en: '18 to 50', te: '18 నుంచి 50' } },
      { value: '51-70', label: { en: '51 to 70', te: '51 నుంచి 70' } },
      { value: 'other', label: { en: 'Under 18 or over 70', te: '18 లోపు లేదా 70 పైన' } },
    ],
  },
  {
    key: 'bankAccount',
    ask: {
      en: 'Does that person have a savings account in a bank or post office?',
      te: 'ఆ వ్యక్తికి బ్యాంకు లేదా పోస్టాఫీసులో సేవింగ్స్ ఖాతా ఉందా?',
    },
    options: [
      { value: 'yes', label: { en: 'Yes', te: 'అవును' } },
      { value: 'no', label: { en: 'No', te: 'లేదు' } },
    ],
  },
]

type Msg =
  | { id: number; from: 'bot' | 'user'; text: string }
  | { id: number; from: 'bot'; results: SchemeMatch[] }

const NO_INSURANCE = /no insurance|don'?t have (any )?insurance|scheme|yojana|government|free treatment|aarogyasri|ayushman|బీమా లేదు|పథక|ఆరోగ్యశ్రీ|ఆయుష్మాన్/i
const POLICY = /policy|claim|premium|renew|పాలసీ|క్లెయిమ్|ప్రీమియం/i
const HUMAN = /help|talk|call|ngo|worker|person|someone|సహాయం|మాట్లాడ|ఎన్జీవో/i

function buildProfile(answers: Record<string, string>): SchemeProfile {
  return {
    state: (answers.state as SchemeProfile['state']) ?? 'other',
    rationCard: (answers.rationCard as SchemeProfile['rationCard']) ?? 'unsure',
    senior: answers.senior === 'yes',
    adultAge: (answers.adultAge as SchemeProfile['adultAge']) ?? 'other',
    bankAccount: answers.bankAccount === 'yes',
  }
}

export function AssistantPage() {
  return (
    <RoleGuard role="family">
      <Assistant />
    </RoleGuard>
  )
}

function Assistant() {
  const { locale } = useLanguage()
  const lang: Lang = locale === 'te' ? 'te' : 'en'
  const t = (en: string, te: string) => (lang === 'te' ? te : en)
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const nextId = useRef(1)
  const mounted = useRef(false)
  const bottom = useRef<HTMLDivElement>(null)
  const [messages, setMessages] = useState<Msg[]>([])
  const [step, setStep] = useState<number | null>(null) // index in QUESTIONS while the scheme flow runs
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [draft, setDraft] = useState('')

  const say = (from: 'bot' | 'user', text: string) => ({ id: nextId.current++, from, text }) as Msg

  function greet() {
    setStep(null)
    setAnswers({})
    setMessages([
      say(
        'bot',
        t(
          'Namaste! I can help with your policies, tell you about government schemes if you have no insurance, or point you to someone who can help. What would you like?',
          'నమస్తే! మీ పాలసీల గురించి, బీమా లేకపోతే ప్రభుత్వ పథకాల గురించి చెప్పగలను, లేదా సహాయం చేయగల వారి వద్దకు పంపగలను. మీకు ఏం కావాలి?',
        ),
      ),
    ])
  }

  function startSchemes() {
    setAnswers({})
    setStep(0)
    setMessages((m) => [
      ...m,
      say(
        'bot',
        t(
          "No problem. Many families are eligible for government health schemes. I will ask a few short questions, then show the schemes that may fit. I only give information. Whether you qualify is decided by the scheme's office.",
          'ఫర్వాలేదు. చాలా కుటుంబాలు ప్రభుత్వ ఆరోగ్య పథకాలకు అర్హులు. కొన్ని చిన్న ప్రశ్నలు అడిగి, సరిపోయే పథకాలు చూపిస్తాను. నేను సమాచారం మాత్రమే ఇస్తాను. అర్హత నిర్ణయం ఆ పథకం కార్యాలయానిదే.',
        ),
      ),
      say('bot', QUESTIONS[0].ask[lang]),
    ])
  }

  function answerQuestion(option: Option) {
    if (step === null) return
    const q = QUESTIONS[step]
    const updated = { ...answers, [q.key]: option.value }
    setAnswers(updated)
    const added: Msg[] = [say('user', option.label[lang])]
    if (step + 1 < QUESTIONS.length) {
      const nextStep = step + 1
      added.push(say('bot', QUESTIONS[nextStep].ask[lang]))
      setStep(nextStep)
    } else {
      const results = matchSchemes(buildProfile(updated))
      added.push(
        say('bot', t('Here is what may fit your family.', 'మీ కుటుంబానికి సరిపోయేవి ఇవి.')),
        { id: nextId.current++, from: 'bot', results },
      )
      setStep(null)
    }
    setMessages((m) => [...m, ...added])
  }

  function showPolicyHelp() {
    setMessages((m) => [
      ...m,
      say('user', t('Questions about my policy', 'నా పాలసీ గురించి ప్రశ్నలు')),
      say(
        'bot',
        t(
          'Open one of your policies and use "Ask about this policy". It answers from the details you saved and from the policy document you uploaded, on your phone. I can take you to your policies now.',
          'మీ పాలసీని తెరిచి "ఈ పాలసీ గురించి అడగండి" వాడండి. మీరు సేవ్ చేసిన వివరాలు, అప్‌లోడ్ చేసిన పాలసీ పత్రం నుంచి మీ ఫోన్‌లోనే సమాధానం ఇస్తుంది. ఇప్పుడు మీ పాలసీల వద్దకు తీసుకెళ్లగలను.',
        ),
      ),
    ])
    setStep(null)
  }

  function showHumanHelp() {
    setMessages((m) => [
      ...m,
      say('user', t('Talk to someone', 'ఎవరితోనైనా మాట్లాడాలి')),
      say(
        'bot',
        t(
          `A field worker can sit with you and help with your policy or a claim. You can allow one in Help & Support. For Ayushman health schemes you can also call ${HEALTH_HELPLINE} (24x7).`,
          `ఫీల్డ్ వర్కర్ మీతో కూర్చుని పాలసీ లేదా క్లెయిమ్‌లో సహాయం చేయగలరు. సహాయం & మద్దతులో ఒకరికి అనుమతి ఇవ్వవచ్చు. ఆయుష్మాన్ ఆరోగ్య పథకాల కోసం ${HEALTH_HELPLINE} (24x7)కు కూడా కాల్ చేయవచ్చు.`,
        ),
      ),
    ])
    setStep(null)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    setDraft('')
    if (step !== null) {
      setMessages((m) => [
        ...m,
        say('user', text),
        say('bot', t('Please tap one of the choices below.', 'దయచేసి కింది ఎంపికలలో ఒకదాన్ని నొక్కండి.')),
      ])
      return
    }
    if (NO_INSURANCE.test(text)) {
      setMessages((m) => [...m, say('user', text)])
      startSchemes()
    } else if (HUMAN.test(text)) {
      showHumanHelp()
    } else if (POLICY.test(text)) {
      showPolicyHelp()
    } else {
      setMessages((m) => [
        ...m,
        say('user', text),
        say(
          'bot',
          t(
            'I can help with three things: your policy, government schemes if you have no insurance, or reaching a person. Please pick one.',
            'నేను మూడు విషయాల్లో సహాయం చేయగలను: మీ పాలసీ, బీమా లేకపోతే ప్రభుత్వ పథకాలు, లేదా ఒక వ్యక్తిని సంప్రదించడం. ఒకటి ఎంచుకోండి.',
          ),
        ),
      ])
    }
  }

  // Greet once (StrictMode runs effects twice in development), and start the scheme flow when asked to.
  useEffect(() => {
    if (mounted.current) return
    mounted.current = true
    greet()
    const start = params.get('start')
    if (start === 'schemes') startSchemes()
    else if (start === 'policy') showPolicyHelp()
    else if (start === 'help') showHumanHelp()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only
  }, [])

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const currentQuestion = step !== null ? QUESTIONS[step] : null
  const idle = step === null
  const finished = messages.some((m) => 'results' in m)

  return (
    <section className="pb-10 pt-6 sm:pb-14">
      <PageContainer width="narrow">
        <Link to="/family" className="inline-flex min-h-10 items-center gap-1.5 text-base font-bold text-forest">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('Back to dashboard', 'డాష్‌బోర్డ్‌కు తిరిగి')}
        </Link>
        <div className="mt-3 flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-ink sm:text-3xl">
            <MessageCircle className="h-7 w-7 text-forest" aria-hidden />
            {t('Ask Bima Mitra', 'బీమా మిత్రను అడగండి')}
          </h1>
          <button
            type="button"
            onClick={greet}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-control border border-line bg-ivory px-3 text-sm font-bold text-forest"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            {t('Start over', 'మళ్లీ మొదలు')}
          </button>
        </div>

        <div
          className="mt-4 grid gap-3 rounded-[1.25rem] border border-line bg-white p-4 sm:p-5"
          role="log"
          aria-live="polite"
          aria-label={t('Conversation', 'సంభాషణ')}
        >
          {messages.map((m) =>
            'results' in m ? (
              <Results key={m.id} results={m.results} lang={lang} />
            ) : (
              <p
                key={m.id}
                className={
                  m.from === 'bot'
                    ? 'max-w-[92%] justify-self-start rounded-2xl rounded-bl-sm bg-forest/10 px-4 py-3 text-base leading-relaxed text-ink'
                    : 'max-w-[92%] justify-self-end rounded-2xl rounded-br-sm bg-forest px-4 py-3 text-base font-semibold text-white'
                }
              >
                {m.text}
              </p>
            ),
          )}

          {currentQuestion ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label={currentQuestion.ask[lang]}>
              {currentQuestion.options.map((o) => (
                <Choice key={o.value} onClick={() => answerQuestion(o)}>
                  {o.label[lang]}
                </Choice>
              ))}
            </div>
          ) : null}

          {idle ? (
            <div className="flex flex-wrap gap-2">
              {!finished ? (
                <Choice
                  onClick={() => {
                    setMessages((m) => [...m, say('user', t('I have no insurance', 'నాకు బీమా లేదు'))])
                    startSchemes()
                  }}
                >
                  {t('I have no insurance', 'నాకు బీమా లేదు')}
                </Choice>
              ) : (
                <Choice
                  onClick={() => {
                    setMessages((m) => [...m, say('user', t('Check again', 'మళ్లీ తనిఖీ'))])
                    startSchemes()
                  }}
                >
                  {t('Check again with other answers', 'ఇతర సమాధానాలతో మళ్లీ తనిఖీ')}
                </Choice>
              )}
              <Choice onClick={showPolicyHelp}>{t('Questions about my policy', 'నా పాలసీ గురించి ప్రశ్నలు')}</Choice>
              <Choice onClick={showHumanHelp}>{t('Talk to someone', 'ఎవరితోనైనా మాట్లాడాలి')}</Choice>
            </div>
          ) : null}

          {idle && messages.some((m) => 'text' in m && m.from === 'bot' && /Open one of your policies|మీ పాలసీని తెరిచి/.test(m.text)) ? (
            <div>
              <Choice onClick={() => navigate('/family?section=policies')}>{t('Go to my policies', 'నా పాలసీలకు వెళ్లు')}</Choice>
            </div>
          ) : null}
          {idle && messages.some((m) => 'text' in m && m.from === 'bot' && /Help & Support|సహాయం & మద్దతు/.test(m.text)) ? (
            <div>
              <Choice onClick={() => navigate('/family?section=help')}>{t('Open Help & Support', 'సహాయం & మద్దతు తెరువు')}</Choice>
            </div>
          ) : null}
          <div ref={bottom} />
        </div>

        <form onSubmit={onSubmit} className="mt-3 flex gap-2">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('Type your question', 'మీ ప్రశ్న టైప్ చేయండి')}
            aria-label={t('Type your question', 'మీ ప్రశ్న టైప్ చేయండి')}
            className="min-h-12 flex-1 rounded-control border border-line bg-white px-4 text-base text-ink"
          />
          <button
            type="submit"
            aria-label={t('Send', 'పంపు')}
            className="grid min-h-12 min-w-12 cursor-pointer place-items-center rounded-control bg-forest text-white"
          >
            <Send className="h-5 w-5" aria-hidden />
          </button>
        </form>
      </PageContainer>
    </section>
  )
}

function Choice({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 cursor-pointer rounded-full border border-forest/40 bg-white px-4 text-base font-bold text-forest transition hover:bg-forest/10"
    >
      {children}
    </button>
  )
}

function Results({ results, lang }: { results: SchemeMatch[]; lang: Lang }) {
  const t = (en: string, te: string) => (lang === 'te' ? te : en)
  const checked = new Date(LAST_CHECKED).toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const health = results.filter((r) => r.scheme.group === 'health')
  const protection = results.filter((r) => r.scheme.group === 'protection')

  return (
    <div className="grid gap-3">
      {health.length ? <Group title={t('Health schemes', 'ఆరోగ్య పథకాలు')} items={health} lang={lang} /> : null}
      {protection.length ? (
        <Group
          title={t('Life and accident cover from the government', 'ప్రభుత్వ జీవిత, ప్రమాద బీమా')}
          items={protection}
          lang={lang}
        />
      ) : null}
      <p className="text-sm leading-relaxed text-muted">
        {t(
          `Information only, last checked ${checked}. Amounts and rules can change, and the scheme's office decides who qualifies. Please confirm before you travel or pay anything. Bima Mitra does not sell or recommend insurance.`,
          `సమాచారం కోసం మాత్రమే, చివరిగా ${checked}న తనిఖీ చేశాం. మొత్తాలు, నియమాలు మారవచ్చు, అర్హత నిర్ణయం పథకం కార్యాలయానిదే. ప్రయాణం చేసే ముందు లేదా ఏదైనా చెల్లించే ముందు నిర్ధారించుకోండి. బీమా మిత్ర బీమాను అమ్మదు, సిఫార్సు చేయదు.`,
        )}
      </p>
    </div>
  )
}

function Group({ title, items, lang }: { title: string; items: SchemeMatch[]; lang: Lang }) {
  return (
    <div className="grid gap-3">
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {items.map((m) => (
        <SchemeCard key={m.scheme.id} match={m} lang={lang} />
      ))}
    </div>
  )
}

function SchemeCard({ match, lang }: { match: SchemeMatch; lang: Lang }) {
  const t = (en: string, te: string) => (lang === 'te' ? te : en)
  const { scheme, fit, reason } = match
  return (
    <article className="rounded-control border border-line bg-ivory p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-bold text-ink sm:text-lg">{scheme.name[lang]}</h3>
        <span
          className={
            fit === 'likely'
              ? 'rounded-full bg-forest px-3 py-1 text-sm font-bold text-white'
              : 'rounded-full border border-saffron px-3 py-1 text-sm font-bold text-saffron'
          }
        >
          {fit === 'likely' ? t('May fit you', 'మీకు సరిపోవచ్చు') : t('Worth checking', 'తనిఖీ చేయదగినది')}
        </span>
      </div>
      <p className="mt-2 text-base leading-relaxed text-ink">{scheme.benefit[lang]}</p>
      <p className="mt-2 text-base leading-relaxed text-muted">
        <strong className="text-ink">{t('Why: ', 'ఎందుకు: ')}</strong>
        {reason[lang]}
      </p>
      <p className="mt-2 text-base leading-relaxed text-muted">
        <strong className="text-ink">{t('Who can join: ', 'ఎవరు చేరవచ్చు: ')}</strong>
        {scheme.who[lang]}
      </p>
      <details className="mt-3">
        <summary className="min-h-10 cursor-pointer text-base font-bold text-forest">
          {t('How to apply and what to carry', 'ఎలా దరఖాస్తు చేయాలి, ఏం తీసుకెళ్లాలి')}
        </summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-base leading-relaxed text-ink">
          {scheme.howToApply.map((s) => (
            <li key={s.en}>{s[lang]}</li>
          ))}
        </ol>
        <p className="mt-3 text-base font-bold text-ink">{t('Documents', 'పత్రాలు')}</p>
        <ul className="list-disc space-y-1 pl-5 text-base text-ink">
          {scheme.documents.map((d) => (
            <li key={d.en}>{d[lang]}</li>
          ))}
        </ul>
      </details>
      <div className="mt-3 flex flex-wrap gap-3">
        <a
          href={scheme.link}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex min-h-10 items-center gap-1.5 text-base font-bold text-forest underline"
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          {scheme.linkLabel[lang]}
        </a>
        {scheme.helpline ? (
          <a href={`tel:${scheme.helpline}`} className="inline-flex min-h-10 items-center gap-1.5 text-base font-bold text-forest underline">
            <Phone className="h-4 w-4" aria-hidden />
            {t('Helpline', 'హెల్ప్‌లైన్')} {scheme.helpline}
          </a>
        ) : null}
      </div>
    </article>
  )
}
