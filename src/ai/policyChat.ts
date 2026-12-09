/** Helpers for the chat's "all my policies" answers. Pure and testable; no network or model here. */
import { getCoverageStatus } from '@/coverage/coverageStatus'
import type { InsuranceType, PolicyDocument } from '@/policies/types'

type Lang = 'en' | 'te'

export const TYPE_NAMES: Record<InsuranceType, { en: string; te: string }> = {
  HEALTH: { en: 'Health insurance', te: 'ఆరోగ్య బీమా' },
  LIFE: { en: 'Life insurance', te: 'జీవిత బీమా' },
  MOTOR: { en: 'Vehicle insurance', te: 'వాహన బీమా' },
  CROP: { en: 'Crop insurance', te: 'పంట బీమా' },
  LIVESTOCK: { en: 'Livestock insurance', te: 'పశు బీమా' },
  OTHER: { en: 'Insurance', te: 'బీమా' },
}

export function policyLabel(policy: PolicyDocument, lang: Lang): string {
  const type = TYPE_NAMES[policy.insuranceType][lang]
  return policy.insurerName ? `${type} · ${policy.insurerName}` : type
}

const money = (value: number | null) => (value == null ? null : `₹${value.toLocaleString('en-IN')}`)

const FREQUENCY: Record<string, { en: string; te: string }> = {
  MONTHLY: { en: 'monthly', te: 'నెలకు' },
  QUARTERLY: { en: 'quarterly', te: 'మూడు నెలలకు' },
  HALF_YEARLY: { en: 'half-yearly', te: 'ఆరు నెలలకు' },
  YEARLY: { en: 'yearly', te: 'ఏడాదికి' },
  ONE_TIME: { en: 'one time', te: 'ఒకసారి' },
}

/** Short plain-language lines about one policy, using only what is saved. Missing facts are left out. */
export function describePolicy(policy: PolicyDocument, lang: Lang, todayKey?: string): string[] {
  const t = (en: string, te: string) => (lang === 'te' ? te : en)
  const lines: string[] = []
  const status = getCoverageStatus(policy, todayKey)
  const statusText: Record<string, string> = {
    active: t('Active', 'అమలులో ఉంది'),
    endingSoon: t('Ending soon', 'త్వరలో ముగుస్తుంది'),
    expired: t('Expired', 'గడువు ముగిసింది'),
    unknown: t('Dates not saved', 'తేదీలు సేవ్ కాలేదు'),
    inactive: t('Not confirmed', 'నిర్ధారణ కాలేదు'),
  }
  const days =
    status.daysRemaining != null && status.kind !== 'expired'
      ? t(` (${status.daysRemaining} days left)`, ` (${status.daysRemaining} రోజులు మిగిలి ఉన్నాయి)`)
      : ''
  lines.push(`${t('Status', 'స్థితి')}: ${statusText[status.kind]}${days}`)
  if (policy.policyNumber) lines.push(`${t('Policy number', 'పాలసీ నంబర్')}: ${policy.policyNumber}`)
  if (policy.policyholderName) lines.push(`${t('Policyholder', 'పాలసీదారు')}: ${policy.policyholderName}`)
  if (policy.startDate || policy.expiryDate)
    lines.push(`${t('Valid', 'చెల్లుబాటు')}: ${policy.startDate ?? '?'} → ${policy.expiryDate ?? '?'}`)
  const sum = money(policy.sumInsured)
  if (sum) lines.push(`${t('Sum insured', 'బీమా మొత్తం')}: ${sum}`)
  const premium = money(policy.premiumAmount)
  if (premium) {
    const freq = policy.premiumFrequency ? FREQUENCY[policy.premiumFrequency]?.[lang] : null
    lines.push(`${t('Premium', 'ప్రీమియం')}: ${premium}${freq ? ` ${freq}` : ''}`)
  }
  if (policy.nomineeName) lines.push(`${t('Nominee', 'నామినీ')}: ${policy.nomineeName}`)
  return lines
}

const GENERIC_WORDS = new Set([
  'insurance', 'general', 'life', 'health', 'company', 'limited', 'ltd', 'co', 'of', 'india', 'indian', 'the', 'and', 'private', 'pvt', 'corporation',
])

const TYPE_WORDS: [InsuranceType, RegExp][] = [
  ['HEALTH', /\b(health|hospital|medical|cashless)\b|ఆరోగ్య/i],
  ['LIFE', /\b(life|term plan|death)\b|జీవిత/i],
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
