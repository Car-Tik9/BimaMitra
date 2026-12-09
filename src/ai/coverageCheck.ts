/**
 * "Is X covered?" for common events, answered by fixed rules from the policy's OWN text, not by the
 * AI model. The small local model reads passages well but often reasons wrongly about them (in
 * testing it said a leg fracture was "not covered as it is not an illness" while citing "Accidents
 * are covered from day one"). For these events we look up the policy's covered / waiting-period /
 * exclusion lines ourselves and quote them. Pure and testable; runs on the phone, offline.
 */
import type { InsuranceType } from '@/policies/types'
import type { Chunk } from './rag'

type Lang = 'en' | 'te'
export type CoverageVerdict = 'covered' | 'conditional' | 'excluded'
export type CoverageAnswer = { verdict: CoverageVerdict; text: string; sources: { n: number; source: string; text: string }[] }

type Event = {
  id: string
  /** Which kinds of policy can pay for this. Other policies are not asked. */
  types: InsuranceType[]
  /** What the family says. */
  asked: RegExp
  /** Plain name for the reply. */
  name: { en: string; te: string }
  /** Lines in "what is covered" that pay for it. */
  covers: RegExp
  /** Waiting-period lines that matter for it. */
  waits?: RegExp
  /** Exclusion lines that rule it out (checked first). */
  excludes: RegExp
}

const EVENTS: Event[] = [
  // Usually-excluded things first, so "cosmetic surgery" is not read as a normal operation.
  { id: 'cosmetic', types: ['HEALTH'], asked: /cosmetic|beauty|plastic surgery/i, name: { en: 'cosmetic treatment', te: 'సౌందర్య చికిత్స' }, covers: /cosmetic/i, excludes: /cosmetic|beauty/i },
  { id: 'eyes', types: ['HEALTH'], asked: /spectacle|glasses|specs|contact lens|కళ్లద్దా/i, name: { en: 'spectacles', te: 'కళ్లద్దాలు' }, covers: /spectacle/i, excludes: /spectacle|contact lens/i },
  { id: 'dental', types: ['HEALTH'], asked: /dental|teeth|tooth|dentist|పళ్ళు|దంత/i, name: { en: 'dental treatment', te: 'దంత చికిత్స' }, covers: /dental/i, excludes: /dental/i },
  { id: 'hearing', types: ['HEALTH'], asked: /hearing aid|hearing machine/i, name: { en: 'hearing aids', te: 'వినికిడి యంత్రం' }, covers: /hearing/i, excludes: /hearing/i },
  // Animal deaths before illness and injury: "my cows died of disease" is about the animals.
  {
    id: 'animal-death',
    types: ['LIVESTOCK'],
    asked: /(cow|buffalo|goat|sheep|bull|ox|animal|cattle|ఆవు|గేదె|మేక|పశువు).*(died|dead|death|dies|die|చనిపో|మరణ)|(died|death|dead).*(cow|buffalo|goat|animal|cattle)/i,
    name: { en: 'the death of an insured animal', te: 'బీమా చేసిన పశువు మరణం' },
    covers: /death of (the )?(insured )?animal|death.*(disease|accident|flood|lightning|snake)/i,
    excludes: /tag|theft|sale|slaughter|within \d+ days/i,
  },
  // A person's death, after animal deaths ("my cow died") and before injury ("died after a fall" is a death claim).
  {
    id: 'death',
    types: ['LIFE', 'OTHER'],
    asked: /\b(died|dead|death|passed away|killed|no more)\b|చనిపో|మరణ/i,
    name: { en: 'a death in the family', te: 'కుటుంబంలో మరణం' },
    covers: /death|died|nominee|sum assured|life cover/i,
    excludes: /suicide|self.?inflict|alcohol|drug|war/i,
  },
  {
    id: 'injury',
    types: ['HEALTH', 'OTHER'],
    asked: /fractur|broken (leg|arm|hand|bone)|\bbroke\b|injur|accident|fell|fall|wound|burn|snake ?bite|dog ?bite|గాయం|ప్రమాదం|ఎముక/i,
    name: { en: 'an injury or accident', te: 'గాయం లేదా ప్రమాదం' },
    covers: /hospitali[sz]ation|in-patient|accident|injur|day.?care|ambulance/i,
    waits: /accident/i,
    excludes: /self.?inflict|alcohol|drug|intoxicat|war|adventure|dangerous sport/i,
  },
  {
    id: 'illness',
    types: ['HEALTH'],
    asked: /\b(fever|sick|ill|illness|disease|infection|dengue|malaria|typhoid|jaundice|cholera|diarrh(o)?ea|pneumonia|covid|tb|tuberculosis|heart attack|stroke|kidney|cancer|diabetes|bp|blood pressure|asthma|chikungunya)\b|జ్వరం|జబ్బు|అనారోగ్య|డెంగ్యూ|మలేరియా/i,
    name: { en: 'an illness', te: 'అనారోగ్యం' },
    covers: /hospitali[sz]ation|in-patient|illness|disease|day.?care/i,
    waits: /initial waiting|any illness/i,
    excludes: /outside india|abroad/i,
  },
  {
    id: 'surgery',
    types: ['HEALTH'],
    asked: /surgery|operation|cataract|hernia|stone|knee|joint replacement|ఆపరేషన్|శస్త్ర/i,
    name: { en: 'an operation', te: 'ఆపరేషన్' },
    covers: /hospitali[sz]ation|in-patient|day.?care|surgery|procedure/i,
    waits: /cataract|hernia|stone|joint|specific|surgery|pre-existing|initial waiting/i,
    excludes: /cosmetic|beauty|plastic/i,
  },
]

