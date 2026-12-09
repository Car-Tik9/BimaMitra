import { writtenBy } from '@/agent/writtenBy'
import { CircleCheck, CircleHelp, CircleX } from 'lucide-react'
import type { Decision } from '@/claims/autoDecide'
import { cn } from '@/lib/cn'

type Lang = 'en' | 'te'

/** The answer right after the claim questions: which policy covers it, or that none does. */
export function CoverageDecisionBanner({ decision, lang }: { decision: Decision; lang: Lang }) {
  const t = (en: string, te: string) => (lang === 'te' ? te : en)
  const style =
    decision.status === 'covered'
      ? { icon: CircleCheck, box: 'border-leaf/50 bg-leaf/10', title: 'text-forest' }
      : decision.status === 'maybe'
        ? { icon: CircleHelp, box: 'border-saffron/50 bg-saffron/10', title: 'text-[#8a4f00]' }
        : { icon: CircleX, box: 'border-line bg-ivory', title: 'text-ink' }
  const Icon = style.icon

  return (
    <section className={cn('rounded-[1.25rem] border-2 p-4 sm:p-5', style.box)} aria-live="polite">
      <h2 className={cn('flex items-start gap-2 text-xl font-bold', style.title)}>
        <Icon className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />
        {decision.status === 'covered'
          ? t(`Your ${decision.best.label} can cover this`, `మీ ${decision.best.label} దీనికి చెల్లించవచ్చు`)
          : decision.status === 'maybe'
            ? t(`Your ${decision.best.label} may cover this. Please check.`, `మీ ${decision.best.label} దీనికి చెల్లించవచ్చు. దయచేసి సరిచూడండి.`)
            : t('None of your saved policies covers this', 'మీ సేవ్ చేసిన పాలసీలు ఏవీ దీనికి చెల్లించవు')}
      </h2>

      {decision.status !== 'none' ? (
        <>
          <p className="mt-2 whitespace-pre-line text-base text-ink">{decision.best.finding.text}</p>
          <p className="mt-2 text-sm font-semibold text-ink">
            {t('Below: the documents you need, where to get them, and the steps to file.', 'కింద: కావలసిన పత్రాలు, అవి ఎక్కడ దొరుకుతాయి, క్లెయిమ్ చేసే దశలు.')}
          </p>
          {decision.others.length ? (
            <p className="mt-1 text-sm text-muted">
              {t('Also may help', 'ఇవి కూడా సహాయపడవచ్చు')}: {decision.others.map((o) => o.label).join(', ')}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted">
            {decision.status === 'covered'
              ? t('Checked against your policy document. Only the insurer decides a claim.', 'మీ పాలసీ పత్రంతో సరిచూశాం. క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే.')
              : `${t('AI explanation from your policy text, please verify with the insurer.', 'మీ పాలసీ పాఠం నుండి AI వివరణ, బీమా కంపెనీతో సరిచూడండి.')}${writtenBy(decision.best.finding.by, lang)}`}
          </p>
        </>
      ) : (
        <>
          {decision.ruledOut.length ? (
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {decision.ruledOut.map((c) => (
                <li key={c.id}>
                  • {c.label}: {c.finding.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">{t('You have no confirmed policies yet.', 'మీకు ఇంకా నిర్ధారించిన పాలసీలు లేవు.')}</p>
          )}
          <p className="mt-2 text-base font-semibold text-ink">
            {t('These organisations and government schemes may help:', 'ఈ సంస్థలు, ప్రభుత్వ పథకాలు సహాయపడవచ్చు:')}
          </p>
        </>
      )}
    </section>
  )
}
