import { describe, expect, it } from 'vitest'
import { checkCoverage } from '@/ai/coverageCheck'
import { chunkDocument } from '@/ai/rag'
import { coverageQuestion, policyTypeMismatch } from './claimCoverage'

const health = chunkDocument(`WHAT IS COVERED
1. In-patient hospitalisation for more than 24 hours, up to the sum insured.
WAITING PERIODS
1. Initial waiting period: 30 days from the policy start date for any illness. Accidents are covered from day one.
WHAT IS NOT COVERED (EXCLUSIONS)
1. Self-inflicted injury and injury under the influence of alcohol or drugs.`, 'Your policy document')
const livestock = chunkDocument(`WHAT IS COVERED
Death of the insured animal due to disease, accident, flood, cyclone, lightning or snake bite.
WHAT IS NOT COVERED
Death of an animal without its ear tag ("no tag, no claim").`, 'Your policy document')

describe('claim coverage check (C-2)', () => {
  it('says when a policy is the wrong kind for the incident', () => {
    expect(policyTypeMismatch('ACCIDENT', 'CROP', 'en')?.level).toBe('mismatch')
    expect(policyTypeMismatch('ACCIDENT', 'HEALTH', 'en')).toBeNull()
    expect(policyTypeMismatch('LIVESTOCK_LOSS', 'HEALTH', 'en')?.text).toContain('death of an animal')
  })
  it('accident and illness questions are decided by the rules from the policy text', () => {
    const accident = checkCoverage(coverageQuestion('ACCIDENT', 'My husband fell from the tractor and broke his leg'), health, 'en')!
    expect(accident.text).toContain('Accidents are covered from day one')
    const illness = checkCoverage(coverageQuestion('ILLNESS_HOSPITALISATION', ''), health, 'en')!
    expect(illness.text).toContain('30 days')
  })
  it('animal death uses the livestock rules even if the family did not say "died"', () => {
    const a = checkCoverage(coverageQuestion('LIVESTOCK_LOSS', 'Our bullock was bitten by a snake'), livestock, 'en')!
    expect(a.text).toContain('no tag, no claim')
  })
  it('the family\'s own words decide: something no policy covers is not turned into a covered event (seen 9 Dec)', () => {
    expect(checkCoverage(coverageQuestion('ILLNESS_HOSPITALISATION', 'Our house roof collapsed in the heavy rain yesterday'), health, 'en')).toBeNull()
    expect(coverageQuestion('ACCIDENT', '')).toContain('accident')
  })
  it('"cows died of disease" is an animal death, not an illness (seen 9 Dec)', () => {
    const a = checkCoverage(coverageQuestion('LIVESTOCK_LOSS', 'Two of my cows died 3 days ago because of disease'), livestock, 'en')!
    expect(a.text).toContain('death of an insured animal')
    expect(a.text).not.toContain('an illness')
    expect(a.text).toContain('no tag, no claim')
  })
})
