/**
 * Google Gemini (cloud) through its REST API. Optional: used only when keys are set.
 *
 * Several keys (GEMINI_API_KEYS=key1,key2) are used in turn. A key that is rate-limited (429),
 * refused or failing is rested for a while and the next key is tried. When every key is resting,
 * the caller falls back to Qwen on this laptop (see llm.ts), so the family always gets an answer.
 */
export type CloudScope = 'off' | 'schemes' | 'all'

type Config = { keys: string[]; model: string; scope: CloudScope; timeoutMs: number }

let config: Config = { keys: [], model: 'gemini-3.5-flash-lite', scope: 'off', timeoutMs: 20_000 }
let restUntil: number[] = []
let next = 0

export function configureCloud(input: Partial<Config> & { keys?: string[] }) {
  const keys = (input.keys ?? config.keys).map((k) => k.trim()).filter(Boolean)
  config = {
    keys,
    model: input.model ?? config.model,
    scope: keys.length ? (input.scope ?? (config.scope === 'off' ? 'schemes' : config.scope)) : 'off',
    timeoutMs: input.timeoutMs ?? config.timeoutMs,
  }
  restUntil = keys.map(() => 0)
  next = 0
}

/** Reads GEMINI_API_KEYS (or GEMINI_API_KEY), GEMINI_MODEL and AGENT_CLOUD (off | schemes | all). */
export function configureCloudFromEnv(env: NodeJS.ProcessEnv = process.env) {
  const scope = env.AGENT_CLOUD as CloudScope | undefined
  configureCloud({
    keys: (env.GEMINI_API_KEYS ?? env.GEMINI_API_KEY ?? '').split(','),
    model: env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    scope: scope === 'off' || scope === 'schemes' || scope === 'all' ? scope : undefined,
  })
}

export function cloudStatus() {
  const now = Date.now()
  return { scope: config.scope, model: config.model, keys: config.keys.length, resting: restUntil.filter((t) => t > now).length }
}

/** "schemes": only questions with no family data go to the cloud. "all": everything (demo with sample data). */
export function cloudAllowed(kind: 'schemes' | 'personal'): boolean {
  return config.keys.length > 0 && (config.scope === 'all' || (config.scope === 'schemes' && kind === 'schemes'))
}

export class CloudUnavailable extends Error {}

/** How long Google asks us to wait, from the Retry-After header or the error body ("retryDelay": "31s"). */
function waitMs(res: Response, body: string): number {
  const header = Number(res.headers.get('retry-after'))
  if (header > 0) return header * 1000
  const delay = body.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/)
  return delay ? Math.ceil(Number(delay[1]) * 1000) : 60_000
}

export async function geminiGenerate(system: string, user: string, maxTokens = 400): Promise<string> {
  if (!config.keys.length) throw new CloudUnavailable('no Gemini keys set')
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: {
      temperature: 0.2,
      // Newer models may think before answering, and thinking counts against this limit: leave room for it.
      maxOutputTokens: /2\.5-flash/.test(config.model) ? maxTokens : Math.max(maxTokens * 4, 1024),
      // Flash 2.5 "thinks" by default and that uses up the token budget; short grounded answers don't need it.
      ...(/2\.5-flash/.test(config.model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  })

  let lastProblem = 'all keys are resting'
  for (let tried = 0; tried < config.keys.length; tried++) {
    const i = (next + tried) % config.keys.length
    if (restUntil[i] > Date.now()) continue
    let res: Response
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.keys[i] },
        body,
        signal: AbortSignal.timeout(config.timeoutMs),
      })
    } catch (error) {
      // No internet or too slow: other keys would fail the same way.
      throw new CloudUnavailable(`cannot reach Gemini (${(error as Error).name})`)
    }
    const text = await res.text()
    if (res.status === 429 || res.status >= 500) {
      restUntil[i] = Date.now() + waitMs(res, text)
      lastProblem = `key ${i + 1} ${res.status === 429 ? 'rate-limited' : `server error ${res.status}`}`
      console.warn(`Gemini ${lastProblem}; trying the next key`)
      continue
    }
    // A wrong or disabled key: 401/403, or 400 with API_KEY_INVALID.
    if (res.status === 401 || res.status === 403 || (res.status === 400 && /API_KEY_INVALID|API key not valid/.test(text))) {
      restUntil[i] = Date.now() + 10 * 60_000
      lastProblem = `key ${i + 1} refused (${res.status}); check the key`
      console.warn(`Gemini ${lastProblem}`)
      continue
    }
    if (!res.ok) throw new CloudUnavailable(`Gemini ${res.status}: ${text.slice(0, 200)}`)
    const data = JSON.parse(text) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
    const answer = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim()
    if (!answer) throw new CloudUnavailable('Gemini returned an empty answer')
    next = (i + 1) % config.keys.length // share the load: the next question starts with the next key
    return answer
  }
  throw new CloudUnavailable(lastProblem)
}
