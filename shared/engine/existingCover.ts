/**
 * Turns the policies a family has already saved in the app into existing cover, so the Life Plan
 * doesn't suggest what they already have and the risks reflect real gaps.
 */
import type { CoverType, SchemeId } from './contracts.ts'

/** The fields we need from a saved policy (a subset of the app's PolicyDocument). */
export type SavedPolicy = {
  insuranceType: 'HEALTH' | 'LIFE' | 'MOTOR' | 'CROP' | 'LIVESTOCK' | 'OTHER'
  status: 'DRAFT' | 'CONFIRMED'
  insurerName: string | null
  expiryDate: string | null
  originalFilename?: string | null
}

const BY_TYPE: Partial<Record<SavedPolicy['insuranceType'], CoverType>> = {
  HEALTH: 'HEALTH',
  LIFE: 'LIFE',
  CROP: 'CROP',
  LIVESTOCK: 'LIVESTOCK',
}

/** Scheme names as people and insurers write them. */
const BY_NAME: [RegExp, SchemeId, CoverType][] = [
  [/pm-?jay|ayushman|jan arogya/i, 'PMJAY', 'HEALTH'],
  [/pmsby|suraksha bima/i, 'PMSBY', 'ACCIDENT'],
  [/pmjjby|jeevan jyoti/i, 'PMJJBY', 'LIFE'],
  [/pmfby|fasal bima/i, 'PMFBY', 'CROP'],
  [/\bapy\b|atal pension/i, 'APY', 'PENSION'],
  [/pashu|livestock|cattle|pashudhan/i, 'LIVESTOCK', 'LIVESTOCK'],
]

export function coverFromPolicies(policies: readonly SavedPolicy[], today: string): { enrolled: SchemeId[]; cover: CoverType[] } {
  const enrolled = new Set<SchemeId>()
  const cover = new Set<CoverType>()
  for (const p of policies) {
    // Drafts and expired policies don't protect anyone.
    if (p.status !== 'CONFIRMED') continue
    if (p.expiryDate && p.expiryDate < today) continue
    const type = BY_TYPE[p.insuranceType]
    if (type) cover.add(type)
    const text = `${p.insurerName ?? ''} ${p.originalFilename ?? ''}`
    for (const [pattern, scheme, schemeCover] of BY_NAME) {
      if (pattern.test(text)) {
        enrolled.add(scheme)
        cover.add(schemeCover)
      }
    }
  }
  return { enrolled: [...enrolled], cover: [...cover] }
}
