// Run: node --test shared/engine/
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractByRules, factsToPatch, isGrounded, mergeFacts } from './extract.ts'

const asObject = (facts: { field: string; value: unknown }[]) => Object.fromEntries(facts.map((f) => [f.field, f.value]))

// The 6 sentences from the model test on 9 Dec, plus harder ones.
const CASES: [string, Record<string, unknown>][] = [
  ['I am 45, I grow paddy on 2 acres and I have 3 cows.', { age: 45, occupation: 'farmer', landAcres: 2, livestockCount: 3 }],
  ['We have a white ration card and live in a mud house.', { rationCard: 'AAY_BPL', houseType: 'KUTCHA' }],
  ["My husband works as a daily labourer. We don't have a bank account.", { occupation: 'daily_wage', bankAccount: false }],
  ['నా వయసు 45. నాకు 2 ఎకరాల పొలం ఉంది, 3 ఆవులు ఉన్నాయి.', { age: 45, landAcres: 2, livestockCount: 3 }],
  ['మాకు తెల్ల రేషన్ కార్డు ఉంది, మట్టి ఇంట్లో ఉంటాం.', { rationCard: 'AAY_BPL', houseType: 'KUTCHA' }],
  ['మాకు బ్యాంకు ఖాతా లేదు.', { bankAccount: false }],
  ['I work as a farm labourer, I have no land but I have 2 goats', { occupation: 'agri_labour', landAcres: 0, livestockCount: 2 }],
  ['We have a bank account but nobody pays income tax.', { bankAccount: true, taxPayer: false }],
  ['నేను రైతును, 1 గేదె 2 మేకలు ఉన్నాయి', { occupation: 'farmer', livestockCount: 3 }],
  ['We have no ration card.', { rationCard: 'NONE' }],
]

for (const [message, expected] of CASES) {
  test(`rules: ${message}`, () => {
    assert.deepEqual(asObject(extractByRules(message)), expected)
  })
}

test('rules never invent facts from an unrelated message', () => {
  assert.deepEqual(extractByRules('Hello, what can you do?'), [])
  assert.deepEqual(extractByRules('My son is in class 5.'), [])
})

test('LLM facts whose quote is not in the message are dropped', () => {
  const merged = mergeFacts('We have a white ration card.', [
    { field: 'rationCard', value: 'AAY_BPL', quote: 'white ration card' },
    { field: 'age', value: 45, quote: 'I am 45 years old' },
    { field: 'houseType', value: 'KUTCHA', quote: 'mud house' },
  ])
  assert.deepEqual(asObject(merged), { rationCard: 'AAY_BPL' })
})

test('a negated yes/no quote from the LLM becomes "no" (the Telugu flip seen in testing)', () => {
  const merged = mergeFacts('మాకు బ్యాంకు ఖాతా లేదు.', [{ field: 'bankAccount', value: true, quote: 'బ్యాంకు ఖాతా లేదు' }])
  assert.equal(asObject(merged).bankAccount, false)
})

test('rules win when they disagree with the LLM', () => {
  const merged = mergeFacts('My husband works as a daily labourer.', [
    { field: 'occupation', value: 'agri_labour', quote: 'works as a daily labourer' },
  ])
  assert.equal(asObject(merged).occupation, 'daily_wage')
})

test('LLM adds facts the rules miss, and invalid values are rejected', () => {
  const merged = mergeFacts('My father is fifty years old and we keep buffaloes', [
    { field: 'age', value: 50, quote: 'fifty years old' },
    { field: 'occupation', value: 'astronaut', quote: 'my father' },
  ])
  assert.deepEqual(asObject(merged), { age: 50 })
})

test('a number fact needs a number in its quote ("we keep buffaloes" is not "2 buffaloes")', () => {
  const merged = mergeFacts('My father is fifty years old and we keep buffaloes', [
    { field: 'age', value: 50, quote: 'fifty years old' },
    { field: 'livestockCount', value: 2, quote: 'we keep buffaloes' },
  ])
  assert.deepEqual(asObject(merged), { age: 50 })
})

test('grounding allows small paraphrases only', () => {
  assert.ok(isGrounded('a white ration card', 'We have a white ration card.'))
  assert.ok(!isGrounded('we own a pucca house', 'We have a white ration card.'))
})

test('"also have 2 goats" adds to the animals already known; a plain count replaces it', () => {
  const known = { livestockCount: { value: 3 } }
  assert.deepEqual(factsToPatch(extractByRules('We also have 2 goats'), known), { livestockCount: 5 })
  assert.deepEqual(factsToPatch(extractByRules('మాకు ఇంకా 2 మేకలు ఉన్నాయి'), known), { livestockCount: 5 })
  assert.deepEqual(factsToPatch(extractByRules('We have 2 goats'), known), { livestockCount: 2 })
  assert.deepEqual(factsToPatch(extractByRules('We also have 2 goats'), {}), { livestockCount: 2 })
})
