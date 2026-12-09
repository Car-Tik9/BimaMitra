import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'

type DirectoryEntry = {
  type: 'GOVERNMENT_SCHEME' | 'NGO'
  name: string
  category: string
  categories: string[]
  whoCanUse: string
  serviceAreas: string[]
  operationalAreas: string[]
  address: string | null
  addresses: string[]
  pincode: string | null
}

const directory = JSON.parse(
  await readFile(new URL('../data/support-directory.json', import.meta.url), 'utf8'),
) as { records: DirectoryEntry[] }

describe('support directory data', () => {
  it('keeps government schemes and NGOs distinguished in one dataset', () => {
    expect(directory.records.some((entry) => entry.type === 'GOVERNMENT_SCHEME')).toBe(true)
    expect(directory.records.some((entry) => entry.type === 'NGO')).toBe(true)
  })

  it('uses atomic categories and service-area values', () => {
    for (const entry of directory.records) {
      expect(entry.category).not.toMatch(/[;,]/)
      expect(entry.categories.every((category) => !/[;,]/.test(category))).toBe(true)
      expect(entry.serviceAreas.every((area) => !/[;,]/.test(area))).toBe(true)
      expect(entry.operationalAreas.every((area) => !/[;,]/.test(area))).toBe(true)
    }
  })

  it('keeps each primary address and PIN code tied to an explicit source address', () => {
    for (const entry of directory.records.filter((record) => record.type === 'NGO')) {
      if (entry.addresses.length > 0) {
        expect(entry.address).toBe(entry.addresses[0])
      }
      if (entry.pincode) {
        expect(entry.pincode).toMatch(/^[1-9]\d{5}$/)
        expect(entry.addresses[0]).toContain(entry.pincode)
      }
    }
  })
})
