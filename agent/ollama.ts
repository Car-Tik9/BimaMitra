/** Local LLM through Ollama. Only used to propose facts; shared/engine/extract.ts decides what is kept. */
import type { LlmFact } from '../shared/engine/extract.ts'
import { parseFacts } from './parse.ts'

const OLLAMA = process.env.OLLAMA_URL ?? 'http://localhost:11434'
/** qwen2.5:3b made 0 wrong facts in testing (1.5B flipped Telugu negatives). Override with AGENT_MODEL. */
export const MODEL = process.env.AGENT_MODEL ?? 'qwen2.5:3b'
const TIMEOUT_MS = Number(process.env.AGENT_TIMEOUT_MS ?? 20_000)
/** Keep the model in memory between messages so every reply is fast. */
const KEEP_ALIVE = '30m'

const FIELDS = ['age', 'occupation', 'rationCard', 'houseType', 'taxPayer', 'landAcres', 'livestockCount', 'bankAccount']

const SCHEMA = {
  type: 'object',
  properties: {
    facts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          field: { enum: FIELDS },
          // anyOf (not a type list) so the format is enforced and value always comes before quote.
          value: { anyOf: [{ type: 'string' }, { type: 'number' }, { type: 'boolean' }] },
          quote: { type: 'string' },
        },
        required: ['field', 'value', 'quote'],
      },
    },
  },
  required: ['facts'],
}

const SYSTEM = `You extract facts about a rural household from ONE message (English or Telugu).
Return ONLY facts the message states directly. Most messages state only 1-3 facts. If a field is not mentioned, leave it out.
For each fact give "quote": the exact words copied from the message that state it.

Fields and allowed values:
- age: number (age of the main earner)
- occupation: "farmer" (grows crops), "agri_labour" (works on others' farms), "livestock_keeper", "daily_wage", "salaried"
- rationCard: "AAY_BPL" (white / BPL / Antyodaya card), "APL", "NONE"
- houseType: "KUTCHA" (mud / thatch), "PUCCA" (brick / concrete), "NONE"
- taxPayer: true / false
- landAcres: number
- livestockCount: number (cows, buffalo, goats)
- bankAccount: true / false

Example: "We have 2 buffaloes and no bank account." ->
{"facts":[{"field":"livestockCount","value":2,"quote":"2 buffaloes"},{"field":"bankAccount","value":false,"quote":"no bank account"}]}`

async function post(path: string, body: unknown, timeoutMs: number) {
  const res = await fetch(`${OLLAMA}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) throw new Error(`Ollama ${res.status}: ${await res.text()}`)
  return res.json() as Promise<Record<string, unknown>>
}

export async function extractWithLlm(message: string): Promise<LlmFact[]> {
  const data = await post(
    '/api/chat',
    {
      model: MODEL,
      stream: false,
      format: SCHEMA,
      keep_alive: KEEP_ALIVE,
      options: { temperature: 0, num_predict: 256 },
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: message },
      ],
    },
    TIMEOUT_MS,
  )
  const content = (data.message as { content?: string } | undefined)?.content ?? '{}'
  const { facts, complete } = parseFacts(content)
  if (!complete) console.warn(`Model answer was cut off (${data.eval_count} tokens); kept ${facts.length} complete fact(s)`)
  return facts
}

export async function ollamaReady(): Promise<boolean> {
  try {
    const res = await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(1500) })
    const data = (await res.json()) as { models?: { name: string }[] }
    return Boolean(data.models?.some((m) => m.name === MODEL || m.name === `${MODEL}:latest`))
  } catch {
    return false
  }
}

/** Loads the model into memory at startup, so the first chat message isn't slow. */
export async function warmUp() {
  try {
    const t = performance.now()
    await post('/api/generate', { model: MODEL, prompt: '', keep_alive: KEEP_ALIVE }, 120_000)
    console.log(`Model ${MODEL} loaded in ${Math.round(performance.now() - t)} ms`)
  } catch (error) {
    console.warn(`Could not load ${MODEL} (${(error as Error).message}). Chat will use keyword rules only.`)
  }
}

/** Multilingual embedding model for retrieval (English passages, English or Telugu questions). */
export const EMBED_MODEL = process.env.AGENT_EMBED_MODEL ?? 'bge-m3'

export async function embed(texts: string[]): Promise<number[][]> {
  const data = await post('/api/embed', { model: EMBED_MODEL, input: texts, keep_alive: KEEP_ALIVE }, 60_000)
  const vectors = (data.embeddings as number[][] | undefined) ?? []
  // Normalise so a dot product is the cosine similarity used by rank().
  return vectors.map((v) => {
    const n = Math.hypot(...v) || 1
    return v.map((x) => x / n)
  })
}

/** Free-text answer from the model, given a system prompt and the user's turn (context included). */
export async function generate(system: string, user: string, maxTokens = 400): Promise<string> {
  const data = await post(
    '/api/chat',
    {
      model: MODEL,
      stream: false,
      keep_alive: KEEP_ALIVE,
      options: { temperature: 0.2, num_predict: maxTokens },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    },
    Number(process.env.AGENT_ANSWER_TIMEOUT_MS ?? 60_000),
  )
  return ((data.message as { content?: string } | undefined)?.content ?? '').trim()
}
