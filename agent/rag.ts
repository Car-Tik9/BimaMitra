/**
 * Retrieval with a multilingual embedding model (bge-m3 via Ollama), so a Telugu question finds
 * English passages. Reuses the team's ranking from src/ai/rag.ts. Kept in memory.
 *
 * Sources:
 *  - agent/knowledge.ts: verified facts on our 8 schemes + glossary (always available)
 *  - the Neon directory of schemes and NGOs (agent/directory.ts), re-checked every few minutes
 *    and rebuilt only when the table changed
 */
import { rank, type Chunk, type Match } from '../src/ai/rag.ts'
import type { SchemeId } from '../shared/engine/contracts.ts'
import { directoryVersion, loadDirectory } from './directory.ts'
import { buildKnowledge, type KnowledgeDoc } from './knowledge.ts'
import { embed } from './ollama.ts'

export type Passage = Chunk & { schemeId?: SchemeId; title: string; url: string; fromDirectory: boolean }
export type Found = Passage & { score: number }
type Index = { passages: Passage[]; vectors: number[][]; directoryRows: number; version: string }

const REFRESH_MS = Number(process.env.AGENT_DIRECTORY_REFRESH_MS ?? 10 * 60_000)
let index: Promise<Index> | null = null

function toPassages(docs: KnowledgeDoc[], fromDirectory: boolean): Passage[] {
  return docs.flatMap((doc) =>
    doc.sections
      .filter(([, text]) => text.trim())
      .map(([section, text]) => ({
        source: `${doc.title}: ${section}`,
        text,
        embedText: `${doc.title}. ${section}. ${text}`,
        schemeId: doc.schemeId,
        title: doc.title,
        url: doc.url,
        fromDirectory,
      })),
  )
}

async function embedAll(texts: string[]): Promise<number[][]> {
  const out: number[][] = []
  for (let i = 0; i < texts.length; i += 64) out.push(...(await embed(texts.slice(i, i + 64))))
  return out
}

async function build(): Promise<Index> {
  let directory: KnowledgeDoc[] = []
  let version = 'none'
  try {
    version = await directoryVersion()
    directory = await loadDirectory()
  } catch (error) {
    console.warn(`Directory not loaded (${(error as Error).message}); using verified scheme facts only`)
  }
  const passages = [...toPassages(buildKnowledge(), false), ...toPassages(directory, true)]
  const vectors = await embedAll(passages.map((p) => p.embedText ?? p.text))
  return { passages, vectors, directoryRows: directory.length, version }
}

export function buildIndex() {
  index ??= build()
  index.catch(() => {
    index = null // retry next time, e.g. after Ollama starts
  })
  return index
}

/** Rebuilds the index if the directory in Neon has changed. Keeps answering from the old one meanwhile. */
export async function refreshIfChanged(): Promise<boolean> {
  try {
    const current = await (index ?? buildIndex())
    if ((await directoryVersion()) === current.version) return false
    const next = build()
    await next
    index = next
    return true
  } catch {
    return false // offline or Neon unreachable: keep the current index
  }
}

export function startDirectoryRefresh(onChange: (i: Index) => void) {
  setInterval(() => {
    void refreshIfChanged().then(async (changed) => {
      if (changed && index) onChange(await index)
    })
  }, REFRESH_MS).unref()
}

/**
 * Top passages for a question. If it names one of our 8 schemes, search only the verified facts for
 * those schemes (and the glossary): the directory's text on the same schemes is less precise and the
 * model mixed the two in testing. Other questions search everything, including the directory.
 */
export async function retrieve(question: string, schemes: SchemeId[], k = 5): Promise<Found[]> {
  const { passages: all, vectors } = await buildIndex()
  const keep = all
    .map((p, i) => ({ p, v: vectors[i] }))
    .filter(({ p }) => !schemes.length || (!p.fromDirectory && (!p.schemeId || schemes.includes(p.schemeId))))
  const [query] = await embed([question])
  return rank(query, keep.map((x) => x.v), keep.map((x) => x.p), k, 0.3, schemes.length === 1 ? k : 2) as (Match & Passage)[]
}
