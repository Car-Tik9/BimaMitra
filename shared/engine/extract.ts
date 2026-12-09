/**
 * Facts from what a person says, in English or Telugu.
 *
 * Two sources, merged safely:
 *  1. Keyword rules (this file): high precision, work offline on the phone.
 *  2. LLM facts (from the agent): better recall, but only kept when their quote is really in the
 *     message, and yes/no facts are forced to "no" when the quote is negated.
 *
 * A missed fact is cheap (the engine just asks about it). A wrong fact is not, so rules win any
 * disagreement and every fact is shown to the user to confirm before it is used.
 */
import type { FactKey, Facts, Text } from './contracts.ts'
import { NODE_BY_FACT } from './network.ts'

export type ExtractedFact = {
  field: FactKey
  value: Facts[FactKey]
  /** The words in the message this fact came from. */
  quote: string
  from: 'rules' | 'llm'
  label: Text
  /** "We also have 2 goats": add to the number already known instead of replacing it. */
  add?: boolean
}

export type LlmFact = { field: string; value: unknown; quote: string }

const FIELDS: readonly FactKey[] = ['age', 'occupation', 'rationCard', 'houseType', 'taxPayer', 'landAcres', 'livestockCount', 'bankAccount']

const NEGATION = /\b(no|not|don'?t|do not|never|without|nil|none|nobody|no one|neither)\b|లేదు|లేవు|లేని|కాదు|లేకుండా|ఎవరూ/i

/** Splits a message into clauses so a "no" only affects its own clause. */
function clauses(message: string): string[] {
  return message
    .split(/[.;!?\n।]+|,|\bbut\b|\band\b|కానీ/i)
    .map((c) => c.trim())
    .filter(Boolean)
}

const num = (s: string) => Number(s.replace(/,/g, ''))

type Rule = { field: FactKey; test: (clause: string) => Facts[FactKey] | undefined }

const RULES: Rule[] = [
  {
    field: 'age',
    test: (c) => {
      const m =
        c.match(/\b(?:i am|i'm|i’m|age(?:d)?|aged)\s*(?:is\s*)?(\d{2})\b/i) ??
        c.match(/\b(\d{2})\s*(?:years?|yrs?)(?:\s*old)?\b/i) ??
        c.match(/వయసు\s*(\d{2})/) ??
        c.match(/(\d{2})\s*(?:ఏళ్ళు|ఏళ్లు|సంవత్సరాలు|ఏళ్ల)/)
      const age = m ? num(m[1]) : NaN
      return age >= 18 && age <= 100 ? age : undefined
    },
  },
  {
    field: 'landAcres',
    test: (c) => {
      const m = c.match(/(\d+(?:\.\d+)?)\s*(?:acres?|ఎకరా\S*)/i)
      if (m) return num(m[1])
      if (/(no|don'?t have|without)\s+(any\s+)?(own\s+)?land|భూమి\s*లేదు|పొలం\s*లేదు/i.test(c)) return 0
      return undefined
    },
  },
  {
    field: 'livestockCount',
    test: (c) => {
      let total = 0
      for (const m of c.matchAll(/(\d+)\s*(?:cows?|buffalo(?:e?s)?|goats?|cattle|sheep|oxen|bullocks?|ఆవు\S*|గేదె\S*|మేక\S*|పశువు\S*|ఎద్దు\S*)/gi)) {
        total += num(m[1])
      }
      if (total) return total
      if (/\bno\s+(cows?|cattle|livestock|animals)\b|పశువులు\s*లేవు/i.test(c)) return 0
      return undefined
    },
  },
  {
    field: 'rationCard',
    test: (c) => {
      if (!/ration|రేషన్|\bbpl\b|\bapl\b|antyodaya|\baay\b/i.test(c)) return undefined
      if (NEGATION.test(c)) return 'NONE'
      if (/white|\bbpl\b|antyodaya|\baay\b|తెల్ల/i.test(c)) return 'AAY_BPL'
      if (/\bapl\b|pink|గులాబీ/i.test(c)) return 'APL'
      return undefined
    },
  },
  {
    field: 'houseType',
    test: (c) => {
      if (/(no|don'?t have)\s+(own\s+)?house|సొంత\s*ఇల్లు\s*లేదు|ఇల్లు\s*లేదు/i.test(c)) return 'NONE'
      if (/mud|thatch|kutcha|kachha|kacha|hut|మట్టి|పూరి|కచ్చా|గుడిసె/i.test(c)) return 'KUTCHA'
      if (/pucca|pakka|brick|concrete|cement|పక్కా|సిమెంట్/i.test(c)) return 'PUCCA'
      return undefined
    },
  },
  {
    field: 'bankAccount',
    test: (c) => (/bank\s*account|బ్యాంకు\s*ఖాతా|బ్యాంక్\s*ఖాతా|బ్యాంకు\s*అకౌంట్|jan\s*dhan/i.test(c) ? !NEGATION.test(c) : undefined),
  },
  {
    field: 'taxPayer',
    test: (c) => (/income\s*tax|ఆదాయపు\s*పన్ను/i.test(c) ? !NEGATION.test(c) : undefined),
  },
  {
    field: 'occupation',
    test: (c) => {
      if (/farm\s*labou?r|agricultural\s*labou?r|work\s+on\s+(others'?|other people'?s)\s+(farm|field)|వ్యవసాయ\s*కూలీ/i.test(c)) return 'agri_labour'
      if (/daily\s*(wage|labou?r)|coolie|construction|కూలీ\s*పని|రోజు\s*కూలీ/i.test(c)) return 'daily_wage'
      if (/dairy|sell\s+milk|పాడి|పాలు\s*అమ్ము/i.test(c)) return 'livestock_keeper'
      if (/salary|salaried|government\s+job|teacher|office\s+job|జీతం|ఉద్యోగం/i.test(c)) return 'salaried'
      if (/farmer|\bfarming\b|\bgrow\b|cultivat|paddy|cotton|tenant|రైతు|పండిస్త|సాగు|వ్యవసాయం\s*చేస్త/i.test(c)) return 'farmer'
      return undefined
    },
  },
]

export function labelFor(field: FactKey, value: unknown): Text {
  const node = NODE_BY_FACT[field]
  const shown = (lang: 'en' | 'te') => {
    if (typeof value === 'boolean') return value ? (lang === 'te' ? 'అవును' : 'yes') : lang === 'te' ? 'లేదు' : 'no'
    if (typeof value === 'string') return node.stateLabels?.[value]?.[lang] ?? value
    if (field === 'landAcres') return lang === 'te' ? `${value} ఎకరాలు` : `${value} acres`
    return String(value)
  }
  return { en: `${node.label.en}: ${shown('en')}`, te: `${node.label.te}: ${shown('te')}` }
}

const ADDITIVE = /\b(also|more|another|extra|additional|too)\b|ఇంకా|మరో|కూడా/i

/** Keyword-rule facts. Offline, instant, conservative. */
export function extractByRules(message: string): ExtractedFact[] {
  const found = new Map<FactKey, ExtractedFact>()
  for (const clause of clauses(message)) {
    for (const rule of RULES) {
      if (found.has(rule.field)) continue
      const value = rule.test(clause)
      if (value !== undefined) {
        const add = rule.field === 'livestockCount' && ADDITIVE.test(clause) ? true : undefined
        found.set(rule.field, { field: rule.field, value, quote: clause, from: 'rules', label: labelFor(rule.field, value), add })
      }
    }
  }
  return [...found.values()]
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[\s.,!?;:।()"']+/)
    .filter(Boolean)

/** At least 60% of the quote's words must appear in the message (allows small paraphrases). */
export function isGrounded(quote: string, message: string): boolean {
  const q = words(quote)
  const m = new Set(words(message))
  return q.length > 0 && q.filter((w) => m.has(w)).length / q.length >= 0.6
}

const ALLOWED: Partial<Record<FactKey, readonly string[]>> = {
  occupation: ['farmer', 'agri_labour', 'livestock_keeper', 'daily_wage', 'salaried'],
  rationCard: ['AAY_BPL', 'APL', 'NONE'],
  houseType: ['KUTCHA', 'PUCCA', 'NONE'],
}

/** Turns an LLM value into a valid fact value, or undefined if it isn't one. */
function coerce(field: FactKey, value: unknown): Facts[FactKey] | undefined {
  if (field === 'age' || field === 'livestockCount' || field === 'landAcres') {
    const n = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
    if (!Number.isFinite(n) || n < 0) return undefined
    if (field === 'age') return n >= 18 && n <= 100 ? Math.round(n) : undefined
    return field === 'livestockCount' ? Math.round(n) : n
  }
  if (field === 'taxPayer' || field === 'bankAccount') {
    if (typeof value === 'boolean') return value
    const s = String(value).toLowerCase()
    return s === 'true' || s === 'yes' ? true : s === 'false' || s === 'no' ? false : undefined
  }
  const s = String(value)
  return ALLOWED[field]?.includes(s) ? (s as Facts[FactKey]) : undefined
}

const HAS_NUMBER =
  /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|half|a couple)\b|ఒక|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|పది|ఇరవై|ముప్పై|నలభై|యాభై|అరవై|డెబ్బై|ఎనభై|తొంభై|అర/i

/** Keeps only safe LLM facts, then lets the rules win any disagreement. */
export function mergeFacts(message: string, llm: readonly LlmFact[]): ExtractedFact[] {
  const byField = new Map<FactKey, ExtractedFact>()
  for (const f of llm) {
    const field = f.field as FactKey
    if (!FIELDS.includes(field) || !f.quote || !isGrounded(f.quote, message)) continue
    let value = coerce(field, f.value)
    if (value === undefined) continue
    // "We keep buffaloes" must not become "2 buffaloes": a number needs a number in its quote.
    if ((field === 'age' || field === 'landAcres' || field === 'livestockCount') && !HAS_NUMBER.test(f.quote)) continue
    // Small models flip negatives ("ఖాతా లేదు" → has account). A negated quote means "no".
    if ((field === 'bankAccount' || field === 'taxPayer') && NEGATION.test(f.quote)) value = false
    const add = field === 'livestockCount' && ADDITIVE.test(f.quote) ? true : undefined
    byField.set(field, { field, value, quote: f.quote, from: 'llm', label: labelFor(field, value), add })
  }
  for (const fact of extractByRules(message)) byField.set(fact.field, fact)
  return [...byField.values()]
}

/** Turns confirmed facts into a profile patch, adding "also have" counts to what is already known. */
export function factsToPatch(facts: readonly ExtractedFact[], current: Partial<Record<FactKey, { value: unknown } | undefined>>): Partial<Facts> {
  const patch: Record<string, unknown> = {}
  for (const f of facts) {
    const known = current[f.field]?.value
    patch[f.field] = f.add && typeof known === 'number' && typeof f.value === 'number' ? known + f.value : f.value
  }
  return patch as Partial<Facts>
}
