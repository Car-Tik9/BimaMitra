import type { InsuranceType } from '@prisma/client'
import { AppError } from '../../lib/errors.js'
import { getSchemeById, getSchemeByInsuranceType, listSchemes, type SchemeRecord } from './scheme.catalog.js'

function toSchemeResponse(scheme: SchemeRecord) {
  return {
    id: scheme.id,
    insuranceType: scheme.insuranceType,
    name: scheme.name,
    summary: scheme.summary,
    covered: scheme.covered,
    notCovered: scheme.notCovered,
    claimSteps: scheme.claimSteps,
    documentsNeeded: scheme.documentsNeeded,
    importantNotes: scheme.importantNotes,
  }
}

export function listAllSchemes() {
  return listSchemes().map(toSchemeResponse)
}

export function getScheme(id: string) {
  const scheme = getSchemeById(id)
  if (!scheme) {
    throw new AppError('not-found', 'Scheme was not found.', 404)
  }
  return toSchemeResponse(scheme)
}

export function getSchemeForType(insuranceType: InsuranceType) {
  const scheme = getSchemeByInsuranceType(insuranceType)
  if (!scheme) {
    throw new AppError('not-found', 'Scheme was not found for this insurance type.', 404)
  }
  return toSchemeResponse(scheme)
}
