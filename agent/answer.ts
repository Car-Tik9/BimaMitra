/**
 * Answers questions ("explain PMFBY", "పంట బీమా అంటే ఏమిటి?", "when does my policy expire?").
 *
 * The model writes the explanation itself, but only from CONTEXT that the agent assembles:
 * the family's known facts, the engine's result for the schemes asked about, saved policies
 * (if the family is signed in) and passages retrieved from agent/knowledge.ts (RAG).
 */
import { familyBenefitNote } from '../src/schemes/familyBenefit.ts'
import { answerWith, type WrittenBy } from './llm.ts'
import { buildLifePlan } from '../shared/engine/buildLifePlan.ts'
import type { FactKey, Lang, Profile, SchemeId } from '../shared/engine/contracts.ts'
import { labelFor } from '../shared/engine/extract.ts'
import { mentionedSchemes } from '../shared/engine/questions.ts'
import { detectEvent } from '../src/ai/coverageCheck.ts'
import { retrieve, type Found } from './rag.ts'

/** What the app sends about each saved policy (only when the family is signed in). */
export type PolicySummary = {
  type: string
  insurer: string | null
  expiryDate: string | null
  sumInsured: number | null
  premium: number | null
  premiumFrequency: string | null
  nominee: string | null
  status: string
  /** Whose life or health the policy covers. */
  policyholder?: string | null
}

export type Answer = { text: string; lang: Lang; sources: { n: number; title: string; section: string; url: string }[]; by?: WrittenBy }

const POLICY_QUESTION = /my (insurance|policy|policies|cover)|expir|renew|nominee|premium due|నా (పాలసీ|బీమా)|గడువు|పునరుద్ధర|నామినీ/i

/** What happened, from the question: decides which schemes and saved policies are relevant. */
export type Happened = { id: string; label: string; schemes: SchemeId[]; policyTypes: string[] }

const PERSON_DEATH = /\b(died|death|dead|passed away|expired)\b|మరణ|చనిపో|చనిపోయ/i
const ANIMAL = /\b(cow|buffalo|goat|sheep|bull|ox|calf|animal|cattle)s?\b|ఆవు|గేదె|మేక|పశువు/i
const CROP_LOSS =
  /\b(crop|harvest|paddy|cotton|maize|chilli|groundnut)s?\b.*\b(loss|lost|damage[d]?|fail(ed|ure)?|destroy(ed)?|flood(ed)?|drought|pest|dried)\b|\b(flood|drought|pest|hailstorm|cyclone)\b.*\b(crop|field|harvest)s?\b|పంట (నష్టం|పోయింది|దెబ్బతింది)/i

export function whatHappened(message: string): Happened | null {
  const event = detectEvent(message)
  if (event?.id === 'animal-death') return { id: 'animal-death', label: 'an insured animal died', schemes: ['LIVESTOCK'], policyTypes: ['LIVESTOCK'] }
  if (PERSON_DEATH.test(message) && !ANIMAL.test(message))
    return { id: 'death', label: 'a family member died', schemes: ['PMJJBY', 'PMSBY'], policyTypes: ['LIFE', 'OTHER'] }
  if (CROP_LOSS.test(message)) return { id: 'crop-loss', label: 'crop loss', schemes: ['PMFBY'], policyTypes: ['CROP'] }
  if (!event) return null
  if (event.id === 'injury') return { id: 'injury', label: 'an injury or accident', schemes: ['PMJAY', 'PMSBY'], policyTypes: ['HEALTH', 'OTHER'] }
  return { id: event.id, label: event.name.en, schemes: ['PMJAY'], policyTypes: ['HEALTH'] }
}

/** "What all insurances cover him?" without saying what happened: better to ask than to guess. */
const ASKS_ABOUT_COVER = /\b(cover|covers|covered|insurance|insurances|claim|scheme|schemes|help)\b|బీమా|పథకం|సహాయం/i
const ABOUT_A_PERSON = /\b(him|her|son|daughter|husband|wife|father|mother|child|baby|brother|sister|me|my family)\b|కొడుకు|కూతురు|భర్త|భార్య|నాన్న|అమ్మ|నాకు/i

