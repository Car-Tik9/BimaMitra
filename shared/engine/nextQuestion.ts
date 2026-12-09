/**
 * Picks the one question whose answer is expected to remove the most uncertainty about
 * which schemes the family can get (entropy weighted by each scheme's benefit).
 */
import type { Question } from './contracts.ts'
import { stateToPatch, type Evidence } from './evidence.ts'
import { infer, type Posterior } from './infer.ts'
import { NODES } from './network.ts'
import type { Scheme } from './schemes.ts'

const entropy = (p: number) => (p <= 0 || p >= 1 ? 0 : -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p)))

/** Total weighted uncertainty over the open schemes. */
function uncertainty(eligible: number[], schemes: readonly Scheme[]) {
  return eligible.reduce((sum, p, k) => sum + schemes[k].weight * entropy(p), 0)
}

/** Gains smaller than this are not worth asking about. */
const MIN_GAIN = 0.01

export function nextQuestion(
  evidence: Evidence,
  openSchemes: readonly Scheme[],
  current: Posterior = infer(evidence, openSchemes),
): Question | null {
  if (!openSchemes.length) return null
  const now = uncertainty(current.eligible, openSchemes)
  let best: Question | null = null

  for (const node of NODES) {
    if (!node.fact || evidence[node.id] !== undefined) continue
    let expected = 0
    for (const state of node.states) {
      const p = current.marginals[node.id][state]
      if (p === 0) continue
      expected += p * uncertainty(infer({ ...evidence, [node.id]: state }, openSchemes).eligible, openSchemes)
    }
    const gain = now - expected
    if (gain > MIN_GAIN && (!best || gain > best.infoGain)) {
      const fact = node.fact
      best = {
        field: fact,
        text: QUESTIONS[fact],
        infoGain: Number(gain.toFixed(4)),
        options: node.states.map((state) => ({
          label: node.stateLabels?.[state] ?? (state === 'yes' ? YES : state === 'no' ? NO : { en: state, te: state }),
          patch: stateToPatch(fact, state),
        })),
      }
    }
  }
  return best
}

const YES = { en: 'Yes', te: 'అవును' }
const NO = { en: 'No', te: 'లేదు' }

const QUESTIONS: Record<NonNullable<(typeof NODES)[number]['fact']>, { en: string; te: string }> = {
  occupation: { en: 'What work does the main earner do?', te: 'కుటుంబంలో సంపాదించే వ్యక్తి ఏ పని చేస్తారు?' },
  rationCard: { en: 'Which ration card does your family have?', te: 'మీ కుటుంబానికి ఏ రేషన్ కార్డు ఉంది?' },
  houseType: { en: 'What kind of house do you live in?', te: 'మీరు ఎలాంటి ఇంట్లో ఉంటున్నారు?' },
  taxPayer: { en: 'Does anyone in the family pay income tax?', te: 'కుటుంబంలో ఎవరైనా ఆదాయపు పన్ను కడుతున్నారా?' },
  landAcres: { en: 'How much land do you own?', te: 'మీకు ఎంత భూమి ఉంది?' },
  livestockCount: { en: 'How many cattle, buffalo or goats do you have?', te: 'మీకు ఎన్ని పశువులు (ఆవులు, గేదెలు, మేకలు) ఉన్నాయి?' },
  age: { en: 'How old is the main earner?', te: 'సంపాదించే వ్యక్తి వయసు ఎంత?' },
  bankAccount: { en: 'Does the main earner have a bank account?', te: 'సంపాదించే వ్యక్తికి బ్యాంకు ఖాతా ఉందా?' },
}
