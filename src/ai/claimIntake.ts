/**
 * "Tell us what happened" for claim preparation: one spoken or typed sentence → incident type,
 * date, who was affected and where. Fixed rules first (confident, offline); the agent's LLM is
 * asked only for the parts the rules could not find, and the person confirms everything.
 */
import { detectEvent } from './coverageCheck.ts'

export type IncidentType = 'ILLNESS_HOSPITALISATION' | 'ACCIDENT' | 'CROP_LOSS' | 'LIVESTOCK_LOSS' | 'DEATH_OF_EARNING_MEMBER'

export type IntakeField = 'incidentType' | 'incidentDate' | 'affected' | 'location'

export type Intake = {
  incidentType?: IncidentType
  /** YYYY-MM-DD, never in the future. */
  incidentDate?: string
  affected?: string
  location?: string
  /** The words each value came from. */
  quotes: Partial<Record<IntakeField, string>>
  /** Which source found each value. */
  from: Partial<Record<IntakeField, 'rules' | 'ai'>>
}

const PERSON_DEATH = /\b(died|death|dead|passed away|expired)\b|మరణ|చనిపో/i
const ANIMAL = /\b(cow|buffalo|goat|sheep|bull|ox|calf|animal|cattle|ox)(es|s)?\b|ఆవు|గేదె|మేక|పశువు/i
const CROP = /\b(crop|harvest|paddy|cotton|maize|chilli|groundnut|wheat|field)s?\b|పంట|వరి|పత్తి/i
const CROP_DAMAGE = /\b(loss|lost|damage[d]?|fail(ed|ure)?|destroy(ed)?|flood(ed)?|drought|pest|dried|hail|cyclone|rain)\b|నష్టం|పోయింది|దెబ్బతింది|వరద/i

/** The incident type from the words, or undefined if the rules can't tell. */
export function incidentFrom(text: string): { type?: IncidentType; quote?: string } {
  const event = detectEvent(text)
  if (event?.id === 'animal-death' || (ANIMAL.test(text) && PERSON_DEATH.test(text)))
    return { type: 'LIVESTOCK_LOSS', quote: text.match(ANIMAL)?.[0] }
  if (PERSON_DEATH.test(text)) return { type: 'DEATH_OF_EARNING_MEMBER', quote: text.match(PERSON_DEATH)?.[0] }
  if (CROP.test(text) && CROP_DAMAGE.test(text)) return { type: 'CROP_LOSS', quote: text.match(CROP)?.[0] }
  if (event?.id === 'injury') return { type: 'ACCIDENT', quote: text.match(event.asked)?.[0] }
  if (event && ['illness', 'surgery'].includes(event.id)) return { type: 'ILLNESS_HOSPITALISATION', quote: text.match(event.asked)?.[0] }
  if (/\b(hospital|admitted|admit)\b|ఆసుపత్రి/i.test(text)) return { type: 'ILLNESS_HOSPITALISATION', quote: text.match(/\b(hospital|admitted|admit)\b|ఆసుపత్రి/i)?.[0] }
  return {}
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10 }

/** The date of the incident from words like "yesterday", "on Monday", "3 days ago", "5 December", "05/12/2026". */
export function dateFrom(text: string, today: string): { date?: string; quote?: string } {
  const now = new Date(`${today}T12:00:00`)
  const daysAgo = (n: number) => iso(new Date(now.getTime() - n * 86_400_000))
  let m: RegExpMatchArray | null
  if ((m = text.match(/\bday before yesterday\b|మొన్న/i))) return { date: daysAgo(2), quote: m[0] }
  if ((m = text.match(/\byesterday\b|\blast night\b|నిన్న/i))) return { date: daysAgo(1), quote: m[0] }
  if ((m = text.match(/\b(today|this morning|tonight|this evening)\b|ఈ రోజు|ఈరోజు/i))) return { date: today, quote: m[0] }
  if ((m = text.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|ten)\s+days?\s+(ago|back)\b|(\d{1,2})\s*రోజుల\s*క్రితం/i))) {
    const n = m[3] ? Number(m[3]) : Number(m[1]) || NUMBER_WORDS[m[1].toLowerCase()]
    if (n >= 1 && n <= 60) return { date: daysAgo(n), quote: m[0] }
  }
  if ((m = text.match(/\b(?:last|on|this past)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i))) {
    const target = WEEKDAYS.indexOf(m[1].toLowerCase())
    const back = (now.getDay() - target + 7) % 7 || 7 // the most recent one before today
    return { date: daysAgo(back), quote: m[0].trim() }
  }
  if ((m = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) return checked(`${m[1]}-${m[2]}-${m[3]}`, m[0], today)
  if ((m = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/))) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    return checked(`${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, m[0], today)
  }
  if ((m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/i))) {
    const day = Number(m[1] ?? m[4])
    const month = MONTHS.indexOf((m[2] ?? m[3]).toLowerCase().slice(0, 3)) + 1
    let year = now.getFullYear()
    let candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    if (candidate > today) candidate = `${--year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return checked(candidate, m[0], today)
  }
  return {}
}

function checked(date: string, quote: string, today: string) {
  const d = new Date(`${date}T12:00:00`)
  if (Number.isNaN(d.getTime()) || iso(d) !== date || date > today) return {}
  return { date, quote }
}

