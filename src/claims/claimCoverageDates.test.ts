import { describe, expect, it, vi } from 'vitest'

const policy = {
  id: 'p1',
  insuranceType: 'HEALTH',
  startDate: '2025-01-01',
  expiryDate: '2026-01-01',
  hasDocument: false,
}
vi.mock('@/policies/PolicyService', () => ({ policyService: { get: async () => ({ ok: true, value: policy }) } }))
const askModel = vi.fn(async () => ({ text: 'Covered for hospital stays.', sources: [] }))
vi.mock('@/agent/policyAskClient', () => ({ askPolicyModel: askModel }))
vi.mock('@/ai/policySearch', () => ({ searchPolicy: async () => [], policyDocumentChunks: async () => [] }))

const { checkPolicyForIncident } = await import('./claimCoverage')

describe('claim check uses the policy dates', () => {
  it('rules out a policy that ended before it happened, without asking the AI', async () => {
    const finding = await checkPolicyForIncident('p1', 'ILLNESS_HOSPITALISATION', 'my son has dengue', 'en', '2026-12-08')
    expect(finding.level).toBe('mismatch')
    expect(finding.text).toContain('ended on 1 Jan 2026, before this happened')
    expect(askModel).not.toHaveBeenCalled()
  })
  it('still checks a policy that was in force on that day', async () => {
    const finding = await checkPolicyForIncident('p1', 'ILLNESS_HOSPITALISATION', 'my son has dengue', 'en', '2025-08-10')
    expect(finding.level).toBe('ai')
  })
})
