/**
 * BimaMitra agent: a small HTTP service that runs on a laptop / Trust server, never on the villager's phone.
 *
 * - POST /agent/chat  { message, profile }  → facts proposed from the message (LLM + rules, grounded)
 * - POST /agent/plan  { profile }           → LifePlan from the shared engine
 * - GET  /agent/health                      → whether the local model is reachable
 *
 * No dependencies and no database: `node agent/server.ts`. Needs Ollama for the LLM; without it,
 * /chat still works using the keyword rules.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { buildLifePlan } from '../shared/engine/buildLifePlan.ts'
import type { Profile } from '../shared/engine/contracts.ts'
import { extractByRules, mergeFacts, type LlmFact } from '../shared/engine/extract.ts'
import { extractWithLlm, ollamaReady, warmUp, MODEL } from './ollama.ts'

const PORT = Number(process.env.AGENT_PORT ?? 4100)
const MAX_MESSAGE = 1000

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 100_000) throw new Error('Request too large')
  }
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
}

function asProfile(value: unknown): Profile {
  const p = value as Partial<Profile> | undefined
  return { householdId: String(p?.householdId ?? 'anon'), facts: p?.facts ?? {}, enrolled: Array.isArray(p?.enrolled) ? p.enrolled : [] }
}

const server = createServer(async (req, res) => {
  const started = performance.now()
  try {
    if (req.method === 'GET' && req.url === '/agent/health') {
      return send(res, 200, { status: 'ok', model: MODEL, llm: await ollamaReady() })
    }
    if (req.method === 'POST' && req.url === '/agent/plan') {
      const body = await readJson(req)
      return send(res, 200, buildLifePlan(asProfile(body.profile)))
    }
    if (req.method === 'POST' && req.url === '/agent/chat') {
      const body = await readJson(req)
      const message = String(body.message ?? '').trim().slice(0, MAX_MESSAGE)
      if (!message) return send(res, 400, { code: 'empty-message', message: 'Please type or say something.' })

      let llm: LlmFact[] = []
      let mode: 'llm' | 'rules' = 'llm'
      try {
        llm = await extractWithLlm(message)
      } catch (error) {
        mode = 'rules' // model down or slow: the rules still give safe facts
        console.warn(`LLM unavailable, using rules only: ${(error as Error).message}`)
      }
      const facts = mode === 'llm' ? mergeFacts(message, llm) : extractByRules(message)
      const ms = Math.round(performance.now() - started)
      console.log(`chat ${ms}ms mode=${mode} facts=${facts.map((f) => `${f.field}=${f.value}(${f.from})`).join(',') || 'none'}`)
      return send(res, 200, { facts, mode, ms })
    }
    send(res, 404, { code: 'not-found' })
  } catch (error) {
    send(res, 400, { code: 'bad-request', message: (error as Error).message })
  }
})

server.listen(PORT, () => {
  console.log(`BimaMitra agent on http://localhost:${PORT} (model ${MODEL})`)
  void warmUp()
})
