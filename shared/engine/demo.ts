/**
 * Terminal demo: Ramaiah fills in 4 facts, then the engine asks one question at a time.
 * Run: node shared/engine/demo.ts        (add "te" for Telugu: node shared/engine/demo.ts te)
 */
import { buildLifePlan } from './buildLifePlan.ts'
import type { Facts, Lang, LifePlan, Profile } from './contracts.ts'
import { applyFields } from './evidence.ts'

const lang: Lang = process.argv[2] === 'te' ? 'te' : 'en'

// What is actually true about Ramaiah. The engine only learns it when it asks.
const truth: Facts = {
  age: 45, occupation: 'farmer', livestockCount: 3, bankAccount: true,
  rationCard: 'AAY_BPL', houseType: 'KUTCHA', taxPayer: false, landAcres: 2,
}

const ICON = { ELIGIBLE: '✅', NOT: '❌', UNKNOWN: '❔', ENROLLED: '📄' } as const

function show(plan: LifePlan, title: string) {
  console.log(`\n━━ ${title} ━━`)
  for (const s of plan.schemes) {
    const pct = `${Math.round(s.probability * 100)}%`.padStart(4)
    console.log(`${ICON[s.status]} ${pct}  ${s.name[lang].padEnd(32)} ${s.reason[lang]}`)
  }
  if (plan.risks.length) console.log(`   Risks: ${plan.risks.map((r) => `${r.label[lang]} (${Math.round(r.p * 100)}%)`).join(' · ')}`)
}

let profile: Profile = { householdId: 'ramaiah', facts: {}, enrolled: [] }
profile = applyFields(profile, { occupation: 'farmer', livestockCount: 3, age: 45, bankAccount: true }, 'SELF')

let start = performance.now()
let plan = buildLifePlan(profile)
show(plan, `Ramaiah gives 4 facts (${(performance.now() - start).toFixed(0)} ms)`)

for (let step = 1; plan.nextQuestion; step++) {
  const q = plan.nextQuestion
  const answer = { [q.field]: truth[q.field] } as Partial<Facts>
  console.log(`\n🗣  Q${step}: ${q.text[lang]}   (gain ${q.infoGain.toFixed(2)} bits)  →  ${JSON.stringify(answer)}`)
  profile = applyFields(profile, answer, 'CHAT')
  start = performance.now()
  plan = buildLifePlan(profile)
  show(plan, `After answer ${step} (${(performance.now() - start).toFixed(0)} ms)`)
}
console.log('\nNo more questions: every scheme is decided.\n')
