import { describe, expect, it } from 'vitest'
import { answerByRules, claimContextLines, type ClaimContext } from './claimHelper'

const T = (en: string) => ({ en, te: en })
const ctx: ClaimContext = {
  incidentType: 'ACCIDENT', incidentDate: '2026-12-07', incidentLocation: 'Tenali', affected: 'Husband',
  description: 'My husband fell from the tractor and broke his leg', policyLabel: 'Health insurance · Sample Grameen',
  checklist: [
    { id: 'a', documentType: 'Discharge summary', status: 'MISSING' },
    { id: 'b', documentType: 'Hospital bills', status: 'AVAILABLE' },
    { id: 'c', documentType: 'Accident report', status: 'TO_BE_COLLECTED' },
  ],
  documents: [{ checklistItemId: 'b' }],
  report: {
    overall: 'AMBER', headline: T('Almost ready: 2 things to fix'),
    checks: [{ id: 'name', level: 'AMBER', title: T('Name differs on Aadhaar'), detail: T('Aadhaar says Ramesh K, policy says K Ramesh.'), action: T('Get a name-confirmation letter from the bank') }],
    deadline: { text: T('Inform the insurer within 24 hours; submit within 30 days of discharge'), basis: 'TYPICAL' },
    disclaimer: T('Only the insurer decides.'),
  },
}

describe('claim helper rules (C-5)', () => {
  it('documents still needed', () => {
    const a = answerByRules('What documents do I still need?', ctx, 'en')!
    expect(a.level).toBe('rules')
    expect(a.text).toContain('Discharge summary')
    expect(a.text).toContain('Accident report')
    expect(a.text).not.toContain('Hospital bills') // uploaded
  })
  it('deadline, with "confirm with the insurer" when it is only the usual limit', () => {
    expect(answerByRules('What is the deadline?', ctx, 'en')!.text).toMatch(/30 days[\s\S]*confirm it with the insurer/)
  })
  it('where to get a named document', () => {
    expect(answerByRules('Where do I get the accident report?', ctx, 'en')!.text).toContain('police station')
  })
  it('explains a readiness item', () => {
    expect(answerByRules('Explain: Name differs on Aadhaar', ctx, 'en')!.text).toContain('name-confirmation letter')
  })
  it('never promises payment', () => {
    expect(answerByRules('Will my claim be approved?', ctx, 'en')!.text).toContain('Only the insurer decides')
  })
  it('leaves other questions for the AI', () => {
    expect(answerByRules('Does the policy pay for physiotherapy after the fracture?', ctx, 'en')).toBeNull()
  })
  it('gives the AI the claim details as context', () => {
    const lines = claimContextLines(ctx).join('\n')
    expect(lines).toContain('Tenali')
    expect(lines).toContain('Discharge summary (missing)')
    expect(lines).toContain('Hospital bills (have it, uploaded)')
    expect(lines).toContain('Deadline:')
  })
})
