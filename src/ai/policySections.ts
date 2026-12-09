/**
 * Pulls "what is covered", "what is not covered" and a one-line summary out of the text of an
 * uploaded policy document. Nothing is written by a model: every line is copied from the document,
 * so the page cannot invent cover. Returns empty lists when the document has no such headings.
 */
export type DocumentCoverage = { summary: string | null; covered: string[]; notCovered: string[] }

const COVERED_HEADING =
  /^(?:\d+[.)]\s*)?(?:what (?:is|we) covered|what we cover|we cover|coverage|scope of (?:cover|coverage)|covered (?:risks|expenses|events|perils|benefits)|inclusions?|benefits? covered|insured events?|risks covered|perils covered|covered perils|insured perils|perils insured|benefits? (?:payable|provided|under (?:this )?policy)|policy benefits|what you get|section\s*\w+\s*[-–:]\s*coverage|cover(?:age)? details|basic cover)\b/i
const NOT_COVERED_HEADING =
  /^(?:\d+[.)]\s*)?(?:what (?:is|we) not covered|what is not covered|not covered|what is excluded|we (?:do not|don't) cover|we will not pay|risks not covered|perils not covered|(?:general |permanent |standard |specific )?exclusions?|policy exclusions|risks not covered|limitations and exclusions)\b/i
/** Any other heading that ends a section. */
const OTHER_HEADING =
  /^(?:\d+[.)]\s*)?(?:definitions?|conditions?|general conditions|claims?(?: procedure| process)?|how to claim|waiting periods?|renewal|cancellation|grievance|schedule|premium|terms|nominee|endorsements?|special conditions|sum insured|deductible|documents? required|important|contact)\b/i
const BULLET = /^\s*(?:[•●▪■◦*–-]|\(?[a-z0-9]{1,2}[.)])\s+/i

function isHeading(line: string) {
  const text = line.trim().replace(/[:：]\s*$/, '')
  if (text.length < 3 || text.length > 70) return false
  if (BULLET.test(line)) return false
  if (COVERED_HEADING.test(text) || NOT_COVERED_HEADING.test(text) || OTHER_HEADING.test(text)) {
    return /[:：]\s*$/.test(line.trim()) || text.split(/\s+/).length <= 6
  }
  return false
}

function shorten(text: string, max = 200) {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '))
  return (stop > 60 ? cut.slice(0, stop + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…').trim()
}

function collectItems(lines: string[]): string[] {
  const items: string[] = []
  const hasBullets = lines.some((line) => BULLET.test(line))
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim()
    if (!line || /^page \d+/i.test(line)) continue
    if (hasBullets) {
      if (BULLET.test(raw)) items.push(line.replace(BULLET, ''))
      else if (items.length) items[items.length - 1] += ` ${line}`
    } else if (line.length >= 12) {
      items.push(line)
    }
  }
  return items
    .flatMap((item) => (item.length > 260 ? item.split(/(?<=[.;])\s+/) : [item]))
    .map((item) => shorten(item))
    .filter((item) => item.length >= 8)
    .slice(0, 8)
}

export function extractCoverage(text: string): DocumentCoverage {
  const lines = text
    .replace(/\r/g, '')
    .replace(/\s*[•●▪■◦]\s*/g, '\n• ')
    .split('\n')

  const covered: string[] = []
  const notCovered: string[] = []
  let mode: 'covered' | 'not' | null = null
  let buffer: string[] = []
  const flush = () => {
    if (mode && buffer.length) {
      const items = collectItems(buffer)
      const target = mode === 'covered' ? covered : notCovered
      for (const item of items) if (target.length < 8 && !target.includes(item)) target.push(item)
    }
    buffer = []
  }
  for (const line of lines) {
    // "Risks covered: drought, flood and hailstorm" - heading and content on one line.
    const inline = line.match(/^\s*([^:：]{3,40})[:：]\s+(\S.{5,})$/)
    if (inline && !BULLET.test(line) && (COVERED_HEADING.test(inline[1].trim()) || NOT_COVERED_HEADING.test(inline[1].trim()))) {
      flush()
      mode = NOT_COVERED_HEADING.test(inline[1].trim()) ? 'not' : 'covered'
      buffer.push(`• ${inline[2]}`)
      continue
    }
    if (isHeading(line)) {
      flush()
      const heading = line.trim().replace(/[:：]\s*$/, '')
      // "not covered" is checked first because "covered" appears inside it.
      mode = NOT_COVERED_HEADING.test(heading) ? 'not' : COVERED_HEADING.test(heading) ? 'covered' : null
      continue
    }
    if (mode) buffer.push(line)
    if (buffer.length > 40) flush()
  }
  flush()

  const summaryLine = text
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .find(
      (line) =>
        line.length >= 40 &&
        line.length <= 280 &&
        /[.]$/.test(line) &&
        /\b(?:this policy|the policy|we will)\b/i.test(line) &&
        /\b(?:covers?|pays?|provides?|indemnif(?:y|ies)|reimburse)\b/i.test(line),
    )
  return { summary: summaryLine ? shorten(summaryLine, 260) : null, covered, notCovered }
}
