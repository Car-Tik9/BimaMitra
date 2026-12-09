import { describe, expect, it } from 'vitest'
import { periodText, policyPeriod } from './policyDates'

describe('is the policy in force?', () => {
  const policy = { startDate: '2025-01-01', expiryDate: '2026-01-01' }
  it('ended, active and not started', () => {
    expect(policyPeriod(policy, '2026-12-09')).toBe('ended')
    expect(policyPeriod(policy, '2025-06-01')).toBe('active')
    expect(policyPeriod(policy, '2026-01-01')).toBe('active') // last day still counts
    expect(policyPeriod(policy, '2024-12-31')).toBe('not-started')
  })
  it('unknown dates are never ruled out', () => {
    expect(policyPeriod({ startDate: null, expiryDate: null }, '2026-12-09')).toBe('active')
  })
  it('says why in plain words', () => {
    expect(periodText(policy, 'ended', 'en')).toBe('This policy ended on 1 Jan 2026, so it does not pay for something that happens now. Renew it to be covered again.')
    expect(periodText(policy, 'ended', 'en', false)).toContain('before this happened')
  })
})
