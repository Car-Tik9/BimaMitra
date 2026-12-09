import { describe, expect, it } from 'vitest'
import type { ClaimHealthReport } from '@/claims/ClaimService'
import { allDone, nextSteps } from './nextSteps'

const T = (en: string) => ({ en, te: en })
const report: ClaimHealthReport = {
  overall: 'RED',
  headline: T('Fix these first'),
  checks: [
    { id: 'name', level: 'RED', title: T('Name does not match the policy'), detail: T('…'), action: T('Get a name-correction letter from the bank') },
    { id: 'expiry', level: 'GREEN', title: T('Policy active'), detail: T('…'), action: null },
    { id: 'late', level: 'AMBER', title: T('Claim is getting late'), detail: T('…'), action: T('Inform the insurer today') },
  ],
  deadline: { text: T('Submit within 30 days of discharge (by 8 Jan 2027)'), basis: 'TYPICAL' },
  disclaimer: T('Only the insurer decides.'),
}
const checklist = [
  { id: 'a', documentType: 'Discharge summary', status: 'MISSING' },
  { id: 'b', documentType: 'Hospital bills', status: 'AVAILABLE' },
  { id: 'c', documentType: 'Identity proof', status: 'AVAILABLE' },
  { id: 'd', documentType: 'Vehicle RC copy', status: 'NOT_APPLICABLE' },
]

describe('what to do next (C-3)', () => {
  it('ranks red fixes, then the deadline, documents to get and amber fixes, then uploads', () => {
    const steps = nextSteps(report, checklist, [{ checklistItemId: 'c' }], 'en')
    expect(steps.map((s) => s.urgency)).toEqual(['urgent', 'soon', 'soon', 'soon', 'later'])
    expect(steps[0].text).toContain('name-correction')
    expect(steps[1].id).toBe('deadline')
    expect(steps.map((s) => s.text)).toContain('Get the Discharge summary')
    expect(steps.at(-1)!.text).toBe('Upload a photo of the Hospital bills')
    expect(steps.some((s) => s.text.includes('Identity proof'))).toBe(false) // already uploaded
    expect(steps.some((s) => s.text.includes('Vehicle'))).toBe(false) // not needed
  })
  it('knows when only the deadline is left', () => {
    const done = nextSteps({ ...report, checks: [] }, [{ id: 'x', documentType: 'Bills', status: 'AVAILABLE' }], [{ checklistItemId: 'x' }], 'en')
    expect(allDone(done)).toBe(true)
  })
})
