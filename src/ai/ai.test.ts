import { describe, expect, it } from 'vitest'
import { parsePolicyText } from './parsePolicy'
import { answerPolicyQuestion } from './policyFaq'
import type { PolicyDocument } from '@/policies/types'

const SAMPLE = `SAMPLE POLICY (DUMMY)
Insurer: Demo Grameen Insurance
Policy Number: DGI-2026-00123
Policyholder Name: Lakshmi Devi
Nominee Name: Ravi Kumar
Start Date: 01/04/2026
Expiry Date: 31-03-2027
Sum Insured: Rs. 2,00,000
Premium Amount: INR 436
Premium Frequency: Yearly`

describe('parsePolicyText', () => {
  it('reads labelled fields with Indian date and amount formats', () => {
    expect(parsePolicyText(SAMPLE)).toEqual({
      insurerName: 'Demo Grameen Insurance',
      policyNumber: 'DGI-2026-00123',
      policyholderName: 'Lakshmi Devi',
      nomineeName: 'Ravi Kumar',
      startDate: '2026-04-01',
      expiryDate: '2027-03-31',
      sumInsured: '200000',
      premiumAmount: '436',
      premiumFrequency: 'YEARLY',
    })
  })
  it('leaves out invalid or missing values', () => {
    expect(parsePolicyText('Expiry Date: 31/02/2027\nhello')).toEqual({})
  })
})

describe('answerPolicyQuestion', () => {
  const policy = { expiryDate: '2027-03-31', nomineeName: null } as PolicyDocument
  it('answers from saved fields and admits what it does not know', () => {
    expect(answerPolicyQuestion('When does it expire?', policy, null, 'en')).toContain('2027-03-31')
    expect(answerPolicyQuestion('Who is the nominee?', policy, null, 'en')).toContain("I don't know")
  })
  it('does not predict approval', () => {
    expect(answerPolicyQuestion('Will my claim be approved?', policy, null, 'en')).toContain('insurer')
  })
})

import { buildPolicyChunks, chunkText, rank } from './rag'

describe('rag', () => {
  it('chunks text into limited, overlapping passages', () => {
    const text = 'One sentence here. Two sentence here. Three sentence here. Four sentence here.'
    const chunks = chunkText(text, 'doc', 40)
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every((c) => c.text.length <= 60 && c.source === 'doc')).toBe(true)
    expect(chunks[1].text.startsWith('Two sentence here.')).toBe(true)
  })
  it('turns saved fields into labelled passages and skips empty ones', () => {
    const chunks = buildPolicyChunks({ nomineeName: 'Ravi Kumar', insurerName: null } as PolicyDocument, null)
    expect(chunks).toEqual([
      { source: 'Saved policy details', text: expect.stringContaining('nominee') },
    ])
  })
  it('ranks by similarity and drops weak matches', () => {
    const chunks = [{ source: 'a', text: 'A' }, { source: 'b', text: 'B' }, { source: 'c', text: 'C' }]
    const result = rank([1, 0], [[0.2, 0.98], [0.99, 0.1], [0.6, 0.8]], chunks)
    expect(result.map((m) => m.source)).toEqual(['b', 'c'])
  })
})
