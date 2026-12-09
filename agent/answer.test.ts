// Run: npm run test:engine
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyFields } from '../shared/engine/evidence.ts'
import type { Profile } from '../shared/engine/contracts.ts'
import { buildContext, cleanCitations, needsClarification, whatHappened, type PolicySummary } from './answer.ts'

const farmer = applyFields({ householdId: 't', facts: {}, enrolled: [] } as Profile, { occupation: 'farmer', livestockCount: 3, age: 45, bankAccount: true }, 'SELF')
const policies: PolicySummary[] = [
  { type: 'HEALTH', insurer: 'Sample Grameen Health Insurance (SAMPLE)', expiryDate: '2027-03-31', sumInsured: 300000, premium: 6500, premiumFrequency: 'YEARLY', nominee: 'Ravi Kumar', status: 'CONFIRMED' },
  { type: 'CROP', insurer: 'PMFBY – Sample (SAMPLE)', expiryDate: '2026-11-30', sumInsured: 80000, premium: 1600, premiumFrequency: 'ONE_TIME', nominee: null, status: 'CONFIRMED' },
  { type: 'LIVESTOCK', insurer: 'Sample Pashu Bima (SAMPLE)', expiryDate: '2026-12-31', sumInsured: 60000, premium: 1800, premiumFrequency: 'YEARLY', nominee: null, status: 'CONFIRMED' },
]

test('what happened decides the schemes', () => {
  assert.deepEqual(whatHappened('My son is ill, what all insurances cover him?')?.schemes, ['PMJAY'])
  assert.deepEqual(whatHappened('my husband had an accident and broke his leg')?.schemes, ['PMJAY', 'PMSBY'])
  assert.deepEqual(whatHappened('my father died last week')?.schemes, ['PMJJBY', 'PMSBY'])
  assert.deepEqual(whatHappened('my cow died yesterday')?.schemes, ['LIVESTOCK'])
  assert.deepEqual(whatHappened('flood destroyed my paddy crop')?.schemes, ['PMFBY'])
  assert.equal(whatHappened('which NGO helps children with education?'), null)
})

test('a vague "what covers him" asks what happened instead of guessing (9 Dec: Whisper heard "still" for "ill")', () => {
  assert.ok(needsClarification('My son is still, what all insurances cover him?'))
  assert.ok(!needsClarification('My son is ill, what all insurances cover him?'))
  assert.ok(!needsClarification('Explain PMFBY'))
  assert.ok(!needsClarification('Which NGO helps children with education?'))
  assert.ok(!needsClarification('What is a waiting period?'))
})

test('context for a sick child has PM-JAY and the health policy only: no crop or animal insurance', () => {
  const q = 'My son is ill, what all insurances cover him?'
  const happened = whatHappened(q)!
  const ctx = buildContext(farmer, happened.schemes, [], policies, false, happened)
  assert.match(ctx, /PM-JAY/)
  assert.match(ctx, /HEALTH insurance from Sample Grameen/)
  assert.doesNotMatch(ctx, /Fasal|PMFBY|Livestock|LIVESTOCK|Kisan|CROP/)
})

test('without a scheme or event, the family\'s other schemes are not listed', () => {
  const ctx = buildContext(farmer, [], [], null, false, null)
  assert.match(ctx, /no specific scheme asked about/)
  assert.doesNotMatch(ctx, /Fasal|Kisan Credit/)
})

test('citations are cleaned up', () => {
  assert.equal(cleanCitations('PMSBY covers accidents [1-2-3-4].'), 'PMSBY covers accidents [1][2][3][4].')
  assert.equal(cleanCitations('It pays ₹2 lakh [1, 3].'), 'It pays ₹2 lakh [1][3].')
  assert.equal(cleanCitations('PM-JAY covers hospital care [1]. For more details, contact [1-2-3-4].'), 'PM-JAY covers hospital care [1].')
})

test('a death brings the National Family Benefit Scheme note, in each language (10 Dec)', async () => {
  const { familyBenefitNote, FAMILY_BENEFIT_URL } = await import('../src/schemes/familyBenefit.ts')
  assert.equal(whatHappened('my father died after falling from a cliff, I need money')?.id, 'death')
  assert.match(familyBenefitNote('en'), /one-time ₹20,000/)
  assert.match(familyBenefitNote('te'), /₹20,000/)
  assert.match(familyBenefitNote('hi'), /₹20,000/)
  assert.match(FAMILY_BENEFIT_URL, /myscheme\.gov\.in/)
  const { buildKnowledge } = await import('./knowledge.ts')
  assert.ok(buildKnowledge().some((d) => d.id === 'NFBS'))
})
