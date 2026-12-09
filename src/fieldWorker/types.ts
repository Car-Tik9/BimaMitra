export type IndividualSummary = {
  id: string
  fullName: string
  mobileMasked: string
  mobile?: string | null
  village: string | null
  district: string | null
  stateName: string | null
  preferredLanguage: string
  hasActiveConsent?: boolean
  consentExpiresAt?: string | null
  activeClaimPreparationCount?: number
  pendingFollowUpCount?: number
}

export type WorkerDashboard = {
  stats: {
    assignedFamilies: number
    activeAssistanceCases: number
    pendingFollowUps: number
    pendingSynchronisation: number
  }
  recentActivity: Array<{
    id: string
    individual: IndividualSummary
    assistanceType: string
    status: string
    lastUpdatedAt: string
  }>
  lastSuccessfulSyncAt: string
}

export type IndividualProfile = {
  individual: IndividualSummary
  policies: Array<{
    id: string
    insuranceType: string
    status: string
    insurerName: string | null
    policyNumberMasked: string | null
    policyholderName: string | null
    startDate: string | null
    expiryDate: string | null
    sumInsured: number | null
    pendingIndividualConfirm: boolean
  }>
  renewals: Array<{ id: string; insuranceType: string; expiryDate: string }>
  expiredPolicies: Array<{ id: string; insuranceType: string; expiryDate: string }>
  assistanceHistory: Array<{
    id: string
    assistanceType: string
    status: string
    startedAt: string
    lastUpdatedAt: string
    notes: string | null
  }>
  claimPreparations: Array<{
    id: string
    incidentType: string
    preparationStatus: string
    updatedAt: string
    policyId: string | null
  }>
  followUps: Array<{
    id: string
    description: string
    dueDate: string
    priority: string
    status: string
  }>
}

export type ClaimPreparation = {
  id: string
  individualId: string
  policyId: string | null
  incidentType: string
  incidentDate: string | null
  incidentLocation: string | null
  affectedPersonOrProperty: string | null
  incidentDescription: string | null
  preparationStatus: string
  individualConfirmedAt: string | null
  updatedAt: string
  requirements: {
    documentsNeeded: string[]
    claimSteps: string[]
    deadlines: string | null
    contactInfo: string | null
    fallbackNotice: string | null
  }
  checklist: Array<{
    id: string
    documentType: string
    requirementSource: string
    status: string
    notes: string | null
  }>
  documents: Array<{
    id: string
    checklistItemId: string | null
    originalFilename: string
    mimeType: string
    fileSize: number
  }>
}
