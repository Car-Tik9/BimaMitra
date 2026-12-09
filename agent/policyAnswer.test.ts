// Run: npm run test:engine
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildPrompt, citedSources, cleanInput, NOT_FOUND } from './policyAnswer.ts'

const input = cleanInput({
  question: '  Is dental treatment covered? ',
  policyLabel: 'Health insurance · Star Health',
  details: ['Policyholder: Anita Devi', 'Sum insured: ₹5,00,000'],
  passages: [
    { source: 'Your policy document', text: 'Dental treatment is covered only after an accident.' },
    { source: 'Health Insurance: Not covered', text: 'Cosmetic surgery is not covered.' },
  ],
})

test('the prompt holds only what the family saved and the retrieved passages', () => {
  const { system, user } = buildPrompt(input)
  assert.match(user, /QUESTION: Is dental treatment covered\?/)
  assert.match(user, /- Policyholder: Anita Devi/)
  assert.match(user, /\[1\] Your policy document: Dental treatment is covered only after an accident\./)
  assert.match(user, /\[2\] Health Insurance: Not covered: Cosmetic surgery/)
  assert.match(system, /Use ONLY the POLICY DETAILS and POLICY TEXT/)
  assert.ok(system.includes(NOT_FOUND))
  assert.match(system, /Never promise that a claim will be paid/)
})

test('with nothing retrieved the prompt says so, so the model has to admit it does not know', () => {
  const { user } = buildPrompt(cleanInput({ question: 'What is the waiting period?', details: [], passages: [] }))
  assert.match(user, /- none saved/)
  assert.match(user, /- none found/)
})

test('only cited passages are returned as sources, numbered as the model saw them', () => {
  const s = citedSources('Dental is covered only after an accident [1]. Not cosmetic surgery [2][2].', input.passages)
  assert.deepEqual(s.map((x) => x.n), [1, 2])
  assert.deepEqual(citedSources('Policyholder is Anita Devi.', input.passages), [])
  assert.deepEqual(citedSources('See [9].', input.passages), [])
})

test('oversized or malformed requests are trimmed', () => {
  const big = cleanInput({
    question: 'x'.repeat(5000),
    details: Array.from({ length: 50 }, () => 'd'),
    passages: Array.from({ length: 30 }, () => ({ source: 's', text: 'p'.repeat(5000) })),
  })
  assert.equal(big.question.length, 500)
  assert.equal(big.details.length, 20)
  assert.equal(big.passages.length, 8)
  assert.equal(big.passages[0].text.length, 700)
  assert.deepEqual(cleanInput({ question: 'q', passages: 'nope' as never }).passages, [])
})
