import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'

const app = createApp()

describe('scheme catalog APIs', () => {
  it('lists schemes and returns scheme by id and insurance type', async () => {
    const list = await request(app).get('/api/v1/schemes')
    expect(list.status).toBe(200)
    expect(list.body.items.length).toBeGreaterThanOrEqual(6)

    const byType = await request(app).get('/api/v1/schemes/by-type/HEALTH')
    expect(byType.status).toBe(200)
    expect(byType.body.insuranceType).toBe('HEALTH')
    expect(byType.body.name.en).toBeTruthy()
    expect(byType.body.claimSteps.length).toBeGreaterThan(0)

    const byId = await request(app).get(`/api/v1/schemes/${byType.body.id}`)
    expect(byId.status).toBe(200)
    expect(byId.body.id).toBe(byType.body.id)
  })

  it('returns 404 for unknown scheme ids', async () => {
    const missing = await request(app).get('/api/v1/schemes/does-not-exist')
    expect(missing.status).toBe(404)
    expect(missing.body.code).toBe('not-found')
  })
})
