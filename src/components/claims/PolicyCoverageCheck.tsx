import { tri } from '@/i18n/pick'
import { writtenBy } from '@/agent/writtenBy'
import { useEffect, useState } from 'react'
import { BookOpenCheck, CircleHelp, LoaderCircle, Sparkles, TriangleAlert } from 'lucide-react'
import { checkPolicyForIncident, type CoverageFinding, type Incident } from '@/claims/claimCoverage'
import { cn } from '@/lib/cn'

type Lang = 'en' | 'te' | 'hi'

const STYLE: Record<CoverageFinding['level'], { icon: typeof BookOpenCheck; box: string; label: { en: string; te: string; hi: string } }> = {
  rules: { icon: BookOpenCheck, box: 'border-leaf/40 bg-leaf/5', label: { en: 'Checked against your policy', te: 'మీ పాలసీతో సరిచూశాం', hi: 'आपकी पॉलिसी से जाँचा गया' } },
  ai: { icon: Sparkles, box: 'border-saffron/40 bg-saffron/5', label: { en: 'AI explanation, please verify', te: 'AI వివరణ, దయచేసి సరిచూడండి', hi: 'AI की व्याख्या, कृपया जाँच लें' } },
  unsure: { icon: CircleHelp, box: 'border-line bg-ivory', label: { en: 'Not sure', te: 'ఖచ్చితంగా తెలియదు', hi: 'पक्का नहीं पता' } },
  mismatch: { icon: TriangleAlert, box: 'border-line bg-ivory', label: { en: 'Different kind of policy', te: 'వేరే రకం పాలసీ', hi: 'अलग तरह की पॉलिसी' } },
}

/** Claim assistance C-2: whether this policy covers what happened, with the level of confidence shown. */
export function PolicyCoverageCheck({
  policyId,
  incident,
  description,
  lang,
  incidentDate,
}: {
  policyId: string
  incident: Incident
  description: string
  lang: Lang
  incidentDate?: string | null
}) {
  const t = tri(lang)
  const key = `${policyId}|${incident}|${description}|${lang}|${incidentDate ?? ''}`
  const [result, setResult] = useState<{ key: string; finding: CoverageFinding } | null>(null)

  useEffect(() => {
    let active = true
    void checkPolicyForIncident(policyId, incident, description, lang, incidentDate).then((finding) => {
      if (active) setResult({ key, finding })
    })
    return () => {
      active = false
    }
  }, [key, policyId, incident, description, lang, incidentDate])

  if (result?.key !== key)
    return (
      <p className="mt-2 flex items-center gap-2 text-sm text-muted" aria-live="polite">
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
        {t('Checking what this policy covers…', 'ఈ పాలసీ ఏమి కవర్ చేస్తుందో చూస్తున్నాం…', 'देख रहे हैं कि यह पॉलिसी क्या कवर करती है…')}
      </p>
    )
  const { finding } = result
  const style = STYLE[finding.level]
  const Icon = style.icon
  return (
    <div className={cn('mt-2 rounded-control border p-3', style.box)} aria-live="polite">
      <p className="flex items-center gap-1.5 text-xs font-bold text-muted">
        <Icon className="h-4 w-4" aria-hidden />
        {t(style.label.en, style.label.te, style.label.hi)}
        {finding.level === 'ai' ? writtenBy(finding.by, lang) : ''}
      </p>
      <p className="mt-1 whitespace-pre-line text-sm text-ink">{finding.text}</p>
      {finding.sources.length ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-bold text-forest">{t('Where this came from', 'ఇది ఎక్కడి నుంచి వచ్చింది', 'यह कहाँ से आया')}</summary>
          <ul className="mt-1 space-y-1">
            {finding.sources.map((s) => (
              <li key={s.n} className="rounded-control bg-white p-2 text-xs text-ink">
                [{s.n}] {s.text}
                <span className="block text-muted">{s.source}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  )
}