const section = (c: Chunk) => c.source.split(' · ').slice(1).join(' · ')
const isCovered = (c: Chunk) => /what is covered|cover(age|ed)|benefit|scope/i.test(section(c)) && !/not covered|exclu/i.test(section(c))
const isExcluded = (c: Chunk) => /not covered|exclu/i.test(section(c))
const isWaiting = (c: Chunk) => /waiting/i.test(section(c)) || /waiting period/i.test(c.text)

/** Policy passages often hold several list items; split them so only the matching sentence is quoted. */
function sentences(chunks: Chunk[]): Chunk[] {
  return chunks.flatMap((c) =>
    c.text
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"(])|\n+|(?:^|\s)\d{1,2}[.)]\s+/)
      .map((t) => t.trim().replace(/^\d{1,2}[.)]\s*/, ''))
      .filter((t) => t.length >= 12 && /[a-z]/i.test(t))
      .map((text) => ({ source: c.source, text })),
  )
}

/** The kinds of policy that can pay for what the question is about, or null if it isn't a common event. */
export function eventPolicyTypes(question: string): InsuranceType[] | null {
  return detectEvent(question)?.types ?? null
}

export function detectEvent(question: string): Event | null {
  return EVENTS.find((e) => e.asked.test(question)) ?? null
}

/**
 * The policy's own answer for a common event, or null when the question isn't about one of these
 * events or the document has no sections to check (the AI model then answers as before).
 */
export function checkCoverage(question: string, documentChunks: Chunk[], lang: Lang): CoverageAnswer | null {
  const event = detectEvent(question)
  if (!event) return null
  const sectioned = sentences(documentChunks.filter((c) => section(c)))
  if (!sectioned.length) return null
  const t = (en: string, te: string) => (lang === 'te' ? te : en)

  const sources: CoverageAnswer['sources'] = []
  const cite = (c: Chunk) => {
    const found = sources.find((s) => s.text === c.text)
    if (found) return `[${found.n}]`
    sources.push({ n: sources.length + 1, source: c.source, text: c.text })
    return `[${sources.length}]`
  }

  const exclusions = sectioned.filter((c) => isExcluded(c) && event.excludes.test(c.text))
  const covers = sectioned.filter((c) => isCovered(c) && event.covers.test(c.text))
  const waits = event.waits ? sectioned.filter((c) => isWaiting(c) && event.waits!.test(c.text)) : []

  // An exclusion that names the thing itself ("Cosmetic or beauty treatment") decides it.
  const direct = exclusions.filter((c) => event.asked.test(c.text) || ['cosmetic', 'eyes', 'dental', 'hearing'].includes(event.id))
  if (direct.length && !covers.length) {
    return {
      verdict: 'excluded',
      text: t(
        `No. Your policy does not pay for ${event.name.en}. It is listed under what is not covered: "${direct[0].text}" ${cite(direct[0])}`,
        `లేదు. మీ పాలసీ ${event.name.te}కు చెల్లించదు. ఇది కవర్ కాని వాటిలో ఉంది: "${direct[0].text}" ${cite(direct[0])}`,
      ),
      sources,
    }
  }
  if (!covers.length) return null // nothing clear in the document: let the AI read it

  const lines = [
    t(
      `Yes, your policy can pay for ${event.name.en}. It covers: "${covers[0].text}" ${cite(covers[0])}`,
      `అవును, మీ పాలసీ ${event.name.te}కు చెల్లించవచ్చు. ఇది కవర్ చేస్తుంది: "${covers[0].text}" ${cite(covers[0])}`,
    ),
  ]
  for (const w of waits.slice(0, 2)) lines.push(t(`Waiting period: "${w.text}" ${cite(w)}`, `వేచి ఉండే కాలం: "${w.text}" ${cite(w)}`))
  // Conditions that can stop a claim (e.g. "no tag, no claim", alcohol).
  for (const x of exclusions.slice(0, 2)) lines.push(t(`Not paid if: "${x.text}" ${cite(x)}`, `ఈ సందర్భంలో చెల్లించరు: "${x.text}" ${cite(x)}`))
  lines.push(t('Only the insurer decides a claim. Keep your bills and reports safe.', 'క్లెయిమ్‌పై నిర్ణయం బీమా కంపెనీదే. బిల్లులు, రిపోర్టులు జాగ్రత్తగా ఉంచండి.'))
  return { verdict: waits.length || exclusions.length ? 'conditional' : 'covered', text: lines.join('\n'), sources }
}
