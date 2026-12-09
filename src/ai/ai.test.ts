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

describe('parsePolicyText insurer from letterhead', () => {
  it('finds LIC without an Insurer label', () => {
    const r = parsePolicyText('LIFE INSURANCE CORPORATION OF INDIA\nPolicy No: 778899\nName of the Life Assured: Ravi Kumar\nSum Assured: Rs 5,00,000')
    expect(r.insurerName).toBe('Life Insurance Corporation of India (LIC)')
    expect(r.policyholderName).toBe('Ravi Kumar')
  })
  it('uses a "... Insurance Co. Ltd." heading for unknown insurers', () => {
    expect(parsePolicyText('Bharat Jeevan Suraksha Life Insurance Co. Ltd. (sample)\nPolicy Number: X1').insurerName).toBe(
      'Bharat Jeevan Suraksha Life Insurance Co. Ltd.',
    )
  })
  it('keeps a labelled insurer over a guess', () => {
    expect(parsePolicyText('Insurer: Star Health\nLIC mentioned here').insurerName).toBe('Star Health')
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

import { buildPolicyChunks, chunkDocument, chunkText, rank } from './rag'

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

describe('rank diversity', () => {
  it('keeps at most two results per source so other sources can appear', () => {
    const chunks = [
      { source: 'Saved policy details', text: 'a' },
      { source: 'Saved policy details', text: 'b' },
      { source: 'Saved policy details', text: 'c' },
      { source: 'Your policy document', text: 'd' },
    ]
    const result = rank([1, 0], [[0.99, 0], [0.98, 0], [0.97, 0], [0.5, 0]], chunks)
    expect(result.map((m) => m.text)).toEqual(['a', 'b', 'd'])
  })
})

describe('chunkDocument', () => {
  it('turns labelled lines into matchable sentences but shows the original line', () => {
    const chunks = chunkDocument('SAMPLE POLICY\nNominee Name: Ravi Kumar\nPremium Amount: Rs. 436\n', 'doc')
    expect(chunks[1]).toEqual({
      source: 'doc',
      text: 'Nominee Name: Ravi Kumar',
      embedText: 'The nominee name is Ravi Kumar. This is the person who receives the money if the insured person dies.',
    })
    expect(chunks[2].embedText).toContain('amount paid for the insurance')
    expect(chunks[0]).toEqual({ source: 'doc', text: 'SAMPLE POLICY' })
  })
  it('does not split sentences after Rs.', () => {
    expect(chunkText('Premium is Rs. 436 per year. Pay on time.', 'd', 20).map((c) => c.text)[0]).toBe('Premium is Rs. 436 per year.')
  })
})

describe('keyword answers about money', () => {
  const policy = { premiumAmount: 436, sumInsured: 200000 } as PolicyDocument
  it('treats "how much do I pay" as the premium', () => {
    expect(answerPolicyQuestion('How much do I pay every year?', policy, null, 'en')).toContain('436')
  })
  it('still answers the sum insured', () => {
    expect(answerPolicyQuestion('How much is the sum insured?', policy, null, 'en')).toContain('200000')
  })
})

describe('policyholder questions', () => {
  const policy = { policyholderName: 'Anita Devi', nomineeName: 'Suresh Kumar' } as PolicyDocument
  it('answers who the policyholder is from the saved name', () => {
    for (const q of ['who is policyholder ?', 'Who is the policy holder', 'who is the insured person', 'whose policy is this'])
      expect(answerPolicyQuestion(q, policy, null, 'en')).toBe('Policyholder: Anita Devi')
  })
  it('does not confuse the policyholder with the nominee', () => {
    expect(answerPolicyQuestion('who is the nominee', policy, null, 'en')).toBe('Nominee: Suresh Kumar')
  })
})

import { isSectionHeading } from './rag'

describe('policy document sections', () => {
  const doc = `SAMPLE POLICY
Nominee Name: Ravi Kumar
WHAT IS COVERED
In-patient hospitalisation for more than 24 hours.
WAITING PERIODS
Initial waiting period: 30 days for any illness. Accidents are covered from day one.
WHAT IS NOT COVERED (EXCLUSIONS)
Cosmetic or beauty treatment.
Section 7: How to claim
Inform the insurer within 24 hours.`
  const chunks = chunkDocument(doc, 'Your policy document')
  const find = (text: string) => chunks.find((c) => c.text.includes(text))!

  it('knows which section each line sits under', () => {
    expect(find('In-patient').source).toBe('Your policy document · WHAT IS COVERED')
    expect(find('Accidents are covered').source).toBe('Your policy document · WAITING PERIODS')
    expect(find('Cosmetic').source).toBe('Your policy document · WHAT IS NOT COVERED (EXCLUSIONS)')
    expect(find('Inform the insurer').source).toBe('Your policy document · Section 7: How to claim')
    expect(find('Cosmetic').embedText).toContain('NOT COVERED')
  })
  it('keeps text before the first heading as before', () => {
    expect(find('Nominee Name').source).toBe('Your policy document')
    expect(find('SAMPLE POLICY').source).toBe('Your policy document')
  })
  it('does not treat ordinary lines as headings', () => {
    expect(isSectionHeading('SAMPLE POLICY')).toBe(false)
    expect(isSectionHeading('Cosmetic or beauty treatment.')).toBe(false)
    expect(isSectionHeading('Policy Number: SH-2026-0042')).toBe(false)
  })
})
