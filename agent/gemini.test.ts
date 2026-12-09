import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { cloudAllowed, cloudStatus, configureCloud, geminiGenerate, CloudUnavailable } from './gemini.ts'
import { answerWith } from './llm.ts'

/** Pretend Google and Ollama. `limited` holds keys that answer 429. */
let limited = new Set<string>()
let googleCalls: string[] = []
let googleDown = false

function geminiReply(text: string) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 })
}

beforeEach(() => {
  limited = new Set()
  googleCalls = []
  googleDown = false
  configureCloud({ keys: ['k1', 'k2'], scope: 'schemes', model: 'gemini-2.5-flash' })
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    const u = String(url)
    if (u.includes('generativelanguage.googleapis.com')) {
      if (googleDown) throw new TypeError('fetch failed')
      const key = new Headers(init?.headers).get('x-goog-api-key') ?? ''
      googleCalls.push(key)
      if (key === 'bad') return new Response(JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.', details: [{ reason: 'API_KEY_INVALID' }] } }), { status: 400 })
      if (limited.has(key)) return new Response(JSON.stringify({ error: { details: [{ retryDelay: '30s' }] } }), { status: 429 })
      return geminiReply(`answer via ${key}`)
    }
    // Ollama /api/chat
    return new Response(JSON.stringify({ message: { content: 'answer via qwen' } }), { status: 200 })
  }) as typeof fetch
})

test('keys take turns, so the load is shared', async () => {
  assert.equal(await geminiGenerate('s', 'q1'), 'answer via k1')
  assert.equal(await geminiGenerate('s', 'q2'), 'answer via k2')
  assert.equal(await geminiGenerate('s', 'q3'), 'answer via k1')
})

test('a rate-limited key rests and the next key answers', async () => {
  limited.add('k1')
  assert.equal(await geminiGenerate('s', 'q'), 'answer via k2')
  assert.equal(cloudStatus().resting, 1)
  // k1 is resting: it is not even tried again
  googleCalls = []
  assert.equal(await geminiGenerate('s', 'q again'), 'answer via k2')
  assert.deepEqual(googleCalls, ['k2'])
})

test('every key limited: Qwen on the laptop answers instead', async () => {
  limited.add('k1').add('k2')
  await assert.rejects(geminiGenerate('s', 'q'), CloudUnavailable)
  const written = await answerWith('schemes', 's', 'explain PMFBY')
  assert.deepEqual(written, { text: 'answer via qwen', by: 'qwen' })
})

test('no internet: Qwen answers', async () => {
  googleDown = true
  assert.equal((await answerWith('schemes', 's', 'q')).by, 'qwen')
})

test('family data stays on the laptop unless the demo setting allows it', async () => {
  assert.equal(cloudAllowed('personal'), false)
  assert.equal((await answerWith('personal', 's', 'my policy nominee')).by, 'qwen')
  configureCloud({ keys: ['k1'], scope: 'all' })
  assert.equal((await answerWith('personal', 's', 'my policy nominee')).by, 'gemini')
  configureCloud({ keys: [], scope: 'all' })
  assert.equal(cloudAllowed('schemes'), false) // no keys: cloud is off whatever the setting
})

test('the same question within an hour reuses the cloud answer', async () => {
  await answerWith('schemes', 'sys', 'what is a waiting period?')
  const before = googleCalls.length
  const again = await answerWith('schemes', 'sys', 'what is a waiting period?')
  assert.equal(again.by, 'gemini')
  assert.equal(googleCalls.length, before)
})

test('a wrong key is skipped and the next key answers', async () => {
  configureCloud({ keys: ['bad', 'k2'], scope: 'schemes' })
  assert.equal(await geminiGenerate('s', 'q'), 'answer via k2')
})