const PEOPLE: [RegExp, string][] = [
  [/\b(my )?husband\b|భర్త|ఆయన/i, 'Husband'],
  [/\b(my )?wife\b|భార్య/i, 'Wife'],
  [/\b(my )?son\b|కొడుకు|అబ్బాయి/i, 'Son'],
  [/\b(my )?daughter\b|కూతురు|అమ్మాయి/i, 'Daughter'],
  [/\b(my )?father\b|నాన్న|తండ్రి/i, 'Father'],
  [/\b(my )?mother\b|అమ్మ|తల్లి/i, 'Mother'],
  [/\b(my )?brother\b|అన్న|తమ్ముడు/i, 'Brother'],
  [/\b(my )?sister\b|అక్క|చెల్లి/i, 'Sister'],
]

/** Who or what was affected: a family member, the person themself, animals or a crop. */
export function affectedFrom(text: string, type?: IncidentType): { affected?: string; quote?: string } {
  if (type === 'LIVESTOCK_LOSS') {
    const m = text.match(/\b(\d+|two|three|four|five)?\s*(cow|buffalo|goat|sheep|bull|ox|calf|cattle)(e?s)?\b|ఆవు|గేదె|మేక/i)
    if (m) return { affected: m[0].trim().replace(/^\w/, (c) => c.toUpperCase()), quote: m[0].trim() }
  }
  if (type === 'CROP_LOSS') {
    const m = text.match(/\b(paddy|cotton|maize|chilli|groundnut|wheat)\b|వరి|పత్తి/i)
    if (m) return { affected: `${m[0].replace(/^\w/, (c) => c.toUpperCase())} crop`, quote: m[0] }
  }
  for (const [pattern, label] of PEOPLE) {
    const m = text.match(pattern)
    if (m) return { affected: label, quote: m[0].trim() }
  }
  const self = text.match(/\b(I|I'm|I am|my (leg|arm|hand|head|back|eye))\b|నాకు|నేను/)
  if (self && type !== 'CROP_LOSS' && type !== 'LIVESTOCK_LOSS') return { affected: 'Self', quote: self[0] }
  return {}
}

/** "in Guntur", "at Area Hospital Tenali", "near Vijayawada": only capitalised place names count. */
export function locationFrom(text: string): { location?: string; quote?: string } {
  const m = text.match(/\b(?:in|at|near)\s+((?:the\s+)?[A-Z][\w.]*(?:\s+[A-Z][\w.]*){0,3})/)
  if (!m || /^(the\s+)?(Morning|Evening|Night|January|February|March|April|May|June|July|August|September|October|November|December|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/.test(m[1])) return {}
  return { location: m[1].replace(/^the\s+/i, ''), quote: m[0] }
}

/** Rule-based intake. Confident parts only; the rest is left for the AI. */
export function intakeByRules(text: string, today: string): Intake {
  const intake: Intake = { quotes: {}, from: {} }
  const set = <K extends IntakeField>(field: K, value: Intake[K] | undefined, quote?: string) => {
    if (value == null) return
    intake[field] = value
    intake.quotes[field] = quote
    intake.from[field] = 'rules'
  }
  const incident = incidentFrom(text)
  set('incidentType', incident.type, incident.quote)
  const date = dateFrom(text, today)
  set('incidentDate', date.date, date.quote)
  const who = affectedFrom(text, intake.incidentType)
  set('affected', who.affected, who.quote)
  const where = locationFrom(text)
  set('location', where.location, where.quote)
  return intake
}

/** Parts the rules did not find; only these are worth asking the AI about. */
export function missingParts(intake: Intake): IntakeField[] {
  return (['incidentType', 'incidentDate', 'affected', 'location'] as IntakeField[]).filter((f) => intake[f] == null)
}

const TYPES: IncidentType[] = ['ILLNESS_HOSPITALISATION', 'ACCIDENT', 'CROP_LOSS', 'LIVESTOCK_LOSS', 'DEATH_OF_EARNING_MEMBER']

/**
 * Adds the AI's suggestions only where the rules found nothing, and only if each one is grounded:
 * its quote is in the sentence, the type is valid, and the date is real and not in the future.
 */
export function mergeAiIntake(text: string, rules: Intake, ai: Partial<Record<IntakeField, { value: string; quote: string }>>, today: string): Intake {
  const out: Intake = { ...rules, quotes: { ...rules.quotes }, from: { ...rules.from } }
  const inText = (quote?: string) => Boolean(quote && quote.trim().length >= 2 && text.toLowerCase().includes(quote.trim().toLowerCase()))
  for (const field of missingParts(rules)) {
    const s = ai[field]
    if (!s || !s.value || !inText(s.quote)) continue
    if (field === 'incidentType') {
      if (!TYPES.includes(s.value as IncidentType)) continue
      out.incidentType = s.value as IncidentType
    } else if (field === 'incidentDate') {
      if (!checked(s.value, s.quote, today).date) continue
      out.incidentDate = s.value
    } else {
      // "Who" and "where" must be words the person actually said (the AI once offered "village"
      // for a sentence that never mentioned one, quoting the whole sentence as its source).
      const value = s.value.trim().replace(/^(near|at|in)\s+(the\s+)?/i, '')
      if (!value || !text.toLowerCase().includes(value.toLowerCase())) continue
      out[field] = s.value.trim().slice(0, 80)
    }
    out.quotes[field] = s.quote
    out.from[field] = 'ai'
  }
  return out
}
