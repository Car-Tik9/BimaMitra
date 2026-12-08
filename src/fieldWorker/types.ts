export type FamilySummary = {
  id: string
  fullName: string
  mobileMasked: string
  village: string | null
  district: string | null
  stateName: string | null
  preferredLanguage: string
  hasActiveConsent?: boolean
  consentExpiresAt?: string | null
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
    family: FamilySummary
    assistanceType: string
    status: string
    lastUpdatedAt: string
  }>
  lastSuccessfulSyncAt: string
}

export type FamilyProfile = {
  family: FamilySummary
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
    pendingFamilyConfirm: boolean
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
  familyId: string
  policyId: string | null
  incidentType: string
  incidentDate: string | null
  incidentLocation: string | null
  affectedPersonOrProperty: string | null
  incidentDescription: string | null
  preparationStatus: string
  familyConfirmedAt: string | null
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
