/**
 * Claim intake: one sentence → incident type, date, who, where. Three levels:
 *   1. rules (src/ai/claimIntake.ts) - confident parts, offline
 *   2. the local LLM, asked ONLY about parts the rules missed; kept only if grounded in the words
 *   3. anything still unknown is left empty for the person to fill in
 */
import { intakeByRules, mergeAiIntake, missingParts, type Intake, type IntakeField } from '../src/ai/claimIntake.ts'
import { MODEL } from './ollama.ts'

const OLLAMA = process.env.OLLAMA_URL ?? 'http://localhost:11434'

const FIELD_HELP: Record<IntakeField, string> = {
  incidentType: 'incidentType: one of ILLNESS_HOSPITALISATION, ACCIDENT, CROP_LOSS, LIVESTOCK_LOSS, DEATH_OF_EARNING_MEMBER',
  incidentDate: 'incidentDate: the date it happened as YYYY-MM-DD',
  affected: 'affected: who or what was affected (e.g. Husband, Self, 2 cows, Paddy crop)',
  location: 'location: where it happened (village, town, hospital)',
}

export async function claimIntake(text: string, today: string): Promise<Intake & { mode: 'rules' | 'rules+ai' }> {
  const rules = intakeByRules(text, today)
  const missing = missingParts(rules)
  if (!missing.length) return { ...rules, mode: 'rules' }

  const weekday = new Date(`${today}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'long' })
  const properties = Object.fromEntries(
    missing.map((f) => [f, { type: 'object', properties: { value: { type: 'string' }, quote: { type: 'string' } }, required: ['value', 'quote'] }]),
  )
  const system = `You read one sentence from a rural family about something that happened, for an insurance claim form.
Today is ${weekday}, ${today}.
Fill only these fields, and only if the sentence states them: ${missing.map((f) => FIELD_HELP[f]).join('; ')}.
For each field give "quote": the exact words copied from the sentence. If a field is not stated, give value "" and quote "".`
  try {
    const res = await fetch(`${OLLAMA}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        keep_alive: '30m',
        format: { type: 'object', properties, required: missing },
        options: { temperature: 0, num_predict: 200 },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: text },
        ],
      }),
    })
    const data = (await res.json()) as { message?: { content?: string } }
    const ai = JSON.parse(data.message?.content ?? '{}') as Partial<Record<IntakeField, { value: string; quote: string }>>
    return { ...mergeAiIntake(text, rules, ai, today), mode: 'rules+ai' }
  } catch {
    return { ...rules, mode: 'rules' } // model down or slow: keep what the rules found
  }
}
