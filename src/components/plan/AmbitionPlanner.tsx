import {
  ArrowRight,
  BadgeIndianRupee,
  CalendarDays,
  CircleAlert,
  Download,
  Droplets,
  ExternalLink,
  FileText,
  HeartPulse,
  House,
  Landmark,
  MessagesSquare,
  PiggyBank,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Target,
  Tractor,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { Facts, LifePlan } from '@engine/contracts.ts'
import { HeardBar, HoldToSpeakButton, VoiceStatus } from '@/components/voice/HoldToSpeak'
import { cn } from '@/lib/cn'
import {
  GOAL_NAMES,
  buildCalendar,
  monthKey,
  newGoal,
  pick,
  planGoal,
  readAmbition,
  readableDate,
  toIcs,
  type CalendarEntry,
  type CalendarKind,
  type Goal,
  type GoalKind,
  type GoalPlan,
  type Help,
} from '@/plan/goals'
import { useHoldToSpeak } from '@/voice/useHoldToSpeak'

type SavedPolicy = { type: string; insurer: string | null; expiryDate: string | null }
type Lang3 = 'en' | 'te' | 'hi'

const GOAL_ICON: Record<GoalKind, LucideIcon> = {
  tractor: Tractor,
  drip: Droplets,
  house: House,
  health: HeartPulse,
  pension: PiggyBank,
  custom: Target,
}

const KIND_STYLE: Record<CalendarKind, { icon: LucideIcon; chip: string }> = {
  goal: { icon: Target, chip: 'bg-[#293477]/10 text-[#293477]' },
  insurance: { icon: ShieldCheck, chip: 'bg-[#0f766e]/12 text-[#0f766e]' },
  farm: { icon: Sprout, chip: 'bg-[#4d8c1f]/15 text-[#3b6d17]' },
  renewal: { icon: RefreshCw, chip: 'bg-[#b4451f]/10 text-[#b4451f]' },
}

/** The badge on each scheme card, from the family's own answers. */
const FIT_STYLE: Record<Help['fit'], { label: Record<Lang3, string>; chip: string; card: string }> = {
  yes: { label: { en: 'You may qualify', te: 'మీకు రావచ్చు', hi: 'आपको मिल सकती है' }, chip: 'bg-[#4d8c1f]/15 text-[#3b6d17]', card: 'border-[#4d8c1f]/40' },
  must: { label: { en: 'Needed when you buy', te: 'కొన్నప్పుడు తప్పనిసరి', hi: 'खरीदने पर ज़रूरी' }, chip: 'bg-[#293477]/10 text-[#293477]', card: 'border-[#293477]/30' },
  have: { label: { en: 'Already have it', te: 'ఇప్పటికే ఉంది', hi: 'पहले से है' }, chip: 'bg-[#0f766e]/12 text-[#0f766e]', card: 'border-line' },
  maybe: { label: { en: 'Check with the office', te: 'కార్యాలయంలో అడగండి', hi: 'कार्यालय से पूछें' }, chip: 'bg-[#e0911f]/15 text-[#8a4f00]', card: 'border-[#e0911f]/40' },
  no: { label: { en: 'Not for you', te: 'మీకు వర్తించదు', hi: 'आपके लिए नहीं' }, chip: 'bg-line text-muted', card: 'border-line opacity-75' },
}

const HELP_ICON: Record<Help['kind'], LucideIcon> = { subsidy: BadgeIndianRupee, loan: Landmark, insurance: ShieldCheck, scheme: FileText }

/** Land answers for the subsidy check, as a farmer would say them. */
const LAND_CHOICES: { acres: number; label: Record<Lang3, string> }[] = [
  { acres: 0, label: { en: 'No land', te: 'భూమి లేదు', hi: 'ज़मीन नहीं' } },
  { acres: 2, label: { en: 'Up to 2.5 acres', te: '2.5 ఎకరాల వరకు', hi: '2.5 एकड़ तक' } },
  { acres: 4, label: { en: '2.5 to 5 acres', te: '2.5 నుండి 5 ఎకరాలు', hi: '2.5 से 5 एकड़' } },
  { acres: 7, label: { en: 'More than 5 acres', te: '5 ఎకరాలకు పైగా', hi: '5 एकड़ से ज़्यादा' } },
]

export function AmbitionPlanner({
  goals,
  onGoals,
  facts,
  onFacts,
  lifePlan,
  policies,
  locale,
  onOpenChat,
}: {
  goals: Goal[]
  onGoals: (goals: Goal[]) => void
  facts: Partial<Facts>
  /** Facts read from the ambition sentence or the land question ("3 acres", farmer). */
  onFacts: (patch: Partial<Facts>, sentence?: string) => void
  lifePlan: LifePlan
  policies: SavedPolicy[] | null
  locale: string
  onOpenChat: () => void
}) {
  const lang: Lang3 = locale === 'te' ? 'te' : locale === 'hi' ? 'hi' : 'en'
  const t = (en: string, te: string, hi: string) => (lang === 'te' ? te : lang === 'hi' ? hi : en)
  const today = useMemo(() => new Date(), [])
  const [text, setText] = useState('')
  const [heard, setHeard] = useState('')
  const [activeId, setActiveId] = useState<string | null>(goals[goals.length - 1]?.id ?? null)
  const voice = useHoldToSpeak((said) => {
    setText(said)
    setHeard(said)
  }, false)

  const active = goals.find((g) => g.id === activeId) ?? goals[goals.length - 1] ?? null
  const plan = useMemo(() => (active ? planGoal(active, facts, lifePlan, today) : null), [active, facts, lifePlan, today])

  function addGoal(kind: GoalKind, options: { title?: string; months?: number } = {}) {
    const existing = kind !== 'custom' ? goals.find((g) => g.kind === kind) : undefined
    if (existing) {
      if (options.months) onGoals(goals.map((g) => (g.id === existing.id ? newGoalTarget(g, options.months!) : g)))
      setActiveId(existing.id)
      return
    }
    const goal = newGoal(kind, new Date(), options)
    onGoals([...goals, goal])
    setActiveId(goal.id)
  }

  function newGoalTarget(goal: Goal, months: number): Goal {
    return { ...goal, target: newGoal(goal.kind, new Date(), { months }).target }
  }

  function submit(event?: FormEvent) {
    event?.preventDefault()
    const sentence = text.trim()
    const read = readAmbition(sentence)
    if (!read) return
    onFacts({}, sentence) // "I have 3 acres" in the same sentence is read too
    addGoal(read.kind, { title: read.title, months: read.months })
    setText('')
    setHeard('')
    requestAnimationFrame(() => document.getElementById('ambition-plan')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  function update(patch: Partial<Goal>) {
    if (!active) return
    onGoals(goals.map((g) => (g.id === active.id ? { ...g, ...patch } : g)))
  }

  function remove(id: string) {
    const rest = goals.filter((g) => g.id !== id)
    onGoals(rest)
    setActiveId(rest[rest.length - 1]?.id ?? null)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* 1. The question */}
      <section className="rounded-card border border-indigo/15 bg-gradient-to-br from-indigo-light via-white to-[#fff4e2] p-5 shadow-soft sm:p-7">
        <p className="flex items-center gap-2 text-sm font-semibold text-indigo">
          <Sparkles className="h-4 w-4 text-saffron" aria-hidden />
          {t('My Life Plan', 'నా జీవిత ప్రణాళిక', 'मेरी जीवन योजना')}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t('What is your ambition?', 'మీ ఆశయం ఏమిటి?', 'आपका सपना क्या है?')}
        </h1>
        <p className="mt-2 max-w-2xl text-base text-muted sm:text-lg">
          {t(
            'Write it in your own words. We show the government schemes, subsidies, loans and insurance for it, and a simple calendar of steps.',
            'మీ మాటల్లో రాయండి. దానికి ప్రభుత్వ పథకాలు, సబ్సిడీలు, రుణాలు, బీమా, దశల సులభ క్యాలెండర్ చూపిస్తాం.',
            'अपने शब्दों में लिखें। हम उसके लिए सरकारी योजनाएँ, सब्सिडी, लोन और बीमा, और कदमों का आसान कैलेंडर दिखाएँगे।',
          )}
        </p>

        <form onSubmit={submit} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('e.g. I want to buy a tractor next year', 'ఉదా. వచ్చే ఏడాది ట్రాక్టర్ కొనాలి', 'जैसे: मुझे अगले साल ट्रैक्टर खरीदना है')}
            aria-label={t('Your ambition', 'మీ ఆశయం', 'आपका सपना')}
            className="min-h-14 min-w-0 flex-1 rounded-control border border-line bg-white px-4 text-lg text-ink shadow-sm focus:border-indigo focus:outline-none"
          />
          <div className="flex gap-2">
            <HoldToSpeakButton voice={voice} lang={lang} />
            <button
              type="submit"
              disabled={!text.trim()}
              className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-control bg-indigo px-6 text-lg font-bold text-white shadow-soft disabled:opacity-50 sm:flex-none"
            >
              {t('Make my plan', 'నా ప్లాన్ చేయండి', 'मेरी योजना बनाएँ')}
              <ArrowRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </form>
        <div className="mt-2">
          <VoiceStatus voice={voice} lang={lang} />
          {heard && !voice.recording && !voice.transcribing ? (
            <HeardBar lang={lang} onSend={() => submit()} onRetry={() => (setText(''), setHeard(''))} />
          ) : null}
        </div>

        <p className="mt-4 text-sm font-semibold text-muted">{t('Or pick one:', 'లేదా ఒకటి ఎంచుకోండి:', 'या एक चुनें:')}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.keys(GOAL_NAMES) as GoalKind[])
            .filter((k) => k !== 'custom')
            .map((kind) => {
              const Icon = GOAL_ICON[kind]
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => addGoal(kind)}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-2 rounded-full border bg-white px-4 text-base font-semibold transition hover:border-indigo/40',
                    active?.kind === kind ? 'border-indigo text-indigo' : 'border-line text-ink',
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                  {pick(GOAL_NAMES[kind], lang)}
                </button>
              )
            })}
        </div>
      </section>

      {/* 2. The plan for the chosen ambition */}
      {active && plan ? (
        <section id="ambition-plan" className="flex scroll-mt-24 flex-col gap-4" aria-labelledby="ambition-name">
          {goals.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('My ambitions', 'నా ఆశయాలు', 'मेरे सपने')}>
              {goals.map((g) => {
                const Icon = GOAL_ICON[g.kind]
                const selected = g.id === active.id
                return (
                  <button
                    key={g.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveId(g.id)}
                    className={cn('inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold', selected ? 'bg-indigo text-white' : 'bg-white text-ink ring-1 ring-line')}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    {g.kind === 'custom' && g.title ? g.title : pick(GOAL_NAMES[g.kind], lang)}
                  </button>
                )
              })}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-white p-4 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-indigo text-white">
                {(() => {
                  const Icon = GOAL_ICON[active.kind]
                  return <Icon className="h-7 w-7" aria-hidden />
                })()}
              </span>
              <div>
                <p className="text-sm font-semibold text-muted">{t('Your ambition', 'మీ ఆశయం', 'आपका सपना')}</p>
                <h2 id="ambition-name" className="text-2xl font-bold text-ink">
                  {pick(plan.name, lang)}
                </h2>
                <label className="mt-1 flex items-center gap-2 text-sm text-muted">
                  {t('By', 'లోపు', 'तक')}
                  <input
                    type="month"
                    value={active.target}
                    min={monthKey(new Date())}
                    onChange={(e) => e.target.value && update({ target: e.target.value })}
                    className="min-h-9 rounded-control border border-line bg-white px-2 text-sm text-ink"
                  />
                </label>
              </div>
            </div>
            <button type="button" onClick={() => remove(active.id)} className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 text-sm font-semibold text-muted hover:bg-line hover:text-ink">
              <Trash2 className="h-4 w-4" aria-hidden />
              {t('Remove', 'తీసివేయండి', 'हटाएँ')}
            </button>
          </div>

          {(active.kind === 'tractor' || active.kind === 'drip') && facts.landAcres == null ? (
            <div className="rounded-card border border-saffron/40 bg-saffron/10 p-4">
              <p className="text-base font-bold text-ink">
                {t('How much land do you farm?', 'మీరు ఎంత భూమి సాగు చేస్తారు?', 'आप कितनी ज़मीन पर खेती करते हैं?')}
              </p>
              <p className="text-sm text-muted">
                {t('Subsidy depends on it.', 'సబ్సిడీ దీనిపై ఆధారపడుతుంది.', 'सब्सिडी इसी पर निर्भर है।')}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {LAND_CHOICES.map((c) => (
                  <button
                    key={c.acres}
                    type="button"
                    onClick={() => onFacts(c.acres ? { landAcres: c.acres, occupation: 'farmer' } : { landAcres: 0 })}
                    className="min-h-11 rounded-full border border-line bg-white px-4 text-base font-semibold text-ink hover:border-indigo/40"
                  >
                    {c.label[lang]}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <Step n={1} title={t('Schemes and help for you', 'మీకు పథకాలు, సహాయం', 'आपके लिए योजनाएँ और मदद')}>
            {plan.warnings.map((w) => (
              <p key={w.en} className="flex gap-2 rounded-control bg-saffron/10 px-3 py-2 text-sm text-ink">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-saffron" aria-hidden />
                {pick(w, lang)}
              </p>
            ))}
            {plan.help.length ? (
              <ul className="flex flex-col gap-3">
                {plan.help.map((h) => (
                  <HelpCard key={h.id} help={h} lang={lang} />
                ))}
              </ul>
            ) : (
              <div className="rounded-control border border-dashed border-line p-4">
                <p className="text-base text-ink">
                  {t('We have no scheme on our list for this yet. Ask Saathi: it can look through government schemes and NGOs for you.', 'దీనికి మా జాబితాలో ఇంకా పథకం లేదు. సాథీని అడగండి: ప్రభుత్వ పథకాలు, స్వచ్ఛంద సంస్థలను వెతుకుతుంది.', 'इसके लिए हमारी सूची में अभी कोई योजना नहीं है। साथी से पूछें: वह सरकारी योजनाएँ और NGO खोज सकता है।')}
                </p>
                <button type="button" onClick={onOpenChat} className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-control bg-indigo px-4 text-base font-bold text-white">
                  <MessagesSquare className="h-5 w-5" aria-hidden />
                  {t('Ask Saathi', 'సాథీని అడగండి', 'साथी से पूछें')}
                </button>
              </div>
            )}
            {plan.papers.length ? (
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
                  <FileText className="h-4 w-4" aria-hidden />
                  {t('Papers to keep ready', 'సిద్ధంగా ఉంచాల్సిన పత్రాలు', 'तैयार रखने के कागज़')}
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {plan.papers.map((p) => (
                    <li key={p.en} className="rounded-full bg-ivory px-3 py-1 text-sm text-ink">
                      {pick(p, lang)}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Step>

          <Step n={2} title={t('Your steps and calendar', 'మీ దశలు, క్యాలెండర్', 'आपके कदम और कैलेंडर')}>
            <SimpleCalendar plan={plan} facts={facts} lifePlan={lifePlan} policies={policies} lang={lang} today={today} />
          </Step>
        </section>
      ) : null}

      {/* The full scheme check (the AI chat) opens on demand */}
      <button
        type="button"
        onClick={onOpenChat}
        className="group flex w-full items-center gap-4 rounded-card border border-line bg-white p-4 text-left shadow-soft transition hover:border-indigo/40 sm:p-5"
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-indigo-light text-indigo">
          <MessagesSquare className="h-6 w-6" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold text-ink">{t('Check all schemes for my family', 'నా కుటుంబానికి అన్ని పథకాలు చూడండి', 'मेरे परिवार की सभी योजनाएँ देखें')}</span>
          <span className="block text-sm text-muted">
            {t('Talk with Saathi: a few questions about your family, then the schemes you may get.', 'సాథీతో మాట్లాడండి: మీ కుటుంబం గురించి కొన్ని ప్రశ్నలు, తర్వాత మీకు వచ్చే పథకాలు.', 'साथी से बात करें: परिवार के बारे में कुछ सवाल, फिर मिलने वाली योजनाएँ।')}
          </span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0 text-indigo transition group-hover:translate-x-0.5" aria-hidden />
      </button>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-white p-4 shadow-soft sm:p-5">
      <h3 className="flex items-center gap-3 text-xl font-bold text-ink">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-saffron text-base font-bold text-white" aria-hidden>
          {n}
        </span>
        {title}
      </h3>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </div>
  )
}

function HelpCard({ help, lang }: { help: Help; lang: Lang3 }) {
  const t = (en: string, te: string, hi: string) => (lang === 'te' ? te : lang === 'hi' ? hi : en)
  const fit = FIT_STYLE[help.fit]
  const Icon = HELP_ICON[help.kind]
  return (
    <li className={cn('rounded-card border bg-white p-4', fit.card)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-2 text-lg font-bold text-ink">
          <Icon className="h-5 w-5 shrink-0 text-indigo" aria-hidden />
          {pick(help.title, lang)}
        </p>
        <span className={cn('rounded-full px-3 py-1 text-sm font-bold', fit.chip)}>{fit.label[lang]}</span>
      </div>
      <p className="mt-2 text-base font-semibold text-ink">{pick(help.benefit, lang)}</p>
      <dl className="mt-2 grid gap-1.5 text-sm">
        <div>
          <dt className="inline font-semibold text-ink">{t('Who can get it: ', 'ఎవరికి వస్తుంది: ', 'किसे मिलेगी: ')}</dt>
          <dd className="inline text-muted">{pick(help.who, lang)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold text-ink">{t('How to apply: ', 'ఎలా దరఖాస్తు చేయాలి: ', 'आवेदन कैसे करें: ')}</dt>
          <dd className="inline text-muted">{pick(help.how, lang)}</dd>
        </div>
        {help.fitReason ? (
          <div>
            <dt className="inline font-semibold text-ink">{t('From your answers: ', 'మీ సమాధానాల ప్రకారం: ', 'आपके जवाबों से: ')}</dt>
            <dd className="inline text-muted">{pick(help.fitReason, lang)}</dd>
          </div>
        ) : null}
      </dl>
      <a href={help.source} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-forest underline">
        {t('Official source', 'అధికారిక వెబ్‌సైట్', 'आधिकारिक स्रोत')}
        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
      </a>
    </li>
  )
}

function monthLabel(month: string, lang: Lang3) {
  const [y, m] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(lang === 'te' ? 'te-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1))
}

function SimpleCalendar({
  plan,
  facts,
  lifePlan,
  policies,
  lang,
  today,
}: {
  plan: GoalPlan
  facts: Partial<Facts>
  lifePlan: LifePlan
  policies: SavedPolicy[] | null
  lang: Lang3
  today: Date
}) {
  const t = (en: string, te: string, hi: string) => (lang === 'te' ? te : lang === 'hi' ? hi : en)
  const [more, setMore] = useState(false)
  const all = useMemo(() => buildCalendar({ plans: [plan], facts, lifePlan, policies, today }), [plan, facts, lifePlan, policies, today])
  // Simple by default: this ambition's steps only; farming, insurance and renewal dates on request.
  const shown = all.filter((e) => more || e.kind === 'goal')
  const months = new Map<string, CalendarEntry[]>()
  for (const e of shown) months.set(e.date.slice(0, 7), [...(months.get(e.date.slice(0, 7)) ?? []), e])

  function download() {
    const blob = new Blob([toIcs(all, lang)], { type: 'text/calendar' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'life-plan.ics'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <>
      <ol className="relative flex flex-col gap-4 border-l-2 border-line pl-5">
        {[...months.entries()].map(([m, list]) => (
          <li key={m} className="relative">
            <span className="absolute top-1.5 -left-[1.6rem] h-3 w-3 rounded-full bg-indigo ring-4 ring-white" aria-hidden />
            <p className="flex items-center gap-1.5 text-base font-bold text-ink">
              <CalendarDays className="h-4 w-4 text-indigo" aria-hidden />
              {monthLabel(m, lang)}
            </p>
            <ul className="mt-1.5 flex flex-col gap-2">
              {list.map((e, i) => {
                const style = KIND_STYLE[e.kind]
                const Icon = style.icon
                return (
                  <li key={`${e.date}-${i}`} className="flex gap-2">
                    <span className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full', style.chip)} aria-hidden>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-base text-ink">
                        {e.kind === 'goal' ? null : <span className="font-semibold">{readableDate(e.date, lang)} · </span>}
                        {pick(e.title, lang)}
                      </p>
                      {e.detail && e.kind !== 'goal' ? <p className="text-sm text-muted">{pick(e.detail, lang)}</p> : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-base text-ink">
          <input type="checkbox" checked={more} onChange={(e) => setMore(e.target.checked)} className="h-5 w-5 accent-[#293477]" />
          {t('Also show farming, insurance and renewal dates', 'వ్యవసాయ, బీమా, రీన్యూవల్ తేదీలు కూడా చూపించండి', 'खेती, बीमा और नवीनीकरण की तारीखें भी दिखाएँ')}
        </label>
        <button type="button" onClick={download} className="inline-flex min-h-11 items-center gap-2 rounded-control border border-line bg-white px-3 text-sm font-semibold text-ink">
          <Download className="h-4 w-4" aria-hidden />
          {t('Add to my phone’s calendar', 'నా ఫోన్ క్యాలెండర్‌లో చేర్చండి', 'मेरे फ़ोन के कैलेंडर में जोड़ें')}
        </button>
      </div>
      <p className="text-xs text-muted">
        {t(
          'Subsidy amounts and application dates are decided by the office. Dates marked “usual” can change in your state.',
          'సబ్సిడీ మొత్తాలు, దరఖాస్తు తేదీలు కార్యాలయం నిర్ణయిస్తుంది. “సాధారణ” తేదీలు మీ రాష్ట్రంలో మారవచ్చు.',
          'सब्सिडी की राशि और आवेदन की तारीखें कार्यालय तय करता है। “आम” तारीखें आपके राज्य में बदल सकती हैं।',
        )}
      </p>
    </>
  )
}
