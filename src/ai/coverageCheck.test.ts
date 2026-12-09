import { describe, expect, it } from 'vitest'
import { checkCoverage, detectEvent, eventPolicyTypes } from './coverageCheck'
import { chunkDocument } from './rag'

// The sample health and livestock policies used in the demo data (9 Dec 2026).
const HEALTH = `SAMPLE - NOT A REAL POLICY
Insurer: Sample Grameen Health Insurance (SAMPLE)
WHAT IS COVERED
1. In-patient hospitalisation for more than 24 hours, up to the sum insured.
2. Room rent up to Rs. 3,000 per day.
WAITING PERIODS
1. Initial waiting period: 30 days from the policy start date for any illness. Accidents are covered from day one.
2. Specific diseases such as cataract, hernia, kidney stones and joint replacement: 2 years.
WHAT IS NOT COVERED (EXCLUSIONS)
1. Cosmetic or beauty treatment.
2. Self-inflicted injury and injury under the influence of alcohol or drugs.
3. Dental treatment unless it needs hospitalisation after an accident.
4. Spectacles, contact lenses and hearing aids.`

const LIVESTOCK = `WHAT IS COVERED
Death of the insured animal due to disease, accident, flood, cyclone, lightning or snake bite.
WHAT IS NOT COVERED
1. Death of an animal without its ear tag ("no tag, no claim").
2. Theft or clandestine sale of the animal.`

const health = chunkDocument(HEALTH, 'Your policy document')
const livestock = chunkDocument(LIVESTOCK, 'Your policy document')

describe('coverage check from the policy text', () => {
  it('leg fracture: covered through hospitalisation, accidents from day one, alcohol exclusion shown', () => {
    const a = checkCoverage('what insurance can i get for leg fracture', health, 'en')!
    expect(a.verdict).toBe('conditional')
    expect(a.text).toMatch(/^Yes/)
    expect(a.text).toContain('In-patient hospitalisation')
    expect(a.text).toContain('Accidents are covered from day one')
    expect(a.text).toContain('alcohol')
    expect(a.sources.length).toBeGreaterThanOrEqual(2)
  })

  it('illness: covered, with the 30-day waiting period', () => {
    const a = checkCoverage('my son has dengue fever, will it pay?', health, 'en')!
    expect(a.text).toMatch(/^Yes/)
    expect(a.text).toContain('30 days')
  })

  it('cataract operation: covered with the 2-year waiting period', () => {
    const a = checkCoverage('is cataract operation covered?', health, 'en')!
    expect(a.text).toContain('2 years')
  })

  it('cosmetic, spectacles: excluded, quoting the exclusion', () => {
    expect(checkCoverage('is cosmetic surgery covered?', health, 'en')!.verdict).toBe('excluded')
    const glasses = checkCoverage('will it pay for my spectacles?', health, 'en')!
    expect(glasses.verdict).toBe('excluded')
    expect(glasses.text).toContain('Spectacles, contact lenses')
  })

  it('cow died: covered, with "no tag, no claim" as a condition', () => {
    const a = checkCoverage('my cow died yesterday, what will I get?', livestock, 'en')!
    expect(a.text).toMatch(/^Yes/)
    expect(a.text).toContain('no tag, no claim')
  })

  it('answers in Telugu', () => {
    expect(checkCoverage('ప్రమాదంలో కాలు విరిగింది', health, 'te')!.text).toMatch(/^అవును/)
  })

  it('leaves other questions to the AI', () => {
    expect(detectEvent('who is the nominee?')).toBeNull()
    expect(checkCoverage('when does it expire?', health, 'en')).toBeNull()
    expect(checkCoverage('leg fracture', chunkDocument('no sections here at all', 'doc'), 'en')).toBeNull()
  })
})

