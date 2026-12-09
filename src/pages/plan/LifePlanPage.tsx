import { useMemo, useState } from 'react'
import { CircleCheck, CircleHelp, CircleX, FileCheck, RotateCcw, Sparkles, Volume2, X } from 'lucide-react'
import { applyFields, buildLifePlan, NODES } from '@engine/index.ts'
import type { FactKey, Facts, Lang, Profile, SchemeResult, Text } from '@engine/contracts.ts'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'

const STORAGE_KEY = 'bimamitra.lifePlanProfile'
const EMPTY: Profile = { householdId: 'local', facts: {}, enrolled: [] }

/** Example family for the demo: 4 facts only, the rest is asked one question at a time. */
const SAMPLE_FACTS: Partial<Facts> = { occupation: 'farmer', livestockCount: 3, age: 45, bankAccount: true }

function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Profile) : EMPTY
  } catch {
    return EMPTY
  }
}

function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile))
  } catch {
    // Private mode or storage blocked: the plan still works for this visit.
  }
}

function speak(text: string, lang: Lang) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = lang === 'te' ? 'te-IN' : 'en-IN'
  window.speechSynthesis.speak(utterance)
}

const COPY = {
  title: { en: 'My Life Plan', te: 'నా జీవిత ప్రణాళిక' },
  intro: {
    en: 'Answer only what you know. We find the schemes your family can get and ask one question at a time.',
    te: 'మీకు తెలిసింది మాత్రమే చెప్పండి. మీ కుటుంబానికి వచ్చే పథకాలను చూపిస్తాం, ఒక్కో ప్రశ్న అడుగుతాం.',
  },
  decided: { en: 'schemes checked', te: 'పథకాలు తనిఖీ అయ్యాయి' },
  nextQuestion: { en: 'Next question', te: 'తదుపరి ప్రశ్న' },
  why: { en: 'This answer helps the most right now.', te: 'ఈ సమాధానం ఇప్పుడు ఎక్కువగా సహాయపడుతుంది.' },
  allDone: { en: 'All schemes are checked. No more questions.', te: 'అన్ని పథకాలు తనిఖీ అయ్యాయి. ఇక ప్రశ్నలు లేవు.' },
  known: { en: 'What we know', te: 'మాకు తెలిసినవి' },
  nothingKnown: { en: 'Nothing yet. Answer the question above to begin.', te: 'ఇంకా ఏమీ లేదు. పై ప్రశ్నకు సమాధానం ఇవ్వండి.' },
  schemes: { en: 'Schemes for your family', te: 'మీ కుటుంబానికి పథకాలు' },
  risks: { en: 'Gaps in your protection', te: 'మీ రక్షణలో లోపాలు' },
  sample: { en: 'Load example family', te: 'ఉదాహరణ కుటుంబం' },
  sampleNote: { en: 'Example data, not a real family', te: 'ఉదాహరణ వివరాలు మాత్రమే' },
  reset: { en: 'Start again', te: 'మళ్ళీ మొదలు' },
  listen: { en: 'Listen', te: 'వినండి' },
  remove: { en: 'Remove', te: 'తీసివేయండి' },
  source: { en: 'Official source', te: 'అధికారిక వెబ్‌సైట్' },
  likely: { en: 'likely', te: 'అవకాశం' },
  offline: { en: 'Works offline. Your answers stay on this phone.', te: 'ఇంటర్నెట్ లేకున్నా పనిచేస్తుంది. మీ సమాధానాలు ఈ ఫోన్‌లోనే ఉంటాయి.' },
  status: {
    ELIGIBLE: { en: 'You can get this', te: 'మీకు వస్తుంది' },
    UNKNOWN: { en: 'Maybe', te: 'బహుశా' },
    NOT: { en: 'Not for you', te: 'మీకు వర్తించదు' },
    ENROLLED: { en: 'Already have it', te: 'ఇప్పటికే ఉంది' },
  },
} satisfies Record<string, Text | Record<string, Text>>

const STATUS_STYLE: Record<SchemeResult['status'], { icon: typeof CircleCheck; chip: string; card: string }> = {
  ELIGIBLE: { icon: CircleCheck, chip: 'bg-leaf/15 text-forest', card: 'border-leaf/40' },
  UNKNOWN: { icon: CircleHelp, chip: 'bg-saffron/15 text-[#8a4f00]', card: 'border-saffron/40' },
  NOT: { icon: CircleX, chip: 'bg-line text-muted', card: 'border-line opacity-75' },
  ENROLLED: { icon: FileCheck, chip: 'bg-forest/10 text-forest', card: 'border-line' },
}

/** Shows a known fact the way a person would say it. */
function factValue(key: FactKey, value: unknown, lang: Lang): string {
  const node = NODES.find((n) => n.fact === key)
  if (typeof value === 'boolean') return value ? (lang === 'te' ? 'అవును' : 'Yes') : lang === 'te' ? 'లేదు' : 'No'
  if (typeof value === 'string') return node?.stateLabels?.[value]?.[lang] ?? value
  if (key === 'landAcres') return lang === 'te' ? `${value} ఎకరాలు` : `${value} acres`
  return String(value)
}

