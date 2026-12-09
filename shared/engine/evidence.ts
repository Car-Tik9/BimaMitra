/** Turns raw profile facts into network states (bands), and answers back into facts. */
import type { FactKey, Facts, Profile, Source } from './contracts.ts'
import { NODE_BY_FACT, type NodeId } from './network.ts'

export type Evidence = Partial<Record<NodeId, string>>

/** Facts less certain than this are ignored rather than trusted. */
export const MIN_CONFIDENCE = 0.5

const yesNo = (v: boolean) => (v ? 'yes' : 'no')

const TO_STATE: { [K in FactKey]: (v: Facts[K]) => string | null } = {
  age: (v) => (v < 18 ? null : v <= 40 ? '18-40' : v <= 50 ? '41-50' : v < 70 ? '51-69' : v < 71 ? '70' : '71+'),
  occupation: (v) => v,
  rationCard: (v) => v,
  houseType: (v) => v,
  taxPayer: yesNo,
  landAcres: (v) => (v <= 0 ? 'none' : v < 1 ? 'lt1' : v <= 2 ? '1to2' : 'gt2'),
  livestockCount: (v) => (v <= 0 ? 'none' : v <= 2 ? 'few' : 'many'),
  bankAccount: yesNo,
}

/** A representative fact for each answer option, used when someone taps a band instead of typing a number. */
const FROM_STATE: { [K in FactKey]: (s: string) => Facts[K] } = {
  age: (s) => ({ '18-40': 30, '41-50': 45, '51-69': 60, '70': 70, '71+': 75 })[s] ?? 30,
  occupation: (s) => s as Facts['occupation'],
  rationCard: (s) => s as Facts['rationCard'],
  houseType: (s) => s as Facts['houseType'],
  taxPayer: (s) => s === 'yes',
  landAcres: (s) => ({ none: 0, lt1: 0.5, '1to2': 1.5, gt2: 3 })[s] ?? 0,
  livestockCount: (s) => ({ none: 0, few: 1, many: 3 })[s] ?? 0,
  bankAccount: (s) => s === 'yes',
}

export function toEvidence(profile: Profile): Evidence {
  const evidence: Evidence = {}
  for (const [key, field] of Object.entries(profile.facts) as [FactKey, Profile['facts'][FactKey]][]) {
    if (!field || field.value == null || field.confidence < MIN_CONFIDENCE) continue
    const state = (TO_STATE[key] as (v: unknown) => string | null)(field.value)
    if (state != null) evidence[NODE_BY_FACT[key].id] = state
  }
  return evidence
}

export function stateToPatch(fact: FactKey, state: string): Partial<Facts> {
  return { [fact]: FROM_STATE[fact](state) } as Partial<Facts>
}

/** Returns a new profile with the given facts set. Used by the form, OCR and chatbot. */
export function applyFields(profile: Profile, patch: Partial<Facts>, source: Source, confidence = 1): Profile {
  const facts = { ...profile.facts }
  for (const [key, value] of Object.entries(patch) as [FactKey, Facts[FactKey]][]) {
    if (value === undefined) continue
    ;(facts as Record<string, unknown>)[key] = { value, source, confidence }
  }
  return { ...profile, facts }
}
