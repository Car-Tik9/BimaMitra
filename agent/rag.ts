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
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { EMBED_MODEL, embed } from './ollama.ts'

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

/**
 * Vectors are saved in agent/.cache (ignored by git), keyed by model and text, so a restart only embeds
 * passages that are new or changed. Building all ~2,300 passages from scratch took about 10 minutes.
 */
const CACHE_DIR = new URL('./.cache/', import.meta.url)
const VECTORS_FILE = new URL('embeddings.json', CACHE_DIR)
const DIRECTORY_FILE = new URL('directory.json', CACHE_DIR)
const keyOf = (text: string) => createHash('sha1').update(`${EMBED_MODEL}\u0000${text}`).digest('base64url')
const toB64 = (v: number[]) => Buffer.from(new Float32Array(v).buffer).toString('base64')
const fromB64 = (b: string) => Array.from(new Float32Array(Uint8Array.from(Buffer.from(b, 'base64')).buffer))

function readJson<T>(file: URL): T | null {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T
  } catch {
    return null
  }
}

function writeJson(file: URL, value: unknown) {
  try {
    mkdirSync(CACHE_DIR, { recursive: true })
    writeFileSync(file, JSON.stringify(value))
  } catch (error) {
    console.warn(`Could not save ${file.pathname}: ${(error as Error).message}`)
  }
}

async function embedAll(texts: string[]): Promise<number[][]> {
  const saved = readJson<Record<string, string>>(VECTORS_FILE) ?? {}
  const keys = texts.map(keyOf)
  const missing = [...new Set(texts.filter((_, i) => !saved[keys[i]]))]
  for (let i = 0; i < missing.length; i += 64) {
    const batch = missing.slice(i, i + 64)
    const vectors = await embed(batch)
    batch.forEach((text, j) => (saved[keyOf(text)] = toB64(vectors[j])))
  }
  // Keep only what is used now, so the file does not grow for ever.
  const kept = Object.fromEntries(keys.map((k) => [k, saved[k]]))
  if (missing.length) writeJson(VECTORS_FILE, kept)
  console.log(`Embeddings: ${texts.length - missing.length} reused from cache, ${missing.length} new`)
  return keys.map((k) => fromB64(kept[k]))
}

async function build(): Promise<Index> {
  let directory: KnowledgeDoc[] = []
  let version = 'none'
  try {
    version = await directoryVersion()
    directory = await loadDirectory()
    writeJson(DIRECTORY_FILE, { version, directory })
  } catch (error) {
    // Neon unreachable (e.g. a network that blocks its port): use the last copy saved on this laptop.
    const last = readJson<{ version: string; directory: KnowledgeDoc[] }>(DIRECTORY_FILE)
    if (last) {
      directory = last.directory
      version = `cached:${last.version}`
      console.warn(`Directory not reachable (${(error as Error).message}); using the saved copy (${directory.length} entries)`)
    } else console.warn(`Directory not loaded (${(error as Error).message}); using verified scheme facts only`)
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
