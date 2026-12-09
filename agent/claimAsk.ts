/**
 * Claim helper chat, LLM level (C-5): answers a question about one claim only from that claim's
 * details and passages from its policy. Called only when the fixed rules could not answer.
 */
import { cleanCitations } from './answer.ts'
import { answerWith } from './llm.ts'

export const CLAIM_NOT_SURE = 'NOT_SURE'

const SYSTEM = `You help a rural family in India prepare an insurance claim. Answer the QUESTION using ONLY the CLAIM and POLICY TEXT below.
- Short, simple sentences, at most 5. Copy dates, amounts and document names exactly.
- After a fact from POLICY TEXT, put its number like [1].
- Never say the claim will be paid or approved; only the insurer decides.
- Never invent deadlines, offices or documents that are not in the CLAIM or POLICY TEXT.
- If the answer is not there, reply exactly: ${CLAIM_NOT_SURE}`

export async function answerClaimQuestion(input: { question: string; claim: string[]; passages: { source: string; text: string }[] }) {
  const question = String(input.question ?? '').trim().slice(0, 500)
  if (!question) throw new Error('empty-question')
  const claim = (Array.isArray(input.claim) ? input.claim : []).slice(0, 40).map((l) => String(l).slice(0, 400))
  const passages = (Array.isArray(input.passages) ? input.passages : []).slice(0, 8).map((p) => ({ source: String(p.source).slice(0, 120), text: String(p.text).slice(0, 700) }))
  const user = [
    'CLAIM:',
    ...claim,
    '',
    'POLICY TEXT:',
    ...(passages.length ? passages.map((p, i) => `[${i + 1}] ${p.source}: ${p.text}`) : ['- none']),
    '',
    `QUESTION: ${question}`,
  ].join('\n')
  const written = await answerWith('personal', SYSTEM, user, 300)
  const text = cleanCitations(written.text)
  const notSure = !text || text.includes(CLAIM_NOT_SURE)
  const cited = new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])))
  return { by: written.by, notSure, text: notSure ? '' : text, sources: passages.map((p, i) => ({ n: i + 1, ...p })).filter((s) => cited.has(s.n)) }
}
