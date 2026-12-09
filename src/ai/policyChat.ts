/** Helpers for the chat's "all my policies" answers. Pure and testable; no network or model here. */
import { inLang, tri } from '@/i18n/pick'
import { getCoverageStatus } from '@/coverage/coverageStatus'
import type { InsuranceType, PolicyDocument } from '@/policies/types'

type Lang = 'en' | 'te' | 'hi'

export const TYPE_NAMES: Record<InsuranceType, { en: string; te: string; hi: string }> = {
  HEALTH: { en: 'Health insurance', te: 'ఆరోగ్య బీమా', hi: 'स्वास्थ्य बीमा' },
  LIFE: { en: 'Life insurance', te: 'జీవిత బీమా', hi: 'जीवन बीमा' },
  MOTOR: { en: 'Vehicle insurance', te: 'వాహన బీమా', hi: 'वाहन बीमा' },
  CROP: { en: 'Crop insurance', te: 'పంట బీమా', hi: 'फ़सल बीमा' },
  LIVESTOCK: { en: 'Livestock insurance', te: 'పశు బీమా', hi: 'पशु बीमा' },
  OTHER: { en: 'Insurance', te: 'బీమా', hi: 'बीमा' },
}

export function policyLabel(policy: PolicyDocument, lang: Lang): string {
  const type = inLang(TYPE_NAMES[policy.insuranceType], lang)
  return policy.insurerName ? `${type} · ${policy.insurerName}` : type
}

const money = (value: number | null) => (value == null ? null : `₹${value.toLocaleString('en-IN')}`)

const FREQUENCY: Record<string, { en: string; te: string; hi: string }> = {
  MONTHLY: { en: 'monthly', te: 'నెలకు', hi: 'हर महीने' },
  QUARTERLY: { en: 'quarterly', te: 'మూడు నెలలకు', hi: 'हर तीन महीने' },
  HALF_YEARLY: { en: 'half-yearly', te: 'ఆరు నెలలకు', hi: 'हर छह महीने' },
  YEARLY: { en: 'yearly', te: 'ఏడాదికి', hi: 'हर साल' },
  ONE_TIME: { en: 'one time', te: 'ఒకసారి', hi: 'एक बार' },
}

/** Short plain-language lines about one policy, using only what is saved. Missing facts are left out. */
export function describePolicy(policy: PolicyDocument, lang: Lang, todayKey?: string): string[] {
  const t = tri(lang)
  const lines: string[] = []
  const status = getCoverageStatus(policy, todayKey)
  const statusText: Record<string, string> = {
    active: t('Active', 'అమలులో ఉంది', 'चालू'),
    endingSoon: t('Ending soon', 'త్వరలో ముగుస్తుంది', 'जल्द खत्म'),
    expired: t('Expired', 'గడువు ముగిసింది', 'खत्म हो चुकी'),
    unknown: t('Dates not saved', 'తేదీలు సేవ్ కాలేదు', 'तारीखें सेव नहीं'),
    inactive: t('Not confirmed', 'నిర్ధారణ కాలేదు', 'पुष्टि नहीं हुई'),
  }
  const days =
    status.daysRemaining != null && status.kind !== 'expired'
      ? t(` (${status.daysRemaining} days left)`, ` (${status.daysRemaining} రోజులు మిగిలి ఉన్నాయి)`, ` (${status.daysRemaining} दिन बाकी)`)
      : ''
  lines.push(`${t('Status', 'స్థితి', 'स्थिति')}: ${statusText[status.kind]}${days}`)
  if (policy.policyNumber) lines.push(`${t('Policy number', 'పాలసీ నంబర్', 'पॉलिसी नंबर')}: ${policy.policyNumber}`)
  if (policy.policyholderName) lines.push(`${t('Policyholder', 'పాలసీదారు', 'पॉलिसीधारक')}: ${policy.policyholderName}`)
  if (policy.startDate || policy.expiryDate)
    lines.push(`${t('Valid', 'చెల్లుబాటు', 'मान्य')}: ${policy.startDate ?? '?'} → ${policy.expiryDate ?? '?'}`)
  const sum = money(policy.sumInsured)
  if (sum) lines.push(`${t('Sum insured', 'బీమా మొత్తం', 'बीमा राशि')}: ${sum}`)
  const premium = money(policy.premiumAmount)
  if (premium) {
    const freq = policy.premiumFrequency ? (FREQUENCY[policy.premiumFrequency] ? inLang(FREQUENCY[policy.premiumFrequency], lang) : null) : null
    lines.push(`${t('Premium', 'ప్రీమియం', 'प्रीमियम')}: ${premium}${freq ? ` ${freq}` : ''}`)
  }
  if (policy.nomineeName) lines.push(`${t('Nominee', 'నామినీ', 'नॉमिनी')}: ${policy.nomineeName}`)
  return lines
}

