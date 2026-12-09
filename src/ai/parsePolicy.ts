/** Turns raw OCR / PDF text into policy form values. Pure and testable. */
export type ExtractedPolicy = Partial<{
  insurerName: string
  policyNumber: string
  policyholderName: string
  nomineeName: string
  startDate: string
  expiryDate: string
  sumInsured: string
  premiumAmount: string
  premiumFrequency: 'MONTHLY' | 'QUARTERLY' | 'HALF_YEARLY' | 'YEARLY' | 'ONE_TIME'
}>

const SEP = String.raw`[ \t]*[:\-–|=][ \t]*`

/** Value that follows "Label:" on the same line. */
function labelled(text: string, labels: string): string | undefined {
  const match = text.match(new RegExp(String.raw`^[ \t]*(?:${labels})${SEP}(.+)$`, 'im'))
  const value = match?.[1]?.trim()
  return value || undefined
}

function toIsoDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
  let y: number, m: number, d: number
  let match: RegExpMatchArray | null
  if ((match = raw.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) {
    ;[y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  } else if ((match = raw.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/))) {
    ;[d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])] // Indian day-first order
  } else if ((match = raw.match(/\b(\d{1,2})[ \-]([A-Za-z]{3,9})[ ,-]*(\d{4})\b/))) {
    ;[d, m, y] = [Number(match[1]), months.indexOf(match[2].slice(0, 3).toLowerCase()) + 1, Number(match[3])]
  } else {
    return undefined
  }
  const date = new Date(Date.UTC(y, m - 1, d))
  if (m < 1 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined
  return date.toISOString().slice(0, 10)
}

function toAmount(raw: string | undefined): string | undefined {
  const match = raw?.replace(/(rs\.?|inr|₹)/gi, '').match(/\d[\d,]*(\.\d{1,2})?/)
  return match ? match[0].replace(/,/g, '') : undefined
}

/** Well-known insurers, so a letterhead like "LIC of India" is found even when no "Insurer:" label exists. */
const KNOWN_INSURERS: [RegExp, string][] = [
  [/\bLife Insurance Corporation(?: of India)?\b|\bLIC(?:\s+of\s+India)?\b/i, 'Life Insurance Corporation of India (LIC)'],
  [/\bHDFC\s+Life\b/i, 'HDFC Life Insurance'],
  [/\bSBI\s+Life\b/i, 'SBI Life Insurance'],
  [/\bICICI\s+Pru(?:dential)?\b/i, 'ICICI Prudential Life Insurance'],
  [/\bMax\s+Life\b/i, 'Max Life Insurance'],
  [/\bBajaj\s+(?:Allianz|General)\b/i, 'Bajaj Allianz'],
  [/\bStar\s+Health\b/i, 'Star Health and Allied Insurance'],
  [/\bNiva\s+Bupa\b/i, 'Niva Bupa Health Insurance'],
  [/\bCare\s+Health\b/i, 'Care Health Insurance'],
  [/\bNew\s+India\s+Assurance\b/i, 'The New India Assurance'],
  [/\bUnited\s+India\s+Insurance\b/i, 'United India Insurance'],
  [/\bOriental\s+Insurance\b/i, 'The Oriental Insurance'],
  [/\bNational\s+Insurance\s+Co/i, 'National Insurance Company'],
  [/\bHDFC\s+ERGO\b/i, 'HDFC ERGO General Insurance'],
  [/\bICICI\s+Lombard\b/i, 'ICICI Lombard General Insurance'],
  [/\bTata\s+AIG\b/i, 'Tata AIG General Insurance'],
  [/\bAgriculture\s+Insurance\s+Co/i, 'Agriculture Insurance Company of India'],
  [/\bIFFCO[\s-]*Tokio\b/i, 'IFFCO-Tokio General Insurance'],
  [/\bSBI\s+General\b/i, 'SBI General Insurance'],
  [/\bRoyal\s+Sundaram\b/i, 'Royal Sundaram General Insurance'],
  [/\bGo\s*Digit\b/i, 'Go Digit General Insurance'],
  [/\bKotak\s+(?:Mahindra\s+)?(?:Life|General)\b/i, 'Kotak Mahindra Insurance'],
  [/\bAditya\s+Birla\s+(?:Sun\s+Life|Health)\b/i, 'Aditya Birla Insurance'],
  [/\bPNB\s+MetLife\b/i, 'PNB MetLife India Insurance'],
]

