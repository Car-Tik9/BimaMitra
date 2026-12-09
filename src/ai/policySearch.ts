/** Builds a per-policy vector index (in memory) and searches it. */
import type { Scheme } from '@/coverage/types'
import { policyService } from '@/policies/PolicyService'
import type { PolicyDocument } from '@/policies/types'
import { embed } from './embeddings'
import { buildPolicyChunks, chunkDocument, rank, type Chunk, type Match } from './rag'
import { readDocumentText } from './readDocument'

/** Long policies: read up to 40 pages of a text PDF, and keep the index small enough to build in seconds. */
const SEARCH_PAGES = 40
const MAX_DOCUMENT_CHUNKS = 700

type Index = { chunks: Chunk[]; vectors: number[][] }
const texts = new Map<string, Promise<Chunk[]>>()
const indexes = new Map<string, Promise<Index>>()
const keyOf = (policy: PolicyDocument, scheme: Scheme | null) => `${policy.id}:${policy.updatedAt}:${scheme?.id ?? ''}`

/**
 * The policy's passages (saved details, scheme guidance, the uploaded document), without the AI model.
 * The coverage rules need only these; waiting for the in-browser embedding model (tens of MB on first
 * use) made rule answers slow, or fail on a weak connection.
 */
async function readChunks(policy: PolicyDocument, scheme: Scheme | null): Promise<Chunk[]> {
  const chunks = buildPolicyChunks(policy, scheme)
  if (policy.hasDocument) {
    try {
      const blob = await policyService.fetchFileBlob(policy.id)
      if (blob.ok) {
        const file = new File([blob.value], policy.originalFilename ?? 'policy', {
          type: policy.mimeType ?? blob.value.type,
        })
        chunks.push(
          ...chunkDocument(await readDocumentText(file, SEARCH_PAGES), 'Your policy document').slice(0, MAX_DOCUMENT_CHUNKS),
        )
      }
    } catch {
      // Search still works on saved details and scheme guidance.
    }
  }
  return chunks
}

function getChunks(policy: PolicyDocument, scheme: Scheme | null): Promise<Chunk[]> {
  const key = keyOf(policy, scheme)
  let found = texts.get(key)
  if (!found) {
    found = readChunks(policy, scheme)
    texts.set(key, found)
    found.catch(() => texts.delete(key))
  }
  return found
}

function getIndex(policy: PolicyDocument, scheme: Scheme | null): Promise<Index> {
  const key = keyOf(policy, scheme)
  let index = indexes.get(key)
  if (!index) {
    index = getChunks(policy, scheme).then(async (chunks) => ({ chunks, vectors: await embed(chunks.map((chunk) => chunk.embedText ?? chunk.text)) }))
    indexes.set(key, index)
    index.catch(() => indexes.delete(key))
  }
  return index
}

/** The passages read from the policy's uploaded document (with their sections), for the coverage check. */
export async function policyDocumentChunks(policy: PolicyDocument, scheme: Scheme | null): Promise<Chunk[]> {
  if (!policy.hasDocument) return []
  const chunks = await getChunks(policy, scheme)
  return chunks.filter((chunk) => chunk.source.startsWith('Your policy document'))
}

export async function searchPolicy(
  question: string,
  policy: PolicyDocument,
  scheme: Scheme | null,
  options: { k?: number; maxPerSource?: number } = {},
): Promise<Match[]> {
  const { chunks, vectors } = await getIndex(policy, scheme)
  const [query] = await embed([question])
  return rank(query, vectors, chunks, options.k, undefined, options.maxPerSource)
}

/** Warms the model and index so the first question is quick. */
export function preparePolicySearch(policy: PolicyDocument, scheme: Scheme | null) {
  void searchPolicy('policy', policy, scheme).catch(() => undefined)
}
