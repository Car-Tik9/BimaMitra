import type { WrittenBy } from '@/agent/writtenBy'
import type { Lang, Profile } from '@engine/contracts.ts'
import { extractByRules, type ExtractedFact } from '@engine/extract.ts'
import { isQuestion, offlineAnswer } from '@engine/questions.ts'

/** A saved policy as sent to the agent so it can answer "when does my policy expire?". */
export type PolicySummary = {
  type: string
  insurer: string | null
  expiryDate: string | null
  sumInsured: number | null
  premium: number | null
  premiumFrequency: string | null
  nominee: string | null
  status: string
  policyholder?: string | null
}

export type AgentAnswer = {
  text: string
  sources: { n: number; title: string; section: string; url: string }[]
  /** 'model': written by the AI from retrieved context; 'summary': short verified scheme summary. */
  kind: 'model' | 'summary'
  by?: WrittenBy
}

export type AgentReply = { facts: ExtractedFact[]; mode: 'llm' | 'rules' | 'offline'; answer: AgentAnswer | null }

/**
 * Sends a message to the agent (laptop / Trust server): it proposes facts and, for questions,
 * writes an explanation from retrieved context. With no network or no agent, the phone uses its
 * keyword rules and a short verified summary instead.
 */
export async function askAgent(message: string, profile: Profile, lang: Lang, policies: PolicySummary[] | null): Promise<AgentReply> {
  const fallbackAnswer = (): AgentAnswer | null => {
    if (!isQuestion(message)) return null
    const text = offlineAnswer(message, /[ఀ-౿]/.test(message) ? 'te' : lang)
    return text ? { text, sources: [], kind: 'summary' } : null
  }
  try {
    const res = await fetch('/agent/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, profile, lang, policies }),
      signal: AbortSignal.timeout(90_000),
    })
    if (!res.ok) throw new Error(String(res.status))
    const data = (await res.json()) as { facts: ExtractedFact[]; mode: 'llm' | 'rules'; answer: Omit<AgentAnswer, 'kind'> | null }
    return { facts: data.facts, mode: data.mode, answer: data.answer ? { ...data.answer, kind: 'model' } : fallbackAnswer() }
  } catch {
    return { facts: extractByRules(message), mode: 'offline', answer: fallbackAnswer() }
  }
}
