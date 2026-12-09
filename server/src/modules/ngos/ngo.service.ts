import type { Role } from '@prisma/client'
import { prisma } from '../../db/prisma.js'
import { AppError } from '../../lib/errors.js'
import { assertWorkerCanAccessIndividual } from '../field-worker/access.service.js'
import {
  CLAIM_NGO_MAPPINGS,
  normaliseClaimType,
  type ClaimTypeKey,
  type MatchTier,
} from './ngo.mapping.js'

export type DirectoryVerificationStatus = 'VERIFIED' | 'PARTIALLY_VERIFIED' | 'UNVERIFIED'

type DirectoryRow = {
  id: string
  slug: string
  type: string
  name: string
  description: string
  whoCanUse: string
  services: string[]
  serviceAreas: string[]
  category: string
  contactPhone: string | null
  contactEmail: string | null
  website: string | null
  applicationUrl: string | null
  sourceUrl: string
  sourceCheckedAt: Date | null
}

export type DirectoryRecommendation = {
  id: string
  slug: string
  type: string
  name: string
  description: string
  shortDescription: string
  whoCanUse: string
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
  sourceUrl: string
  verificationStatus: DirectoryVerificationStatus
  whyRecommended: string
  matchReasons: string[]
  assistanceType: 'RELATED_SUPPORT'
  matchTier: MatchTier
}

function includesKeyword(haystack: string, keyword: string) {
  return haystack.toLowerCase().includes(keyword.toLowerCase())
}

function textBlob(parts: Array<string | null | undefined>) {
  return parts.filter(Boolean).join(' | ').toLowerCase()
}

function truncateText(value: string, max = 140) {
  const cleaned = value.replace(/\s+/g, ' ').trim()
  if (cleaned.length <= max) return cleaned
  const slice = cleaned.slice(0, max)
  const lastSpace = slice.lastIndexOf(' ')
  return `${(lastSpace > 60 ? slice.slice(0, lastSpace) : slice).trim()}…`
}

/**
 * support_directory_entries has no verificationStatus column.
 * Never invent VERIFIED. sourceCheckedAt → PARTIALLY_VERIFIED; else UNVERIFIED.
 */
export function deriveVerificationStatus(row: {
  sourceCheckedAt: Date | string | null
}): DirectoryVerificationStatus {
  if (row.sourceCheckedAt) return 'PARTIALLY_VERIFIED'
  return 'UNVERIFIED'
}

export function verificationRank(status: DirectoryVerificationStatus) {
  if (status === 'VERIFIED') return 0
  if (status === 'PARTIALLY_VERIFIED') return 1
  return 2
}

export function classifyRelevance(
  row: Pick<DirectoryRow, 'category' | 'services'>,
  claimType: ClaimTypeKey,
): { tier: MatchTier; matchedKeywords: string[] } | null {
  const mapping = CLAIM_NGO_MAPPINGS[claimType]
  const servicesText = textBlob(row.services)
  const categoryText = (row.category || '').toLowerCase()
  const exactHits = mapping.exactServiceKeywords.filter((keyword) => includesKeyword(servicesText, keyword))
  if (exactHits.length) {
    return { tier: 'EXACT', matchedKeywords: exactHits }
  }
  const relatedHits = mapping.relatedKeywords.filter(
    (keyword) => includesKeyword(servicesText, keyword) || includesKeyword(categoryText, keyword),
  )
  if (relatedHits.length) {
    return { tier: 'RELATED', matchedKeywords: relatedHits }
  }
  return null
}

export function classifyLocation(
  serviceAreas: string[],
  location: { state: string | null; district: string | null; village: string | null },
) {
  const areas = textBlob(serviceAreas)
  const district = location.district?.trim() || ''
  const state = location.state?.trim() || ''
  const village = location.village?.trim() || ''

  const districtMatch = Boolean(district && includesKeyword(areas, district))
  const stateMatch = Boolean(state && includesKeyword(areas, state))
  const villageMatch = Boolean(village && includesKeyword(areas, village))
  const nationwide =
    includesKeyword(areas, 'all india') ||
    includesKeyword(areas, 'all-india') ||
    includesKeyword(areas, 'nationwide') ||
    includesKeyword(areas, 'across india') ||
    includesKeyword(areas, 'from across india')

  return { districtMatch, stateMatch, villageMatch, nationwide }
}

/** Relevance + location + contact only. Verification is applied as a separate sort key. */
export function scoreRecommendation(input: {
  tier: MatchTier
  districtMatch: boolean
  stateMatch: boolean
  villageMatch: boolean
  nationwide: boolean
  hasPhone: boolean
  hasEmail: boolean
  hasWebsite: boolean
}) {
  let score = 0
  if (input.tier === 'EXACT' && input.districtMatch) score = 1000
  else if (input.tier === 'EXACT' && input.stateMatch) score = 800
  else if (input.tier === 'EXACT' && input.nationwide) score = 600
  else if (input.tier === 'EXACT') score = 450
  else if (input.tier === 'RELATED' && input.districtMatch) score = 500
  else if (input.tier === 'RELATED' && input.stateMatch) score = 400
  else if (input.tier === 'RELATED' && input.nationwide) score = 250
  else if (input.tier === 'RELATED') score = 120
  else return 0

  if (input.villageMatch) score += 50
  if (input.hasPhone) score += 5
  if (input.hasEmail) score += 5
  if (input.hasWebsite) score += 5
  return score
}

