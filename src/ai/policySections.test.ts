import { describe, expect, it } from 'vitest'
import { extractCoverage } from './policySections'

const DOC = `Sample Suraksha Health
This policy covers hospital treatment for the insured family up to the sum insured.
What is covered:
• Hospital room rent up to 1% of sum insured per day
• Doctor fees and nursing charges
• Day care procedures
Exclusions:
• Treatment during the first 30 days
• Cosmetic surgery unless needed after an accident
Claim procedure:
• Inform the insurer within 24 hours
`

describe('extractCoverage', () => {
  it('copies covered and not-covered lines from the document', () => {
    const r = extractCoverage(DOC)
    expect(r.covered).toEqual([
      'Hospital room rent up to 1% of sum insured per day',
      'Doctor fees and nursing charges',
      'Day care procedures',
    ])
    expect(r.notCovered).toEqual([
      'Treatment during the first 30 days',
      'Cosmetic surgery unless needed after an accident',
    ])
    expect(r.summary).toContain('covers hospital treatment')
  })
  it('does not leak the claim section into exclusions', () => {
    expect(extractCoverage(DOC).notCovered.join(' ')).not.toContain('24 hours')
  })
  it('returns empty lists when the document has no such headings', () => {
    const r = extractCoverage('Policy number 123\nInsured: Anita')
    expect(r.covered).toEqual([])
    expect(r.notCovered).toEqual([])
  })
})
