import { describe, expect, it } from 'vitest'
import { buildChecklistDocumentTypes, dedupeDocumentTypes } from '../src/modules/claims/claim.checklist.js'

describe('claim checklist', () => {
  it('drops generic items covered by more specific scheme documents', () => {
    const list = buildChecklistDocumentTypes({
      incidentType: 'DEATH_OF_EARNING_MEMBER',
      insuranceType: 'LIFE',
      schemeDocuments: ['Death certificate', 'Policy document and nominee ID', 'Bank account details of nominee'],
    })
    expect(list).toEqual(['Identity proof', 'Death certificate', 'Policy document and nominee ID', 'Bank account details of nominee'])
  })

  it('keeps distinct items and merges health duplicates', () => {
    const list = buildChecklistDocumentTypes({
      incidentType: 'ILLNESS_HOSPITALISATION',
      insuranceType: 'HEALTH',
      schemeDocuments: ['Policy number and policyholder ID proof', 'Hospital bills and discharge summary', 'Doctor prescription and reports'],
    })
    expect(list).toEqual([
      'Policy document',
      'Bank account details',
      'Medical records',
      'Policy number and policyholder ID proof',
      'Hospital bills and discharge summary',
      'Doctor prescription and reports',
    ])
  })

  it('keeps the first of exact duplicates', () => {
    expect(dedupeDocumentTypes(['Death certificate', 'death certificate'])).toEqual(['Death certificate'])
  })
})
