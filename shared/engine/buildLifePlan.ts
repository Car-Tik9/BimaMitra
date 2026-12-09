/** Rules + Bayesian network + next question → one LifePlan. Pure, offline, same result on phone and server. */
import type { CoverType, FactKey, LifePlan, Profile, Risk, SchemeResult, Text } from './contracts.ts'
import { toEvidence } from './evidence.ts'
import { infer } from './infer.ts'
import { NODE_BY_ID, type NodeId } from './network.ts'
import { nextQuestion } from './nextQuestion.ts'
import { evaluateRule } from './rules.ts'
import { SCHEMES, type Condition, type Scheme } from './schemes.ts'

const factOf = (node: NodeId) => NODE_BY_ID[node].fact as FactKey

const YES_NO: Record<string, Text> = { yes: { en: 'yes', te: 'అవును' }, no: { en: 'no', te: 'లేదు' } }

/** "Label: value". Pass `actual` to show the person's own answer instead of every allowed value. */
function describe(c: Condition, actual?: string): Text {
  const node = NODE_BY_ID[c.node]
  const label = (s: string, lang: 'en' | 'te') => node.stateLabels?.[s]?.[lang] ?? YES_NO[s]?.[lang] ?? s
  const values = (lang: 'en' | 'te') => (actual ? [actual] : c.in).map((s) => label(s, lang)).join(' / ')
  return { en: `${node.label.en}: ${values('en')}`, te: `${node.label.te}: ${values('te')}` }
}

const join = (parts: Text[]): Text => ({ en: parts.map((p) => p.en).join('; '), te: parts.map((p) => p.te).join('; ') })

export function buildLifePlan(profile: Profile, now: Date = new Date()): LifePlan {
  const evidence = toEvidence(profile)
  const posterior = infer(evidence, SCHEMES)

  const schemes: SchemeResult[] = SCHEMES.map((scheme, k) => {
    const base = { schemeId: scheme.id, name: scheme.name, benefit: scheme.benefit, source: scheme.source, note: scheme.note, verified: scheme.verified }
    if (profile.enrolled.includes(scheme.id)) {
      return { ...base, status: 'ENROLLED', probability: 1, priority: 0, missingFields: [], reason: { en: 'Already enrolled', te: 'ఇప్పటికే నమోదు అయ్యారు' } }
    }
    const rule = evaluateRule(scheme, evidence)
    const p = posterior.eligible[k]
    if (rule.status === 'ELIGIBLE') {
      const why = join(rule.because.map((c) => describe(c, evidence[c.node])))
      return { ...base, status: 'ELIGIBLE', probability: 1, priority: scheme.weight, missingFields: [], reason: { en: `Eligible because ${why.en}`, te: `అర్హులు: ${why.te}` } }
    }
    if (rule.status === 'NOT') {
      const why = join(rule.failed.map((c) => describe(c)))
      return { ...base, status: 'NOT', probability: 0, priority: 0, missingFields: [], reason: { en: `Not eligible: needs ${why.en}`, te: `అర్హత లేదు: కావలసింది ${why.te}` } }
    }
    const missing = rule.missing.map((n) => NODE_BY_ID[n].label)
    const pct = Math.round(p * 100)
    return {
      ...base,
      status: 'UNKNOWN',
      probability: p,
      priority: p * scheme.weight,
      missingFields: rule.missing.map(factOf),
      reason: {
        en: `About ${pct}% likely. Still need: ${missing.map((m) => m.en).join(', ')}`,
        te: `సుమారు ${pct}% అవకాశం. ఇంకా తెలియాలి: ${missing.map((m) => m.te).join(', ')}`,
      },
    }
  })
  schemes.sort((a, b) => b.priority - a.priority)

  const open = SCHEMES.filter((s) => schemes.find((r) => r.schemeId === s.id)?.status === 'UNKNOWN')
  return {
    schemes,
    risks: risks(profile, posterior.marginals.occupation.farmer, posterior.marginals.livestock.none),
    nextQuestion: nextQuestion(evidence, open),
    generatedAt: now.toISOString(),
  }
}

/** Big losses the family is exposed to with no cover. Uses saved policies, not just scheme enrolment. */
function risks(profile: Profile, pFarmer: number, pNoLivestock: number): Risk[] {
  const cover = new Set(profile.existingCover ?? [])
  const has = (type: CoverType, scheme: Scheme['id']) => cover.has(type) || profile.enrolled.includes(scheme)
  const list: Risk[] = [
    { id: 'no-health-cover', label: { en: 'Hospital costs with no health cover', te: 'ఆరోగ్య బీమా లేకుండా ఆసుపత్రి ఖర్చులు' }, p: has('HEALTH', 'PMJAY') ? 0 : 1 },
    { id: 'no-life-cover', label: { en: 'Earner’s death with no life cover', te: 'జీవిత బీమా లేకుండా సంపాదించే వ్యక్తి మరణం' }, p: has('LIFE', 'PMJJBY') ? 0 : 1 },
    { id: 'no-accident-cover', label: { en: 'Accident with no accident cover', te: 'ప్రమాద బీమా లేకుండా ప్రమాదం' }, p: has('ACCIDENT', 'PMSBY') || has('LIFE', 'PMJJBY') ? 0 : 1 },
    { id: 'crop-loss-uninsured', label: { en: 'Crop loss with no crop insurance', te: 'పంట బీమా లేకుండా పంట నష్టం' }, p: has('CROP', 'PMFBY') ? 0 : pFarmer },
    { id: 'livestock-loss-uninsured', label: { en: 'Animal death with no livestock insurance', te: 'పశువుల బీమా లేకుండా పశువు మరణం' }, p: has('LIVESTOCK', 'LIVESTOCK') ? 0 : 1 - pNoLivestock },
  ]
  return list.map((r) => ({ ...r, p: Number(r.p.toFixed(3)) })).filter((r) => r.p > 0.05).sort((a, b) => b.p - a.p)
}