function buildWhyRecommended(input: {
  tier: MatchTier
  districtMatch: boolean
  stateMatch: boolean
  nationwide: boolean
  language: 'EN' | 'TE' | 'HI'
}) {
  const te = input.language === 'TE'
  const hi = input.language === 'HI'
  if (input.tier === 'EXACT' && input.districtMatch) {
    if (te) return 'మీ జిల్లాలో వ్యవసాయం/సంబంధిత సహాయం అందిస్తుంది.'
    if (hi) return 'आपके जिले में संबंधित सहायता प्रदान करता है।'
    return 'Provides claim-related support in your district.'
  }
  if (input.tier === 'EXACT' && input.stateMatch) {
    if (te) return 'మీ రాష్ట్రంలో సంబంధిత సహాయం అందిస్తుంది.'
    if (hi) return 'आपके राज्य में संबंधित सहायता प्रदान करता है।'
    return 'Provides claim-related support in your state.'
  }
  if (input.tier === 'EXACT') {
    if (te) return 'మీ క్లెయిమ్ రకానికి సంబంధించిన సేవలు అందిస్తుంది.'
    if (hi) return 'आपके दावे के प्रकार से जुड़ी सेवाएँ प्रदान करता है।'
    return 'Provides services related to your claim type.'
  }
  if (input.districtMatch) {
    if (te) return 'మీ జిల్లాలో సంబంధిత మద్దతు అందించవచ్చు.'
    if (hi) return 'आपके जिले में संबंधित सहायता दे सकता है।'
    return 'May offer related support in your district.'
  }
  if (input.stateMatch) {
    if (te) return 'మీ రాష్ట్రంలో సంబంధిత మద్దతు అందించవచ్చు.'
    if (hi) return 'आपके राज्य में संबंधित सहायता दे सकता है।'
    return 'May offer related support in your state.'
  }
  if (input.nationwide) {
    if (te) return 'భారతదేశం అంతటా పని చేస్తుంది; స్థానిక అందుబాటును నిర్ధారించండి.'
    if (hi) return 'भारत भर में कार्य; स्थानीय उपलब्धता की पुष्टि करें।'
    return 'Works across India; confirm local availability.'
  }
  if (te) return 'మీ పరిస్థితికి సంబంధిత మద్దతు అందించవచ్చు.'
  if (hi) return 'आपकी स्थिति के लिए संबंधित सहायता दे सकता है।'
  return 'May offer related support for your situation.'
}

function buildLocationLabel(
  locationMatch: ReturnType<typeof classifyLocation>,
  familyLocation: { state: string | null; district: string | null },
  serviceAreas: string[],
) {
  if (locationMatch.districtMatch && familyLocation.district) {
    return [familyLocation.district, familyLocation.state].filter(Boolean).join(', ')
  }
  if (locationMatch.stateMatch && familyLocation.state) {
    return familyLocation.state
  }
  if (locationMatch.nationwide) return 'All India'
  const first = serviceAreas[0]?.trim()
  if (!first) return 'Confirm locally'
  // Keep long verification notes out of the card body.
  if (first.length > 60 || /not verified|confirm/i.test(first)) return 'Confirm locally'
  return first
}

function buildServiceTags(row: DirectoryRow) {
  const fromCategories = row.category
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
  const fromServices = row.services
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 40)
  const tags = [...fromCategories, ...fromServices]
  const unique: string[] = []
  for (const tag of tags) {
    const key = tag.toLowerCase()
    if (unique.some((existing) => existing.toLowerCase() === key)) continue
    unique.push(tag)
    if (unique.length >= 3) break
  }
  return unique
}

async function resolveFamilyContext(input: {
  actorUserId: string
  actorRole: Role
  individualId?: string | null
}) {
  if (input.actorRole !== 'INDIVIDUAL' && input.actorRole !== 'FIELD_WORKER') {
    throw new AppError('forbidden', 'NGO recommendations are available to families and field workers.', 403)
  }
  if (input.actorRole === 'INDIVIDUAL') {
    const family = await prisma.user.findUnique({ where: { id: input.actorUserId } })
    if (!family || family.role !== 'INDIVIDUAL') {
      throw new AppError('forbidden', 'Individual access only.', 403)
    }
    return family
  }

  if (!input.individualId) {
    throw new AppError('invalid-request', 'individualId is required for field workers.', 400)
  }
  await assertWorkerCanAccessIndividual(input.actorUserId, input.individualId)
  const family = await prisma.user.findUnique({ where: { id: input.individualId } })
  if (!family || family.role !== 'INDIVIDUAL') {
    throw new AppError('not-found', 'Individual was not found.', 404)
  }
  return family
}

