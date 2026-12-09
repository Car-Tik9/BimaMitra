/**
 * Shared types for the reasoning engine. The app (offline), the server and the chatbot all use these.
 * Change only with agreement from everyone who builds against them.
 */

export type Lang = 'en' | 'te'
export type Text = { en: string; te: string }

export type Source = 'SELF' | 'FIELD_WORKER' | 'OCR' | 'CHAT' | 'INFERRED'

/** One profile value plus where it came from. Values below MIN_CONFIDENCE are ignored as evidence. */
export type Field<T> = { value: T | null; source: Source; confidence: number }

export type Occupation = 'farmer' | 'agri_labour' | 'livestock_keeper' | 'daily_wage' | 'salaried'
export type RationCard = 'AAY_BPL' | 'APL' | 'NONE'
export type HouseType = 'KUTCHA' | 'PUCCA' | 'NONE'

/** Raw facts as a person would say them ("I have 3 cows", "I am 45"). The engine turns them into bands. */
export type Facts = {
  age: number // age of the main earner
  occupation: Occupation
  rationCard: RationCard
  houseType: HouseType
  taxPayer: boolean
  landAcres: number
  livestockCount: number
  bankAccount: boolean
}
export type FactKey = keyof Facts

export type SchemeId = 'PMSBY' | 'PMJJBY' | 'APY' | 'PMJAY' | 'PMFBY' | 'KCC' | 'PMAYG' | 'LIVESTOCK'

export type Profile = {
  householdId: string
  facts: { [K in FactKey]?: Field<Facts[K]> }
  /** Schemes the family is already enrolled in. */
  enrolled: SchemeId[]
  /** Kinds of cover the family already has, from policies saved in the app. */
  existingCover?: CoverType[]
}

export type CoverType = 'HEALTH' | 'LIFE' | 'ACCIDENT' | 'CROP' | 'LIVESTOCK' | 'PENSION'

export type SchemeStatus = 'ELIGIBLE' | 'NOT' | 'UNKNOWN' | 'ENROLLED'

export type SchemeResult = {
  schemeId: SchemeId
  name: Text
  benefit: Text
  status: SchemeStatus
  /** P(eligible) from the Bayesian network: 1 or 0 when the rules already decide. */
  probability: number
  /** Ranking score: probability x benefit weight, 0 if already enrolled. */
  priority: number
  reason: Text
  missingFields: FactKey[]
  source: string
  /** What the family or field worker must still check (official list, documents, local rules). */
  note: Text
  /** Rule checked against the official source (see schemes.ts for the date). */
  verified: boolean
}

export type AnswerOption = { label: Text; patch: Partial<Facts> }

export type Question = {
  field: FactKey
  text: Text
  options: AnswerOption[]
  /** Expected drop in uncertainty (bits, weighted by benefit) if this is answered. */
  infoGain: number
}

export type Risk = { id: string; label: Text; p: number }

export type LifePlan = {
  schemes: SchemeResult[]
  risks: Risk[]
  nextQuestion: Question | null
  generatedAt: string
}
