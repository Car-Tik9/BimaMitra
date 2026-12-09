import { describe, expect, it } from 'vitest'
import type { PolicyDocument } from '@/policies/types'
import { describePolicy, namedPolicies, pickPolicies, policyLabel } from './policyChat'

const base: PolicyDocument = {
  id: 'p1', insuranceType: 'HEALTH', status: 'CONFIRMED', inputMethod: 'MANUAL', insurerName: 'Star Health Insurance',
  policyNumber: 'SH-2026-0042', policyholderName: 'Anita Devi', startDate: '2026-01-01', expiryDate: '2026-12-31',
  sumInsured: 500000, premiumAmount: 12000, premiumFrequency: 'YEARLY', nomineeName: 'Ravi Kumar', categoryDetails: {},
  fieldSources: {}, hasDocument: false, originalFilename: null, mimeType: null, fileSize: null, processingStatus: null,
  createdAt: '', updatedAt: '', uploadedAt: null,
}
const life: PolicyDocument = { ...base, id: 'p2', insuranceType: 'LIFE', insurerName: 'LIC of India', policyNumber: 'LIC778899', nomineeName: null }
const crop: PolicyDocument = { ...base, id: 'p3', insuranceType: 'CROP', insurerName: 'Agriculture Insurance Company', policyNumber: null }
const all = [base, life, crop]

describe('namedPolicies', () => {
  it('is empty when the question does not say which policy', () => {
    expect(namedPolicies('how do I claim?', all)).toEqual([])
  })
  it('returns the policy the question names', () => {
    expect(namedPolicies('how do I claim on my life policy?', all)).toEqual([life])
  })
})

describe('pickPolicies', () => {
  it('uses all policies when the question names none', () => {
    expect(pickPolicies('when does it expire?', all)).toEqual(all)
  })
  it('narrows by insurance type', () => {
    expect(pickPolicies('what is covered in my health policy', all)).toEqual([base])
    expect(pickPolicies('who is the nominee of my life insurance', all)).toEqual([life])
    expect(pickPolicies('my paddy crop cover', all)).toEqual([crop])
  })
  it('narrows by insurer name, ignoring generic words', () => {
    expect(pickPolicies('claim steps for LIC', all)).toEqual([life])
    expect(pickPolicies('star premium', all)).toEqual([base])
    expect(pickPolicies('insurance company details', all)).toEqual(all)
  })
  it('narrows by policy number', () => {
    expect(pickPolicies('expiry of sh 2026 0042', all)).toEqual([base])
  })
  it('falls back to all when no policy has the type asked about', () => {
    expect(pickPolicies('my vehicle insurance', all)).toEqual(all)
  })
})

describe('describePolicy / policyLabel', () => {
  it('lists only saved facts', () => {
    const lines = describePolicy({ ...base, premiumAmount: null, nomineeName: null }, 'en', '2026-06-01')
    expect(lines.join('\n')).toContain('Active')
    expect(lines.join('\n')).toContain('₹5,00,000')
    expect(lines.join('\n')).not.toContain('Premium')
    expect(lines.join('\n')).not.toContain('Nominee')
  })
  it('marks an expired policy', () => {
    expect(describePolicy(base, 'en', '2027-02-01')[0]).toContain('Expired')
  })
  it('labels by type and insurer in both languages', () => {
    expect(policyLabel(base, 'en')).toBe('Health insurance · Star Health Insurance')
    expect(policyLabel(base, 'te')).toContain('ఆరోగ్య బీమా')
  })
})

import { answeredNothing, expandForSearch } from './policyChat'

describe('everyday health questions', () => {
  const health = { id: 'h', insuranceType: 'HEALTH', insurerName: 'Sample Grameen Health Insurance (SAMPLE)' } as PolicyDocument
  const crop = { id: 'c', insuranceType: 'CROP', insurerName: 'PMFBY – Sample General Insurance (SAMPLE)' } as PolicyDocument
  const life = { id: 'l', insuranceType: 'LIFE', insurerName: 'PMJJBY – Sample Bank (SAMPLE)' } as PolicyDocument

  it('sends injury and illness questions to health policies only', () => {
    expect(pickPolicies('what insurance can i get for leg fracture', [crop, health, life]).map((p) => p.id)).toEqual(['h'])
    expect(pickPolicies('my son is sick with fever, is it covered?', [crop, health]).map((p) => p.id)).toEqual(['h'])
    expect(pickPolicies('my husband died, what do I do', [crop, health, life]).map((p) => p.id)).toEqual(['l'])
  })

  it('adds the words a policy uses, so search finds "Accidents are covered"', () => {
    expect(expandForSearch('leg fracture')).toContain('accident')
    expect(expandForSearch('leg fracture')).toContain('hospitalisation')
    expect(expandForSearch('who is the nominee')).toBe('who is the nominee')
  })

  it('treats the model saying "not found" as no answer', () => {
    const notFound = { direct: null, matches: [{}], written: { text: 'I could not find this in your policy. Please ask the insurer.' } }
    const found = { direct: null, matches: [], written: { text: 'Accidents are covered from day one [1].' } }
    expect(answeredNothing(notFound)).toBe(true)
    expect(answeredNothing(found)).toBe(false)
    expect(answeredNothing({ direct: 'Nominee: Ravi Kumar', matches: [], written: null })).toBe(false)
  })
})
