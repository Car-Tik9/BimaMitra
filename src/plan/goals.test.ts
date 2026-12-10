import { describe, expect, it } from 'vitest'
import { buildLifePlan } from '@engine/buildLifePlan.ts'
import { applyFields } from '@engine/evidence.ts'
import type { Profile } from '@engine/contracts.ts'
import { addMonths, buildCalendar, detectGoal, isSmallFarmer, monthsBetween, newGoal, pick, planGoal, toIcs } from './goals'

const today = new Date(2026, 11, 10) // 10 Dec 2026
const EMPTY: Profile = { householdId: 't', facts: {}, enrolled: [] }
const farmer = applyFields(EMPTY, { age: 45, occupation: 'farmer', landAcres: 3, bankAccount: true, rationCard: 'AAY_BPL', taxPayer: false }, 'SELF')
const facts = { age: 45, occupation: 'farmer' as const, landAcres: 3, bankAccount: true }
const lifePlan = buildLifePlan(farmer)

describe('dates', () => {
  it('adds and counts months', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-12', -12)).toBe('2025-12')
    expect(monthsBetween('2026-12', '2027-12')).toBe(12)
    expect(monthsBetween('2026-12', '2026-12')).toBe(1)
  })
})

describe('goals from what people say', () => {
  it('finds the goal in English, Telugu and Hindi', () => {
    expect(detectGoal('I want to buy a tractor next year')).toBe('tractor')
    expect(detectGoal('వచ్చే ఏడాది ట్రాక్టర్ కొనాలి')).toBe('tractor')
    expect(detectGoal('मुझे ट्रैक्टर खरीदना है')).toBe('tractor')
    expect(detectGoal('I want drip irrigation for my chilli field')).toBe('drip')
    expect(detectGoal('we want to build a pucca house')).toBe('house')
    expect(detectGoal('what is PMFBY')).toBeNull()
  })
})

describe('tractor: the schemes and help', () => {
  it('lists subsidy, hiring centre, collateral-free loan and insurance, best fit first', () => {
    const plan = planGoal(newGoal('tractor', today), facts, lifePlan, today)
    expect(plan.help.map((h) => h.id)).toEqual(expect.arrayContaining(['smam', 'chc', 'farm-loan', 'motor', 'pmsby']))
    expect(plan.help[0].fit).toBe('yes')
    const smam = plan.help.find((h) => h.id === 'smam')!
    expect(smam.fit).toBe('yes')
    expect(pick(smam.benefit, 'en')).toContain('up to 50% of the price for small and marginal farmers')
    expect(pick(smam.fitReason!, 'en')).toBe('You farm 3 acres.')
    expect(pick(plan.help.find((h) => h.id === 'farm-loan')!.benefit, 'en')).toContain('Up to ₹2 lakh with no collateral')
  })
  it('a large farm gets the lower-rate wording, and hiring is not pushed', () => {
    const plan = planGoal(newGoal('tractor', today), { ...facts, landAcres: 8 }, lifePlan, today)
    expect(pick(plan.help.find((h) => h.id === 'smam')!.benefit, 'en')).toContain('lower rate')
    expect(plan.help.find((h) => h.id === 'chc')!.fit).toBe('maybe')
  })
  it('no farm land: the subsidy is "not for you" and goes last', () => {
    const plan = planGoal(newGoal('tractor', today), { occupation: 'daily_wage' }, null, today)
    expect(plan.help.find((h) => h.id === 'smam')!.fit).toBe('no')
    expect(plan.help[plan.help.length - 1].fit).toBe('no')
  })
  it('asks for land when it is not known, and says buy only after approval', () => {
    const plan = planGoal(newGoal('tractor', today), {}, null, today)
    expect(pick(plan.warnings[0], 'en')).toContain('how much land you farm')
    expect(plan.steps.map((s) => pick(s.text, 'en')).join(' ')).toContain('Buy only after the approval')
  })
})

