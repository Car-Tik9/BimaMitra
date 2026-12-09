/** Reads a policy's uploaded document in the browser and extracts its covered / not-covered lists. */
import { policyService } from '@/policies/PolicyService'
import type { PolicyDocument } from '@/policies/types'
import { extractCoverage, type DocumentCoverage } from './policySections'
import { readDocumentText } from './readDocument'

const cache = new Map<string, Promise<DocumentCoverage | null>>()

/** Null when the policy has no document or it could not be read. */
export function loadDocumentCoverage(policy: PolicyDocument): Promise<DocumentCoverage | null> {
  if (!policy.hasDocument) return Promise.resolve(null)
  const key = `${policy.id}:${policy.updatedAt}`
  let result = cache.get(key)
  if (!result) {
    result = (async () => {
      try {
        const blob = await policyService.fetchFileBlob(policy.id)
        if (!blob.ok) return null
        const file = new File([blob.value], policy.originalFilename ?? 'policy', {
          type: policy.mimeType ?? blob.value.type,
        })
        return extractCoverage(await readDocumentText(file, 40))
      } catch {
        return null
      }
    })()
    cache.set(key, result)
  }
  return result
}
