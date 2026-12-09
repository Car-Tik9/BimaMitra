/**
 * Configurable claim-type → directory keyword mapping.
 * Keywords match free-text `category` and `services` values in support_directory_entries.
 *
 * Schema note: support_directory_entries has no verificationStatus column.
 * Verification is derived from sourceCheckedAt (see ngo.service.ts).
 */

export type ClaimTypeKey =
  | 'ILLNESS_HOSPITALISATION'
  | 'ACCIDENT'
  | 'CROP_LOSS'
  | 'LIVESTOCK_LOSS'
  | 'DEATH_OF_EARNING_MEMBER'
  | 'OTHER'

export type ClaimTypeInput = ClaimTypeKey | 'HEALTH' | 'HOSPITALISATION' | 'DEATH' | 'LIFE_INSURANCE'

export type MatchTier = 'EXACT' | 'RELATED'

export type ClaimNgoMapping = {
  claimType: ClaimTypeKey
  /** Prefer matches against the services[] array (exact tier). */
  exactServiceKeywords: string[]
  /** Broader category / service keywords (related tier). */
  relatedKeywords: string[]
}

/** Normalise aliases from the product brief onto IncidentType values. */
export function normaliseClaimType(raw: string): ClaimTypeKey | null {
  const value = raw.trim().toUpperCase()
  if (value === 'HEALTH' || value === 'HOSPITALISATION') return 'ILLNESS_HOSPITALISATION'
  if (value === 'DEATH' || value === 'LIFE_INSURANCE') return 'DEATH_OF_EARNING_MEMBER'
  if (
    value === 'ILLNESS_HOSPITALISATION' ||
    value === 'ACCIDENT' ||
    value === 'CROP_LOSS' ||
    value === 'LIVESTOCK_LOSS' ||
    value === 'DEATH_OF_EARNING_MEMBER' ||
    value === 'OTHER'
  ) {
    return value
  }
  return null
}

/**
 * Keep this list editable — admins can extend keywords without schema changes.
 * Keywords are matched case-insensitively as substrings.
 */
export const CLAIM_NGO_MAPPINGS: Record<ClaimTypeKey, ClaimNgoMapping> = {
  ILLNESS_HOSPITALISATION: {
    claimType: 'ILLNESS_HOSPITALISATION',
    exactServiceKeywords: [
      'health',
      'nutrition',
      'patient',
      'hospital',
      'medical',
      'blood',
      'first aid',
      'counselling and health',
      'health and wellness',
      'public health',
    ],
    relatedKeywords: [
      'health',
      'disability',
      'social protection',
      'financial',
      'pension',
      'disaster relief',
      'senior care',
    ],
  },
  ACCIDENT: {
    claimType: 'ACCIDENT',
    exactServiceKeywords: [
      'emergency',
      'disaster response',
      'disaster relief',
      'first aid',
      'rehabilitation',
      'legal aid',
      'blood',
      'health',
    ],
    relatedKeywords: [
      'health',
      'disaster',
      'emergency',
      'legal',
      'social protection',
      'rights',
      'relief',
    ],
  },
  CROP_LOSS: {
    claimType: 'CROP_LOSS',
    exactServiceKeywords: [
      'agriculture',
      'agricultural',
      'farmer',
      'crop',
      'foodgrain',
      'livelihood development',
      'rural livelihood',
      'community institution',
    ],
    relatedKeywords: [
      'agriculture',
      'rural',
      'livelihood',
      'disaster',
      'environment',
      'food',
      'farmer',
    ],
  },
  LIVESTOCK_LOSS: {
    claimType: 'LIVESTOCK_LOSS',
    exactServiceKeywords: [
      'livestock',
      'veterinary',
      'animal welfare',
      'farmer',
      'livelihood support',
      'livelihood development',
      'agriculture and community',
    ],
    relatedKeywords: [
      'livestock',
      'veterinary',
      'animal welfare',
      'farmer',
      'rural livelihood',
      'livelihood',
      'agriculture',
    ],
  },
  DEATH_OF_EARNING_MEMBER: {
    claimType: 'DEATH_OF_EARNING_MEMBER',
    exactServiceKeywords: [
      'pension',
      'legal aid',
      'financial assistance',
      'social protection',
      'family support',
      'rehabilitation',
      'livelihood',
      'rights',
    ],
    relatedKeywords: [
      'social protection',
      'legal',
      'financial',
      'pension',
      'women',
      'family',
      'senior',
      'livelihood',
    ],
  },
  OTHER: {
    claimType: 'OTHER',
    exactServiceKeywords: ['livelihood', 'rural', 'community', 'social protection', 'education support'],
    relatedKeywords: ['rural', 'livelihood', 'social', 'education', 'community'],
  },
}
