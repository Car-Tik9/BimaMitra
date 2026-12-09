import { inLang } from '@/i18n/pick'
import { AlertTriangle, CheckCircle2, CircleAlert, ShieldCheck } from 'lucide-react'
import type { ClaimHealthLevel, ClaimHealthReport } from '@/claims/ClaimService'
import { cn } from '@/lib/cn'

const STYLE: Record<
  ClaimHealthLevel,
  {
    panel: string
    iconWrap: string
    chip: string
    icon: typeof CircleAlert
    word: { en: string; te: string; hi: string }
  }
> = {
  RED: {
    panel: 'border-error/25 bg-error/8',
    iconWrap: 'bg-error text-white',
    chip: 'border-error/25 bg-white text-error',
    icon: CircleAlert,
    word: { en: 'Fix first', te: 'ముందు సరిచేయండి', hi: 'पहले ठीक करें' },
  },
  AMBER: {
    panel: 'border-warning/30 bg-warning/10',
    iconWrap: 'bg-warning text-white',
    chip: 'border-warning/30 bg-white text-warning',
    icon: AlertTriangle,
    word: { en: 'Check', te: 'చూడండి', hi: 'जाँचें' },
  },
  GREEN: {
    panel: 'border-success/25 bg-success/8',
    iconWrap: 'bg-success text-white',
    chip: 'border-success/25 bg-white text-success',
    icon: CheckCircle2,
    word: { en: 'Good', te: 'సరే', hi: 'ठीक' },
  },
}

type Props = { report: ClaimHealthReport | null; lang: 'en' | 'te' | 'hi'; loading?: boolean }

/** Red / Amber / Green readiness check shown on the claim preparation page. */
export function ClaimHealthCheck({ report, lang, loading }: Props) {
  const title = lang === 'te' ? 'క్లెయిమ్ హెల్త్ చెక్' : lang === 'hi' ? 'क्लेम तैयारी जाँच' : 'Claim Health Check'
  if (!report) {
    return (
      <div className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-light text-indigo">
            <ShieldCheck className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-bold text-ink">{title}</p>
            <p className="mt-1 text-sm text-muted">
              {loading ? (lang === 'te' ? 'తనిఖీ చేస్తున్నాం…' : lang === 'hi' ? 'जाँच रहे हैं…' : 'Checking…') : ''}
            </p>
          </div>
        </div>
      </div>
    )
  }

  const top = STYLE[report.overall]
  const TopIcon = top.icon

  return (
    <section
      aria-label={title}
      className={cn('rounded-[1.25rem] border p-4 shadow-soft sm:p-5', top.panel)}
    >
      <div className="flex items-start gap-3">
        <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', top.iconWrap)}>
          <TopIcon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted">{title}</p>
          <p className="mt-1 text-lg font-bold text-ink" data-testid="health-headline">
            {inLang(report.headline, lang)}
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {report.checks.map((check) => {
          const s = STYLE[check.level]
          const Icon = s.icon
          return (
            <li
              key={check.id}
              className="rounded-[1rem] border border-line bg-white p-3"
              data-level={check.level}
            >
              <div className="flex flex-wrap items-start gap-2">
                <span
                  className={cn(
                    'inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-bold',
                    s.chip,
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {inLang(s.word, lang)}
                </span>
                <p className="min-w-0 flex-1 font-semibold text-ink">{inLang(check.title, lang)}</p>
              </div>
              <p className="mt-2 text-sm text-muted">{inLang(check.detail, lang)}</p>
              {check.action ? (
                <p className="mt-1 text-sm font-semibold text-indigo">→ {inLang(check.action, lang)}</p>
              ) : null}
            </li>
          )
        })}
      </ul>

      {report.deadline ? (
        <p className="mt-3 rounded-[0.9rem] border border-line bg-white/80 px-3 py-2 text-sm text-ink">
          <span className="font-bold">{lang === 'te' ? 'గడువు: ' : lang === 'hi' ? 'आख़िरी तारीख: ' : 'Deadline: '}</span>
          {inLang(report.deadline.text, lang)}
        </p>
      ) : null}
      <p className="mt-3 text-xs text-muted">{inLang(report.disclaimer, lang)}</p>
    </section>
  )
}
