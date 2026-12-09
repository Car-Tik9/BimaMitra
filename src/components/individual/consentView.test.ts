import { describe, expect, it } from 'vitest'
import { effectiveStatus, groupByWorker, type ConsentRecord } from './consentView'

const lakshmi = { id: 'w1', fullName: 'Lakshmi Reddy', workerId: 'BM-1001' }
const ravi = { id: 'w2', fullName: 'Ravi Kumar', workerId: 'BM-1002' }
const rec = (id: string, worker: ConsentRecord['fieldWorker'], status: string, grantedAt: string, extra: Partial<ConsentRecord> = {}): ConsentRecord => ({
  id,
  consentPurpose: 'GENERAL_ASSISTANCE',
  status,
  grantedAt,
  expiresAt: '2027-03-01T00:00:00Z',
  revokedAt: status === 'REVOKED' ? grantedAt : null,
  fieldWorker: worker,
  ...extra,
})
const now = new Date('2026-12-09T12:00:00Z')

describe('field worker access, one entry per worker (seen on 9 Dec: "REVOKED" repeated for each grant)', () => {
  it('one active grant and three old ones show as one worker with history', () => {
    const groups = groupByWorker(
      [rec('a', lakshmi, 'ACTIVE', '2026-12-09T10:00:00Z'), rec('b', lakshmi, 'REVOKED', '2026-12-09T09:00:00Z'), rec('c', lakshmi, 'REVOKED', '2026-12-08T09:00:00Z'), rec('d', lakshmi, 'REVOKED', '2026-12-07T09:00:00Z')],
      now,
    )
    expect(groups).toHaveLength(1)
    expect(groups[0].active?.id).toBe('a')
    expect(groups[0].history.map((r) => r.id)).toEqual(['b', 'c', 'd'])
  })
  it('workers with access come first; a worker without access shows the latest record', () => {
    const groups = groupByWorker([rec('x', ravi, 'REVOKED', '2026-12-09T11:00:00Z'), rec('y', lakshmi, 'ACTIVE', '2026-12-01T00:00:00Z')], now)
    expect(groups.map((g) => g.worker.fullName)).toEqual(['Lakshmi Reddy', 'Ravi Kumar'])
    expect(groups[1].active).toBeNull()
    expect(groups[1].latest.id).toBe('x')
  })
  it('an ACTIVE record past its end date counts as ended', () => {
    expect(effectiveStatus(rec('z', lakshmi, 'ACTIVE', '2026-01-01T00:00:00Z', { expiresAt: '2026-02-01T00:00:00Z' }), now)).toBe('EXPIRED')
  })
})
