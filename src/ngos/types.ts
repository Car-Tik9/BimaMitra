export type NgoVerificationStatus = 'VERIFIED' | 'PARTIALLY_VERIFIED' | 'UNVERIFIED'

export type NgoRecommendation = {
  id: string
  slug: string
  type: string
  name: string
  description: string
  shortDescription: string
  whoCanUse?: string
  categories: string[]
  category: string
  services: string[]
  serviceTags: string[]
  operationalAreas: string[]
  locationLabel: string
  mobile: string | null
  email: string | null
  website: string | null
  applicationUrl: string | null
  sourceUrl?: string
  verificationStatus: NgoVerificationStatus
  whyRecommended: string
  matchReasons: string[]
  assistanceType: 'RELATED_SUPPORT'
  matchTier?: 'EXACT' | 'RELATED'
}

export type NgoRecommendationsResponse = {
  claimType: string
  location: {
    state: string | null
    district: string | null
    village: string | null
  }
  hasVerifiedMatches: boolean
  hasPartiallyVerifiedMatches: boolean
  total: number
  limit: number
  offset: number
  ngos: NgoRecommendation[]
  governmentSchemes: NgoRecommendation[]
  recommendations: NgoRecommendation[]
}
