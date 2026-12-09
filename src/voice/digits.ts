/**
 * Turns what Whisper heard into a string of digits, for saying a phone number or an OTP aloud.
 *
 * Whisper mostly writes numerals ("984-5501237", "9, 8, 4", Telugu speech even comes back as
 * "9th, 8th"), but sometimes writes words ("nine eight", "double five", "नौ आठ", "తొమ్మిది").
 * Everything that is not a number is ignored ("My number is ...").
 */

const UNITS: Record<string, number> = {
  // English
  zero: 0, oh: 0, o: 0, nil: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  // Hindi, Devanagari and romanised
  शून्य: 0, सुन्न: 0, जीरो: 0, ज़ीरो: 0, एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छः: 6, छे: 6, छै: 6,
  सात: 7, आठ: 8, नौ: 9,
  shunya: 0, ek: 1, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, saat: 7, aath: 8, nau: 9,
  // Telugu
  సున్నా: 0, సున్న: 0, జీరో: 0, ఒకటి: 1, ఒక్కటి: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5, అయిదు: 5, ఆరు: 6, ఏడు: 7,
  ఎనిమిది: 8, తొమ్మిది: 9,
}

const TEENS: Record<string, string> = {
  ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16',
  seventeen: '17', eighteen: '18', nineteen: '19',
}

const TENS: Record<string, number> = {
  twenty: 2, thirty: 3, forty: 4, fifty: 5, sixty: 6, seventy: 7, eighty: 8, ninety: 9,
}

const REPEAT: Record<string, number> = {
  double: 2, triple: 3, डबल: 2, ट्रिपल: 3, డబుల్: 2, ట్రిపుల్: 3,
}

/** Devanagari ०-९ and Telugu ౦-౯ to 0-9. */
function asciiDigits(text: string) {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0xc66))
}

export function spokenDigits(text: string): string {
  const tokens = asciiDigits(text.toLowerCase())
    // "9th" → "9", "1st" → "1"
    .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
    .split(/[\s,.;:!?()\-–—/'"]+/u)
    .filter(Boolean)

  let out = ''
  let repeat = 1
  const push = (digits: string) => {
    out += digits.repeat(repeat)
    repeat = 1
  }

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    if (/^\d+$/.test(token)) {
      // "double 5" repeats only the first digit: "double 55" is unusual, keep it simple.
      if (repeat > 1) {
        out += token[0].repeat(repeat) + token.slice(1)
        repeat = 1
      } else out += token
    } else if (token in REPEAT) repeat = REPEAT[token]
    else if (token in UNITS) push(String(UNITS[token]))
    else if (token in TEENS) push(TEENS[token])
    else if (token in TENS) {
      const next = tokens[i + 1]
      if (next && next in UNITS && UNITS[next] > 0) {
        push(`${TENS[token]}${UNITS[next]}`)
        i += 1
      } else push(`${TENS[token]}0`)
    }
    // anything else ("my", "number", "is") is ignored, and cancels a dangling "double"
    else repeat = 1
  }
  return out
}

/** "9845501237" → "9 8 4 5 5 0 1 2 3 7", so a voice reads each digit separately. */
export function digitsForSpeech(digits: string) {
  return digits.split('').join(' ')
}
