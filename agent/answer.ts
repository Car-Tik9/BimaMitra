/**
 * Answers questions ("explain PMFBY", "పంట బీమా అంటే ఏమిటి?", "when does my policy expire?").
 *
 * The model writes the explanation itself, but only from CONTEXT that the agent assembles:
 * the family's known facts, the engine's result for the schemes asked about, saved policies
 * (if the family is signed in) and passages retrieved from agent/knowledge.ts (RAG).
 */
import { buildLifePlan } from '../shared/engine/buildLifePlan.ts'
import type { FactKey, Lang, Profile, SchemeId } from '../shared/engine/contracts.ts'
import { labelFor } from '../shared/engine/extract.ts'
import { mentionedSchemes } from '../shared/engine/questions.ts'
import { generate } from './ollama.ts'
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
}

export type Answer = { text: string; lang: Lang; sources: { n: number; title: string; section: string; url: string }[] }

const POLICY_QUESTION = /my (insurance|policy|policies|cover)|expir|renew|nominee|premium due|నా (పాలసీ|బీమా)|గడువు|పునరుద్ధర|నామినీ/i

export function detectLang(message: string, fallback: Lang): Lang {
  return /[ఀ-౿]/.test(message) ? 'te' : /[a-z]/i.test(message) ? 'en' : fallback
}

/** Everything the model may use, numbered so it can cite sources. */
export function buildContext(profile: Profile, schemes: SchemeId[], passages: Found[], policies: PolicySummary[] | null, askedAboutPolicy: boolean): string {
  const lines: string[] = []

  const facts = Object.entries(profile.facts).filter(([, f]) => f?.value != null)
  lines.push('FAMILY FACTS (what the family told us):')
  lines.push(facts.length ? facts.map(([k, f]) => `- ${labelFor(k as FactKey, f!.value).en}`).join('\n') : '- nothing yet')

  const plan = buildLifePlan(profile)
  const relevant = schemes.length ? plan.schemes.filter((s) => schemes.includes(s.schemeId)) : plan.schemes.slice(0, 3)
  lines.push('\nAPP RESULT FOR THIS FAMILY (from the eligibility rules):')
  for (const s of relevant) {
    const status =
      s.status === 'ELIGIBLE' ? 'can get it' : s.status === 'NOT' ? 'not eligible' : s.status === 'ENROLLED' ? 'already has it' : `maybe, about ${Math.round(s.probability * 100)}% likely`
    lines.push(`- ${s.name.en}: ${status}. ${s.reason.en}.`)
  }

  if (askedAboutPolicy) {
    lines.push('\nSAVED POLICIES:')
    if (!policies) lines.push('- The family is not signed in, so saved policies are not available. Tell them to sign in to see their policies.')
    else if (!policies.length) lines.push('- No policies saved yet.')
    else
      for (const p of policies)
        lines.push(
          `- ${p.type} insurance${p.insurer ? ` from ${p.insurer}` : ''}: expiry ${p.expiryDate ?? 'not entered'}, sum insured ${p.sumInsured ?? 'not entered'}, premium ${p.premium ?? 'not entered'}${p.premiumFrequency ? ` (${p.premiumFrequency.toLowerCase()})` : ''}, nominee ${p.nominee ?? 'not entered'}, status ${p.status.toLowerCase()}.`,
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
- If the APP RESULT says whether this family can get the scheme, say so.
- If a source gives a phone number, website or where to apply, include it so the family knows whom to contact.
- Never promise that a claim will be paid or an application approved.
- Put the source number after a fact taken from SOURCES, like [1].
- ${lang === 'te' ? 'Answer in simple Telugu (తెలుగు). Keep scheme names like PMFBY in English letters.' : 'Answer in simple English.'}
- Today is ${today}.`

export async function answerQuestion(message: string, profile: Profile, policies: PolicySummary[] | null, appLang: Lang): Promise<Answer> {
  const lang = detectLang(message, appLang)
  const schemes = mentionedSchemes(message)
  const askedAboutPolicy = POLICY_QUESTION.test(message)
  const passages = await retrieve(message, schemes, 5)
  const context = buildContext(profile, schemes, passages, policies, askedAboutPolicy)
  const today = new Date().toISOString().slice(0, 10)
  const text = await generate(SYSTEM(lang, today), `CONTEXT:\n${context}\n\nQUESTION: ${message}`)
  // Only list the sources the answer actually cites.
  const cited = new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])))
  const sources = passages
    .map((p, i) => ({ n: i + 1, title: p.title, section: p.source.split(': ').slice(1).join(': '), url: p.url }))
    .filter((s) => cited.has(s.n))
  return { text, lang, sources }
}
