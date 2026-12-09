import type { ClaimHealthLevel, ClaimHealthReport } from '@/claims/ClaimService'

const STYLE: Record<ClaimHealthLevel, { ring: string; chip: string; icon: string; word: { en: string; te: string } }> = {
  RED: { ring: 'border-red-600 bg-red-50', chip: 'bg-red-600 text-white', icon: '✕', word: { en: 'Fix first', te: 'ముందు సరిచేయండి' } },
  AMBER: { ring: 'border-amber-500 bg-amber-50', chip: 'bg-amber-500 text-black', icon: '!', word: { en: 'Check', te: 'చూడండి' } },
  GREEN: { ring: 'border-green-600 bg-green-50', chip: 'bg-green-600 text-white', icon: '✓', word: { en: 'Good', te: 'సరే' } },
}

type Props = { report: ClaimHealthReport | null; lang: 'en' | 'te'; loading?: boolean }

/** Red / Amber / Green readiness check shown on the claim preparation page. */
export function ClaimHealthCheck({ report, lang, loading }: Props) {
  const title = lang === 'te' ? 'క్లెయిమ్ హెల్త్ చెక్' : 'Claim Health Check'
  if (!report) {
    return (
      <div className="rounded-control border border-line bg-white p-4">
        <p className="font-bold text-ink">{title}</p>
        <p className="mt-2 text-sm text-muted">{loading ? (lang === 'te' ? 'తనిఖీ చేస్తున్నాం…' : 'Checking…') : ''}</p>
      </div>
    )
  }
  const top = STYLE[report.overall]
  return (
    <section aria-label={title} className={`rounded-control border-2 p-4 ${top.ring}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl font-bold ${top.chip}`}>
          {top.icon}
        </span>
        <div>
          <p className="text-sm font-semibold text-muted">{title}</p>
          <p className="text-lg font-bold text-ink" data-testid="health-headline">
            {report.headline[lang]}
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {report.checks.map((check) => {
          const s = STYLE[check.level]
          return (
            <li key={check.id} className="rounded-control border border-line bg-white p-3" data-level={check.level}>
              <div className="flex items-start gap-2">
                <span className={`mt-0.5 shrink-0 rounded px-2 py-0.5 text-xs font-bold ${s.chip}`}>
                  {s.icon} {s.word[lang]}
                </span>
                <p className="font-semibold text-ink">{check.title[lang]}</p>
              </div>
              <p className="mt-1 text-sm text-muted">{check.detail[lang]}</p>
              {check.action ? <p className="mt-1 text-sm font-semibold text-forest">→ {check.action[lang]}</p> : null}
            </li>
          )
        })}
      </ul>

      {report.deadline ? (
        <p className="mt-3 text-sm text-ink">
          <span className="font-bold">{lang === 'te' ? 'గడువు: ' : 'Deadline: '}</span>
          {report.deadline.text[lang]}
        </p>
      ) : null}
      <p className="mt-3 text-xs text-muted">{report.disclaimer[lang]}</p>
    </section>
  )
}
