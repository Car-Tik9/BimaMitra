/**
 * Exact inference by enumeration. The network is small (about 26,000 combinations with no
 * evidence, far fewer once facts are known), so this is exact and takes milliseconds.
 */
import type { Evidence } from './evidence.ts'
import { NODES, type NodeId } from './network.ts'
import { holds } from './rules.ts'
import type { Scheme } from './schemes.ts'

export type Posterior = {
  /** P(node = state | evidence) for every node. */
  marginals: Record<NodeId, Record<string, number>>
  /** P(eligible | evidence) per scheme, in the order given. */
  eligible: number[]
}

export function infer(evidence: Evidence, schemes: readonly Scheme[]): Posterior {
  const marginals = Object.fromEntries(
    NODES.map((n) => [n.id, Object.fromEntries(n.states.map((s) => [s, 0]))]),
  ) as Record<NodeId, Record<string, number>>
  const eligible = schemes.map(() => 0)
  const assignment: Record<string, string> = {}
  let total = 0

  const visit = (i: number, weight: number) => {
    if (i === NODES.length) {
      total += weight
      for (const n of NODES) marginals[n.id][assignment[n.id]] += weight
      schemes.forEach((s, k) => {
        if (holds(s, assignment)) eligible[k] += weight
      })
      return
    }
    const node = NODES[i]
    const row = node.cpt[node.parents.map((p) => assignment[p]).join('|')]
    const known = evidence[node.id]
    if (known !== undefined) {
      const index = node.states.indexOf(known)
      if (index < 0) throw new Error(`Unknown state "${known}" for ${node.id}`)
      assignment[node.id] = known
      visit(i + 1, weight * row[index])
      return
    }
    node.states.forEach((state, index) => {
      assignment[node.id] = state
      visit(i + 1, weight * row[index])
    })
  }
  visit(0, 1)

  for (const n of NODES) for (const s of n.states) marginals[n.id][s] /= total
  return { marginals, eligible: eligible.map((e) => e / total) }
}