describe('mistakes seen on 9 Dec', () => {
  it('dengue is a health question, not a livestock one, and shows only the general waiting period', () => {
    expect(eventPolicyTypes('my son has dengue')).toEqual(['HEALTH'])
    const a = checkCoverage('my son has dengue', health, 'en')!
    expect(a.text).toMatch(/^Yes/)
    expect(a.text).toContain('30 days')
    expect(a.text).not.toContain('cataract')
    expect(a.text).not.toContain('Cosmetic')
    expect(a.text).not.toContain('Spectacles')
  })
  it('spectacles quotes only the spectacles sentence, not dental', () => {
    const a = checkCoverage('will it pay for my spectacles?', health, 'en')!
    expect(a.verdict).toBe('excluded')
    expect(a.text).toContain('Spectacles, contact lenses and hearing aids')
    expect(a.text).not.toContain('Dental')
  })
  it('leg fracture quotes single sentences', () => {
    const a = checkCoverage('leg fracture', health, 'en')!
    expect(a.text).not.toContain('Room rent')
    expect(a.text).toContain('Accidents are covered from day one')
    expect(a.text).not.toContain('Cosmetic')
  })
  it('animal death is a livestock question', () => {
    expect(eventPolicyTypes('my cow died')).toEqual(['LIVESTOCK'])
  })
})

describe('a death in the family (seen on 9 Dec: "my father died after falling" asked about health policies)', () => {
  it('goes to life and personal-accident policies, not health', () => {
    expect(detectEvent('my father died after falling through a cliff, i need money')?.id).toBe('death')
    expect(eventPolicyTypes('my husband passed away last week')).toEqual(['LIFE', 'OTHER'])
  })
  it('animal deaths and plain injuries are unchanged', () => {
    expect(detectEvent('our cow died yesterday')?.id).toBe('animal-death')
    expect(detectEvent('my husband fell from the tractor and broke his leg')?.id).toBe('injury')
  })
})

// The bullet layout of sample-policies/Health_Arogya_Raksha_Policy.pdf, with lines wrapped as in the PDF.
const BULLETED = `WHAT IS COVERED
- Hospital stay of 24 hours or more for an illness or injury, including room rent up to Rs 3,000 per day.
- Injuries from an accident, including fractures, broken bones and burns, from the first
  day of the policy.
- Surgery and operations done in hospital, including doctor, surgeon and operation theatre charges.
WAITING PERIODS
- Illnesses are covered only after 30 days from the policy start date. Accidents are covered from the first day.
- Cataract, hernia, piles and knee replacement are covered only after 2 years.
WHAT IS NOT COVERED (EXCLUSIONS)
- Cosmetic or plastic surgery that is not needed because of an accident.
- Spectacles, contact lenses and hearing aids.
- Dental treatment, unless it is needed because of an accident and the person is admitted
  to hospital.
- Injury from self-harm or a suicide attempt.`
const bulleted = chunkDocument(BULLETED, 'Your policy document')

describe('bullet lists and exceptions (seen on 9 Dec with the sample health policy)', () => {
  it('quotes one bullet, not two run together', () => {
    const a = checkCoverage('Can I get new spectacles', bulleted, 'en')!
    expect(a.verdict).toBe('excluded')
    expect(a.sources[0].text).toBe('Spectacles, contact lenses and hearing aids.')
    const op = checkCoverage('I need an operation', bulleted, 'en')!
    expect(op.sources.map((s) => s.text)).toContain('Surgery and operations done in hospital, including doctor, surgeon and operation theatre charges.')
    expect(op.sources.every((s) => !/ - /.test(s.text))).toBe(true)
  })
  it('an exclusion with "unless" is a maybe, with the exception quoted', () => {
    const a = checkCoverage('tooth broken', bulleted, 'en')!
    expect(a.verdict).toBe('conditional')
    expect(a.text).toMatch(/^Maybe\. Your policy usually does not pay for dental treatment, but it has an exception/)
    expect(a.text).toContain('unless it is needed because of an accident')
  })
  it('a plain exclusion is still a clear no', () => {
    expect(checkCoverage('cosmetic surgery for my face', bulleted, 'en')!.verdict).toBe('excluded')
  })
  it('the answer can be in Hindi', () => {
    expect(checkCoverage('tooth broken', bulleted, 'hi')!.text).toMatch(/^शायद।/)
  })
})

describe('quotes the line that matches what happened', () => {
  it('"died of disease" quotes the disease line', () => {
    const text = `Perils covered
- Death of the animal due to accident, fire, lightning, flood or cyclone
- Death due to disease, including foot and mouth disease and haemorrhagic septicaemia
Exclusions
- Death within 15 days of the policy start date`
    const a = checkCoverage('our buffalo died of disease my cow died', chunkDocument(text, 'Your policy document'), 'en')!
    expect(a.sources[0].text).toContain('Death due to disease')
  })
})
