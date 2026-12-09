import type { Profile } from '@engine/contracts.ts'
import { extractByRules, type ExtractedFact } from '@engine/extract.ts'

export type ProposeResult = { facts: ExtractedFact[]; mode: 'llm' | 'rules' | 'offline' }

/**
 * Asks the agent (laptop / Trust server) to read facts from a message. With no network or no
 * agent, the phone uses the keyword rules itself, so chat still works offline.
 */
export async function proposeFacts(message: string, profile: Profile): Promise<ProposeResult> {
  try {
    const res = await fetch('/agent/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, profile }),
      signal: AbortSignal.timeout(25_000),
    })
    if (!res.ok) throw new Error(String(res.status))
    const data = (await res.json()) as { facts: ExtractedFact[]; mode: 'llm' | 'rules' }
    return { facts: data.facts, mode: data.mode }
  } catch {
    return { facts: extractByRules(message), mode: 'offline' }
  }
}
