/**
 * Claim assistance C-2: "Does this policy cover what happened?" for each suggested policy.
 *
 *   1. wrong kind of policy (e.g. a crop policy for an accident): said straight away
 *   2. agent level: fixed rules quote the policy's own covered / waiting / not-covered lines
 *   3. LLM level, only when the rules can't decide: grounded answer from the policy text, to verify
 *   4. otherwise: "not sure, ask the insurer"
 * Only the insurer decides a claim; nothing here says a claim will be paid.
 */
import type { WrittenBy } from '@/agent/writtenBy'
import { askPolicyModel } from '@/agent/policyAskClient'
import { checkCoverage } from '@/ai/coverageCheck'
import { describePolicy, expandForSearch, MODEL_NOT_FOUND, policyLabel } from '@/ai/policyChat'
import { policyDocumentChunks, searchPolicy } from '@/ai/policySearch'
import { policyService } from '@/policies/PolicyService'
import { periodText, policyPeriod } from '@/policies/policyDates'
import type { InsuranceType } from '@/policies/types'

type Lang = 'en' | 'te' | 'hi'
export type Incident = 'ILLNESS_HOSPITALISATION' | 'ACCIDENT' | 'CROP_LOSS' | 'LIVESTOCK_LOSS' | 'DEATH_OF_EARNING_MEMBER'

export type CoverageFinding = {
  level: 'rules' | 'ai' | 'unsure' | 'mismatch'
  verdict?: 'covered' | 'conditional' | 'excluded'
  text: string
  sources: { n: number; source: string; text: string }[]
  by?: WrittenBy
}

/** Words for each incident that the coverage rules and the search understand. */
const INCIDENT_WORDS: Record<Incident, string> = {
  ILLNESS_HOSPITALISATION: 'illness hospital admission treatment',
  ACCIDENT: 'accident injury',
  CROP_LOSS: 'crop loss damage',
  LIVESTOCK_LOSS: 'my cow died',
  DEATH_OF_EARNING_MEMBER: 'death of the insured person',
}

/** Kinds of policy that can pay for each incident. */
export const POLICY_FITS: Record<Incident, InsuranceType[]> = {
  ILLNESS_HOSPITALISATION: ['HEALTH'],
  ACCIDENT: ['HEALTH', 'OTHER', 'MOTOR'],
  CROP_LOSS: ['CROP'],
  LIVESTOCK_LOSS: ['LIVESTOCK'],
  DEATH_OF_EARNING_MEMBER: ['LIFE', 'OTHER'],
}

const INCIDENT_NAME: Record<Incident, { en: string; te: string; hi: string }> = {
  ILLNESS_HOSPITALISATION: { en: 'an illness or hospital stay', te: 'అనారోగ్యం లేదా ఆసుపత్రి చేరిక', hi: 'बीमारी या अस्पताल में भर्ती' },
  ACCIDENT: { en: 'an accident', te: 'ప్రమాదం', hi: 'दुर्घटना' },
  CROP_LOSS: { en: 'crop loss', te: 'పంట నష్టం', hi: 'फ़सल का नुकसान' },
  LIVESTOCK_LOSS: { en: 'the death of an animal', te: 'పశువు మరణం', hi: 'पशु की मौत' },
  DEATH_OF_EARNING_MEMBER: { en: 'a death in the family', te: 'కుటుంబంలో మరణం', hi: 'परिवार में मृत्यु' },
}

/**
 * The question asked of the rules and search. The family's own words decide; the incident type's
 * words are used only when nothing was described. (Adding them always made the rules find an event:
 * "our house roof collapsed" was answered as a covered illness on 9 Dec.)
 */
export function coverageQuestion(incident: Incident, description: string): string {
  const words = description.trim()
  if (!words) return INCIDENT_WORDS[incident]
  // Livestock loss, crop loss and death each mean one thing, so their words are safe to add. Illness and
  // accident are broad: there the family's own words must show what happened.
  return UNAMBIGUOUS.includes(incident) ? `${words} ${INCIDENT_WORDS[incident]}` : words
}

const UNAMBIGUOUS: Incident[] = ['LIVESTOCK_LOSS', 'CROP_LOSS', 'DEATH_OF_EARNING_MEMBER']

export function policyTypeMismatch(incident: Incident, type: InsuranceType, lang: Lang): CoverageFinding | null {
  if (POLICY_FITS[incident].includes(type)) return null
  const name = INCIDENT_NAME[incident]
  return {
    level: 'mismatch',
    text:
      lang === 'te'
        ? `ఈ రకమైన పాలసీ సాధారణంగా ${name.te}కు చెల్లించదు.`
        : lang === 'hi'
          ? `इस तरह की पॉलिसी आमतौर पर ${name.hi} के लिए पैसे नहीं देती।`
          : `This kind of policy does not usually pay for ${name.en}.`,
    sources: [],
  }
}

const UNSURE = (lang: Lang): CoverageFinding => ({
  level: 'unsure',
  text:
    lang === 'te'
      ? 'పాలసీ పాఠం నుండి ఖచ్చితంగా చెప్పలేకపోతున్నాం. బీమా కంపెనీని లేదా ఫీల్డ్ వర్కర్‌ను అడగండి.'
      : lang === 'hi'
        ? 'पॉलिसी के पाठ से पक्का नहीं कह सकते। कृपया बीमा कंपनी या अपने फील्ड वर्कर से पूछें।'
        : "Not sure from the policy text. Please ask the insurer or your field worker.",
  sources: [],
})

export async function checkPolicyForIncident(
  policyId: string,
  incident: Incident,
  description: string,
  lang: Lang,
  /** Day it happened (YYYY-MM-DD); today when not known. */
  incidentDate?: string | null,
): Promise<CoverageFinding> {
  const loaded = await policyService.get(policyId)
  if (!loaded.ok) return UNSURE(lang)
  const policy = loaded.value
  const mismatch = policyTypeMismatch(incident, policy.insuranceType, lang)
  if (mismatch) return mismatch
  // A policy not in force on the day it happened cannot pay for it.
  const period = policyPeriod(policy, incidentDate || undefined)
  if (period !== 'active') return { level: 'mismatch', text: periodText(policy, period, lang, !incidentDate), sources: [] }

  const question = coverageQuestion(incident, description)
  try {
    // Agent level: fixed rules on the uploaded policy document.
    if (policy.hasDocument) {
      const ruled = checkCoverage(question, await policyDocumentChunks(policy, null), lang)
      if (ruled) return { level: 'rules', verdict: ruled.verdict, text: ruled.text, sources: ruled.sources }
    }
    // LLM level: only when the rules couldn't decide. English only for now (Telugu is on hold).
    const passages = await searchPolicy(expandForSearch(question), policy, null, { k: 8, maxPerSource: 3 })
    const written = await askPolicyModel({
      question: `Does this policy pay for this: ${question}? Say what is covered, any waiting period and any exclusion.`,
      policyLabel: policyLabel(policy, 'en'),
      details: describePolicy(policy, 'en'),
      passages,
    })
    if (written && !written.text.trim().startsWith(MODEL_NOT_FOUND)) return { level: 'ai', text: written.text, sources: written.sources, by: written.by }
  } catch {
    // fall through to "not sure"
  }
  return UNSURE(lang)
}
