import { describe, expect, it } from 'vitest'
import type { PolicyDocument } from '@/policies/types'
import { deathAnswer } from './deathAnswer'

const life = { insuranceType: 'LIFE', policyholderName: 'Anita Devi', sumInsured: 200000, nomineeName: 'Suresh Kumar' } as PolicyDocument

describe('death answer from saved details', () => {
  it('says whose death it pays for, how much and to whom', () => {
    const a = deathAnswer(life, 'en')!
    expect(a.text).toContain('pays when the insured person dies')
    expect(a.text).toContain('in the name of Anita Devi and pays ₹2,00,000 to the nominee, Suresh Kumar')
    expect(a.text).toContain('If he or she was not insured under this policy, it does not pay')
    expect(a.sources[0].text).toBe('Policyholder: Anita Devi · Sum insured: ₹2,00,000 · Nominee: Suresh Kumar')
  })
  it('accident policies pay only for accidental death and need the FIR', () => {
    const a = deathAnswer({ ...life, insuranceType: 'OTHER' }, 'en')!
    expect(a.text).toContain('dies in an accident')
    expect(a.text).toContain('FIR and post-mortem report')
  })
  it('other kinds of policy give no death answer', () => {
    expect(deathAnswer({ ...life, insuranceType: 'HEALTH' }, 'en')).toBeNull()
  })
})
