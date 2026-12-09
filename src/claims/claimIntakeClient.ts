import { intakeByRules, type Intake } from '@/ai/claimIntake'

export type IntakeResult = Intake & { mode: 'rules' | 'rules+ai' | 'offline' }

/**
 * Reads "what happened" for the claim form. The agent (laptop / Trust server) uses rules first and
 * the local LLM only for the parts the rules missed. With no agent, the phone uses the rules alone.
 */
export async function readWhatHappened(text: string): Promise<IntakeResult> {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  try {
    const res = await fetch('/agent/claim-intake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, today }),
      signal: AbortSignal.timeout(30_000),
    })
    if (!res.ok) throw new Error(String(res.status))
    return (await res.json()) as IntakeResult
  } catch {
    return { ...intakeByRules(text, today), mode: 'offline' }
  }
}