/** Finds the insurer from the letterhead (first lines) or a known insurer name anywhere in the text. */
function findInsurer(text: string): string | undefined {
  const lines = text.split('\n').map((raw) => raw.replace(/\s+/g, ' ').replace(/\(\s*sample\s*\)/i, '').trim()).filter(Boolean)
  const head = lines.slice(0, 5).find(
    (line) =>
      line.length >= 8 && line.length <= 90 && !/[:]/.test(line) && line.split(' ').length <= 10 &&
      /\b(?:insurance|assurance)\b/i.test(line) && !/\b(?:policy|schedule|certificate|scheme)\b/i.test(line),
  )
  if (head) return KNOWN_INSURERS.find(([pattern]) => pattern.test(head))?.[1] ?? head
  for (const [pattern, name] of KNOWN_INSURERS) if (pattern.test(text)) return name
  return undefined
}

export function parsePolicyText(text: string): ExtractedPolicy {
  const premiumLine = labelled(text, 'premium amount|total premium|annual premium|farmer premium|premium')?.toLowerCase() ?? ''
  const frequency = labelled(text, 'premium frequency|payment frequency|frequency|premium mode|mode of payment')?.toLowerCase() ?? (/per (?:year|annum)|yearly|annual/.test(premiumLine) ? 'yearly' : /per month|monthly/.test(premiumLine) ? 'monthly' : /per season|one.?time|single/.test(premiumLine) ? 'single' : undefined)
  const period = labelled(text, 'period of insurance|policy period|season period|period of cover|policy term')
  const range = period?.split(/\s+(?:to|till|until)\s+|\s+[-–]\s+/i)
  const result: ExtractedPolicy = {
    insurerName: labelled(text, 'insurer name|insurer|insurance company|name of (?:the )?insurer|company name') ?? findInsurer(text),
    policyNumber: labelled(text, String.raw`policy (?:number|no\.?)|certificate (?:number|no\.?)`),
    policyholderName: labelled(text, String.raw`policy ?holder(?:'s)? name|policy ?holder|name of (?:the )?(?:insured|life assured)|life assured(?:'s)? name|life assured|insured name|insured person|owner name|farmer name|member name`),
    nomineeName: labelled(text, String.raw`nominee(?:'s)? name|name of (?:the )?nominee|nominee`),
    startDate: toIsoDate(range?.[0] && labelled(text, 'policy start date|start date|commencement date|date of commencement|risk start date|valid from') === undefined ? range[0] : labelled(text, 'policy start date|start date|commencement date|date of commencement|risk start date|valid from')),
    expiryDate: toIsoDate(range?.[1] && labelled(text, 'policy expiry date|expiry date|end date|valid (?:till|upto|up to|until|to)|date of expiry') === undefined ? range[1] : labelled(text, 'policy expiry date|expiry date|end date|valid (?:till|upto|up to|until|to)|date of expiry')),
    sumInsured: toAmount(labelled(text, 'sum insured|sum assured|insured declared value|declared value|idv|cover amount|coverage amount')),
    premiumAmount: toAmount(labelled(text, 'premium amount|total premium|annual premium|farmer premium|premium')),
    premiumFrequency: !frequency
      ? undefined
      : /half/.test(frequency) ? 'HALF_YEARLY'
      : /quarter/.test(frequency) ? 'QUARTERLY'
      : /month/.test(frequency) ? 'MONTHLY'
      : /year|annual/.test(frequency) ? 'YEARLY'
      : /single|one/.test(frequency) ? 'ONE_TIME'
      : undefined,
  }
  return Object.fromEntries(Object.entries(result).filter(([, v]) => v)) as ExtractedPolicy
}
