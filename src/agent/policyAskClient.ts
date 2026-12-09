/** Asks the laptop agent to write an answer about one policy, from that policy's own text only. */
import type { WrittenBy } from '@/agent/writtenBy'
import type { Match } from '@/ai/rag'

export type PolicyModelAnswer = { text: string; sources: { n: number; source: string; text: string }[]; by?: WrittenBy }

let reachableUntil = 0
let unreachableUntil = 0

/** True if the agent and its model are up. Cached briefly so a missing agent costs one quick check. */
export async function modelAvailable(): Promise<boolean> {
  const now = Date.now()
  if (now < reachableUntil) return true
  if (now < unreachableUntil) return false
  try {
    const res = await fetch('/agent/health', { signal: AbortSignal.timeout(1500) })
    const data = (await res.json()) as { llm?: boolean }
    if (data.llm) {
      reachableUntil = now + 30_000
      return true
    }
  } catch {
    // fall through: the agent is not running
  }
  unreachableUntil = now + 20_000
  return false
}

/** The written answer, or null when the model is unavailable, slow or fails. The caller then shows the plain matches. */
export async function askPolicyModel(input: {
  question: string
  policyLabel: string
  details: string[]
  passages: Match[]
}): Promise<PolicyModelAnswer | null> {
  if (!(await modelAvailable())) return null
  try {
    const res = await fetch('/agent/policy-ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: input.question,
        policyLabel: input.policyLabel,
        details: input.details,
        passages: input.passages.map((p) => ({ source: p.source, text: p.text })),
      }),
      signal: AbortSignal.timeout(75_000),
    })
    if (!res.ok) return null
    return (await res.json()) as PolicyModelAnswer
  } catch {
    return null
  }
}
