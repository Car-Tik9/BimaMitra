// Run: npm run test:engine
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseFacts } from './parse.ts'

test('a complete answer is read as is', () => {
  const r = parseFacts('{"facts":[{"field":"age","value":45,"quote":"I am 45"}]}')
  assert.equal(r.complete, true)
  assert.deepEqual(r.facts, [{ field: 'age', value: 45, quote: 'I am 45' }])
})

test('a cut-off answer keeps the facts that were complete before the break', () => {
  const cut = '{"facts":[{"field":"age","value":45,"quote":"I am 45"},{"field":"livestockCount","value":3,"quote":"3 co'
  const r = parseFacts(cut)
  assert.equal(r.complete, false)
  assert.deepEqual(r.facts, [{ field: 'age', value: 45, quote: 'I am 45' }])
})

test('the runaway seen on 9 Dec (quote closed with \' and the model kept writing) gives no facts, not wrong ones', () => {
  const runaway = `{"facts":[{"field":"age","quote":"fifty years old'}]} user my family has a pucca house and we are AAY_BPL cardholders. We have 3 cows`
  assert.deepEqual(parseFacts(runaway).facts, [])
})

test('objects missing value or quote are dropped', () => {
  const r = parseFacts('{"facts":[{"field":"age","quote":"fifty"},{"field":"age","value":50}]}')
  assert.deepEqual(r.facts, [])
})
