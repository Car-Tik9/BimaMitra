/** Answers questions about one saved policy. Keyword matching only: it never invents facts. */
import type { Scheme } from '@/coverage/types'
import type { PolicyDocument } from '@/policies/types'

type Lang = 'en' | 'te'

export const FAQ_SUGGESTIONS: Record<Lang, string[]> = {
  en: ['When does it expire?', 'What is covered?', 'What is not covered?', 'How do I claim?', 'Which documents do I need?', 'Who is the nominee?'],
  te: ['గడువు ఎప్పుడు ముగుస్తుంది?', 'ఏమి కవర్ అవుతుంది?', 'ఏమి కవర్ కాదు?', 'క్లెయిమ్ ఎలా చేయాలి?', 'ఏ పత్రాలు కావాలి?', 'నామినీ ఎవరు?'],
}

/** Hindi wording for the same six questions. The English question is what gets asked (the rules read English and Telugu). */
export const FAQ_SUGGESTIONS_HI = ['यह कब खत्म होगी?', 'क्या कवर है?', 'क्या कवर नहीं है?', 'क्लेम कैसे करें?', 'कौन से दस्तावेज़ चाहिए?', 'नॉमिनी कौन है?']

export function unknownAnswer(lang: Lang) {
  return lang === 'te'
    ? 'మీ సేవ్ చేసిన పాలసీలో ఈ సమాచారం లేదు. దయచేసి బీమా కంపెనీ లేదా బ్యాంకును అడగండి.'
    : "I don't know that from your saved policy. Please check with the insurer or bank."
}

/** A direct answer from saved fields or scheme lists, or null if no keyword matched. */
export function keywordAnswer(
  question: string,
  policy: PolicyDocument,
  scheme: Scheme | null,
  lang: Lang,
): string | null {
  const q = question.toLowerCase()
  const t = (en: string, te: string) => (lang === 'te' ? te : en)
  const unknown = null
  const field = (label: string, value: string | number | null): string | null =>
    value == null || value === '' ? unknown : `${label}: ${value}`
  const list = (items: { en: string; te: string }[] | undefined, note = true): string | null =>
    items?.length
      ? items.map((i) => `• ${i[lang]}`).join('\n') +
        (note ? '\n' + t('General information for this insurance type. Check your policy wording.', 'ఇది ఈ బీమా రకానికి సాధారణ సమాచారం. మీ పాలసీ నిబంధనలు చూడండి.') : '')
      : unknown

  // Order matters: more specific questions first.
  if (/approv|reject|will i get|ఆమోద/.test(q))
    return t('Only the insurer can decide a claim.', 'క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే.')
  if (/not cover|exclu|isn't covered|కవర్ కాదు|మినహాయింపు/.test(q)) return list(scheme?.notCovered)
  if (/document|paper|proof|పత్ర/.test(q)) return list(scheme?.documentsNeeded)
  if (/how.*claim|claim.*(step|process)|file a claim|క్లెయిమ్ ఎలా/.test(q)) return list(scheme?.claimSteps)
  if (/nominee|నామినీ/.test(q)) return field(t('Nominee', 'నామినీ'), policy.nomineeName)
  if (/policy ?holder|insured (person|name)|who is (the )?insured|whose policy|పాలసీదారు|పాలసీ హోల్డర్/.test(q))
    return field(t('Policyholder', 'పాలసీదారు'), policy.policyholderName)
  if (/expir|valid|renew|end date|గడువు/.test(q)) return field(t('Expiry date', 'గడువు తేదీ'), policy.expiryDate)
  if (/start|begin|ప్రారంభ/.test(q)) return field(t('Start date', 'ప్రారంభ తేదీ'), policy.startDate)
  // Paying questions ("how much do I pay") are about the premium, not the sum insured.
  if (/premium|\bpay\b|\bpaying\b|\bcost\b|ప్రీమియం|చెల్లి/.test(q))
    return field(t('Premium (₹)', 'ప్రీమియం (₹)'), policy.premiumAmount)
  if (/sum|how much|amount|బీమా మొత్తం|ఎంత/.test(q)) return field(t('Sum insured (₹)', 'బీమా మొత్తం (₹)'), policy.sumInsured)
  if (/policy (number|no)|పాలసీ నంబర్/.test(q)) return field(t('Policy number', 'పాలసీ నంబర్'), policy.policyNumber)
  if (/insurer|company|కంపెనీ/.test(q)) return field(t('Insurer', 'బీమా కంపెనీ'), policy.insurerName)
  if (/cover|benefit|కవర్/.test(q)) return list(scheme?.covered)
  return unknown
}

export function answerPolicyQuestion(
  question: string,
  policy: PolicyDocument,
  scheme: Scheme | null,
  lang: Lang,
): string {
  return keywordAnswer(question, policy, scheme, lang) ?? unknownAnswer(lang)
}
