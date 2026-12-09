/**
 * Retrieval over agent/knowledge.ts with a multilingual embedding model (bge-m3 via Ollama), so a
 * Telugu question finds English passages. Reuses the team's ranking from src/ai/rag.ts.
 * The index is small (~70 passages) and built once at startup, in memory.
 */
import { rank, type Chunk, type Match } from '../src/ai/rag.ts'
import type { SchemeId } from '../shared/engine/contracts.ts'
import { buildKnowledge } from './knowledge.ts'
import { embed } from './ollama.ts'

export type Passage = Chunk & { schemeId?: SchemeId; title: string; url: string }
export type Found = Passage & { score: number }

let index: Promise<{ passages: Passage[]; vectors: number[][] }> | null = null

function passages(): Passage[] {
  return buildKnowledge().flatMap((doc) =>
    doc.sections.map(([section, text]) => ({
      source: `${doc.title}: ${section}`,
      text,
      embedText: `${doc.title}. ${section}. ${text}`,
      schemeId: doc.schemeId,
      title: doc.title,
      url: doc.url,
    })),
  )
}

export function buildIndex() {
  index ??= (async () => {
    const all = passages()
    const vectors = await embed(all.map((p) => p.embedText ?? p.text))
    return { passages: all, vectors }
  })()
  index.catch(() => {
    index = null // retry next time, e.g. after Ollama starts
  })
  return index
}

/** Top passages for a question. If the question names schemes, search only those (plus the glossary). */
export async function retrieve(question: string, schemes: SchemeId[], k = 5): Promise<Found[]> {
  const { passages: all, vectors } = await buildIndex()
  const keep = all.map((p, i) => ({ p, v: vectors[i] })).filter(({ p }) => !schemes.length || !p.schemeId || schemes.includes(p.schemeId))
  const [query] = await embed([question])
  const matches = rank(query, keep.map((x) => x.v), keep.map((x) => x.p), k, 0.3, schemes.length === 1 ? k : 3) as (Match & Passage)[]
  return matches
}
