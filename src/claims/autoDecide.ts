/**
 * "Straight to the answer" after the claim questions: from each saved policy's coverage result
 * (C-2), decide which policy to file under, or that none covers it.
 *   covered → a policy's own text says it pays (rules), possibly with conditions
 *   maybe   → only the AI thinks a policy may pay (to verify)
 *   none    → no policy covers it: show NGO suggestions and government schemes
 */
import type { CoverageFinding } from '@/claims/claimCoverage'

export type Candidate = { id: string; label: string; finding: CoverageFinding }
export type Decision =
  | { status: 'covered' | 'maybe'; best: Candidate; others: Candidate[]; ruledOut: Candidate[] }
  | { status: 'none'; ruledOut: Candidate[] }

const rank = (c: Candidate) =>
  c.finding.level === 'rules' && c.finding.verdict === 'covered' ? 0 : c.finding.level === 'rules' && c.finding.verdict === 'conditional' ? 1 : c.finding.level === 'ai' ? 2 : 9

export function decide(candidates: Candidate[]): Decision {
  const usable = candidates.filter((c) => rank(c) < 9).sort((a, b) => rank(a) - rank(b))
  const ruledOut = candidates.filter((c) => rank(c) === 9)
  if (!usable.length) return { status: 'none', ruledOut }
  const [best, ...others] = usable
  return { status: best.finding.level === 'rules' ? 'covered' : 'maybe', best, others, ruledOut }
}
