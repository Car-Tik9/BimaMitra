import { expandForSearch } from '@/ai/policyChat'
import { searchPolicy } from '@/ai/policySearch'
import { modelAvailable } from '@/agent/policyAskClient'
import { answerByRules, claimContextLines, HELPER_UNSURE, type ClaimContext, type HelperAnswer } from '@/claims/claimHelper'
import { policyService } from '@/policies/PolicyService'

type Lang = 'en' | 'te' | 'hi'
export type HelperReply = HelperAnswer & { sources: { n: number; source: string; text: string }[] }

/** Rules first; the laptop agent's LLM only if the rules can't answer; otherwise "not sure". */
export async function askClaimHelper(question: string, ctx: ClaimContext, policyId: string | null, lang: Lang): Promise<HelperReply> {
  const ruled = answerByRules(question, ctx, lang)
  if (ruled) return { ...ruled, sources: [] }
  const unsure: HelperReply = { level: 'unsure', text: HELPER_UNSURE[lang], sources: [] }
  if (!(await modelAvailable())) return unsure
  try {
    let passages: { source: string; text: string }[] = []
    if (policyId) {
      const policy = await policyService.get(policyId)
      if (policy.ok) passages = (await searchPolicy(expandForSearch(question), policy.value, null, { k: 6, maxPerSource: 3 })).map((m) => ({ source: m.source, text: m.text }))
    }
    const res = await fetch('/agent/claim-ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, claim: claimContextLines(ctx), passages }),
      signal: AbortSignal.timeout(75_000),
    })
    if (!res.ok) return unsure
    const data = (await res.json()) as { notSure: boolean; text: string; sources: HelperReply['sources']; by?: HelperReply['by'] }
    return data.notSure ? unsure : { level: 'ai', text: data.text, sources: data.sources, by: data.by }
  } catch {
    return unsure
  }
}
