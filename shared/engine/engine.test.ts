// Run: node --test shared/engine/
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildLifePlan } from './buildLifePlan.ts'
import type { Facts, Profile } from './contracts.ts'
import { applyFields, toEvidence } from './evidence.ts'
import { infer } from './infer.ts'
import { NODES } from './network.ts'
import { evaluateRule } from './rules.ts'
import { SCHEMES } from './schemes.ts'

const empty: Profile = { householdId: 'test', facts: {}, enrolled: [] }
const withFacts = (facts: Partial<Facts>, base = empty) => applyFields(base, facts, 'SELF')
const scheme = (id: string) => SCHEMES.find((s) => s.id === id)!
const prob = (facts: Partial<Facts>, id: string) => {
  const k = SCHEMES.findIndex((s) => s.id === id)
  return infer(toEvidence(withFacts(facts)), SCHEMES).eligible[k]
}

test('every probability table is complete, has no zeros and sums to 1', () => {
  for (const node of NODES) {
    const combos = node.parents.reduce<string[]>(
      (acc, p) => acc.flatMap((a) => NODES.find((n) => n.id === p)!.states.map((s) => (a ? `${a}|${s}` : s))),
      [''],
    )
    for (const key of combos) {
      const row = node.cpt[key]
      assert.ok(row, `${node.id} is missing row "${key}"`)
      assert.equal(row.length, node.states.length, `${node.id}[${key}] has wrong length`)
      assert.ok(row.every((p) => p > 0), `${node.id}[${key}] has a zero`)
      assert.ok(Math.abs(row.reduce((a, b) => a + b, 0) - 1) < 1e-9, `${node.id}[${key}] does not sum to 1`)
    }
  }
})

test('rules give ELIGIBLE / NOT / UNKNOWN', () => {
  const pmjjby = scheme('PMJJBY')
  assert.equal(evaluateRule(pmjjby, toEvidence(withFacts({ age: 45, bankAccount: true }))).status, 'ELIGIBLE')
  assert.equal(evaluateRule(pmjjby, toEvidence(withFacts({ age: 60, bankAccount: true }))).status, 'NOT')
  const unknown = evaluateRule(pmjjby, toEvidence(withFacts({ bankAccount: true })))
  assert.deepEqual(unknown, { status: 'UNKNOWN', missing: ['ageBand'] })
})

test('either group can make a family eligible (PMJAY: white card OR over 70)', () => {
  const pmjay = scheme('PMJAY')
  assert.equal(evaluateRule(pmjay, toEvidence(withFacts({ age: 75, rationCard: 'APL' }))).status, 'ELIGIBLE')
  assert.equal(evaluateRule(pmjay, toEvidence(withFacts({ age: 40, rationCard: 'APL' }))).status, 'NOT')
})

test('age 70 is exact: PMSBY covers up to 70, PM-JAY covers 70 and above (official rules, 9 Dec 2026)', () => {
  const status = (age: number, id: string) => evaluateRule(scheme(id), toEvidence(withFacts({ age, bankAccount: true }))).status
  assert.equal(status(69, 'PMJAY'), 'UNKNOWN') // still depends on the ration card / list
  assert.equal(status(70, 'PMJAY'), 'ELIGIBLE')
  assert.equal(status(70, 'PMSBY'), 'ELIGIBLE')
  assert.equal(status(71, 'PMSBY'), 'NOT')
  assert.equal(status(50, 'PMJJBY'), 'ELIGIBLE')
  assert.equal(status(51, 'PMJJBY'), 'NOT')
  assert.equal(status(40, 'APY'), 'UNKNOWN') // also needs taxPayer
  assert.equal(status(41, 'APY'), 'NOT')
})

test('every scheme has been checked against an official source and says what to confirm', () => {
  for (const s of SCHEMES) {
    assert.ok(s.verified, `${s.id} not verified`)
    assert.ok(s.source.startsWith('https://'), `${s.id} has no source`)
    assert.ok(s.note.en && s.note.te, `${s.id} has no note`)
  }
})

