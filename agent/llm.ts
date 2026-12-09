/**
 * Which model writes an answer: Gemini in the cloud when allowed and available, otherwise Qwen on
 * this laptop. The answer says which one wrote it, so the app can show it.
 */
import { CloudUnavailable, cloudAllowed, geminiGenerate } from './gemini.ts'
import { generate } from './ollama.ts'

export type WrittenBy = 'gemini' | 'qwen'

/** Same question and context within an hour: reuse the cloud answer (saves the free quota). */
const cache = new Map<string, { text: string; at: number }>()
const CACHE_MS = 60 * 60_000

export async function answerWith(
  kind: 'schemes' | 'personal',
  system: string,
  user: string,
  maxTokens = 400,
): Promise<{ text: string; by: WrittenBy }> {
  if (cloudAllowed(kind)) {
    const key = `${maxTokens}\n${system}\n${user}`
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < CACHE_MS) return { text: hit.text, by: 'gemini' }
    try {
      const text = await geminiGenerate(system, user, maxTokens)
      if (cache.size > 200) cache.delete(cache.keys().next().value as string)
      cache.set(key, { text, at: Date.now() })
      return { text, by: 'gemini' }
    } catch (error) {
      if (!(error instanceof CloudUnavailable)) throw error
      console.warn(`Cloud model not available (${error.message}); answering with the local model`)
    }
  }
  return { text: await generate(system, user, maxTokens), by: 'qwen' }
}
