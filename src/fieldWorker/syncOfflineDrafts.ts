import { claimService } from '@/claims/ClaimService'
import { fieldWorkerService } from '@/fieldWorker/FieldWorkerService'
import {
  deleteOfflineDraft,
  listOfflineDrafts,
  type OfflineDraft,
} from '@/fieldWorker/offlineDrafts'

export async function syncOfflineDrafts() {
  if (!navigator.onLine) return { synced: 0, failed: 0 }
  const drafts = (await listOfflineDrafts()).filter((draft) => !draft.synced)
  let synced = 0
  let failed = 0

  for (const draft of drafts) {
    const ok = await syncOne(draft)
    if (ok) {
      await deleteOfflineDraft(draft.id)
      synced += 1
    } else {
      failed += 1
    }
  }

  return { synced, failed }
}

async function syncOne(draft: OfflineDraft) {
  if (draft.type === 'claim-prep') {
    const result = await claimService.create(draft.payload)
    return result.ok
  }
  if (draft.type === 'follow-up') {
    const payload = draft.payload as {
      individualId: string
      assistanceSessionId?: string
      description: string
      dueDate: string
      priority: 'LOW' | 'MEDIUM' | 'HIGH'
    }
    const result = await fieldWorkerService.createFollowUp(payload)
    return result.ok
  }
  if (draft.type === 'assistance-note') {
    const payload = draft.payload as {
      individualId: string
      assistanceType: string
      notes?: string
    }
    const result = await fieldWorkerService.startAssistance(
      payload.individualId,
      payload.assistanceType,
      payload.notes,
    )
    return result.ok
  }
  return false
}
