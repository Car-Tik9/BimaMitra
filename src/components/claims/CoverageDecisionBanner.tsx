import { FAMILY_BENEFIT_URL, familyBenefitNote } from '@/schemes/familyBenefit'
import { tri } from '@/i18n/pick'
import { writtenBy } from '@/agent/writtenBy'
import { CircleCheck, CircleHelp, CircleX } from 'lucide-react'
import type { Decision } from '@/claims/autoDecide'
import { cn } from '@/lib/cn'

type Lang = 'en' | 'te' | 'hi'

/** The answer right after the claim questions: which policy covers it, or that none does. */
export function CoverageDecisionBanner({ decision, lang, death = false }: { decision: Decision; lang: Lang; death?: boolean }) {
  const t = tri(lang)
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
          ? t(`Your ${decision.best.label} can cover this`, `మీ ${decision.best.label} దీనికి చెల్లించవచ్చు`, `आपका ${decision.best.label} इसका खर्च दे सकता है`)
          : decision.status === 'maybe'
            ? t(`Your ${decision.best.label} may cover this. Please check.`, `మీ ${decision.best.label} దీనికి చెల్లించవచ్చు. దయచేసి సరిచూడండి.`, `आपका ${decision.best.label} शायद इसका खर्च दे। कृपया जाँच लें।`)
            : t('None of your saved policies covers this', 'మీ సేవ్ చేసిన పాలసీలు ఏవీ దీనికి చెల్లించవు', 'आपकी सेव की गई कोई भी पॉलिसी इसे कवर नहीं करती')}
      </h2>

      {decision.status !== 'none' ? (
        <>
          <p className="mt-2 whitespace-pre-line text-base text-ink">{decision.best.finding.text}</p>
          <p className="mt-2 text-sm font-semibold text-ink">
            {t('Below: the documents you need, where to get them, and the steps to file.', 'కింద: కావలసిన పత్రాలు, అవి ఎక్కడ దొరుకుతాయి, క్లెయిమ్ చేసే దశలు.', 'नीचे: ज़रूरी दस्तावेज़, वे कहाँ मिलेंगे, और क्लेम करने के कदम।')}
          </p>
          {decision.others.length ? (
            <p className="mt-1 text-sm text-muted">
              {t('Also may help', 'ఇవి కూడా సహాయపడవచ్చు', 'ये भी मदद कर सकते हैं')}: {decision.others.map((o) => o.label).join(', ')}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted">
            {decision.status === 'covered'
              ? t('Checked against your policy document. Only the insurer decides a claim.', 'మీ పాలసీ పత్రంతో సరిచూశాం. క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే.', 'आपके पॉलिसी दस्तावेज़ से जाँचा गया। क्लेम का फ़ैसला केवल बीमा कंपनी करती है।')
              : `${t('AI explanation from your policy text, please verify with the insurer.', 'మీ పాలసీ పాఠం నుండి AI వివరణ, బీమా కంపెనీతో సరిచూడండి.', 'आपकी पॉलिसी के पाठ से AI की व्याख्या, कृपया बीमा कंपनी से पुष्टि करें।')}${writtenBy(decision.best.finding.by, lang)}`}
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
            <p className="mt-2 text-sm text-muted">{t('You have no confirmed policies yet.', 'మీకు ఇంకా నిర్ధారించిన పాలసీలు లేవు.', 'आपकी अभी कोई पुष्टि की गई पॉलिसी नहीं है।')}</p>
          )}
          {death ? (
            <p className="mt-3 rounded-control border border-leaf/40 bg-white p-3 text-base text-ink">
              {familyBenefitNote(lang)}{' '}
              <a href={FAMILY_BENEFIT_URL} target="_blank" rel="noreferrer" className="font-semibold text-forest underline">
                myScheme
              </a>
            </p>
          ) : null}
          <p className="mt-2 text-base font-semibold text-ink">
            {t('These organisations and government schemes may help:', 'ఈ సంస్థలు, ప్రభుత్వ పథకాలు సహాయపడవచ్చు:', 'ये संस्थाएँ और सरकारी योजनाएँ मदद कर सकती हैं:')}
          </p>
        </>
      )}
    </section>
  )
}
