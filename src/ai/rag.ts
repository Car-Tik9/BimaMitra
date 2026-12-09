/** Retrieval helpers for the policy FAQ: chunking and similarity ranking. Pure and testable. */
import type { Scheme } from '@/coverage/types'
import type { PolicyDocument } from '@/policies/types'

/** `text` is shown to the user; `embedText`, if set, is what gets matched against questions. */
export type Chunk = { source: string; text: string; embedText?: string }
export type Match = Chunk & { score: number }

/** Splits text into sentence groups of about maxLen characters, overlapping by one sentence. */
export function chunkText(text: string, source: string, maxLen = 320): Chunk[] {
  const sentences = text
    .replace(/\r/g, '')
    // Split at sentence ends (but not after abbreviations like "Rs." or "No.") and at line breaks.
    .split(/(?<=[.!?])(?<!\b(?:Rs|No|Dr|Mr|Mrs|Ms|St|Sr|Jr)\.)\s+|\n+/)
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

/** Plain-language meaning of common policy labels, so "Nominee: X" matches "who gets the money?". */
const FIELD_MEANINGS: [RegExp, string][] = [
  [/nominee/i, 'This is the person who receives the money if the insured person dies.'],
  [/frequency|mode of payment|premium mode/i, 'This is how often the premium is paid.'],
  [/premium/i, 'This is the amount paid for the insurance.'],
  [/sum insured|sum assured|cover amount|coverage/i, 'This is the maximum amount the insurance pays.'],
  [/expir|valid (?:till|upto|up to|until|to)|end date/i, 'The policy must be renewed by this date.'],
  [/start|commencement|valid from/i, 'This is when the cover begins.'],
  [/insurer|insurance company/i, 'This is the insurance company.'],
  [/policy ?holder|insured|member name/i, 'This is the insured person.'],
  [/policy (?:number|no)|certificate (?:number|no)/i, 'This is the policy number.'],
]

/** Section headings in policy documents ("WHAT IS NOT COVERED (EXCLUSIONS)", "Section 4: Waiting periods"). */
const SECTION_WORDS = /cover|exclu|waiting|claim|benefit|condition|document|definition|how to|premium|schedule|renewal|cancel|grievance|contact/i

export function isSectionHeading(line: string): boolean {
  if (line.length > 80 || !SECTION_WORDS.test(line)) return false
  if (/^(section|part|chapter)\s*[\dIVX]+\b/i.test(line)) return true
  if (line.includes(':')) return false
  const letters = line.replace(/[^A-Za-z]/g, '')
  if (letters.length >= 6 && letters.replace(/[^A-Z]/g, '').length / letters.length >= 0.8) return true
  // Short headings in ordinary capitals ("Scope of cover", "Exclusions", "Claim procedure"): a few words,
  // no full stop, no numbers, no bullet. List items and sentences fail at least one of these.
  const words = line.split(/\s+/)
  return words.length <= 5 && /^[A-Z]/.test(line) && !/[.,;]$/.test(line) && !/\d/.test(line)
}

/**
 * Splits OCR text from a policy document into one passage per line. A "Label: value" line
 * is matched as a plain sentence ("The nominee name is Ravi Kumar. This is the person who...")
 * but shown to the user as written. Other lines are grouped into short passages.
 * Each passage remembers the section it sits under: its source becomes "Your policy document ·
 * WHAT IS NOT COVERED", so "Cosmetic treatment." is never mistaken for something that is covered.
 */
export function chunkDocument(text: string, source: string): Chunk[] {
  const chunks: Chunk[] = []
  let loose: string[] = []
  let section = ''
  const where = () => (section ? `${source} · ${section}` : source)
  const withSection = (chunk: Chunk): Chunk =>
    section ? { ...chunk, embedText: `${section}: ${chunk.embedText ?? chunk.text}` } : chunk
  const flush = () => {
    if (loose.length) chunks.push(...chunkText(loose.join('\n'), where(), 120).map(withSection))
    loose = []
  }
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/\s+/g, ' ').trim()
    if (line.length < 3) continue
    if (isSectionHeading(line)) {
      flush()
      section = line
      continue
    }
    const match = line.match(/^([A-Za-z][A-Za-z '()/.]{1,40}?)\s*[:|=–-]\s*(.+)$/)
    if (!match) {
      loose.push(line)
      continue
    }
    flush()
    const [, label, value] = match
    const meaning = FIELD_MEANINGS.find(([pattern]) => pattern.test(label))?.[1]
    chunks.push(
      withSection({
        source: where(),
        text: line,
        embedText: `The ${label.trim().toLowerCase()} is ${value.trim()}.${meaning ? ` ${meaning}` : ''}`,
      }),
    )
  }
  flush()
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

/** Groups sources such as "Life Insurance: How to claim" under "Life Insurance". Document sections stay separate. */
const sourceGroup = (source: string) => source.split(':')[0]

/**
 * Ranks chunks by cosine similarity (vectors are normalised), keeping at most
 * `maxPerSource` results from one source so the policy document can appear beside saved details.
 */
export function rank(
  query: number[],
  vectors: number[][],
  chunks: Chunk[],
  k = 3,
  minScore = 0.3,
  maxPerSource = 2,
): Match[] {
  const sorted = vectors
    .map((vector, i) => ({ ...chunks[i], score: vector.reduce((sum, v, j) => sum + v * query[j], 0) }))
    .filter((match) => match.score >= minScore)
    .sort((a, b) => b.score - a.score)
  const picked: Match[] = []
  const perSource = new Map<string, number>()
  for (const match of sorted) {
    const group = sourceGroup(match.source)
    const used = perSource.get(group) ?? 0
    if (used >= maxPerSource || picked.some((p) => p.text === match.text)) continue
    perSource.set(group, used + 1)
    picked.push(match)
    if (picked.length === k) break
  }
  return picked
}
