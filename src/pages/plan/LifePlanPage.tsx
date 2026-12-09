import { useEffect, useMemo, useState } from 'react'
import { CircleCheck, CircleHelp, CircleX, FileCheck, Info, RotateCcw, Sparkles, X } from 'lucide-react'
import { applyFields, buildLifePlan, coverFromPolicies, NODES } from '@engine/index.ts'
import type { CoverType, FactKey, Facts, Lang, Profile, SchemeId, SchemeResult, Text } from '@engine/contracts.ts'
import type { PolicySummary } from '@/agent/agentClient'
import { useAuth } from '@/auth/AuthProvider'
import { ChatPanel } from '@/components/plan/ChatPanel'
import { PageContainer } from '@/components/PageContainer'
import { useLanguage } from '@/i18n/LanguageProvider'
import { cn } from '@/lib/cn'
import { policyService } from '@/policies/PolicyService'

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


const COPY = {
  title: { en: 'My Life Plan', te: 'నా జీవిత ప్రణాళిక' },
  intro: {
    en: 'Answer only what you know. We find the schemes your family can get and ask one question at a time.',
    te: 'మీకు తెలిసింది మాత్రమే చెప్పండి. మీ కుటుంబానికి వచ్చే పథకాలను చూపిస్తాం, ఒక్కో ప్రశ్న అడుగుతాం.',
  },
  decided: { en: 'schemes checked', te: 'పథకాలు తనిఖీ అయ్యాయి' },
  known: { en: 'What we know', te: 'మాకు తెలిసినవి' },
  nothingKnown: { en: 'Nothing yet. Answer the question above to begin.', te: 'ఇంకా ఏమీ లేదు. పై ప్రశ్నకు సమాధానం ఇవ్వండి.' },
  schemes: { en: 'Schemes for your family', te: 'మీ కుటుంబానికి పథకాలు' },
  risks: { en: 'Gaps in your protection', te: 'మీ రక్షణలో లోపాలు' },
  sample: { en: 'Load example family', te: 'ఉదాహరణ కుటుంబం' },
  usingPolicies: { en: 'Using your {n} saved policies: schemes you already have are marked.', te: 'మీరు సేవ్ చేసిన {n} పాలసీలను వాడుతున్నాం: ఇప్పటికే ఉన్న పథకాలు గుర్తించబడ్డాయి.' },
  sampleNote: { en: 'Example data, not a real family', te: 'ఉదాహరణ వివరాలు మాత్రమే' },
  reset: { en: 'Start again', te: 'మళ్ళీ మొదలు' },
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

type SavedCover = { count: number; enrolled: SchemeId[]; cover: CoverType[]; policies: PolicySummary[] | null }
const NO_COVER: SavedCover = { count: 0, enrolled: [], cover: [], policies: null }

/** For a signed-in family, the cover from their saved policies. Nothing for visitors or offline. */
function useSavedCover(): SavedCover {
  const { session } = useAuth()
  const [saved, setSaved] = useState<SavedCover>(NO_COVER)
  useEffect(() => {
    if (session?.role !== 'individual') return
    let active = true
    void policyService
      .list()
      .then((result) => {
        if (!active || !result.ok) return
        const today = new Date().toISOString().slice(0, 10)
        const { enrolled, cover } = coverFromPolicies(result.value, today)
        const policies: PolicySummary[] = result.value.map((p) => ({
          type: p.insuranceType,
          insurer: p.insurerName,
          expiryDate: p.expiryDate,
          sumInsured: p.sumInsured,
          premium: p.premiumAmount,
          premiumFrequency: p.premiumFrequency,
          nominee: p.nomineeName,
          status: p.status,
          policyholder: p.policyholderName,
        }))
        setSaved({ count: result.value.length, enrolled, cover, policies })
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [session?.role])
  return session?.role === 'individual' ? saved : NO_COVER
}

export function LifePlanPage() {
  const { locale } = useLanguage()
  const lang: Lang = locale === 'te' ? 'te' : 'en'
  const t = (text: Text) => text[lang]

  const [profile, setProfileState] = useState<Profile>(loadProfile)
  const [isSample, setIsSample] = useState(false)
  /** Changing this restarts the chat (after "Start again" or loading the example). */
  const [chatKey, setChatKey] = useState(0)
  const saved = useSavedCover()
  /** The family's own answers plus cover from policies saved in the app (not stored with the answers). */
  const planProfile = useMemo<Profile>(
    () =>
      saved.count
        ? { ...profile, enrolled: [...new Set([...profile.enrolled, ...saved.enrolled])], existingCover: saved.cover }
        : profile,
    [profile, saved],
  )
  const plan = useMemo(() => buildLifePlan(planProfile), [planProfile])

  function setProfile(next: Profile) {
    setProfileState(next)
    saveProfile(next)
  }

  function removeFact(key: FactKey) {
    const facts = { ...profile.facts }
    delete facts[key]
    setProfile({ ...profile, facts })
  }

  const decided = plan.schemes.filter((s) => s.status !== 'UNKNOWN').length
  const known = Object.entries(profile.facts).filter(([, f]) => f?.value != null) as [FactKey, { value: unknown }][]

  return (
    <PageContainer width="reading" className="py-8 sm:py-10">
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
                  setChatKey((k) => k + 1)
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
                  setChatKey((k) => k + 1)
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-white px-3 text-base font-semibold text-ink"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                {t(COPY.reset)}
              </button>
            </div>
          </div>
          <p className="text-lg text-muted">{t(COPY.intro)}</p>
          {saved.count ? (
            <p className="flex w-fit items-center gap-2 rounded-full bg-forest/10 px-3 py-1 text-sm font-semibold text-forest">
              <FileCheck className="h-4 w-4" aria-hidden />
              {t(COPY.usingPolicies).replace('{n}', String(saved.count))}
            </p>
          ) : null}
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

        <ChatPanel key={chatKey} profile={planProfile} plan={plan} lang={lang} policies={saved.policies} onProfile={(next) => setProfile({ ...next, enrolled: profile.enrolled, existingCover: undefined })} />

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
                  {scheme.status !== 'NOT' ? (
                    <p className="mt-2 flex gap-2 rounded-control bg-ivory px-3 py-2 text-sm text-ink/85">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden />
                      <span>{t(scheme.note)}</span>
                    </p>
                  ) : null}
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