test('the network agrees with the rules when the rules decide', () => {
  assert.equal(prob({ age: 45, bankAccount: true }, 'PMJJBY'), 1)
  assert.equal(prob({ age: 60 }, 'PMJJBY'), 0)
})

test('one answer changes beliefs about other facts through the hidden economic node', () => {
  const before = prob({}, 'PMAYG')
  const after = prob({ rationCard: 'AAY_BPL' }, 'PMAYG')
  assert.ok(after > before + 0.05, `PMAY-G should rise with a white card: ${before.toFixed(2)} → ${after.toFixed(2)}`)
})

test('facts with low confidence are ignored', () => {
  const unsure = applyFields(empty, { rationCard: 'AAY_BPL' }, 'OCR', 0.3)
  assert.deepEqual(toEvidence(unsure), {})
})

test('next question is asked while schemes are uncertain, and answering it removes uncertainty', () => {
  const plan = buildLifePlan(withFacts({ occupation: 'farmer', livestockCount: 3 }))
  const q = plan.nextQuestion
  assert.ok(q && q.infoGain > 0)
  const unknownBefore = plan.schemes.filter((s) => s.status === 'UNKNOWN').length
  const after = buildLifePlan(applyFields(withFacts({ occupation: 'farmer', livestockCount: 3 }), q.options[0].patch, 'SELF'))
  assert.ok(after.schemes.filter((s) => s.status === 'UNKNOWN').length < unknownBefore)
})

test('no question when everything is known', () => {
  const full = withFacts({
    age: 45, occupation: 'farmer', rationCard: 'AAY_BPL', houseType: 'KUTCHA',
    taxPayer: false, landAcres: 2, livestockCount: 3, bankAccount: true,
  })
  const plan = buildLifePlan(full)
  assert.equal(plan.nextQuestion, null)
  assert.ok(plan.schemes.every((s) => s.status !== 'UNKNOWN'))
})

test('enrolled schemes are marked and ranked last', () => {
  const plan = buildLifePlan({ ...withFacts({ age: 45, bankAccount: true }), enrolled: ['PMJJBY'] })
  const pmjjby = plan.schemes.find((s) => s.schemeId === 'PMJJBY')!
  assert.equal(pmjjby.status, 'ENROLLED')
  assert.equal(pmjjby.priority, 0)
})

test('an empty profile is fast enough for a cheap phone', () => {
  const start = performance.now()
  buildLifePlan(empty)
  const ms = performance.now() - start
  assert.ok(ms < 2000, `took ${ms.toFixed(0)} ms`)
})

import { coverFromPolicies } from './existingCover.ts'

test('saved policies become existing cover; drafts and expired policies do not count', () => {
  const result = coverFromPolicies(
    [
      { insuranceType: 'HEALTH', status: 'CONFIRMED', insurerName: 'Ayushman Bharat PM-JAY', expiryDate: '2027-03-31' },
      { insuranceType: 'LIFE', status: 'CONFIRMED', insurerName: 'LIC', expiryDate: '2026-01-01' }, // expired
      { insuranceType: 'CROP', status: 'DRAFT', insurerName: 'PMFBY', expiryDate: null }, // not confirmed
      { insuranceType: 'OTHER', status: 'CONFIRMED', insurerName: 'Bank of India – PMSBY', expiryDate: null },
    ],
    '2026-12-09',
  )
  assert.deepEqual(result.enrolled.sort(), ['PMJAY', 'PMSBY'])
  assert.deepEqual(result.cover.sort(), ['ACCIDENT', 'HEALTH'])
})

test('risks drop once the family has that kind of cover', () => {
  const base = withFacts({ occupation: 'farmer', livestockCount: 3 })
  const ids = (p: Profile) => buildLifePlan(p).risks.map((r) => r.id)
  assert.ok(ids(base).includes('no-health-cover'))
  const covered = ids({ ...base, existingCover: ['HEALTH', 'CROP'] })
  assert.ok(!covered.includes('no-health-cover'))
  assert.ok(!covered.includes('crop-loss-uninsured'))
  assert.ok(covered.includes('livestock-loss-uninsured'))
})