describe('other ambitions', () => {
  it('drip: 55% for small farmers, 45% for larger ones, plus crop insurance', () => {
    expect(isSmallFarmer({ landAcres: 3 })).toBe(true)
    const small = planGoal(newGoal('drip', today), facts, lifePlan, today)
    expect(pick(small.help.find((h) => h.id === 'pmksy')!.benefit, 'en')).toMatch(/^55% of the government unit cost/)
    const big = planGoal(newGoal('drip', today), { ...facts, landAcres: 8 }, lifePlan, today)
    expect(pick(big.help.find((h) => h.id === 'pmksy')!.benefit, 'en')).toMatch(/^45%/)
    expect(small.help.some((h) => h.id === 'pmfby')).toBe(true)
  })
  it('house: the PMAY-G badge follows the family\'s answers', () => {
    const kutcha = buildLifePlan(applyFields(farmer, { houseType: 'KUTCHA' }, 'SELF'))
    expect(planGoal(newGoal('house', today), facts, kutcha, today).help[0].fit).toBe('yes')
    const pucca = buildLifePlan(applyFields(farmer, { houseType: 'PUCCA' }, 'SELF'))
    expect(planGoal(newGoal('house', today), facts, pucca, today).help[0].fit).toBe('no')
  })
  it('health and pension use the engine\'s checks (PM-JAY, PMSBY, APY, PMJJBY)', () => {
    expect(planGoal(newGoal('health', today), facts, lifePlan, today).help.map((h) => h.id)).toEqual(expect.arrayContaining(['pmjay', 'pmsby']))
    expect(planGoal(newGoal('pension', today), facts, lifePlan, today).help.map((h) => h.id)).toEqual(expect.arrayContaining(['apy', 'pmjjby']))
  })
  it('something else: no scheme on our list', () => {
    expect(planGoal(newGoal('custom', today, { title: 'Dig a borewell' }), facts, lifePlan, today).help).toEqual([])
  })
})

describe('calendar', () => {
  const plan = planGoal(newGoal('tractor', today), facts, lifePlan, today)
  const entries = buildCalendar({
    plans: [plan],
    facts,
    lifePlan,
    policies: [{ type: 'HEALTH', insurer: 'Arogya', expiryDate: '2026-12-31' }],
    today,
  })
  const titles = entries.map((e) => pick(e.title, 'en'))
  it('has the goal steps, including the last one in the goal month (no saving reminders)', () => {
    expect(titles.some((t) => t.startsWith('Ask the agriculture officer'))).toBe(true)
    expect(entries.find((e) => pick(e.title, 'en').startsWith('Buy the tractor'))?.date).toBe('2027-12-01')
    expect(entries.every((e) => (e.kind as string) !== 'save')).toBe(true)
  })
  it('adds the farming year and crop insurance deadlines for a farmer', () => {
    expect(entries.find((e) => e.title.en.startsWith('Crop insurance (PMFBY) for kharif'))?.date).toBe('2027-07-31')
    expect(entries.find((e) => e.title.en.startsWith('Crop insurance (PMFBY) for rabi'))?.date).toBe('2026-12-31')
  })
  it('adds the PMSBY / PMJJBY renewal in May and saved policy renewals', () => {
    expect(titles.some((t) => /PMSBY.*renewal \(by 31 May\)/.test(t))).toBe(true)
    expect(entries.find((e) => e.kind === 'renewal')?.date).toBe('2026-12-16')
  })
  it('is sorted, and runs to the goal month', () => {
    expect(entries.map((e) => e.date)).toEqual([...entries.map((e) => e.date)].sort())
    expect(entries.every((e) => e.date >= '2026-12-01' && e.date < '2028-01-01')).toBe(true)
  })
  it('exports a phone calendar file', () => {
    const ics = toIcs(entries.slice(0, 2), 'hi')
    expect(ics).toMatch(/^BEGIN:VCALENDAR/)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(ics).toContain('DTSTART;VALUE=DATE:')
  })
})

describe('renewal dates read like the rest of the app', () => {
  it('31 Dec 2026, not 2026-12-31', async () => {
    const { readableDate } = await import('./goals')
    expect(readableDate('2026-12-31', 'en')).toBe('31 Dec 2026')
    const entries = buildCalendar({ plans: [], facts: {}, lifePlan: null, policies: [{ type: 'HEALTH', insurer: null, expiryDate: '2026-12-31' }], today })
    expect(pick(entries[0].title, 'en')).toBe('Renew health insurance before 31 Dec 2026')
  })
})

describe('reading an ambition', () => {
  it('finds the goal and the time', async () => {
    const { readAmbition } = await import('./goals')
    expect(readAmbition('I want to buy a tractor next year')).toEqual({ kind: 'tractor', months: 12 })
    expect(readAmbition('ट्रैक्टर खरीदना है 2 साल में')).toEqual({ kind: 'tractor', months: 24 })
    expect(readAmbition('I want to dig a borewell in 6 months')).toEqual({ kind: 'custom', title: 'Dig a borewell', months: 6 })
    expect(readAmbition('  ')).toBeNull()
  })
})
