import { describe, it, expect } from 'vitest'
import { hasProgressed } from '../../lib/similar/progress'

describe('hasProgressed', () => {
  it('first iteration counts as progress', () => {
    expect(hasProgressed(null, { scanned: 0, total: 5 })).toBe(true)
  })
  it('identical pair is no progress', () => {
    expect(hasProgressed({ scanned: 2, total: 5 }, { scanned: 2, total: 5 })).toBe(false)
  })
  it('scanned change is progress', () => {
    expect(hasProgressed({ scanned: 2, total: 5 }, { scanned: 3, total: 5 })).toBe(true)
  })
  it('shrinking total with same scanned is progress', () => {
    expect(hasProgressed({ scanned: 2, total: 5 }, { scanned: 2, total: 4 })).toBe(true)
  })
})
