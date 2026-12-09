/**
 * The assistant's reply, built from the engine's results (not by an LLM), so it can never
 * invent a scheme, an amount or an eligibility decision.
 */
import type { LifePlan, Text } from './contracts.ts'

export function composeReply(before: LifePlan, after: LifePlan): Text {
  const en: string[] = []
  const te: string[] = []
  const was = new Map(before.schemes.map((s) => [s.schemeId, s]))

  const newlyEligible = after.schemes.filter((s) => s.status === 'ELIGIBLE' && was.get(s.schemeId)?.status !== 'ELIGIBLE')
  if (newlyEligible.length) {
    en.push(`Good news: you can get ${newlyEligible.map((s) => `${s.name.en} (${s.benefit.en})`).join(', ')}.`)
    te.push(`శుభవార్త: మీకు ${newlyEligible.map((s) => `${s.name.te} (${s.benefit.te})`).join(', ')} వస్తుంది.`)
  }

  const ruledOut = after.schemes.filter((s) => s.status === 'NOT' && was.get(s.schemeId)?.status !== 'NOT')
  if (ruledOut.length) {
    en.push(`${ruledOut.map((s) => s.name.en).join(', ')}: not for your family.`)
    te.push(`${ruledOut.map((s) => s.name.te).join(', ')}: మీ కుటుంబానికి వర్తించదు.`)
  }

  const moved = after.schemes.filter((s) => {
    const prev = was.get(s.schemeId)
    return s.status === 'UNKNOWN' && prev?.status === 'UNKNOWN' && Math.abs(s.probability - prev.probability) >= 0.05
  })
  for (const s of moved) {
    const pct = Math.round(s.probability * 100)
    const prev = Math.round((was.get(s.schemeId)?.probability ?? 0) * 100)
    en.push(`${s.name.en} is now ${pct}% likely (was ${prev}%).`)
    te.push(`${s.name.te} అవకాశం ఇప్పుడు ${pct}% (ముందు ${prev}%).`)
  }

  if (!en.length) {
    en.push('Thank you, noted.')
    te.push('ధన్యవాదాలు, నమోదు చేశాం.')
  }

  if (after.nextQuestion) {
    en.push(after.nextQuestion.text.en)
    te.push(after.nextQuestion.text.te)
  } else {
    en.push('All schemes are checked. You can see the full list below.')
    te.push('అన్ని పథకాలు తనిఖీ అయ్యాయి. పూర్తి జాబితా కింద ఉంది.')
  }
  return { en: en.join(' '), te: te.join(' ') }
}

export function greeting(plan: LifePlan): Text {
  const q = plan.nextQuestion
  return {
    en: `Namaste! Tell me about your family in your own words, or answer one question at a time. ${q ? q.text.en : ''}`.trim(),
    te: `నమస్తే! మీ కుటుంబం గురించి మీ మాటల్లో చెప్పండి, లేదా ఒక్కో ప్రశ్నకు సమాధానం ఇవ్వండి. ${q ? q.text.te : ''}`.trim(),
  }
}
