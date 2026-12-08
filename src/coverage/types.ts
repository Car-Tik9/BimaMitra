import type { InsuranceType } from '@/policies/types'

export type LocalizedText = { en: string; te: string }

export type Scheme = {
  id: string
  insuranceType: InsuranceType
  name: LocalizedText
  summary: LocalizedText
  covered: LocalizedText[]
  notCovered: LocalizedText[]
  claimSteps: LocalizedText[]
  documentsNeeded: LocalizedText[]
  importantNotes: LocalizedText[]
}

export type CoverageStatusKind = 'active' | 'endingSoon' | 'expired' | 'unknown' | 'inactive'

export type CoverageStatus = {
  kind: CoverageStatusKind
  daysRemaining: number | null
}
