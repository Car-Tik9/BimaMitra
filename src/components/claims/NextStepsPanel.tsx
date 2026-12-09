import { tri } from '@/i18n/pick'
import { CheckCircle2, ListChecks } from 'lucide-react'
import type { ClaimHealthReport } from '@/claims/ClaimService'
import { allDone, nextSteps, type Urgency } from '@/claims/nextSteps'
import { cn } from '@/lib/cn'

type Lang = 'en' | 'te' | 'hi'
type ChecklistItem = { id: string; documentType: string; status: string }

const DOT: Record<Urgency, { dot: string; label: { en: string; te: string; hi: string } }> = {
  urgent: { dot: 'bg-red-600', label: { en: 'Urgent', te: 'అత్యవసరం', hi: 'तुरंत' } },
  soon: { dot: 'bg-saffron', label: { en: 'Soon', te: 'త్వరలో', hi: 'जल्द' } },
  later: { dot: 'bg-muted', label: { en: 'Later', te: 'తర్వాత', hi: 'बाद में' } },
}

/** Claim assistance C-3: the claim's next steps, most urgent first (fixed rules, no AI). */
export function NextStepsPanel({
  report,
  checklist,
  documents,
  lang,
  onAsk,
}: {
  report: ClaimHealthReport | null
  checklist: ChecklistItem[]
  documents: { checklistItemId: string | null }[]
  lang: Lang
  /** Opens the claim helper chat (C-5) with a question about this step. */
  onAsk?: (question: string) => void
}) {
  const t = tri(lang)
  const steps = nextSteps(report, checklist, documents, lang)
  return (
    <section className="rounded-[1.25rem] border border-line bg-white p-4 shadow-soft sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
        <ListChecks className="h-5 w-5 text-forest" aria-hidden />
        {t('What to do next', 'తర్వాత ఏమి చేయాలి', 'आगे क्या करें')}
      </h2>
      {allDone(steps) ? (
        <p className="mt-3 flex items-start gap-2 text-base font-semibold text-forest">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          {t('Your papers look ready. Confirm below, then submit to the insurer.', 'మీ పత్రాలు సిద్ధంగా ఉన్నట్లు ఉంది. కింద నిర్ధారించి బీమా కంపెనీకి సమర్పించండి.', 'आपके कागज़ तैयार लगते हैं। नीचे पुष्टि करें, फिर बीमा कंपनी को जमा करें।')}
        </p>
      ) : null}
      <ol className="mt-3 space-y-2">
        {steps.map((step, i) => (
          <li key={step.id} className="flex items-start gap-3 rounded-control border border-line bg-[#FFFCF7] p-3">
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink/5 text-sm font-bold text-ink">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-ink">{step.text}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                <span className="inline-flex items-center gap-1">
                  <span className={cn('h-2 w-2 rounded-full', DOT[step.urgency].dot)} aria-hidden />
                  {t(DOT[step.urgency].label.en, DOT[step.urgency].label.te, DOT[step.urgency].label.hi)}
                </span>
                {step.why ? <span>· {step.why}</span> : null}
              </p>
              {onAsk && step.id !== 'deadline' ? (
                <button
                  type="button"
                  onClick={() =>
                    onAsk(step.documentType ? t(`Where do I get the ${step.documentType}?`, `${step.documentType} ఎక్కడ దొరుకుతుంది?`, `${step.documentType} कहाँ मिलेगा?`) : t(`Explain: ${step.why ?? step.text}`, `వివరించండి: ${step.why ?? step.text}`, `समझाएँ: ${step.why ?? step.text}`))
                  }
                  className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-forest underline"
                >
                  {t('Ask about this', 'దీని గురించి అడగండి', 'इसके बारे में पूछें')}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">
        {t('From your claim checklist and the readiness check. Only the insurer decides a claim.', 'మీ క్లెయిమ్ జాబితా, సిద్ధత తనిఖీ నుండి. క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే.', 'आपकी क्लेम सूची और तैयारी जाँच से। क्लेम का फ़ैसला केवल बीमा कंपनी करती है।')}
      </p>
    </section>
  )
}
