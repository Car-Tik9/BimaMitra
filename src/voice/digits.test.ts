import { test } from 'node:test'
import assert from 'node:assert/strict'
import { digitsForSpeech, spokenDigits } from './digits.ts'

test('numerals as Whisper writes them (real outputs, 9 Dec)', () => {
  assert.equal(spokenDigits('My number is 984-5501237'), '9845501237')
  assert.equal(spokenDigits('9, 8, 4, 5, 5, 6, 9, 1, 2, 3, 7'), '98455691237')
  assert.equal(spokenDigits('9th, 8th, 4th, 5th, 6th, 1st, 2nd, 3rd, 7th'), '984561237')
  assert.equal(spokenDigits('472916'), '472916')
  assert.equal(spokenDigits('98765 43210.'), '9876543210')
})

test('English number words, double and triple', () => {
  assert.equal(spokenDigits('nine eight four double five zero one two three seven'), '9845501237')
  assert.equal(spokenDigits('Triple nine, oh, one'), '99901')
  assert.equal(spokenDigits('double 5 3'), '553')
  assert.equal(spokenDigits('ninety eight forty seven'), '9847')
  assert.equal(spokenDigits('twelve thirty'), '1230')
})

test('Hindi and Telugu words and scripts', () => {
  assert.equal(spokenDigits('नौ आठ चार पाँच शून्य'), '98450')
  assert.equal(spokenDigits('९८४५५'), '98455')
  assert.equal(spokenDigits('తొమ్మిది ఎనిమిది సున్నా డబుల్ ఐదు'), '98055')
  assert.equal(spokenDigits('౯౮౪'), '984')
})

test('no number at all', () => {
  assert.equal(spokenDigits('hello, can you hear me?'), '')
  assert.equal(spokenDigits(''), '')
})

test('digits are spaced for reading aloud', () => {
  assert.equal(digitsForSpeech('4729'), '4 7 2 9')
})
