import { describe, expect, it } from 'vitest'
import { matchSchemes, type SchemeProfile } from './governmentSchemes'

const base: SchemeProfile = { state: 'other', rationCard: 'unsure', senior: false, adultAge: 'other', bankAccount: false }
const ids = (p: Partial<SchemeProfile>) => matchSchemes({ ...base, ...p }).map((m) => m.scheme.id)

describe('matchSchemes', () => {
  it('always offers the PM-JAY eligibility check', () => {
    expect(ids({})).toEqual(['pmjay'])
  })
  it('a 70+ member gets Vay Vandana first, marked likely', () => {
    const m = matchSchemes({ ...base, senior: true })
    expect(m[0].scheme.id).toBe('vayvandana')
    expect(m[0].fit).toBe('likely')
  })
  it('Telangana with a white card is likely for Aarogyasri; without it only "check"', () => {
    expect(matchSchemes({ ...base, state: 'TS', rationCard: 'white' })[0]).toMatchObject({ fit: 'likely' })
    const m = matchSchemes({ ...base, state: 'TS', rationCard: 'other' }).find((x) => x.scheme.id === 'aarogyasri-ts')
    expect(m?.fit).toBe('check')
  })
  it('does not show the Telangana scheme to an Andhra family or vice versa', () => {
    expect(ids({ state: 'AP' })).toContain('aarogyasri-ap')
    expect(ids({ state: 'AP' })).not.toContain('aarogyasri-ts')
    expect(ids({ state: 'TS' })).not.toContain('aarogyasri-ap')
  })
  it('life and accident cover need a bank account and the right age', () => {
    expect(ids({ bankAccount: true, adultAge: '18-50' })).toEqual(['pmjay', 'pmsby', 'pmjjby'])
    expect(ids({ bankAccount: true, adultAge: '51-70' })).toEqual(['pmjay', 'pmsby'])
    expect(ids({ bankAccount: false, adultAge: '18-50' })).toEqual(['pmjay'])
    expect(ids({ bankAccount: true, adultAge: 'other' })).toEqual(['pmjay'])
  })
  it('lists health schemes before protection schemes', () => {
    const groups = matchSchemes({ ...base, state: 'TS', rationCard: 'white', bankAccount: true, adultAge: '18-50' }).map((m) => m.scheme.group)
    expect(groups.indexOf('protection')).toBeGreaterThan(groups.lastIndexOf('health'))
  })
})
