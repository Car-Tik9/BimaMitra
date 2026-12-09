import { describe, expect, it } from 'vitest'
import { compareNames, evaluateClaimHealth, type HealthCheckInput } from '../src/modules/claims/claim.health.js'

const base: HealthCheckInput = {
  today: '2026-12-08',
  incidentType: 'ILLNESS_HOSPITALISATION',
  incidentDate: '2026-12-08',
  claimantName: 'Ramesh Kumar',
  policy: {
    insuranceType: 'HEALTH',
    status: 'CONFIRMED',
    lifecycleStatus: 'ACTIVE',
    policyholderName: 'Ramesh Kumar',
    nomineeName: 'Sita Kumar',
    startDate: '2022-01-01',
    expiryDate: '2027-01-01',
  },
  checklist: [
    { documentType: 'Policy document', status: 'AVAILABLE', hasUpload: false },
    { documentType: 'Identity proof', status: 'TO_BE_COLLECTED', hasUpload: true },
    { documentType: 'Hospital bills', status: 'AVAILABLE', hasUpload: false },
  ],
}
const run = (patch: Partial<HealthCheckInput> = {}, policy: Partial<NonNullable<HealthCheckInput['policy']>> = {}) =>
  evaluateClaimHealth({ ...base, ...patch, policy: base.policy ? { ...base.policy, ...policy } : null, ...(patch.policy === null ? { policy: null } : {}) })
const find = (r: ReturnType<typeof run>, id: string) => r.checks.find((c) => c.id === id)

describe('compareNames', () => {
  it('handles order, titles, initials and typos', () => {
    expect(compareNames('Ramesh Kumar', 'KUMAR RAMESH')).toBe('same')
    expect(compareNames('Ramesh Kumar', 'Shri Ramesh Kumar')).toBe('same')
    expect(compareNames('Ramesh Kumar', 'R Kumar')).toBe('close')
    expect(compareNames('Ramesh Kumar', 'Rameshh Kumar')).toBe('close')
    expect(compareNames('Ramesh Kumar', 'Suresh Reddy')).toBe('different')
  })
})

describe('claim health check', () => {
  it('is GREEN when everything lines up', () => {
    const r = run()
    expect(r.overall).toBe('GREEN')
  })

  it('is RED when the incident is after expiry', () => {
    const r = run({}, { expiryDate: '2026-06-01' })
    expect(r.overall).toBe('RED')
    expect(find(r, 'policy-active')?.level).toBe('RED')
  })

  it('is RED when the incident is before the start date', () => {
    expect(find(run({ incidentDate: '2026-12-07' }, { startDate: '2026-12-08', expiryDate: '2027-12-08' }), 'policy-active')?.level).toBe('RED')
  })

  it('is RED for an inactive policy', () => {
    expect(find(run({}, { lifecycleStatus: 'CANCELLED' }), 'policy-active')?.level).toBe('RED')
  })

  it('flags the 30 day health waiting period for illness but not accidents', () => {
    const p = { startDate: '2026-11-20' }
    expect(find(run({}, p), 'waiting-period')?.level).toBe('RED')
    expect(find(run({ incidentType: 'ACCIDENT' }, p), 'waiting-period')).toBeUndefined()
  })

  it('warns when a health policy is under 2 years old', () => {
    expect(find(run({}, { startDate: '2025-06-01' }), 'waiting-period')?.level).toBe('AMBER')
  })

  it('flags name mismatches by severity', () => {
    expect(find(run({ claimantName: 'R Kumar' }), 'name-match')?.level).toBe('AMBER')
    expect(find(run({ claimantName: 'Suresh Reddy' }), 'name-match')?.level).toBe('AMBER')
  })

  it('checks the nominee for death claims', () => {
    const death = {
      incidentType: 'DEATH_OF_EARNING_MEMBER' as const,
      claimantName: 'Sita Kumar',
      checklist: [],
    }
    expect(find(run(death, { insuranceType: 'LIFE' }), 'name-match')?.level).toBe('GREEN')
    expect(find(run({ ...death, claimantName: 'Mohan Das' }, { insuranceType: 'LIFE' }), 'name-match')?.level).toBe('RED')
  })

  it('applies the 72 hour crop rule as an official deadline', () => {
    const crop = { incidentType: 'CROP_LOSS' as const }
    const p = { insuranceType: 'CROP' as const }
    expect(find(run({ ...crop, incidentDate: '2026-12-06' }, p), 'deadline')?.level).toBe('AMBER')
    expect(find(run({ ...crop, incidentDate: '2026-12-01' }, p), 'deadline')?.level).toBe('RED')
    expect(run({ ...crop, incidentDate: '2026-12-01' }, p).deadline?.basis).toBe('OFFICIAL')
  })

  it('treats a late health report as a softer warning because the rule is typical, not official', () => {
    expect(find(run({ incidentDate: '2026-11-25' }), 'deadline')?.level).toBe('AMBER')
  })

  it('separates missing key documents (RED) from other documents (AMBER)', () => {
    const miss = (documentType: string) => ({ documentType, status: 'MISSING', hasUpload: false })
    expect(find(run({ checklist: [miss('Bank account details')] }), 'documents')?.level).toBe('RED')
    expect(find(run({ checklist: [miss('Discharge summary')] }), 'documents')?.level).toBe('AMBER')
  })

  it('flags a policy of the wrong type, a missing date and a future date', () => {
    expect(find(run({ incidentType: 'CROP_LOSS' }), 'cover-type')?.level).toBe('RED')
    expect(find(run({ incidentDate: null }), 'incident-date')?.level).toBe('AMBER')
    expect(find(run({ incidentDate: '2027-01-01' }), 'incident-date')?.level).toBe('RED')
  })

  it('asks for a policy when none is linked, and sorts worst first', () => {
    const r = run({ policy: null })
    expect(find(r, 'policy-linked')?.level).toBe('AMBER')
    const bad = run({ claimantName: 'Suresh Reddy' }, { expiryDate: '2026-06-01' })
    expect(bad.checks[0].level).toBe('RED')
  })

  it('never says the claim will be approved', () => {
    const text = JSON.stringify(run())
    expect(text).not.toMatch(/will be (approved|paid)|guarantee/i)
  })
})