async function loadDirectoryEntries(): Promise<DirectoryRow[]> {
  return prisma.$queryRaw<DirectoryRow[]>`
    SELECT
      id,
      slug,
      type::text AS type,
      name,
      description,
      "whoCanUse",
      services,
      "serviceAreas",
      category,
      "contactPhone",
      "contactEmail",
      website,
      "applicationUrl",
      "sourceUrl",
      "sourceCheckedAt"
    FROM support_directory_entries
    WHERE type::text IN ('NGO', 'GOVERNMENT_SCHEME')
  `
}

function toRecommendation(
  row: DirectoryRow,
  claimType: ClaimTypeKey,
  familyLocation: { state: string | null; district: string | null; village: string | null },
  language: 'EN' | 'TE' | 'HI',
): { score: number; verificationStatus: DirectoryVerificationStatus; recommendation: DirectoryRecommendation } | null {
  const relevance = classifyRelevance(row, claimType)
  if (!relevance) return null
  const locationMatch = classifyLocation(row.serviceAreas, familyLocation)
  const verificationStatus = deriveVerificationStatus(row)
  const score = scoreRecommendation({
    tier: relevance.tier,
    ...locationMatch,
    hasPhone: Boolean(row.contactPhone),
    hasEmail: Boolean(row.contactEmail),
    hasWebsite: Boolean(row.website),
  })
  if (score <= 0) return null

  const whyRecommended = buildWhyRecommended({
    tier: relevance.tier,
    districtMatch: locationMatch.districtMatch,
    stateMatch: locationMatch.stateMatch,
    nationwide: locationMatch.nationwide,
    language,
  })

  return {
    score,
    verificationStatus,
    recommendation: {
      id: row.id,
      slug: row.slug,
      type: row.type,
      name: row.name,
      description: row.description,
      shortDescription: truncateText(row.description, 140),
      whoCanUse: row.whoCanUse,
      categories: row.category
        .split(';')
        .map((part) => part.trim())
        .filter(Boolean),
      category: row.category,
      services: row.services,
      serviceTags: buildServiceTags(row),
      operationalAreas: row.serviceAreas,
      locationLabel: buildLocationLabel(locationMatch, familyLocation, row.serviceAreas),
      mobile: row.contactPhone,
      email: row.contactEmail,
      website: row.website,
      applicationUrl: row.applicationUrl,
      sourceUrl: row.sourceUrl,
      verificationStatus,
      whyRecommended,
      matchReasons: [whyRecommended],
      assistanceType: 'RELATED_SUPPORT',
      matchTier: relevance.tier,
    },
  }
}

function sortScored(
  items: Array<{ score: number; verificationStatus: DirectoryVerificationStatus; recommendation: DirectoryRecommendation }>,
) {
  return items.sort((a, b) => {
    const byVerification = verificationRank(a.verificationStatus) - verificationRank(b.verificationStatus)
    if (byVerification !== 0) return byVerification
    if (b.score !== a.score) return b.score - a.score
    return a.recommendation.name.localeCompare(b.recommendation.name)
  })
}

export async function recommendNgos(input: {
  actorUserId: string
  actorRole: Role
  claimType: string
  individualId?: string | null
  limit?: number
  offset?: number
}) {
  const claimType = normaliseClaimType(input.claimType)
  if (!claimType) {
    throw new AppError('invalid-request', 'Unsupported claim type.', 400)
  }

  const family = await resolveFamilyContext(input)
  const language = (family.preferredLanguage || 'EN') as 'EN' | 'TE' | 'HI'
  const location = {
    state: family.stateName,
    district: family.district,
    village: family.village,
  }

  // Return a full ranked set so the UI can show top 3 + expand.
  const limit = Math.min(Math.max(input.limit ?? 40, 1), 60)
  const offset = Math.max(input.offset ?? 0, 0)
  const rows = await loadDirectoryEntries()

  const ngoScored: Array<{
    score: number
    verificationStatus: DirectoryVerificationStatus
    recommendation: DirectoryRecommendation
  }> = []
  const schemeScored: typeof ngoScored = []

  for (const row of rows) {
    const mapped = toRecommendation(row, claimType, location, language)
    if (!mapped) continue
    if (row.type === 'GOVERNMENT_SCHEME') schemeScored.push(mapped)
    else if (row.type === 'NGO') ngoScored.push(mapped)
  }

  const ngosSorted = sortScored(ngoScored)
  const schemesSorted = sortScored(schemeScored)
  const ngos = ngosSorted.map((item) => item.recommendation)
  const governmentSchemes = schemesSorted.map((item) => item.recommendation)
  const page = ngos.slice(offset, offset + limit)

  return {
    claimType,
    location: {
      state: location.state,
      district: location.district,
      village: location.village,
    },
    hasVerifiedMatches: ngos.some((item) => item.verificationStatus === 'VERIFIED'),
    hasPartiallyVerifiedMatches: ngos.some((item) => item.verificationStatus === 'PARTIALLY_VERIFIED'),
    total: ngos.length,
    limit,
    offset,
    ngos,
    governmentSchemes,
    /** @deprecated Prefer `ngos` — kept for older clients. NGO entries only. */
    recommendations: page,
  }
}