export function needsClarification(message: string): boolean {
  return !mentionedSchemes(message).length && !whatHappened(message) && ASKS_ABOUT_COVER.test(message) && ABOUT_A_PERSON.test(message)
}

export const CLARIFY: Record<Lang, string> = {
  en: 'What happened? Tell me if it is an illness, an accident or injury, a death in the family, crop loss, or the death of an animal. Then I can tell you which insurance or scheme can help.',
  te: 'ఏం జరిగింది? అనారోగ్యమా, ప్రమాదం లేదా గాయమా, కుటుంబంలో మరణమా, పంట నష్టమా, లేక పశువు మరణమా చెప్పండి. అప్పుడు ఏ బీమా లేదా పథకం సహాయపడుతుందో చెబుతాను.',
}

/** "[1-2-3-4]" or "[1, 2]" → "[1][2]…", and drop "For more details, contact [1]." which names no contact. */
export function cleanCitations(text: string): string {
  return text
    .replace(/\[(\d+(?:\s*[-–,]\s*\d+)+)\]/g, (_, inner: string) =>
      inner
        .split(/[-–,\s]+/)
        .filter(Boolean)
        .map((n) => `[${n}]`)
        .join(''),
    )
    .replace(/\s*For more (details|information),? (please )?(contact|see|check) (\[\d+\]\s*)+\.?/gi, '')
    .trim()
}

export function detectLang(message: string, fallback: Lang): Lang {
  return /[ఀ-౿]/.test(message) ? 'te' : /[a-z]/i.test(message) ? 'en' : fallback
}

/** Everything the model may use, numbered so it can cite sources. */
export function buildContext(
  profile: Profile,
  schemes: SchemeId[],
  passages: Found[],
  policies: PolicySummary[] | null,
  askedAboutPolicy: boolean,
  happened: Happened | null = null,
): string {
  const lines: string[] = []

  const facts = Object.entries(profile.facts).filter(([, f]) => f?.value != null)
  lines.push('FAMILY FACTS (what the family told us):')
  lines.push(facts.length ? facts.map(([k, f]) => `- ${labelFor(k as FactKey, f!.value).en}`).join('\n') : '- nothing yet')

  if (happened) lines.push(`\nWHAT HAPPENED: ${happened.label}.`)
  if (happened?.id === 'death')
    lines.push('IMPORTANT: the person who died is a family member. A life or accident policy pays only if the person who died was the person insured (who joined PMJJBY/PMSBY with their own bank account). Do not say the policyholder died.')

  // Only the schemes the question is about. Listing the family's other schemes made the model
  // offer crop insurance for a sick child.
  const plan = buildLifePlan(profile)
  const relevant = plan.schemes.filter((s) => schemes.includes(s.schemeId))
  lines.push('\nAPP RESULT FOR THIS FAMILY (from the eligibility rules):')
  if (!relevant.length) lines.push('- no specific scheme asked about')
  if (relevant.some((s) => s.schemeId === 'PMJJBY' || s.schemeId === 'PMSBY'))
    lines.push('- Note: PMJJBY and PMSBY cover only the person who joined through their own bank account, and pay on death or accident disability, not for illness treatment.')
  for (const s of relevant) {
    const status =
      s.status === 'ELIGIBLE' ? 'can get it' : s.status === 'NOT' ? 'not eligible' : s.status === 'ENROLLED' ? 'already has it' : `maybe, about ${Math.round(s.probability * 100)}% likely`
    lines.push(`- ${s.name.en}: ${status}. ${s.reason.en}.`)
  }

  const shown = happened && policies ? policies.filter((p) => happened.policyTypes.includes(p.type) && p.status === 'CONFIRMED') : policies
  if (askedAboutPolicy || (happened && policies)) {
    lines.push(happened ? '\nSAVED POLICIES OF THIS FAMILY THAT MAY COVER THIS (mention these first):' : '\nSAVED POLICIES:')
    if (!shown) lines.push('- The family is not signed in, so saved policies are not available. Tell them to sign in to see their policies.')
    else if (!shown.length) lines.push(happened ? '- none of their saved policies is of this kind.' : '- No policies saved yet.')
    else
      for (const p of shown)
        lines.push(
          `- ${p.type} insurance${p.insurer ? ` from ${p.insurer}` : ''}${p.policyholder ? `, covers ${p.policyholder}` : ''}${happened?.id === 'death' && p.policyholder ? ` only (it pays only if ${p.policyholder} dies, not for another family member)` : ''}: expiry ${p.expiryDate ?? 'not entered'}, sum insured ${p.sumInsured ?? 'not entered'}, premium ${p.premium ?? 'not entered'}${p.premiumFrequency ? ` (${p.premiumFrequency.toLowerCase()})` : ''}, nominee ${p.nominee ?? 'not entered'}, status ${p.status.toLowerCase()}.`,
        )
  }

  lines.push('\nSOURCES:')
  passages.forEach((p, i) => lines.push(`[${i + 1}] ${p.source}: ${p.text}`))
  if (!passages.length) lines.push('- none found')
  return lines.join('\n')
}

