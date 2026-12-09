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
  it('reads life, livestock and one-line headings', () => {
    const life = extractCoverage('Benefits Payable\n• Death benefit: sum assured paid to nominee\nExclusions\n• Suicide within 12 months')
    expect(life.covered).toEqual(['Death benefit: sum assured paid to nominee'])
    expect(life.notCovered).toEqual(['Suicide within 12 months'])
    const cattle = extractCoverage('Perils covered\n• Death due to accident or disease\nExclusions\n• Animals with no ear tag')
    expect(cattle.covered).toEqual(['Death due to accident or disease'])
    const inline = extractCoverage('Risks covered: drought and flood damage to the crop\nRisks not covered: war and nuclear risks')
    expect(inline.covered).toEqual(['drought and flood damage to the crop'])
    expect(inline.notCovered).toEqual(['war and nuclear risks'])
  })
})
