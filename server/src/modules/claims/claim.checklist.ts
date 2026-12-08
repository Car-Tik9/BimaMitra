import type { IncidentType, InsuranceType } from '@prisma/client'

const COMMON = ['Policy document', 'Identity proof', 'Bank account details']

const BY_INCIDENT: Record<IncidentType, string[]> = {
  ILLNESS_HOSPITALISATION: ['Hospital bills', 'Discharge summary', 'Medical records'],
  ACCIDENT: ['Accident report', 'Hospital bills', 'Medical records'],
  CROP_LOSS: ['Land or crop-related records', 'Damage report / survey note'],
  LIVESTOCK_LOSS: ['Livestock identification or veterinary records'],
  DEATH_OF_EARNING_MEMBER: ['Death certificate', 'Nominee KYC'],
}

const BY_POLICY: Partial<Record<InsuranceType, string[]>> = {
  HEALTH: ['Hospital bills', 'Discharge summary'],
  LIFE: ['Death certificate', 'Nominee KYC'],
  MOTOR: ['Accident report', 'Vehicle RC copy'],
  CROP: ['Land or crop-related records'],
  LIVESTOCK: ['Livestock identification or veterinary records'],
}

const STOP_WORDS = new Set(['and', 'or', 'of', 'the', 'if', 'required', 'copy', 'a', 'any'])
const SYNONYMS: Record<string, string> = { identity: 'id', kyc: 'id', bills: 'bill', records: 'record' }

function documentWords(name: string) {
  return new Set(
    name
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((word) => word && !STOP_WORDS.has(word))
      .map((word) => SYNONYMS[word] ?? word),
  )
}

/**
 * Removes items already covered by a more specific one, e.g. "Bank account details" when
 * "Bank account details of nominee" is listed. Keeps the first of exact duplicates.
 */
export function dedupeDocumentTypes(items: string[]) {
  const words = items.map(documentWords)
  return items.filter((_, i) =>
    !words.some(
      (other, j) =>
        j !== i &&
        [...words[i]].every((word) => other.has(word)) &&
        (other.size > words[i].size || (other.size === words[i].size && j < i)),
    ),
  )
}

export function buildChecklistDocumentTypes(input: {
  incidentType: IncidentType
  insuranceType?: InsuranceType | null
  schemeDocuments?: string[]
}) {
  const set = new Set<string>([
    ...COMMON,
    ...BY_INCIDENT[input.incidentType],
    ...(input.insuranceType ? BY_POLICY[input.insuranceType] ?? [] : []),
    ...(input.schemeDocuments ?? []),
  ])
  return dedupeDocumentTypes([...set])
}

export const REQUIREMENTS_FALLBACK =
  'Please confirm the requirements with the insurance company or relevant scheme authority.'
