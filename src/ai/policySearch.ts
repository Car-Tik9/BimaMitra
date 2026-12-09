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
const indexes = new Map<string, Promise<Index>>()

async function buildIndex(policy: PolicyDocument, scheme: Scheme | null): Promise<Index> {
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
  return { chunks, vectors: await embed(chunks.map((chunk) => chunk.embedText ?? chunk.text)) }
}

function getIndex(policy: PolicyDocument, scheme: Scheme | null): Promise<Index> {
  const key = `${policy.id}:${policy.updatedAt}:${scheme?.id ?? ''}`
  let index = indexes.get(key)
  if (!index) {
    index = buildIndex(policy, scheme)
    indexes.set(key, index)
    index.catch(() => indexes.delete(key))
  }
  return index
}

/** The passages read from the policy's uploaded document (with their sections), for the coverage check. */
export async function policyDocumentChunks(policy: PolicyDocument, scheme: Scheme | null): Promise<Chunk[]> {
  if (!policy.hasDocument) return []
  const { chunks } = await getIndex(policy, scheme)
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