const SYSTEM = (lang: Lang, today: string) => `You are BimaMitra, a helper for rural families in Andhra Pradesh and Telangana who want to understand insurance and government schemes.

Rules:
- Use ONLY the CONTEXT you are given. Do not use outside knowledge. If the answer is not in the CONTEXT, say you don't know and suggest asking the field worker, the bank or the scheme office.
- Explain in your own simple words, like talking to a farmer. Short sentences. At most 6 sentences.
- Only talk about the schemes in APP RESULT and the SAVED POLICIES. Never mention other schemes (for example crop or animal insurance for a person's illness). Mention each scheme once.
- If a saved policy may cover what happened, say that first and suggest asking the Ask AI policy chat for exact cover.
- If the APP RESULT says whether this family can get the scheme, say so.
- If a source gives a phone number, website or where to apply, include it so the family knows whom to contact.
- Never promise that a claim will be paid or an application approved.
- Put the source number after a fact taken from SOURCES, like [1] or [2]. Never write ranges like [1-3].
- ${lang === 'te' ? 'Answer in simple Telugu (తెలుగు). Keep scheme names like PMFBY in English letters.' : 'Answer in simple English.'}
- Today is ${today}.`

export async function answerQuestion(message: string, profile: Profile, policies: PolicySummary[] | null, appLang: Lang): Promise<Answer> {
  const lang = detectLang(message, appLang)
  if (needsClarification(message)) return { text: CLARIFY[lang], lang, sources: [] }
  const named = mentionedSchemes(message)
  const happened = named.length ? null : whatHappened(message)
  const schemes = named.length ? named : (happened?.schemes ?? [])
  const askedAboutPolicy = POLICY_QUESTION.test(message)
  const passages = await retrieve(message, schemes, 5)
  const context = buildContext(profile, schemes, passages, policies, askedAboutPolicy, happened)
  const today = new Date().toISOString().slice(0, 10)
  // Saved policies carry names and nominees: those answers stay on this laptop unless AGENT_CLOUD=all.
  const written = await answerWith(policies?.length ? 'personal' : 'schemes', SYSTEM(lang, today), `CONTEXT:\n${context}\n\nQUESTION: ${message}`)
  // A death: the verified family benefit note is added as written (not left to the model).
  const text = cleanCitations(written.text) + (happened?.id === 'death' ? `\n\n${familyBenefitNote(lang)}` : '')
  // Only list the sources the answer actually cites.
  const cited = new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])))
  const sources = passages
    .map((p, i) => ({ n: i + 1, title: p.title, section: p.source.split(': ').slice(1).join(': '), url: p.url }))
    .filter((s) => cited.has(s.n))
  return { text, lang, sources, by: written.by }
}