const GENERIC_WORDS = new Set([
  'insurance', 'general', 'life', 'health', 'company', 'limited', 'ltd', 'co', 'of', 'india', 'indian', 'the', 'and', 'private', 'pvt', 'corporation',
])

const TYPE_WORDS: [InsuranceType, RegExp][] = [
  // Injuries, illness and treatment are health-policy questions even when "health" is not said.
  ['HEALTH', /\b(health|hospital|hospitali[sz]ation|medical|cashless|fracture|broken|injur(y|ies|ed)|accident|surgery|operation|illness|ill|sick|disease|fever|treatment|admit(ted)?|admission|doctor|medicine|pregnan(t|cy)|delivery)\b|ఆరోగ్య|ఆసుపత్రి|గాయం|ప్రమాదం|జబ్బు|చికిత్స|ఆపరేషన్/i],
  ['LIFE', /\b(life|term plan|death|died|dies|pass(ed)? away)\b|జీవిత|మరణం/i],
  ['MOTOR', /\b(motor|vehicle|bike|car|scooter|two.?wheeler|auto)\b|వాహన/i],
  ['CROP', /\b(crop|farm|harvest|paddy)\b|పంట/i],
  ['LIVESTOCK', /\b(livestock|cow|buffalo|goat|sheep|cattle|animal)\b|పశు|ఆవు|గేదె/i],
]

const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Policies the question names itself (insurer, policy number or insurance type). Empty if it names none. */
export function namedPolicies(question: string, policies: PolicyDocument[]): PolicyDocument[] {
  const q = question.toLowerCase()
  const qSquashed = squash(question)
  const picked = new Set<PolicyDocument>()

  for (const policy of policies) {
    if (policy.policyNumber && squash(policy.policyNumber).length >= 4 && qSquashed.includes(squash(policy.policyNumber))) picked.add(policy)
    const words = (policy.insurerName ?? '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 3 && !GENERIC_WORDS.has(word))
    if (words.some((word) => new RegExp(`\\b${word}\\b`).test(q))) picked.add(policy)
  }
  if (picked.size) return policies.filter((policy) => picked.has(policy))

  const types = TYPE_WORDS.filter(([, pattern]) => pattern.test(question)).map(([type]) => type)
  return policies.filter((policy) => types.includes(policy.insuranceType))
}

/** Which policies a question is about: the ones it names, otherwise all of them. */
export function pickPolicies(question: string, policies: PolicyDocument[]): PolicyDocument[] {
  const named = namedPolicies(question, policies)
  return named.length ? named : policies
}

/** Everyday words → the words policy documents use, so "leg fracture" finds "Accidents are covered". */
const SEARCH_TERMS: [RegExp, string][] = [
  [/fracture|broken|injur|wound|accident|fell|fall|గాయం|ప్రమాదం/i, 'accident injury hospitalisation treatment covered'],
  [/ill|sick|disease|fever|infection|జబ్బు/i, 'illness disease hospitalisation treatment waiting period covered'],
  [/surgery|operation|ఆపరేషన్/i, 'surgery hospitalisation day-care procedure waiting period covered'],
  [/pregnan|delivery|maternity/i, 'maternity delivery hospitalisation covered exclusions'],
  [/die|died|death|dead|మరణం/i, 'death claim nominee documents'],
  [/claim|how do i get|money back|reimburs/i, 'how to claim documents within days'],
]

/** The question plus the words a policy would use for it. Only the search sees this; the model gets the original. */
export function expandForSearch(question: string): string {
  const extra = SEARCH_TERMS.filter(([pattern]) => pattern.test(question)).map(([, words]) => words)
  return extra.length ? `${question} ${extra.join(' ')}` : question
}

/** The agent's exact reply when the policy text does not answer the question (see agent/policyAnswer.ts). */
export const MODEL_NOT_FOUND = 'I could not find this in your policy'

/** True when a policy gave nothing useful for this question. */
export function answeredNothing(answer: { direct: string | null; matches: unknown[]; written: { text: string } | null }): boolean {
  if (answer.direct) return false
  if (answer.written) return answer.written.text.trim().startsWith(MODEL_NOT_FOUND)
  return answer.matches.length === 0
}