export function LifePlanPage() {
  const { locale } = useLanguage()
  const lang: Lang = locale === 'te' ? 'te' : 'en'
  const t = (text: Text) => text[lang]

  const [profile, setProfileState] = useState<Profile>(loadProfile)
  const [isSample, setIsSample] = useState(false)
  const plan = useMemo(() => buildLifePlan(profile), [profile])

  function setProfile(next: Profile) {
    setProfileState(next)
    saveProfile(next)
  }

  function answer(patch: Partial<Facts>) {
    setProfile(applyFields(profile, patch, 'SELF'))
  }

  function removeFact(key: FactKey) {
    const facts = { ...profile.facts }
    delete facts[key]
    setProfile({ ...profile, facts })
  }

  const decided = plan.schemes.filter((s) => s.status !== 'UNKNOWN').length
  const known = Object.entries(profile.facts).filter(([, f]) => f?.value != null) as [FactKey, { value: unknown }][]
  const question = plan.nextQuestion

  return (
    <PageContainer width="narrow" className="py-8 sm:py-10">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-bold text-ink sm:text-4xl">{t(COPY.title)}</h1>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setProfile(applyFields(EMPTY, SAMPLE_FACTS, 'FIELD_WORKER'))
                  setIsSample(true)
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-white px-3 text-base font-semibold text-ink"
              >
                <Sparkles className="h-4 w-4 text-saffron" aria-hidden />
                {t(COPY.sample)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfile(EMPTY)
                  setIsSample(false)
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-white px-3 text-base font-semibold text-ink"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                {t(COPY.reset)}
              </button>
            </div>
          </div>
          <p className="text-lg text-muted">{t(COPY.intro)}</p>
          {isSample ? (
            <p className="w-fit rounded-full bg-saffron/15 px-3 py-1 text-sm font-semibold text-[#8a4f00]">{t(COPY.sampleNote)}</p>
          ) : null}
          <div className="flex flex-col gap-1.5" aria-label={`${decided} / ${plan.schemes.length} ${t(COPY.decided)}`}>
            <div className="h-2.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-leaf transition-all duration-500" style={{ width: `${(decided / plan.schemes.length) * 100}%` }} />
            </div>
            <span className="text-sm font-semibold text-muted tabular-nums">
              {decided} / {plan.schemes.length} {t(COPY.decided)}
            </span>
          </div>
        </header>

        <section className="rounded-card border-2 border-saffron/50 bg-white p-5 shadow-soft sm:p-6" aria-live="polite">
          {question ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold tracking-wide text-[#8a4f00] uppercase">{t(COPY.nextQuestion)}</p>
                  <h2 className="mt-1 text-2xl font-bold text-ink">{t(question.text)}</h2>
                  <p className="mt-1 text-base text-muted">{t(COPY.why)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speak(t(question.text), lang)}
                  className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control border border-line px-3 text-base font-semibold text-forest"
                >
                  <Volume2 className="h-5 w-5" aria-hidden />
                  <span className="hidden sm:inline">{t(COPY.listen)}</span>
                </button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {question.options.map((option) => (
                  <button
                    key={t(option.label)}
                    type="button"
                    onClick={() => answer(option.patch)}
                    className="min-h-14 rounded-control border-2 border-line bg-ivory px-4 py-3 text-left text-lg font-semibold text-ink transition-colors hover:border-forest hover:bg-white"
                  >
                    {t(option.label)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-3 text-xl font-bold text-forest">
              <CircleCheck className="h-7 w-7 shrink-0" aria-hidden />
              {t(COPY.allDone)}
            </p>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold text-ink">{t(COPY.known)}</h2>
          {known.length ? (
            <ul className="flex flex-wrap gap-2">
              {known.map(([key, field]) => {
                const node = NODES.find((n) => n.fact === key)
                return (
                  <li key={key} className="inline-flex items-center gap-2 rounded-full border border-line bg-white py-1.5 pr-1.5 pl-3.5 text-base">
                    <span className="text-muted">{node ? t(node.label) : key}:</span>
                    <span className="font-semibold text-ink">{factValue(key, field.value, lang)}</span>
                    <button
                      type="button"
                      onClick={() => removeFact(key)}
                      aria-label={`${t(COPY.remove)} ${node ? t(node.label) : key}`}
                      className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-line hover:text-ink"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-base text-muted">{t(COPY.nothingKnown)}</p>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold text-ink">{t(COPY.schemes)}</h2>
          <ul className="flex flex-col gap-3">
            {plan.schemes.map((scheme) => {
              const style = STATUS_STYLE[scheme.status]
              const Icon = style.icon
              const pct = Math.round(scheme.probability * 100)
              return (
                <li key={scheme.schemeId} className={cn('rounded-card border bg-white p-4 sm:p-5', style.card)}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-ink">{t(scheme.name)}</h3>
                      <p className="text-base text-ink/80">{t(scheme.benefit)}</p>
                    </div>
                    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold', style.chip)}>
                      <Icon className="h-4 w-4" aria-hidden />
                      {t(COPY.status[scheme.status])}
                    </span>
                  </div>
                  {scheme.status === 'UNKNOWN' ? (
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full bg-saffron transition-all duration-500" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-sm font-bold text-[#8a4f00] tabular-nums">
                        {pct}% {t(COPY.likely)}
                      </span>
                    </div>
                  ) : null}
                  <p className="mt-2 text-sm text-muted">{t(scheme.reason)}</p>
                  <a href={scheme.source} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm font-semibold text-forest underline">
                    {t(COPY.source)}
                  </a>
                </li>
              )
            })}
          </ul>
        </section>

        {plan.risks.length ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-xl font-bold text-ink">{t(COPY.risks)}</h2>
            <ul className="flex flex-col gap-2">
              {plan.risks.map((risk) => (
                <li key={risk.id} className="flex items-center justify-between gap-3 rounded-control border border-line bg-white px-4 py-3 text-base">
                  <span className="text-ink">{t(risk.label)}</span>
                  <span className="font-bold text-[#a33a1a] tabular-nums">{Math.round(risk.p * 100)}%</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="text-sm text-muted">{t(COPY.offline)}</p>
      </div>
    </PageContainer>
  )
}
