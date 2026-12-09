import { describe, expect, it } from 'vitest'
import { documentGuide } from './documentGuide'

// Every document type the server's checklist can produce (server/src/modules/claims/claim.checklist.ts + scheme lists).
const CHECKLIST_DOCS = [
  'Policy document', 'Identity proof', 'Bank account details', 'Hospital bills', 'Discharge summary', 'Medical records',
  'Accident report', 'Land or crop-related records', 'Damage report / survey note', 'Livestock identification or veterinary records',
  'Death certificate', 'Nominee KYC', 'Vehicle RC copy', 'Doctor prescription and reports', 'Policy number and policyholder ID proof',
  'FIR / accident report', 'Post-mortem report', 'Ear tag photo', 'Veterinary certificate', 'Sowing certificate', 'Claim form',
]

describe('where to get each claim document (C-4)', () => {
  it('has guidance for every document the checklist can ask for', () => {
    for (const doc of CHECKLIST_DOCS) expect(documentGuide(doc), doc).not.toBeNull()
  })
  it('picks the specific guide, not a general one', () => {
    expect(documentGuide('Nominee KYC')!.where.en).toContain("nominee's")
    expect(documentGuide('Post-mortem report')!.where.en).toContain('post-mortem')
    expect(documentGuide('Ear tag photo')!.where.en).toContain('tag')
    expect(documentGuide('Death certificate')!.tip!.en).toContain('21 days')
  })
  it('returns nothing for documents it does not know, rather than guessing', () => {
    expect(documentGuide('Ration card of the in-laws')).toBeNull()
  })
})
