import { describe, expect, it } from 'vitest'
import { dateFrom, intakeByRules, mergeAiIntake, missingParts } from './claimIntake'

const TODAY = '2026-12-09' // a Wednesday

describe('claim intake by rules', () => {
  it('accident: type, date, who and where from one sentence', () => {
    const i = intakeByRules('My husband fell from the tractor on Monday in Tenali and broke his leg', TODAY)
    expect(i.incidentType).toBe('ACCIDENT')
    expect(i.incidentDate).toBe('2026-12-07')
    expect(i.affected).toBe('Husband')
    expect(i.location).toBe('Tenali')
    expect(missingParts(i)).toEqual([])
  })

  it('illness with hospital admission yesterday', () => {
    const i = intakeByRules('My son has dengue fever and was admitted yesterday at Area Hospital Guntur', TODAY)
    expect(i.incidentType).toBe('ILLNESS_HOSPITALISATION')
    expect(i.incidentDate).toBe('2026-12-08')
    expect(i.affected).toBe('Son')
    expect(i.location).toBe('Area Hospital Guntur')
  })

  it('animal death and crop loss name the animal or crop', () => {
    const cow = intakeByRules('Two of my cows died 3 days ago because of disease', TODAY)
    expect(cow.incidentType).toBe('LIVESTOCK_LOSS')
    expect(cow.incidentDate).toBe('2026-12-06')
    expect(cow.affected).toMatch(/cows/i)
    const crop = intakeByRules('Flood destroyed my paddy crop on 5 December', TODAY)
    expect(crop.incidentType).toBe('CROP_LOSS')
    expect(crop.incidentDate).toBe('2026-12-05')
    expect(crop.affected).toBe('Paddy crop')
  })

  it('death of a family member is not mistaken for an animal', () => {
    const i = intakeByRules('My father passed away on 01/12/2026', TODAY)
    expect(i.incidentType).toBe('DEATH_OF_EARNING_MEMBER')
    expect(i.incidentDate).toBe('2026-12-01')
    expect(i.affected).toBe('Father')
  })

  it('Telugu', () => {
    const i = intakeByRules('నిన్న నా భర్తకు ప్రమాదంలో గాయం అయింది', TODAY)
    expect(i.incidentType).toBe('ACCIDENT')
    expect(i.incidentDate).toBe('2026-12-08')
    expect(i.affected).toBe('Husband')
  })

  it('"last night" is yesterday', () => {
    expect(dateFrom('bitten by a snake last night', TODAY).date).toBe('2026-12-08')
  })

  it('never accepts a future date', () => {
    expect(dateFrom('on 25/12/2026', TODAY)).toEqual({})
    expect(dateFrom('on 31 December', TODAY).date).toBe('2025-12-31') // most recent past 31 Dec
  })

  it('leaves unclear parts for the AI', () => {
    const i = intakeByRules('Something bad happened to us', TODAY)
    expect(missingParts(i)).toEqual(['incidentType', 'incidentDate', 'affected', 'location'])
  })
})

describe('merging the AI suggestions', () => {
  const text = 'Our bullock was bitten by a snake near the canal last night'
  it('fills only what the rules missed, and only when grounded', () => {
    const rules = intakeByRules(text, TODAY)
    const merged = mergeAiIntake(
      text,
      rules,
      {
        incidentType: { value: 'LIVESTOCK_LOSS', quote: 'bullock was bitten by a snake' },
        location: { value: 'Near the canal', quote: 'near the canal' },
        incidentDate: { value: '2026-12-25', quote: 'last night' }, // future: rejected
        affected: { value: 'Bullock', quote: 'our buffalo' }, // quote not in the text: rejected
      },
      TODAY,
    )
    expect(merged.location).toBe('Near the canal')
    expect(merged.from.location).toBe('ai')
    expect(merged.incidentDate).toBe('2026-12-08') // from the rules ("last night"); the AI's future date is never used
    expect(merged.from.incidentDate).toBe('rules')
    expect(merged.affected).not.toBe('Bullock')
  })
  it('drops a "where" or "who" the person never said, even with a valid quote (seen 9 Dec)', () => {
    const t = 'Our house roof collapsed in the heavy rain yesterday'
    const merged = mergeAiIntake(t, intakeByRules(t, TODAY), { location: { value: 'village', quote: t } }, TODAY)
    expect(merged.location).toBeUndefined()
  })
  it('never overrides what the rules found', () => {
    const t = 'My husband broke his leg yesterday'
    const merged = mergeAiIntake(t, intakeByRules(t, TODAY), { incidentType: { value: 'ILLNESS_HOSPITALISATION', quote: 'broke his leg' } }, TODAY)
    expect(merged.incidentType).toBe('ACCIDENT')
    expect(merged.from.incidentType).toBe('rules')
  })
})
