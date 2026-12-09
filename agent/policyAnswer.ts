/**
 * Answers a question about ONE saved policy. The phone sends the saved details and the passages it
 * retrieved from the uploaded policy document; the model writes the answer only from those, cites
 * the passages it used, and says so when the answer is not there. The text never leaves the laptop.
 */
import { answerWith, type WrittenBy } from './llm.ts'

export type PolicyPassage = { source: string; text: string }
export type PolicyAskInput = { question: string; policyLabel: string; details: string[]; passages: PolicyPassage[] }
export type PolicyAskAnswer = { text: string; sources: { n: number; source: string; text: string }[]; by: WrittenBy }

const MAX_QUESTION = 500
const MAX_PASSAGES = 8
const MAX_PASSAGE_CHARS = 700
const MAX_DETAILS = 20

export const NOT_FOUND = 'I could not find this in your policy.'

const SYSTEM = `You answer questions about ONE insurance policy for a rural family in India.

Rules:
- Use ONLY the POLICY DETAILS and POLICY TEXT given below. Never use outside knowledge about this insurer or this kind of policy.
- If the answer is not in them, reply exactly: "${NOT_FOUND} Please ask the insurer, the bank or your field worker."
- For "is X covered" or "what can I get for X" (an illness, injury or event), use the WHAT IS COVERED, WAITING PERIODS and WHAT IS NOT COVERED passages to say whether this policy pays for it, and under what condition.
- Short, simple sentences, at most 5. Copy numbers, dates and names exactly as written.
- After a fact taken from POLICY TEXT, put its passage number, like [1]. Facts from POLICY DETAILS need no number.
- Never promise that a claim will be paid or approved. Only the insurer decides.
- No medical or legal advice.
- Answer in simple English.`

/** Trims what the phone sent so a bad or huge request cannot flood the model. */
export function cleanInput(raw: Partial<PolicyAskInput>): PolicyAskInput {
  const text = (value: unknown, max: number) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
  return {
    question: text(raw.question, MAX_QUESTION),
    policyLabel: text(raw.policyLabel, 120),
    details: (Array.isArray(raw.details) ? raw.details : []).slice(0, MAX_DETAILS).map((d) => text(d, 200)).filter(Boolean),
    passages: (Array.isArray(raw.passages) ? raw.passages : [])
      .slice(0, MAX_PASSAGES)
      .map((p) => ({ source: text(p?.source, 120), text: text(p?.text, MAX_PASSAGE_CHARS) }))
      .filter((p) => p.text),
  }
}

export function buildPrompt(input: PolicyAskInput): { system: string; user: string } {
  const lines = [`POLICY: ${input.policyLabel || 'saved policy'}`, '', 'POLICY DETAILS (saved by the family):']
  lines.push(...(input.details.length ? input.details.map((d) => `- ${d}`) : ['- none saved']))
  lines.push('', 'POLICY TEXT (passages from the uploaded document and guidance):')
  lines.push(...(input.passages.length ? input.passages.map((p, i) => `[${i + 1}] ${p.source}: ${p.text}`) : ['- none found']))
  lines.push('', `QUESTION: ${input.question}`)
  return { system: SYSTEM, user: lines.join('\n') }
}

/** Only the passages the answer actually cites, numbered as the model saw them. */
export function citedSources(text: string, passages: PolicyPassage[]) {
  const cited = new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])))
  return passages
    .map((p, i) => ({ n: i + 1, source: p.source, text: p.text }))
    .filter((s) => cited.has(s.n))
}

export async function answerFromPolicy(raw: Partial<PolicyAskInput>): Promise<PolicyAskAnswer> {
  const input = cleanInput(raw)
  if (!input.question) throw new Error('empty-question')
  const { system, user } = buildPrompt(input)
  const written = await answerWith('personal', system, user, 350)
  const text = written.text
  if (!text) throw new Error('empty-answer')
  return { text, sources: citedSources(text, input.passages), by: written.by }
}
