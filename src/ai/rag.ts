/** Retrieval helpers for the policy FAQ: chunking and similarity ranking. Pure and testable. */
import type { Scheme } from '@/coverage/types'
import type { PolicyDocument } from '@/policies/types'

export type Chunk = { source: string; text: string }
export type Match = Chunk & { score: number }

/** Splits text into sentence groups of about maxLen characters, overlapping by one sentence. */
export function chunkText(text: string, source: string, maxLen = 320): Chunk[] {
  const sentences = text
    .replace(/\r/g, '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 2)
  const chunks: Chunk[] = []
  let current: string[] = []
  for (const sentence of sentences) {
    if (current.length && current.join(' ').length + sentence.length + 1 > maxLen) {
      chunks.push({ source, text: current.join(' ') })
      const last = current[current.length - 1]
      current = last.length < maxLen / 2 ? [last] : []
    }
    current.push(sentence)
  }
  if (current.length) chunks.push({ source, text: current.join(' ') })
  return chunks
}

/** The saved fields and scheme guidance, as English passages with a source label each. */
export function buildPolicyChunks(policy: PolicyDocument, scheme: Scheme | null): Chunk[] {
  const saved = 'Saved policy details'
  const facts: [string, unknown][] = [
    ['The insurance company (insurer) is', policy.insurerName],
    ['The policy number is', policy.policyNumber],
    ['The policyholder (insured person) is', policy.policyholderName],
    ['The nominee, who receives the money if the insured person dies, is', policy.nomineeName],
    ['The policy cover starts on', policy.startDate],
    ['The policy expires and must be renewed by', policy.expiryDate],
    ['The sum insured (maximum cover amount) in rupees is', policy.sumInsured],
    ['The premium amount paid in rupees is', policy.premiumAmount],
    ['The premium is paid', policy.premiumFrequency?.toLowerCase().replace('_', ' ')],
  ]
  const chunks: Chunk[] = facts
    .filter(([, value]) => value != null && value !== '')
    .map(([label, value]) => ({ source: saved, text: `${label} ${value}.` }))

  if (scheme) {
    const name = scheme.name.en
    chunks.push({ source: name, text: scheme.summary.en })
    const sections: [string, { en: string }[]][] = [
      ['What is covered', scheme.covered],
      ['What is not covered', scheme.notCovered],
      ['How to claim', scheme.claimSteps],
      ['Documents needed for a claim', scheme.documentsNeeded],
      ['Important notes', scheme.importantNotes],
    ]
    for (const [title, items] of sections) {
      for (const item of items) chunks.push({ source: `${name}: ${title}`, text: `${title}: ${item.en}` })
    }
  }
  return chunks
}

/** Ranks chunks by cosine similarity. Vectors are expected to be normalised. */
export function rank(query: number[], vectors: number[][], chunks: Chunk[], k = 3, minScore = 0.3): Match[] {
  return vectors
    .map((vector, i) => ({ ...chunks[i], score: vector.reduce((sum, v, j) => sum + v * query[j], 0) }))
    .filter((match) => match.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
}
