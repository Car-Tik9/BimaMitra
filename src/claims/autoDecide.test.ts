import { describe, expect, it } from 'vitest'
import { decide, type Candidate } from './autoDecide'

const c = (id: string, level: Candidate['finding']['level'], verdict?: 'covered' | 'conditional' | 'excluded'): Candidate => ({ id, label: id, finding: { level, verdict, text: '', sources: [] } })

describe('straight to the answer', () => {
  it('files under the policy whose own text covers it, preferring no conditions', () => {
    const d = decide([c('crop', 'mismatch'), c('accident', 'rules', 'conditional'), c('health', 'rules', 'covered'), c('life', 'mismatch')])
    expect(d.status).toBe('covered')
    if (d.status === 'none') return
    expect(d.best.id).toBe('health')
    expect(d.others.map((o) => o.id)).toEqual(['accident'])
    expect(d.ruledOut.map((o) => o.id)).toEqual(['crop', 'life'])
  })
  it('an AI-only match is "maybe", to verify', () => {
    const d = decide([c('crop', 'ai'), c('health', 'unsure')])
    expect(d.status).toBe('maybe')
  })
  it('excluded, wrong kind or unsure everywhere → none (show NGOs)', () => {
    expect(decide([c('health', 'rules', 'excluded'), c('crop', 'mismatch'), c('life', 'unsure')]).status).toBe('none')
    expect(decide([]).status).toBe('none')
  })
})
