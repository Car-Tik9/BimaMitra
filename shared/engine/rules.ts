/** Three-way rule check: ELIGIBLE / NOT / UNKNOWN using only what is known. No probabilities. */
import type { Evidence } from './evidence.ts'
import type { NodeId } from './network.ts'
import type { Condition, Scheme } from './schemes.ts'

export type RuleResult =
  | { status: 'ELIGIBLE'; because: readonly Condition[] }
  | { status: 'NOT'; failed: Condition[] }
  | { status: 'UNKNOWN'; missing: NodeId[] }

/** true / false when the evidence decides the condition, null when its node is unknown. */
export function checkCondition(c: Condition, evidence: Evidence): boolean | null {
  const value = evidence[c.node]
  return value === undefined ? null : c.in.includes(value)
}

export function evaluateRule(scheme: Scheme, evidence: Evidence): RuleResult {
  const failed: Condition[] = []
  const missing = new Set<NodeId>()
  for (const group of scheme.eligibleWhen) {
    const results = group.map((c) => checkCondition(c, evidence))
    const broken = group.find((_, i) => results[i] === false)
    if (broken) {
      failed.push(broken)
      continue
    }
    if (results.every((r) => r === true)) return { status: 'ELIGIBLE', because: group }
    group.forEach((c, i) => results[i] === null && missing.add(c.node))
  }
  return missing.size ? { status: 'UNKNOWN', missing: [...missing] } : { status: 'NOT', failed }
}

/** Fast check used inside inference, where every node has a value. */
export function holds(scheme: Scheme, assignment: Record<string, string>): boolean {
  return scheme.eligibleWhen.some((group) => group.every((c) => c.in.includes(assignment[c.node])))
}
