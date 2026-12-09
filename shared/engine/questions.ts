/**
 * Is a message a question, and about which schemes? Pure, so the phone can use it offline too.
 */
import type { Lang, SchemeId } from './contracts.ts'
import { SCHEMES } from './schemes.ts'

const QUESTION =
  /\?|^\s*(what|why|how|when|which|who|where|is|are|can|could|do|does|will|should|explain|tell|describe)\b|\b(explain|tell me|meaning|what is|how (do|to|can|much))\b|ఏమిటి|ఎలా|ఎప్పుడు|ఎంత|ఎవరు|ఎక్కడ|ఏది|ఏవి|చెప్పండి|చెప్పు|వివరించ|అంటే|ఎందుకు|కావాలి\?/i

export function isQuestion(message: string): boolean {
  return QUESTION.test(message)
}

const ALIASES: [SchemeId, RegExp][] = [
  ['PMJAY', /pm-?jay|ayushman|jan arogya|aarogyasri|arogyasri|vaidya seva|health (card|scheme)|ఆయుష్మాన్|ఆరోగ్యశ్రీ|వైద్య సేవ|ఆరోగ్య బీమా/i],
  ['PMAYG', /pmay|awas|awaas|housing scheme|house scheme|ఆవాస్|ఇల్లు పథకం|గృహ పథకం/i],
  ['PMFBY', /pmfby|fasal|crop insurance|crop bima|పంట బీమా|ఫసల్/i],
  ['KCC', /\bkcc\b|kisan credit|crop loan|క్రెడిట్ కార్డు|కిసాన్|పంట రుణం/i],
  ['PMSBY', /pmsby|suraksha|accident (insurance|cover)|ప్రమాద బీమా|సురక్ష/i],
  ['PMJJBY', /pmjjby|jeevan jyoti|life (insurance|cover)|జీవిత బీమా|జీవన్ జ్యోతి/i],
  ['LIVESTOCK', /livestock|cattle insurance|animal insurance|pashu|పశువుల బీమా|పశు బీమా/i],
  ['APY', /\bapy\b|atal|pension|అటల్|పెన్షన్|పింఛన్/i],
]

export function mentionedSchemes(message: string): SchemeId[] {
  return ALIASES.filter(([, re]) => re.test(message)).map(([id]) => id)
}

/** Used when the agent is unreachable: a short answer from the verified scheme data, on the phone. */
export function offlineAnswer(message: string, lang: Lang): string | null {
  const ids = mentionedSchemes(message)
  if (!ids.length) return null
  return ids
    .map((id) => {
      const s = SCHEMES.find((x) => x.id === id)!
      return `${s.name[lang]}: ${s.benefit[lang]}. ${s.note[lang]}`
    })
    .join('\n\n')
}
