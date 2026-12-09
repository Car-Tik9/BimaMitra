/**
 * BimaMitra agent: a small HTTP service that runs on a laptop / Trust server, never on the villager's phone.
 *
 * - POST /agent/chat  { message, profile, lang, policies? }
 *     → facts proposed from the message (LLM + rules, grounded), and if it is a question,
 *       an explanation written by the model from retrieved context (RAG)
 * - POST /agent/plan  { profile }           → LifePlan from the shared engine
 * - POST /agent/policy-ask { question, policyLabel, details, passages } → answer about ONE policy, written only from
 *     the saved details and retrieved policy passages (cited; says so when it is not there)
 * - POST /agent/claim-intake { text, today } → incident type, date, who, where (rules first, LLM for the rest)
 * - POST /agent/claim-ask { question, claim, passages } → answer about one claim (LLM level of the claim helper)
 * - GET  /agent/health                      → whether the local model is reachable
 *
 * No dependencies and no database: `node agent/server.ts`. Needs Ollama for the LLM; without it,
 * /chat still works using the keyword rules.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { buildLifePlan } from '../shared/engine/buildLifePlan.ts'
import type { Profile } from '../shared/engine/contracts.ts'
import { extractByRules, mergeFacts, type LlmFact } from '../shared/engine/extract.ts'
import { isQuestion } from '../shared/engine/questions.ts'
import { answerQuestion, whatHappened, type Answer, type PolicySummary } from './answer.ts'
import { extractWithLlm, ollamaReady, warmUp, MODEL } from './ollama.ts'
import { answerClaimQuestion } from './claimAsk.ts'
import { claimIntake } from './claimIntake.ts'
import { answerFromPolicy } from './policyAnswer.ts'
import { buildIndex, startDirectoryRefresh } from './rag.ts'
import { cloudAllowed, cloudStatus, configureCloudFromEnv } from './gemini.ts'

// Optional cloud keys live in agent/.env (ignored by git): GEMINI_API_KEYS=key1,key2  AGENT_CLOUD=schemes|all|off
try {
  process.loadEnvFile(new URL('./.env', import.meta.url))
} catch {
  // no agent/.env: local model only
}
configureCloudFromEnv()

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
      return send(res, 200, { status: 'ok', model: MODEL, llm: await ollamaReady(), cloud: cloudStatus() })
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

      let answer: Answer | null = null
      // Telugu is on hold: qwen2.5:3b cannot write readable Telugu (tested 9 Dec). The app shows the
      // verified Telugu scheme summary instead. Remove the language check once a Telugu option is chosen.
      const telugu = /[ఀ-౿]/.test(message)
      // "My husband broke his leg" or "flood destroyed my crop" asks for help even without a question mark.
      // With cloud keys the answer can still be written when the local model is down.
      if ((isQuestion(message) || whatHappened(message)) && (mode === 'llm' || cloudAllowed('schemes')) && !telugu) {
        const lang = 'en' as const
        const policies = Array.isArray(body.policies) ? (body.policies as PolicySummary[]) : null
        try {
          answer = await answerQuestion(message, asProfile(body.profile), policies, lang)
        } catch (error) {
          console.warn(`Could not answer: ${(error as Error).message}`)
        }
      }
      const ms = Math.round(performance.now() - started)
      console.log(`chat ${ms}ms mode=${mode} facts=${facts.map((f) => `${f.field}=${f.value}(${f.from})`).join(',') || 'none'}${answer ? ` answer=${answer.text.length}ch sources=${answer.sources.length}` : ''}`)
      return send(res, 200, { facts, mode, ms, answer })
    }
    if (req.method === 'POST' && req.url === '/agent/claim-intake') {
      const body = await readJson(req)
      const text = String(body.text ?? '').trim().slice(0, MAX_MESSAGE)
      const today = /^\d{4}-\d{2}-\d{2}$/.test(String(body.today)) ? String(body.today) : new Date().toISOString().slice(0, 10)
      if (!text) return send(res, 400, { code: 'empty-message', message: 'Please say or type what happened.' })
      const intake = await claimIntake(text, today)
      console.log(`claim-intake ${Math.round(performance.now() - started)}ms mode=${intake.mode} ${JSON.stringify(intake.from)}`)
      return send(res, 200, intake)
    }
    if (req.method === 'POST' && req.url === '/agent/claim-ask') {
      const body = await readJson(req)
      if (!cloudAllowed('personal') && !(await ollamaReady())) return send(res, 503, { code: 'model-unavailable', message: 'The local model is not running.' })
      try {
        const answer = await answerClaimQuestion(body as Parameters<typeof answerClaimQuestion>[0])
        console.log(`claim-ask ${Math.round(performance.now() - started)}ms notSure=${answer.notSure}`)
        return send(res, 200, answer)
      } catch (error) {
        return send(res, 400, { code: 'bad-request', message: (error as Error).message })
      }
    }
    if (req.method === 'POST' && req.url === '/agent/policy-ask') {
      const body = await readJson(req)
      if (!cloudAllowed('personal') && !(await ollamaReady())) return send(res, 503, { code: 'model-unavailable', message: 'The local model is not running.' })
      try {
        const answer = await answerFromPolicy(body)
        console.log(`policy-ask ${Math.round(performance.now() - started)}ms answer=${answer.text.length}ch sources=${answer.sources.length}`)
        return send(res, 200, answer)
      } catch (error) {
        console.warn(`Could not answer a policy question: ${(error as Error).message}`)
        return send(res, 502, { code: 'answer-failed', message: (error as Error).message })
      }
    }
    send(res, 404, { code: 'not-found' })
  } catch (error) {
    send(res, 400, { code: 'bad-request', message: (error as Error).message })
  }
})

server.listen(PORT, () => {
  const cloud = cloudStatus()
  console.log(`BimaMitra agent on http://localhost:${PORT} (model ${MODEL}${cloud.keys ? `; cloud: ${cloud.model} with ${cloud.keys} key(s), scope ${cloud.scope}` : '; cloud off'})`)
  void warmUp()
  void buildIndex()
    .then((i) => {
      console.log(`Knowledge index ready: ${i.passages.length} passages (${i.directoryRows} directory entries from Neon)`)
      startDirectoryRefresh((n) => console.log(`Directory changed in Neon: index rebuilt, ${n.directoryRows} entries`))
    })
    .catch((e: Error) => console.warn(`Knowledge index not built yet (${e.message}); answers need Ollama with bge-m3`))
})
