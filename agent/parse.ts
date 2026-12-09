/**
 * Reads the model's JSON answer. If the answer was cut off (the model rambled until the token
 * limit), keeps every fact object that was complete before the break instead of discarding all.
 * Whatever is kept still goes through the grounding checks in shared/engine/extract.ts.
 */
import type { LlmFact } from '../shared/engine/extract.ts'

const isFact = (x: unknown): x is LlmFact =>
  typeof x === 'object' && x !== null && typeof (x as LlmFact).field === 'string' && 'value' in x && typeof (x as LlmFact).quote === 'string'

export function parseFacts(content: string): { facts: LlmFact[]; complete: boolean } {
  try {
    const parsed = JSON.parse(content) as { facts?: unknown[] }
    return { facts: Array.isArray(parsed.facts) ? parsed.facts.filter(isFact) : [], complete: true }
  } catch {
    // Cut-off answer: walk the text, tracking strings, and keep each { ... } object that closed.
    const facts: LlmFact[] = []
    let depth = 0
    let start = -1
    let inString = false
    for (let i = 0; i < content.length; i++) {
      const ch = content[i]
      if (inString) {
        if (ch === '\\') i++
        else if (ch === '"') inString = false
        continue
      }
      if (ch === '"') inString = true
      else if (ch === '{') {
        depth++
        if (depth === 2) start = i // objects inside "facts": [ ... ]
      } else if (ch === '}') {
        if (depth === 2 && start >= 0) {
          try {
            const obj = JSON.parse(content.slice(start, i + 1)) as unknown
            if (isFact(obj)) facts.push(obj)
          } catch {
            // not a whole object, skip
          }
          start = -1
        }
        depth--
      }
    }
    return { facts, complete: false }
  }
}
