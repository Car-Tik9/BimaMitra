import type { ClaimPreparation } from '@/fieldWorker/types'

/** Priority buckets for Individual dashboard claim lists (lower = higher priority). */
export type ClaimSortBucket = 'action' | 'progress' | 'draft' | 'completed'

const COMPLETED_STATUSES = new Set(['READY_FOR_EXTERNAL_SUBMISSION', 'CLOSED'])
const PROGRESS_STATUSES = new Set(['IN_PROGRESS', 'DOCUMENTS_PENDING'])

export function claimSortBucket(claim: ClaimPreparation): ClaimSortBucket {
  if (
    claim.preparationStatus === 'READY_FOR_INDIVIDUAL_REVIEW' ||
    claim.pendingAssistanceCount > 0
  ) {
    return 'action'
  }
  if (PROGRESS_STATUSES.has(claim.preparationStatus)) return 'progress'
  if (claim.preparationStatus === 'DRAFT') return 'draft'
  if (COMPLETED_STATUSES.has(claim.preparationStatus)) return 'completed'
  // Unknown active statuses still surface above drafts.
  return 'progress'
}

const BUCKET_ORDER: Record<ClaimSortBucket, number> = {
  action: 0,
  progress: 1,
  draft: 2,
  completed: 3,
}

export function sortClaimPreparations(items: ClaimPreparation[]): ClaimPreparation[] {
  return [...items].sort((a, b) => {
    const bucketDiff = BUCKET_ORDER[claimSortBucket(a)] - BUCKET_ORDER[claimSortBucket(b)]
    if (bucketDiff !== 0) return bucketDiff
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  })
}

export function claimPrimaryAction(
  claim: ClaimPreparation,
): 'continue' | 'details' | 'summary' {
  if (claim.preparationStatus === 'DRAFT') return 'continue'
  if (COMPLETED_STATUSES.has(claim.preparationStatus)) return 'summary'
  return 'details'
}
