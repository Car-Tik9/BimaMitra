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
  } else if ((match = raw.match(/\b(\d{1,2})[ \-]([A-Za-z]{3,9})[ \-,]*(\d{4})\b/))) {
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

export function parsePolicyText(text: string): ExtractedPolicy {
  const frequency = labelled(text, 'premium frequency|payment frequency|frequency|premium mode|mode of payment')?.toLowerCase()
  const result: ExtractedPolicy = {
    insurerName: labelled(text, 'insurer name|insurer|insurance company|name of (?:the )?insurer'),
    policyNumber: labelled(text, String.raw`policy (?:number|no\.?)|certificate (?:number|no\.?)`),
    policyholderName: labelled(text, String.raw`policy ?holder(?:'s)? name|policy ?holder|name of (?:the )?insured|insured name|member name`),
    nomineeName: labelled(text, String.raw`nominee(?:'s)? name|name of (?:the )?nominee|nominee`),
    startDate: toIsoDate(labelled(text, 'policy start date|start date|commencement date|date of commencement|risk start date|valid from')),
    expiryDate: toIsoDate(labelled(text, 'policy expiry date|expiry date|end date|valid (?:till|upto|up to|until|to)|date of expiry')),
    sumInsured: toAmount(labelled(text, 'sum insured|sum assured|cover amount|coverage amount')),
    premiumAmount: toAmount(labelled(text, 'premium amount|total premium|annual premium|premium')),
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
